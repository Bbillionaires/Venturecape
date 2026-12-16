import "server-only";
import { q, q1, tx } from "./db";
import { audit } from "./audit";
import { HttpError } from "./http";
import { encrypt } from "./crypto";
import { loadActiveFormula } from "./compensation";
import { calculate, FORMULA_V1, validateFormulaConfig, type FormulaConfig } from "./compensation-core";
import { getService, isRegulated, REGULATED_FLAGS } from "@/lib/content/services";
import { listContentSlugs, readHubFile, readServiceFile } from "@/lib/content/files";
import { countBodyWords } from "@/lib/content/wordcount";
import { MIN_HUB_WORDS, MIN_SERVICE_WORDS } from "@/lib/content/schema";

export const APPLICATION_STATUSES = [
  "submitted", "under_review", "compliance_hold", "declined", "withdrawn", "approved_for_terms", "terms_issued", "client_signed", "active",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Status changes an admin may make manually (signing-driven states are set by the agreement flow). */
export const MANUAL_TRANSITIONS: Record<string, ApplicationStatus[]> = {
  submitted: ["under_review", "compliance_hold", "declined", "withdrawn"],
  under_review: ["compliance_hold", "approved_for_terms", "declined", "withdrawn"],
  compliance_hold: ["under_review", "declined", "withdrawn"],
  approved_for_terms: ["under_review", "declined", "withdrawn"],
  terms_issued: ["withdrawn"],
};

export async function setApplicationStatus(adminId: string, applicationId: string, status: ApplicationStatus, note: string) {
  await tx(async (c) => {
    const app = await q1<{ status: string; service_slug: string | null }>("select status, service_slug from applications where id = $1 for update", [applicationId], c);
    if (!app) throw new HttpError(404, "Application not found");
    if (!MANUAL_TRANSITIONS[app.status]?.includes(status)) throw new HttpError(409, `Cannot move from ${app.status} to ${status}`);
    if (status === "approved_for_terms") {
      const ca = await q1<{ outcome: string }>("select outcome from compliance_assessments where application_id = $1 order by created_at desc limit 1", [applicationId], c);
      if (!ca || !["cleared", "cleared_with_conditions"].includes(ca.outcome)) throw new HttpError(409, "A cleared compliance assessment is required first");
    }
    await q("update applications set status = $2 where id = $1", [applicationId, status], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "application.status_changed", entityType: "application", entityId: applicationId, details: { from: app.status, to: status, note } });
  });
}

export async function verifyProfit(adminId: string, financialInputId: string, verified: boolean, evidenceNote: string) {
  if (evidenceNote.trim().length < 10) throw new HttpError(422, "Describe the evidence reviewed (at least 10 characters)");
  await tx(async (c) => {
    const r = await q1<{ application_id: string }>(
      `update financial_inputs set profit_verified = $2, profit_verified_by = case when $2 then $3::uuid else null end,
         profit_verified_at = case when $2 then now() else null end where id = $1 returning application_id`,
      [financialInputId, verified, adminId], c,
    );
    if (!r) throw new HttpError(404, "Financial record not found");
    await audit(c, { actorType: "admin", actorId: adminId, action: verified ? "financials.profit_verified" : "financials.profit_unverified", entityType: "application", entityId: r.application_id, details: { evidenceNote } });
  });
}

export async function recordCompliance(adminId: string, applicationId: string, outcome: "pending" | "cleared" | "cleared_with_conditions" | "blocked", conditions: string) {
  const app = await q1<{ service_slug: string | null }>("select service_slug from applications where id = $1", [applicationId]);
  if (!app) throw new HttpError(404, "Application not found");
  const svc = app.service_slug ? getService(app.service_slug) : undefined;
  const flags = svc ? svc.complianceFlags.filter((f) => REGULATED_FLAGS.has(f)) : [];
  if (outcome === "cleared_with_conditions" && conditions.trim().length < 5) throw new HttpError(422, "Describe the conditions");
  await tx(async (c) => {
    await q(
      "insert into compliance_assessments (application_id, flags, regulated, outcome, conditions, assessor_id, assessed_at) values ($1,$2,$3,$4,$5,$6, now())",
      [applicationId, flags, svc ? isRegulated(svc) : false, outcome, conditions || null, adminId], c,
    );
    await audit(c, { actorType: "admin", actorId: adminId, action: "compliance.assessed", entityType: "application", entityId: applicationId, details: { outcome } });
  });
}

export async function recordIdentity(adminId: string, applicationId: string, method: string, status: "pending" | "verified" | "failed", authorityVerified: boolean, last4: string, notes: string) {
  if (last4 && !/^[A-Za-z0-9]{4}$/.test(last4)) throw new HttpError(422, "Only the last four characters may be stored");
  await tx(async (c) => {
    await q(
      `insert into identities (application_id, method, status, id_last4_enc, authority_verified, verified_by, verified_at, notes)
       values ($1,$2,$3,$4,$5,$6, case when $3 = 'verified' then now() else null end, $7)`,
      [applicationId, method, status, last4 ? encrypt(last4) : null, authorityVerified, adminId, notes || null], c,
    );
    await audit(c, { actorType: "admin", actorId: adminId, action: "identity.recorded", entityType: "application", entityId: applicationId, details: { method, status, authorityVerified } });
  });
}

/**
 * Admin quote: server-side recalculation from stored USD figures and the
 * approved formula. Regulated or uncleared opportunities are never quoted.
 */
export async function createAdminQuote(adminId: string, applicationId: string): Promise<string> {
  return tx(async (c) => {
    const app = await q1<{ status: string; service_slug: string | null; priority_requested: boolean }>(
      "select status, service_slug, priority_requested from applications where id = $1", [applicationId], c,
    );
    if (!app) throw new HttpError(404, "Application not found");
    if (!["under_review", "approved_for_terms"].includes(app.status)) throw new HttpError(409, "Quotes are only prepared for applications under review");
    const ca = await q1<{ outcome: string }>("select outcome from compliance_assessments where application_id = $1 order by created_at desc limit 1", [applicationId], c);
    if (!ca || !["cleared", "cleared_with_conditions"].includes(ca.outcome)) throw new HttpError(409, "Compliance must clear the opportunity before any quote");
    const fin = await q1<{ id: string; revenue_usd: string; net_profit_usd: string; amount_usd: string; profit_verified: boolean }>(
      "select id, revenue_usd, net_profit_usd, amount_usd, profit_verified from financial_inputs where application_id = $1 order by created_at desc limit 1", [applicationId], c,
    );
    if (!fin) throw new HttpError(409, "No financial inputs");
    const formula = await loadActiveFormula(c);
    const input = { revenueUsd: fin.revenue_usd, netProfitUsd: fin.net_profit_usd, amountUsd: fin.amount_usd, priority: app.priority_requested };
    const policy = { verifiedProfit: fin.profit_verified, reducedFloorApproved: formula.reducedFloorApproved };
    const result = calculate(input, policy, formula.config);
    const row = await q1<{ id: string }>(
      `insert into compensation_results (application_id, financial_input_id, formula_version, formula_provisional, context, input, output)
       values ($1,$2,$3,$4,'admin_quote',$5,$6) returning id`,
      [applicationId, fin.id, formula.config.version, formula.provisional, { ...input, policy }, result], c,
    );
    await audit(c, { actorType: "admin", actorId: adminId, action: "compensation.quote_prepared", entityType: "compensation_result", entityId: row!.id, details: { formula: formula.config.version, provisional: formula.provisional } });
    return row!.id;
  });
}

/** Owner approval of a quote. Provisional (unapproved formula) quotes can never be approved. */
export async function approveQuote(adminId: string, resultId: string) {
  await tx(async (c) => {
    const r = await q1<{ formula_provisional: boolean; context: string; approved_at: Date | null; application_id: string }>(
      "select formula_provisional, context, approved_at, application_id from compensation_results where id = $1 for update", [resultId], c,
    );
    if (!r || r.context !== "admin_quote") throw new HttpError(404, "Quote not found");
    if (r.formula_provisional) throw new HttpError(409, "This quote used the provisional formula. The owner must approve a formula version and a new quote must be prepared.");
    if (r.approved_at) return;
    await q("update compensation_results set approved_by = $2, approved_at = now() where id = $1", [resultId, adminId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "compensation.quote_approved", entityType: "compensation_result", entityId: resultId });
  });
}

export async function setNetworkStatus(adminId: string, memberId: string, status: string) {
  if (!["submitted", "under_review", "accepted", "declined", "inactive"].includes(status)) throw new HttpError(422, "Invalid status");
  await tx(async (c) => {
    await q("update network_members set status = $2 where id = $1", [memberId, status], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "network.status_changed", entityType: "network_member", entityId: memberId, details: { status } });
  });
}

// ---- Formula versions --------------------------------------------------
export async function createFormulaDraft(adminId: string, version: string, standardFloor: string, reducedFloorApproved: boolean, notes: string) {
  if (!/^v[0-9]+(\.[0-9]+)*$/.test(version)) throw new HttpError(422, "Version must look like v1, v1.1 …");
  const config: FormulaConfig = { ...FORMULA_V1, version, backend: { ...FORMULA_V1.backend, standardFloor } };
  validateFormulaConfig(config);
  await tx(async (c) => {
    const r = await q1<{ id: string }>(
      "insert into formula_versions (version, status, config, reduced_floor_approved, notes, created_by) values ($1,'draft',$2,$3,$4,$5) on conflict (version) do nothing returning id",
      [version, config, reducedFloorApproved, notes || null, adminId], c,
    );
    if (!r) throw new HttpError(409, "That version already exists");
    await audit(c, { actorType: "admin", actorId: adminId, action: "formula.draft_created", entityType: "formula_version", entityId: r.id, details: { version, standardFloor, reducedFloorApproved } });
  });
}

export async function approveFormula(adminId: string, formulaId: string) {
  await tx(async (c) => {
    const f = await q1<{ config: FormulaConfig; status: string }>("select config, status from formula_versions where id = $1 for update", [formulaId], c);
    if (!f || f.status !== "draft") throw new HttpError(409, "Only draft versions can be approved");
    validateFormulaConfig(f.config);
    await q("update formula_versions set status = 'retired' where status = 'approved'", [], c);
    await q("update formula_versions set status = 'approved', approved_by = $2, approved_at = now() where id = $1", [formulaId, adminId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "formula.approved", entityType: "formula_version", entityId: formulaId });
  });
}

// ---- CMS ----------------------------------------------------------------
type Kind = "service" | "hub";

/** Imports file content as new CMS pages/revisions (never overwrites; adds a revision only when the text changed). */
export async function importContentFromFiles(adminId: string): Promise<{ created: number; revised: number }> {
  let created = 0, revised = 0;
  const docs = [
    ...listContentSlugs("services").map((s) => readServiceFile(s)),
    ...listContentSlugs("hubs").map((s) => readHubFile(s)),
  ].filter((d) => d && d.errors.length === 0);
  await tx(async (c) => {
    for (const d of docs) {
      const category = d!.kind === "service" ? (d!.data as unknown as { category: string }).category : d!.slug;
      let page = await q1<{ id: string; body_md: string | null }>(
        `select p.id, r.body_md from content_pages p left join content_revisions r on r.id = p.current_revision_id where p.kind = $1 and p.slug = $2`,
        [d!.kind, d!.slug], c,
      );
      if (!page) {
        page = await q1<{ id: string; body_md: string | null }>(
          "insert into content_pages (kind, slug, category_slug) values ($1,$2,$3) returning id, null::text as body_md", [d!.kind, d!.slug, category], c,
        );
        created++;
      } else if (page.body_md === d!.body) continue;
      else revised++;
      await addRevision(c, adminId, page!.id, d!.data as Record<string, unknown>, d!.body);
    }
    await audit(c, { actorType: "admin", actorId: adminId, action: "content.imported", details: { created, revised } });
  });
  return { created, revised };
}

async function addRevision(c: Parameters<typeof q>[2], adminId: string, pageId: string, frontmatter: Record<string, unknown>, body: string) {
  const next = await q1<{ n: number }>("select coalesce(max(revision), 0) + 1 as n from content_revisions where page_id = $1", [pageId], c);
  const rev = await q1<{ id: string }>(
    "insert into content_revisions (page_id, revision, frontmatter, body_md, word_count, created_by) values ($1,$2,$3,$4,$5,$6) returning id",
    [pageId, next!.n, { ...frontmatter, status: "draft" }, body, countBodyWords(body), adminId], c,
  );
  // A new revision resets approvals: every published text must be the approved text.
  await q(
    `update content_pages set current_revision_id = $2, status = 'draft', founder_approved_by = null, founder_approved_at = null,
       editorial_approved_by = null, editorial_approved_at = null, compliance_approved_by = null, compliance_approved_at = null,
       scheduled_publish_at = null where id = $1`,
    [pageId, rev!.id], c,
  );
}

export async function saveRevision(adminId: string, pageId: string, frontmatterJson: string, body: string) {
  let fm: Record<string, unknown>;
  try { fm = JSON.parse(frontmatterJson); } catch { throw new HttpError(422, "Frontmatter must be valid JSON"); }
  if (body.trim().length < 200) throw new HttpError(422, "Body is too short");
  await tx(async (c) => {
    await addRevision(c, adminId, pageId, fm, body);
    await audit(c, { actorType: "admin", actorId: adminId, action: "content.revised", entityType: "content_page", entityId: pageId });
  });
}

export type ApprovalKind = "founder" | "editorial" | "compliance";

export async function approveContent(adminId: string, pageId: string, kind: ApprovalKind) {
  await tx(async (c) => {
    const p = await q1<{ kind: Kind; status: string; frontmatter: { externalReferences?: { verified?: boolean }[] }; word_count: number }>(
      `select p.kind, p.status, r.frontmatter, r.word_count from content_pages p join content_revisions r on r.id = p.current_revision_id where p.id = $1 for update of p`,
      [pageId], c,
    );
    if (!p) throw new HttpError(404, "Page not found");
    const min = p.kind === "service" ? MIN_SERVICE_WORDS : MIN_HUB_WORDS;
    if (p.word_count < min) throw new HttpError(409, `Below the ${min}-word minimum`);
    if (kind === "compliance" && (p.frontmatter.externalReferences ?? []).some((r) => !r.verified)) {
      throw new HttpError(409, "All external references must be verified before compliance approval");
    }
    await q(`update content_pages set ${kind}_approved_by = $2, ${kind}_approved_at = now(), status = case when status = 'draft' then 'in_review'::content_status else status end where id = $1`, [pageId, adminId], c);
    await q(
      `update content_pages set status = 'approved' where id = $1 and status = 'in_review'
         and founder_approved_at is not null and editorial_approved_at is not null and compliance_approved_at is not null`, [pageId], c,
    );
    await audit(c, { actorType: "admin", actorId: adminId, action: `content.approved_${kind}`, entityType: "content_page", entityId: pageId });
  });
}

export async function publishContent(adminId: string, pageId: string, scheduleAt: string | null): Promise<{ kind: Kind; slug: string }> {
  return tx(async (c) => {
    const p = await q1<{ kind: Kind; slug: string; status: string }>("select kind, slug, status from content_pages where id = $1 for update", [pageId], c);
    if (!p) throw new HttpError(404, "Page not found");
    if (p.status !== "approved") throw new HttpError(409, "Founder, editorial and compliance approvals are all required");
    if (scheduleAt) {
      const when = new Date(scheduleAt);
      if (isNaN(+when) || when < new Date()) throw new HttpError(422, "Schedule time must be in the future");
      await q("update content_pages set scheduled_publish_at = $2 where id = $1", [pageId, when], c);
    } else {
      await q("update content_pages set status = 'published', published_at = now(), last_reviewed_at = now() where id = $1", [pageId], c);
    }
    await audit(c, { actorType: "admin", actorId: adminId, action: scheduleAt ? "content.scheduled" : "content.published", entityType: "content_page", entityId: pageId });
    return { kind: p.kind, slug: p.slug };
  });
}

/** Publishes approved pages whose schedule is due. Called from the admin dashboard and the cron route. */
export async function publishDueContent(): Promise<{ kind: Kind; slug: string }[]> {
  return tx(async (c) => {
    const rows = await q<{ id: string; kind: Kind; slug: string }>(
      `update content_pages set status = 'published', published_at = now(), last_reviewed_at = now(), scheduled_publish_at = null
        where status = 'approved' and scheduled_publish_at is not null and scheduled_publish_at <= now() returning id, kind, slug`, [], c,
    );
    for (const r of rows) await audit(c, { actorType: "system", action: "content.published_scheduled", entityType: "content_page", entityId: r.id });
    return rows.map(({ kind, slug }) => ({ kind, slug }));
  });
}

export async function unpublishContent(adminId: string, pageId: string) {
  await tx(async (c) => {
    await q("update content_pages set status = 'archived' where id = $1", [pageId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "content.archived", entityType: "content_page", entityId: pageId });
  });
}

// ---- Proposals, prospects, introductions -------------------------------
/** Records a client proposal received by email (no upload portal in the MVP). Versions increment per application. */
export async function recordProposal(adminId: string, reference: string, receivedAt: string, subject: string, fileSha256: string) {
  if (fileSha256 && !/^[a-f0-9]{64}$/.test(fileSha256)) throw new HttpError(422, "SHA-256 must be 64 hex characters");
  await tx(async (c) => {
    const app = await q1<{ id: string }>("select id from applications where reference = $1", [reference.trim().toUpperCase()], c);
    if (!app) throw new HttpError(404, "No application with that reference");
    const v = await q1<{ n: number }>("select coalesce(max(version), 0) + 1 as n from proposal_references where application_id = $1", [app.id], c);
    await q("insert into proposal_references (application_id, version, received_at, subject, sha256) values ($1,$2,$3,$4,$5)",
      [app.id, v!.n, new Date(receivedAt), subject || null, fileSha256 || null], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "proposal.recorded", entityType: "application", entityId: app.id, details: { version: v!.n } });
  });
}

export async function setProposalStatus(adminId: string, proposalId: string, status: "client_approved" | "cleared_to_share" | "withdrawn") {
  await tx(async (c) => {
    if (status === "client_approved") await q("update proposal_references set status = 'client_approved', client_approved_at = now() where id = $1 and status = 'received'", [proposalId], c);
    else if (status === "cleared_to_share") {
      const r = await q1<{ id: string }>("update proposal_references set status = 'cleared_to_share', cleared_by = $2, cleared_at = now() where id = $1 and status = 'client_approved' returning id", [proposalId, adminId], c);
      if (!r) throw new HttpError(409, "The client must approve this version before it is cleared to share");
    } else await q("update proposal_references set status = 'withdrawn' where id = $1", [proposalId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: `proposal.${status}`, entityType: "proposal_reference", entityId: proposalId });
  });
}

export async function addProspect(adminId: string, name: string, organization: string, country: string, permission: string, notes: string) {
  if (!["none", "via_member", "direct_granted"].includes(permission)) throw new HttpError(422, "Invalid permission");
  await tx(async (c) => {
    const r = await q1<{ id: string }>(
      `insert into prospects (name, organization, country, contact_permission, permission_recorded_at, notes)
       values ($1,$2,$3,$4, case when $4 = 'none' then null else now() end, $5) returning id`,
      [name, organization || null, country || null, permission, notes || null], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "prospect.added", entityType: "prospect", entityId: r!.id, details: { permission } });
  });
}

export async function setProspectPermission(adminId: string, prospectId: string, permission: string) {
  if (!["none", "via_member", "direct_granted", "revoked"].includes(permission)) throw new HttpError(422, "Invalid permission");
  await tx(async (c) => {
    await q("update prospects set contact_permission = $2, permission_recorded_at = now() where id = $1", [prospectId, permission], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "prospect.permission", entityType: "prospect", entityId: prospectId, details: { permission } });
  });
}

/** Introductions are guarded in the database: prospect permission and proposal clearance are required. */
export async function upsertIntroduction(adminId: string, reference: string, prospectId: string, proposalId: string | null, status: string) {
  const allowed = ["planned", "permission_requested", "introduced", "declined", "in_discussion", "closed"];
  if (!allowed.includes(status)) throw new HttpError(422, "Invalid status");
  await tx(async (c) => {
    const app = await q1<{ id: string }>("select id from applications where reference = $1", [reference.trim().toUpperCase()], c);
    if (!app) throw new HttpError(404, "No application with that reference");
    const r = await q1<{ id: string }>(
      `insert into introductions (application_id, prospect_id, proposal_reference_id, status, introduced_at, created_by)
       values ($1,$2,$3,$4, case when $4 = 'introduced' then now() else null end, $5) returning id`,
      [app.id, prospectId, proposalId, status, adminId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "introduction.recorded", entityType: "introduction", entityId: r!.id, details: { status } });
  });
}

export async function setIntroductionStatus(adminId: string, id: string, status: string) {
  await tx(async (c) => {
    await q("update introductions set status = $2, introduced_at = case when $2 = 'introduced' and introduced_at is null then now() else introduced_at end where id = $1", [id, status], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "introduction.status", entityType: "introduction", entityId: id, details: { status } });
  });
}
