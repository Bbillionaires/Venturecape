import "server-only";
import crypto from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { q, q1, tx, type Db } from "./db";
import { audit } from "./audit";
import { canonicalJson, hashIp, hmac, randomToken, sha256, timingSafeEqualStr } from "./crypto";
import { sendEmail } from "./email";
import { env } from "./env";
import { readMasterTermsFile } from "@/lib/legal";
import { getCountry } from "@/lib/countries";
import { renderSchedules, type ScheduleInput } from "./schedules";
import type { CompensationResult } from "./compensation-core";
import { HttpError } from "./http";

export const ACKNOWLEDGMENTS = [
  { key: "master_terms", label: "I have reviewed the complete Master Terms and agree to them." },
  { key: "compensation", label: "I understand and agree to the equity and backend participation rates in Schedule A." },
  { key: "perpetual_rights", label: "I understand that the backend participation rights are perpetual and survive the end of the Services." },
  { key: "asset_utilization", label: "I authorize the lawful use of information, discovered data and covered assets within the agreed scope (Schedule C)." },
  { key: "hold_harmless", label: "I agree to the indemnity and hold-harmless provisions in section 8, including for the Protected Parties." },
  { key: "arbitration", label: "I agree to the governing law and arbitration terms in Schedule B." },
  { key: "authority", label: "I confirm I am authorized to bind the Client named in Schedule A." },
  { key: "esign_consent", label: "I consent to sign electronically and to receive records electronically." },
] as const;
export type AckKey = (typeof ACKNOWLEDGMENTS)[number]["key"];

// ---- Master versions --------------------------------------------------
export async function importMasterTermsVersion(adminId: string) {
  const doc = readMasterTermsFile();
  const t = await q1<{ id: string }>("select id from agreement_templates where key = 'master-terms'");
  return tx(async (c) => {
    const row = await q1<{ id: string }>(
      `insert into agreement_versions (template_id, version, body_md, sha256) values ($1,$2,$3,$4)
       on conflict (template_id, version) do nothing returning id`,
      [t!.id, doc.version, doc.body, sha256(doc.body)], c,
    );
    if (row) await audit(c, { actorType: "admin", actorId: adminId, action: "agreement_version.imported", entityType: "agreement_version", entityId: row.id, details: { version: doc.version } });
    return row?.id ?? null;
  });
}

export async function markLegalReviewed(adminId: string, versionId: string) {
  await tx(async (c) => {
    await q("update agreement_versions set status = 'legal_review', legal_reviewed_by = $2, legal_reviewed_at = now() where id = $1 and status in ('draft','legal_review')", [versionId, adminId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "agreement_version.legal_reviewed", entityType: "agreement_version", entityId: versionId });
  });
}

export async function approveMasterVersion(adminId: string, versionId: string) {
  await tx(async (c) => {
    const v = await q1<{ legal_reviewed_at: Date | null }>("select legal_reviewed_at from agreement_versions where id = $1", [versionId], c);
    if (!v?.legal_reviewed_at) throw new HttpError(409, "Legal review must be recorded before approval");
    await q("update agreement_versions set status = 'approved', approved_by = $2, approved_at = now() where id = $1", [versionId, adminId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "agreement_version.approved", entityType: "agreement_version", entityId: versionId });
  });
}

// ---- Issues -----------------------------------------------------------
export async function createIssue(adminId: string, applicationId: string, compResultId: string, input: ScheduleInput): Promise<string> {
  return tx(async (c) => {
    const app = await q1<{ reference: string; company_name: string; legal_name: string; capacity_authority: string; email: string; registration_jurisdiction: string; operating_country: string; status: string }>(
      "select reference, company_name, legal_name, capacity_authority, email, registration_jurisdiction, operating_country, status from applications where id = $1",
      [applicationId], c,
    );
    if (!app) throw new HttpError(404, "Application not found");
    if (app.status !== "approved_for_terms") throw new HttpError(409, "Application must be approved for terms first");
    const comp = await q1<{ output: CompensationResult; formula_version: string; formula_provisional: boolean; context: string; approved_at: Date | null }>(
      "select output, formula_version, formula_provisional, context, approved_at from compensation_results where id = $1 and application_id = $2",
      [compResultId, applicationId], c,
    );
    if (!comp || comp.context !== "admin_quote" || !comp.approved_at) throw new HttpError(409, "An approved admin quote is required");
    const master = await q1<{ id: string; body_md: string; version: string }>(
      `select v.id, v.body_md, v.version from agreement_versions v join agreement_templates t on t.id = v.template_id
        where t.key = 'master-terms' and v.status = 'approved' order by v.approved_at desc limit 1`, [], c,
    );
    if (!master) throw new HttpError(409, "No approved master terms version — legal review and approval are required");
    const schedules = renderSchedules(
      {
        reference: app.reference, companyName: app.company_name, legalName: app.legal_name, capacityAuthority: app.capacity_authority,
        email: app.email, registrationJurisdiction: app.registration_jurisdiction, operatingCountryName: getCountry(app.operating_country)?.name ?? app.operating_country,
        formulaVersion: comp.formula_version, formulaProvisional: comp.formula_provisional, result: comp.output,
      },
      input,
    );
    const documentMd = `# Master Terms (version ${master.version}) and Personalized Schedules — ${app.reference}\n\n${master.body_md.trim()}\n\n---\n\n${schedules}\n`;
    const row = await q1<{ id: string }>(
      `insert into agreement_issues (application_id, master_version_id, compensation_result_id, schedules, document_md, document_sha256)
       values ($1,$2,$3,$4,$5,$6) returning id`,
      [applicationId, master.id, compResultId, input, documentMd, sha256(documentMd)], c,
    );
    await audit(c, { actorType: "admin", actorId: adminId, action: "agreement_issue.drafted", entityType: "agreement_issue", entityId: row!.id });
    return row!.id;
  });
}

export async function approveIssue(adminId: string, issueId: string) {
  await tx(async (c) => {
    const ok = await q1<{ id: string }>(
      `select i.id from agreement_issues i
         join compliance_assessments ca on ca.application_id = i.application_id and ca.outcome in ('cleared','cleared_with_conditions')
         join identities idn on idn.application_id = i.application_id and idn.status = 'verified' and idn.authority_verified
        where i.id = $1 and i.status = 'draft' limit 1`, [issueId], c,
    );
    if (!ok) throw new HttpError(409, "Requires a draft issue, a cleared compliance assessment and verified identity and authority");
    // AI-cited legal authorities that no person has verified block legal approval.
    const unverified = await q1<{ n: string }>(
      `select count(*) as n from legal_authorities l join ai_recommendations r on r.id = l.ai_recommendation_id
         join agreement_issues i on i.application_id = r.application_id where i.id = $1 and l.verification_status = 'unverified'`, [issueId], c,
    );
    if (Number(unverified?.n ?? 0) > 0) throw new HttpError(409, "AI-cited legal authorities are unverified; verify or reject each before approval");
    await q("update agreement_issues set status = 'approved', approved_by = $2, approved_at = now() where id = $1", [issueId, adminId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "agreement_issue.approved", entityType: "agreement_issue", entityId: issueId });
  });
}

/** Issues the signing link. The raw token is returned once and only its hash is stored. */
export async function issueToClient(adminId: string, issueId: string): Promise<string> {
  const token = randomToken(32);
  const sent = await tx(async (c) => {
    const r = await q1<{ application_id: string }>(
      `update agreement_issues set status = 'issued', access_token_hash = $2, token_expires_at = now() + interval '14 days'
        where id = $1 and status = 'approved' returning application_id`, [issueId, sha256(token)], c,
    );
    if (!r) throw new HttpError(409, "Issue must be approved before it is sent");
    await q("update applications set status = 'terms_issued' where id = $1", [r.application_id], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "agreement_issue.issued", entityType: "agreement_issue", entityId: issueId });
    return q1<{ email: string; reference: string }>("select email, reference from applications where id = $1", [r.application_id], c);
  });
  await sendEmail(sent!.email, `VentureCape agreement for ${sent!.reference}`,
    `Your personalized VentureCape agreement is ready for review.\n\nOpen: ${env.appUrl}/sign/${token}\n\nThe link expires in 14 days. Please read the complete document before signing. You may wish to seek independent legal advice.`);
  return token;
}

export interface IssueForSigning {
  id: string; status: string; documentMd: string; documentSha256: string; email: string; companyName: string; reference: string; expired: boolean;
}

export async function getIssueByToken(token: string, db?: Db): Promise<IssueForSigning | null> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const row = await q1<{ id: string; status: string; document_md: string; document_sha256: string; email: string; company_name: string; reference: string; token_expires_at: Date }>(
    `select i.id, i.status, i.document_md, i.document_sha256, a.email, a.company_name, a.reference, i.token_expires_at
       from agreement_issues i join applications a on a.id = i.application_id where i.access_token_hash = $1`, [sha256(token)], db,
  );
  if (!row) return null;
  return { id: row.id, status: row.status, documentMd: row.document_md, documentSha256: row.document_sha256, email: row.email, companyName: row.company_name, reference: row.reference, expired: new Date(row.token_expires_at) < new Date() };
}

export async function sendSigningOtp(token: string): Promise<void> {
  const issue = await getIssueByToken(token);
  if (!issue || issue.status !== "issued" || issue.expired) throw new HttpError(404, "This signing link is not valid");
  const recent = await q1<{ n: string }>("select count(*) as n from signing_otps where issue_id = $1 and created_at > now() - interval '15 minutes'", [issue.id]);
  if (Number(recent?.n ?? 0) >= 3) throw new HttpError(429, "Too many codes requested. Please wait 15 minutes.");
  const code = String(crypto.randomInt(100000, 1000000));
  await q("insert into signing_otps (issue_id, code_hash, expires_at) values ($1,$2, now() + interval '10 minutes')", [issue.id, hmac(`otp:${issue.id}:${code}`)]);
  await sendEmail(issue.email, `VentureCape signing code for ${issue.reference}`, `Your one-time signing code is ${code}. It expires in 10 minutes.\n\nIf you did not request this, ignore this email.`);
}

export interface ClientSignInput {
  typedName: string; otp: string; documentSha256: string; acknowledgments: Record<AckKey, string>; scrollCompletedAt: string; signingIntent: string;
}

export async function clientSign(token: string, input: ClientSignInput, ip: string | null, userAgent: string | null) {
  const pre = await getIssueByToken(token);
  if (!pre || pre.status !== "issued" || pre.expired) throw new HttpError(404, "This signing link is not valid");
  if (input.documentSha256 !== pre.documentSha256) throw new HttpError(409, "The document has changed. Please reload and review the current version.");
  for (const a of ACKNOWLEDGMENTS) if (!input.acknowledgments[a.key]) throw new HttpError(422, `Acknowledgment required: ${a.label}`);
  // OTP check is committed on its own so failed attempts count even though signing aborts.
  const otp = await q1<{ id: string; code_hash: string; attempts: number }>(
    "select id, code_hash, attempts from signing_otps where issue_id = $1 and consumed_at is null and expires_at > now() order by created_at desc limit 1",
    [pre.id],
  );
  if (!otp || otp.attempts >= 5) throw new HttpError(401, "Request a new verification code");
  if (!timingSafeEqualStr(otp.code_hash, hmac(`otp:${pre.id}:${input.otp}`))) {
    await q("update signing_otps set attempts = attempts + 1 where id = $1", [otp.id]);
    throw new HttpError(401, "Incorrect verification code");
  }
  return tx(async (c) => {
    // Lock and re-check under the lock to prevent replay / double-signing races.
    const consumed = await q1<{ id: string }>("update signing_otps set consumed_at = now() where id = $1 and consumed_at is null returning id", [otp.id], c);
    if (!consumed) throw new HttpError(401, "Request a new verification code");
    const issue = await q1<{ status: string; document_sha256: string }>("select status, document_sha256 from agreement_issues where id = $1 for update", [pre.id], c);
    if (!issue || issue.status !== "issued" || issue.document_sha256 !== input.documentSha256) throw new HttpError(409, "This agreement can no longer be signed");
    const record = {
      issueId: pre.id, party: "client", typedName: input.typedName, signerEmail: pre.email, authenticationMethod: "email_otp",
      documentSha256: pre.documentSha256, acknowledgments: input.acknowledgments, scrollCompletedAt: input.scrollCompletedAt, signingIntent: input.signingIntent,
    };
    const recordSha = sha256(canonicalJson(record));
    await q(
      `insert into signatures (issue_id, party, typed_name, signer_email, authentication_method, document_sha256, acknowledgments, scroll_completed_at,
         signing_intent, ip_hash, user_agent, record_sha256)
       values ($1,'client',$2,$3,'email_otp',$4,$5,$6,$7,$8,$9,$10)`,
      [pre.id, input.typedName, pre.email, pre.documentSha256, input.acknowledgments, input.scrollCompletedAt, input.signingIntent, hashIp(ip), userAgent?.slice(0, 300) ?? null, recordSha], c,
    );
    const app = await q1<{ application_id: string }>("update agreement_issues set status = 'client_signed' where id = $1 returning application_id", [pre.id], c);
    await q("update applications set status = 'client_signed' where id = $1", [app!.application_id], c);
    await audit(c, { actorType: "client", actorId: pre.reference, action: "agreement.client_signed", entityType: "agreement_issue", entityId: pre.id, details: { recordSha, documentSha256: pre.documentSha256 } });
    return { recordSha };
  });
}

export async function countersign(adminId: string, adminName: string, issueId: string) {
  await tx(async (c) => {
    const issue = await q1<{ status: string; document_sha256: string }>("select status, document_sha256 from agreement_issues where id = $1 for update", [issueId], c);
    if (!issue || issue.status !== "client_signed") throw new HttpError(409, "The client must sign first");
    const record = { issueId, party: "venturecape", typedName: adminName, adminId, authenticationMethod: "admin_mfa_session", documentSha256: issue.document_sha256 };
    await q(
      `insert into signatures (issue_id, party, typed_name, admin_id, authentication_method, document_sha256, acknowledgments, signing_intent, record_sha256)
       values ($1,'venturecape',$2,$3,'admin_mfa_session',$4,'{}'::jsonb,'Countersigned on behalf of One United Enterprise LLC (VentureCape)',$5)`,
      [issueId, adminName, adminId, issue.document_sha256, sha256(canonicalJson(record))], c,
    );
    await q("update agreement_issues set status = 'countersigned' where id = $1", [issueId], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "agreement.countersigned", entityType: "agreement_issue", entityId: issueId });
    await createExecutedSnapshot(c, issueId);
  });
}

/** Activation requires both signatures and confirmed corporate approvals (also enforced by DB trigger). */
export async function activate(adminId: string, issueId: string, corporateApprovalsNote: string) {
  await tx(async (c) => {
    await q("update agreement_issues set corporate_approvals_confirmed = true, corporate_approvals_note = $2 where id = $1 and status = 'countersigned'", [issueId, corporateApprovalsNote], c);
    const r = await q1<{ application_id: string }>("update agreement_issues set status = 'active' where id = $1 and status = 'countersigned' returning application_id", [issueId], c);
    if (!r) throw new HttpError(409, "Only countersigned agreements can be activated");
    await q("update applications set status = 'active' where id = $1", [r.application_id], c);
    await q("insert into analytics_events (event, path) values ('engagement_approved', '/admin')", [], c);
    await audit(c, { actorType: "admin", actorId: adminId, action: "agreement.activated", entityType: "agreement_issue", entityId: issueId });
  });
}

// ---- Tamper-evident PDF -----------------------------------------------
function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      if ((line + " " + word).trim().length > max) { out.push(line); line = word; } else line = (line + " " + word).trim();
    }
    out.push(line);
  }
  return out;
}
const pdfSafe = (s: string) => s.normalize("NFKD").replace(/[^\x20-\x7E\n]/g, (ch) => ({ "—": "-", "–": "-", "’": "'", "“": '"', "”": '"', "×": "x", "≈": "~" } as Record<string, string>)[ch] ?? "");

export async function buildExecutedPdf(documentMd: string, documentSha: string, signatures: { party: string; typed_name: string; signed_at: Date; record_sha256: string; authentication_method: string }[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("VentureCape executed agreement");
  pdf.setSubject(`Document SHA-256 ${documentSha}`);
  pdf.setProducer("VentureCape");
  pdf.setCreationDate(new Date(0)); // deterministic output for re-verification
  pdf.setModificationDate(new Date(0));
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const lines = wrap(pdfSafe(documentMd.replace(/[#*|>`]/g, "")), 95);
  const footer = `Document SHA-256: ${documentSha}`;
  let page = pdf.addPage([612, 792]); let y = 760;
  const newPage = () => { page.drawText(footer, { x: 40, y: 20, size: 7, font, color: rgb(0.4, 0.4, 0.4) }); page = pdf.addPage([612, 792]); y = 760; };
  for (const l of lines) { if (y < 50) newPage(); page.drawText(l, { x: 40, y, size: 9, font }); y -= 12; }
  newPage();
  page.drawText("Execution record", { x: 40, y, size: 14, font: bold }); y -= 24;
  for (const s of signatures) {
    for (const l of [`Party: ${s.party}`, `Name: ${pdfSafe(s.typed_name)}`, `Signed (UTC): ${new Date(s.signed_at).toISOString()}`, `Authentication: ${s.authentication_method}`, `Signature record SHA-256: ${s.record_sha256}`, ""]) {
      page.drawText(l, { x: 40, y, size: 10, font }); y -= 14;
    }
  }
  page.drawText("Verify: recompute SHA-256 of the issued document and compare with the value above and with the stored record.", { x: 40, y: y - 10, size: 8, font });
  page.drawText(footer, { x: 40, y: 20, size: 7, font, color: rgb(0.4, 0.4, 0.4) });
  return pdf.save({ useObjectStreams: false });
}

async function createExecutedSnapshot(c: Db, issueId: string) {
  const issue = await q1<{ document_md: string; document_sha256: string }>("select document_md, document_sha256 from agreement_issues where id = $1", [issueId], c);
  const sigs = await q<{ party: string; typed_name: string; signed_at: Date; record_sha256: string; authentication_method: string }>(
    "select party, typed_name, signed_at, record_sha256, authentication_method from signatures where issue_id = $1 order by signed_at", [issueId], c,
  );
  const pdf = Buffer.from(await buildExecutedPdf(issue!.document_md, issue!.document_sha256, sigs));
  await q(
    "insert into executed_snapshots (issue_id, document_sha256, signatures, pdf, pdf_sha256) values ($1,$2,$3,$4,$5)",
    [issueId, issue!.document_sha256, JSON.stringify(sigs), pdf, sha256(pdf)], c,
  );
}
