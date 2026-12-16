import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { hasPermission } from "@/lib/server/permissions";
import { q, q1 } from "@/lib/server/db";
import { decrypt } from "@/lib/server/crypto";
import { MANUAL_TRANSITIONS } from "@/lib/server/admin-ops";
import { getService, isRegulated } from "@/lib/content/services";
import { getCountry } from "@/lib/countries";
import { formatRate } from "@/lib/server/compensation-core";
import type { CompensationResult } from "@/lib/server/compensation-core";
import type { AiRecommendation } from "@/lib/server/ai";
import { Badge, Dl, Flash, Panel, Table, fmtDate } from "@/components/admin/ui";
import * as A from "../../../actions";

export const metadata = { title: "Application" };

export default async function ApplicationDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requireAdmin("applications.read");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const sp = await searchParams;
  const app = await q1<Record<string, string & Date & string[] & boolean>>("select * from applications where id = $1", [id]);
  if (!app) notFound();
  const [fin, comp, idents, quotes, ai, authorities, issues] = await Promise.all([
    q1<{ id: string; currency: string; gross_annual_revenue: string; annual_net_profit: string; amount_sought: string; revenue_usd: string; net_profit_usd: string; amount_usd: string; profit_verified: boolean; profit_verified_at: Date | null }>(
      "select * from financial_inputs where application_id = $1 order by created_at desc limit 1", [id]),
    q<{ id: string; flags: string[]; regulated: boolean; outcome: string; conditions: string | null; assessed_at: Date | null }>("select * from compliance_assessments where application_id = $1 order by created_at desc", [id]),
    q<{ id: string; method: string; status: string; id_last4_enc: string | null; authority_verified: boolean; verified_at: Date | null; notes: string | null }>("select * from identities where application_id = $1 order by created_at desc", [id]),
    q<{ id: string; formula_version: string; formula_provisional: boolean; output: CompensationResult; approved_at: Date | null; created_at: Date }>(
      "select id, formula_version, formula_provisional, output, approved_at, created_at from compensation_results where application_id = $1 and context = 'admin_quote' order by created_at desc", [id]),
    q<{ id: string; model: string; prompt_version: string; output: AiRecommendation; legal_verification: string; created_at: Date }>("select * from ai_recommendations where application_id = $1 order by created_at desc", [id]),
    q<{ id: string; ai_recommendation_id: string; kind: string; citation: string; jurisdiction: string; url: string | null; verification_status: string }>(
      "select l.* from legal_authorities l join ai_recommendations r on r.id = l.ai_recommendation_id where r.application_id = $1 order by l.created_at", [id]),
    q<{ id: string; status: string; document_sha256: string; created_at: Date }>("select id, status, document_sha256, created_at from agreement_issues where application_id = $1 order by created_at desc", [id]),
  ]);
  const svc = app.service_slug ? getService(app.service_slug) : undefined;
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(s.roles, p);
  const transitions = MANUAL_TRANSITIONS[app.status] ?? [];
  const approvedQuote = quotes.find((x) => x.approved_at);

  return (
    <>
      <p className="text-sm"><Link className="text-gold-light" href="/admin/applications">← Applications</Link></p>
      <h1 className="mb-2 mt-2 font-display text-3xl text-white">{app.company_name}</h1>
      <p className="mb-6 text-muted">{app.reference} · <Badge>{app.status}</Badge> {svc && isRegulated(svc) && <Badge tone="warn">regulated service</Badge>}</p>
      <Flash ok={sp.ok} error={sp.error} />

      <Panel title="Applicant">
        <Dl rows={[
          ["Signer", `${app.legal_name} — ${app.capacity_authority}`],
          ["Email / phone", `${app.email} / ${app.phone}`],
          ["Registration", `${app.registration_number ?? "—"} (${app.registration_jurisdiction})`],
          ["Operating country", `${getCountry(app.operating_country)?.name ?? app.operating_country} (entrance selection: ${app.selected_country})`],
          ["Transaction jurisdictions", (app.transaction_jurisdictions as unknown as string[]).join(", ") || "—"],
          ["Address", [app.address_line1, app.address_line2, app.city, app.region, app.postal_code].filter(Boolean).join(", ")],
          ["Industry / sector", `${app.industry}${app.sector ? " / " + app.sector : ""}`],
          ["Service", svc ? svc.name : "—"],
          ["Priority requested", app.priority_requested ? "Yes" : "No"],
          ["Opportunity", <span key="o" className="whitespace-pre-wrap">{app.opportunity_description}</span>],
          ["Desired relationships", <span key="d" className="whitespace-pre-wrap">{app.desired_relationships}</span>],
          ["Received", fmtDate(app.created_at)],
        ]} />
      </Panel>

      {can("applications.write") && transitions.length > 0 && (
        <Panel title="Status">
          <form action={A.setStatusAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={id} />
            <div><label className="field-label" htmlFor="st">Move to</label>
              <select id="st" name="status" className="field-input">{transitions.map((t) => <option key={t}>{t}</option>)}</select></div>
            <div className="grow"><label className="field-label" htmlFor="note">Note (audited)</label><input id="note" name="note" className="field-input" /></div>
            <button className="btn-gold">Update</button>
          </form>
        </Panel>
      )}

      <Panel title="Financials">
        {fin ? (
          <>
            <Dl rows={[
              ["Currency", fin.currency],
              ["Gross annual revenue", `${fin.gross_annual_revenue} ${fin.currency} (USD ${fin.revenue_usd})`],
              ["Annual net profit", `${fin.annual_net_profit} ${fin.currency} (USD ${fin.net_profit_usd})`],
              ["Amount sought", `${fin.amount_sought} ${fin.currency} (USD ${fin.amount_usd})`],
              ["Profit verified", fin.profit_verified ? <Badge key="v" tone="good">verified {fmtDate(fin.profit_verified_at)}</Badge> : <Badge key="v" tone="warn">not verified</Badge>],
            ]} />
            {can("applications.write") && (
              <form action={A.verifyProfitAction} className="mt-4 flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={id} /><input type="hidden" name="financialInputId" value={fin.id} />
                <input type="hidden" name="verified" value={fin.profit_verified ? "false" : "true"} />
                <div className="grow"><label className="field-label" htmlFor="ev">Evidence reviewed (e.g. audited statements FY2025)</label><input id="ev" name="evidence" required minLength={10} className="field-input" /></div>
                <button className="btn-outline">{fin.profit_verified ? "Withdraw verification" : "Mark net profit verified"}</button>
              </form>
            )}
          </>
        ) : <p className="text-muted">No financial inputs.</p>}
      </Panel>

      <Panel title="Identity & authority">
        <ul className="mb-4 space-y-1 text-sm">
          {idents.map((i) => <li key={i.id}><Badge tone={i.status === "verified" ? "good" : "warn"}>{i.status}</Badge> {i.method} · authority {i.authority_verified ? "verified" : "not verified"} · ID ••••{i.id_last4_enc ? decrypt(i.id_last4_enc) : "—"} · {fmtDate(i.verified_at)} {i.notes && `· ${i.notes}`}</li>)}
          {!idents.length && <li className="text-muted">No identity records.</li>}
        </ul>
        {can("compliance.write") && (
          <form action={A.identityAction} className="grid gap-3 sm:grid-cols-5">
            <input type="hidden" name="id" value={id} />
            <select name="method" aria-label="Method" className="field-input"><option>document_review</option><option>video_call</option><option>third_party</option><option>email_otp</option></select>
            <select name="status" aria-label="Status" className="field-input"><option>verified</option><option>pending</option><option>failed</option></select>
            <input name="last4" aria-label="Last 4 of ID" maxLength={4} placeholder="Last 4 only" className="field-input" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="authority" /> Signing authority verified</label>
            <input name="notes" aria-label="Notes" placeholder="Notes" className="field-input" />
            <button className="btn-outline sm:col-span-5 sm:justify-self-start">Record</button>
          </form>
        )}
      </Panel>

      <Panel title="Compliance">
        <ul className="mb-4 space-y-1 text-sm">
          {comp.map((c) => <li key={c.id}><Badge tone={c.outcome.startsWith("cleared") ? "good" : c.outcome === "blocked" ? "bad" : "warn"}>{c.outcome}</Badge> flags: {c.flags.join(", ") || "none"} · {fmtDate(c.assessed_at)} {c.conditions && `· ${c.conditions}`}</li>)}
        </ul>
        {can("compliance.write") && (
          <form action={A.complianceAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={id} />
            <select name="outcome" aria-label="Outcome" className="field-input !w-auto"><option>cleared</option><option>cleared_with_conditions</option><option>blocked</option><option>pending</option></select>
            <input name="conditions" aria-label="Conditions" placeholder="Conditions / rationale" className="field-input grow !w-auto" />
            <button className="btn-outline">Record assessment</button>
          </form>
        )}
      </Panel>

      <Panel title="Compensation quotes" actions={can("applications.write") && <form action={A.quoteAction}><input type="hidden" name="id" value={id} /><button className="btn-outline">Prepare quote</button></form>}>
        <p className="mb-3 text-xs text-muted">Recalculated server-side from stored USD figures, admin-verified profit status and the approved formula. AI cannot approve, sign or alter compensation.</p>
        <Table head={["Created", "Formula", "Score", "Equity", "Upfront", "Backend", "Revenue / Profit", "Status", ""]}>
          {quotes.map((x) => (
            <tr key={x.id}>
              <td className="py-2 pr-4">{fmtDate(x.created_at)}</td>
              <td className="pr-4">{x.formula_version}{x.formula_provisional && <> <Badge tone="warn">provisional</Badge></>}</td>
              <td className="pr-4">{x.output.score}</td><td className="pr-4">{formatRate(x.output.equity)}</td><td className="pr-4">{formatRate(x.output.upfront)}</td>
              <td className="pr-4">{formatRate(x.output.backend)}{x.output.reducedFloorApplied && " (reduced floor)"}</td>
              <td className="pr-4">{formatRate(x.output.revenueShare)} / {formatRate(x.output.profitShare)}</td>
              <td className="pr-4">{x.approved_at ? <Badge tone="good">approved</Badge> : <Badge>draft</Badge>}</td>
              <td>{!x.approved_at && can("formula.approve") && !x.formula_provisional && (
                <form action={A.approveQuoteAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="resultId" value={x.id} /><button className="btn-gold !px-3 !py-1">Approve</button></form>)}</td>
            </tr>
          ))}
        </Table>
      </Panel>

      <Panel title="AI analysis (advisory, unverified)" actions={can("ai.run") && <form action={A.aiAction}><input type="hidden" name="id" value={id} /><button className="btn-outline">Run analysis</button></form>}>
        {ai.map((r) => (
          <div key={r.id} className="mb-6 border-b border-white/10 pb-4 text-sm">
            <p className="text-muted">{fmtDate(r.created_at)} · {r.model} · {r.prompt_version} · legal: <Badge tone={r.legal_verification === "verified" ? "good" : "warn"}>{r.legal_verification}</Badge> · confidence {r.output.confidence}</p>
            <p className="mt-2">{r.output.summary}</p>
            <h3 className="mt-3 font-semibold text-white">Role</h3>
            <p><strong>{r.output.recommendedRole.title}</strong> — {r.output.recommendedRole.rationale}</p>
            <p className="text-muted">Duties: {r.output.recommendedRole.duties.join("; ")} · Approvals: {r.output.recommendedRole.requiredApprovals.join("; ")}</p>
            <p className="text-muted">Alternative: {r.output.alternativeRole.title} — {r.output.alternativeRole.rationale}</p>
            <h3 className="mt-3 font-semibold text-white">Jurisdiction & dispute options (for negotiation, not automatic)</h3>
            <p>{r.output.jurisdiction.analysis}</p>
            <p className="text-muted">Governing law options: {r.output.jurisdiction.governingLawOptions.join("; ")} · Seat {r.output.jurisdiction.arbitrationSeat} · {r.output.jurisdiction.arbitrationInstitution} / {r.output.jurisdiction.arbitrationRules} · {r.output.jurisdiction.arbitrationLanguage}</p>
            <p className="text-muted">Enforceability: {r.output.jurisdiction.enforceabilityNotes}</p>
            <h3 className="mt-3 font-semibold text-white">Instruments, assets, incentives</h3>
            <ul className="list-disc pl-5">
              {r.output.equityInstruments.map((x, i) => <li key={`e${i}`}>{x.instrument}: {x.notes}</li>)}
              {r.output.coveredAssets.map((x, i) => <li key={`a${i}`}>{x.asset} ({x.basis}) — approvals: {x.approvalsNeeded}</li>)}
              {r.output.growthIncentives.map((x, i) => <li key={`g${i}`}>Milestone: {x.milestone} — {x.measurement}</li>)}
            </ul>
            <p className="mt-2 text-muted">Licensing: {r.output.licensingConsiderations.join("; ") || "—"} · Risks: {r.output.risks.join("; ") || "—"} · Supporting documents: {r.output.supportingDocuments.join("; ") || "—"}</p>
            <h3 className="mt-3 font-semibold text-white">Structures</h3>
            <ul className="list-disc pl-5">{r.output.suggestedStructures.map((x, i) => <li key={i}><strong>{x.name}</strong>: {x.description} <em>Risks:</em> {x.risks.join("; ")}</li>)}</ul>
            <h3 className="mt-3 font-semibold text-white">Compliance considerations</h3>
            <ul className="list-disc pl-5">{r.output.complianceConsiderations.map((x, i) => <li key={i}>{x.jurisdiction} — {x.topic}: {x.concern}{x.requiresLicensedProfessional && " (licensed professional required)"}</li>)}</ul>
            <h3 className="mt-3 font-semibold text-white">Open questions</h3>
            <ul className="list-disc pl-5">{r.output.openQuestions.map((x, i) => <li key={i}>{x}</li>)}</ul>
            <h3 className="mt-3 font-semibold text-white">Cited authorities — must be verified by a person</h3>
            <ul className="space-y-2">
              {authorities.filter((a) => a.ai_recommendation_id === r.id).map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2">
                  <Badge tone={a.verification_status === "verified" ? "good" : a.verification_status === "rejected" ? "bad" : "warn"}>{a.verification_status}</Badge>
                  <span>{a.kind}: {a.citation} ({a.jurisdiction})</span>
                  {can("legal.verify") && a.verification_status === "unverified" && (
                    <form action={A.verifyAuthorityAction} className="flex gap-2">
                      <input type="hidden" name="id" value={id} /><input type="hidden" name="authorityId" value={a.id} />
                      <input name="url" defaultValue={a.url ?? ""} placeholder="https:// source checked" aria-label="Source URL" className="field-input !w-64 !py-1" />
                      <button name="status" value="verified" className="btn-outline !px-2 !py-1">Verified</button>
                      <button name="status" value="rejected" className="btn-outline !px-2 !py-1">Reject</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!ai.length && <p className="text-muted">No analyses yet.</p>}
      </Panel>

      <Panel title="Agreement packages">
        <ul className="mb-4 space-y-1 text-sm">{issues.map((i) => <li key={i.id}><Badge>{i.status}</Badge> {fmtDate(i.created_at)} · sha256 {i.document_sha256.slice(0, 16)}… · <Link className="text-gold-light underline" href="/admin/agreements">manage</Link></li>)}</ul>
        {can("agreements.draft") && app.status === "approved_for_terms" && approvedQuote ? (
          <form action={A.draftIssueAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={id} /><input type="hidden" name="resultId" value={approvedQuote.id} />
            <p className="text-xs text-muted sm:col-span-2">Uses the approved quote of {fmtDate(approvedQuote.approved_at)} and the latest legally approved master terms. Governing law and arbitration are chosen here explicitly — never from the client&apos;s country.</p>
            <select name="module" aria-label="Module" className="field-input"><option value="domestic">Domestic module</option><option value="international">International module</option></select>
            <input name="roleTitle" required placeholder="Appointed role title" aria-label="Role title" className="field-input" />
            <textarea name="roleDuties" required placeholder="Genuine operating duties" aria-label="Role duties" className="field-input sm:col-span-2" />
            <input name="roleApprovals" required placeholder="Required approvals (e.g. board resolution)" aria-label="Approvals" className="field-input" />
            <input name="serviceTerm" required placeholder="Service term / sunset" aria-label="Service term" className="field-input" />
            <input name="governingLaw" required placeholder="Governing law" aria-label="Governing law" className="field-input" />
            <input name="arbitrationSeat" required placeholder="Arbitration seat" aria-label="Seat" className="field-input" />
            <input name="arbitrationInstitution" required placeholder="Institution" aria-label="Institution" className="field-input" />
            <input name="arbitrationRules" required placeholder="Rules" aria-label="Rules" className="field-input" />
            <input name="arbitrationLanguage" required defaultValue="English" aria-label="Language" className="field-input" />
            <input name="coveredSector" required placeholder="Covered sector" aria-label="Covered sector" className="field-input" />
            <textarea name="coveredAssets" required placeholder="Covered assets (one per line, with owner and approval status)" aria-label="Covered assets" className="field-input sm:col-span-2" />
            <input name="antiCircumventionPeriod" required placeholder="Anti-circumvention period" aria-label="Anti-circumvention period" className="field-input" />
            <input name="liabilityCap" required placeholder="Liability cap" aria-label="Liability cap" className="field-input" />
            <select name="reportingFrequency" aria-label="Reporting" className="field-input"><option>quarterly</option><option>monthly</option><option>annually</option></select>
            <input name="paymentTermsDays" type="number" min={1} max={120} defaultValue={30} aria-label="Payment days" className="field-input" />
            <textarea name="growthMilestones" placeholder="Operational growth milestones (optional)" aria-label="Milestones" className="field-input sm:col-span-2" />
            <button className="btn-gold sm:justify-self-start">Draft agreement package</button>
          </form>
        ) : <p className="text-sm text-muted">Drafting requires status approved_for_terms and an owner-approved quote.</p>}
      </Panel>
    </>
  );
}
