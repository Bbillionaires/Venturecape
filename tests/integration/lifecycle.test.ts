import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { hasDb } from "./env";
import { q, q1, pool } from "@/lib/server/db";
import { createApplication } from "@/lib/server/submissions";
import { createAdmin } from "@/lib/server/admin-users";
import * as ops from "@/lib/server/admin-ops";
import * as ag from "@/lib/server/agreements";
import { verifyAuditChain } from "@/lib/server/audit";
import { verifyAuthority } from "@/lib/server/ai";
import { sha256 } from "@/lib/server/crypto";
import type { ScheduleInput } from "@/lib/server/schedules";

const schedule: ScheduleInput = {
  module: "international", roleTitle: "Chief Growth Officer", roleDuties: "Lead commercial strategy and partner development as an operating executive.",
  roleApprovals: "Board resolution", serviceTerm: "36 months", governingLaw: "Laws of the State of Delaware", arbitrationSeat: "London",
  arbitrationInstitution: "LCIA", arbitrationRules: "LCIA Rules", arbitrationLanguage: "English", coveredSector: "Consumer goods",
  coveredAssets: "Distribution relationships introduced by VentureCape; brand licence (subject to owner approval).",
  antiCircumventionPeriod: "36 months", liabilityCap: "Fees paid in prior 12 months", reportingFrequency: "quarterly", paymentTermsDays: 30, growthMilestones: "",
};

function applicationInput(over: Record<string, unknown> = {}) {
  return {
    selectedCountry: "NG", legalName: "Ada Obi", companyName: "Obi Foods Ltd", registrationJurisdiction: "Nigeria", operatingCountry: "NG",
    transactionJurisdictions: ["Nigeria", "Ghana"], addressLine1: "1 Marina Road", city: "Lagos", email: "ada@example.com", phone: "+234 800 000 0000",
    capacityAuthority: "Managing Director", industry: "Food", serviceSlug: "market-expansion-strategy",
    grossAnnualRevenue: "90000", annualNetProfit: "20000", amountSought: "300000", currency: "USD",
    opportunityDescription: "Expansion of packaged food distribution across West Africa with new retail partners and logistics.",
    desiredRelationships: "Distributors and retail chains", priority: false, consentPrivacy: true as const, consentContact: true, ...over,
  };
}

describe.skipIf(!hasDb)("engagement lifecycle (database)", () => {
  let owner: string, legal: string, compliance: string, appId: string;
  beforeAll(async () => {
    owner = await createAdmin("owner@example.test", "Owner", "correct horse battery staple", ["owner"]);
    legal = await createAdmin("legal@example.test", "Counsel", "correct horse battery staple", ["legal"]);
    compliance = await createAdmin("cc@example.test", "Compliance", "correct horse battery staple", ["compliance"]);
  });
  afterAll(async () => { await pool().end(); });

  it("rejects opportunities below USD 250,000", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await expect(createApplication(applicationInput({ amountSought: "249999.99" }) as any, null)).rejects.toThrow(/250,000/);
  });

  it("blocks non-USD submissions when no FX provider is configured", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await expect(createApplication(applicationInput({ currency: "NGN" }) as any, null)).rejects.toThrow();
  });

  it("stores an application with financial inputs and an initial compliance assessment", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { reference } = await createApplication(applicationInput() as any, "iphash");
    expect(reference).toMatch(/^VC-\d{6}-[A-Z0-9]{6}$/);
    const row = await q1<{ id: string; status: string }>("select id, status from applications where reference = $1", [reference]);
    appId = row!.id;
    expect(row!.status).toBe("submitted");
    const fin = await q1<{ profit_verified: boolean }>("select profit_verified from financial_inputs where application_id = $1", [appId]);
    expect(fin!.profit_verified).toBe(false);
  });

  it("enforces status transitions in the database", async () => {
    await expect(q("update applications set status = 'active' where id = $1", [appId])).rejects.toThrow(/Illegal application status/);
    await expect(ops.setApplicationStatus(owner, appId, "approved_for_terms", "")).rejects.toThrow(/Cannot move/);
    await ops.setApplicationStatus(owner, appId, "under_review", "triage");
  });

  it("refuses to quote before compliance clearance", async () => {
    await expect(ops.createAdminQuote(owner, appId)).rejects.toThrow(/Compliance must clear/);
    await ops.recordCompliance(compliance, appId, "cleared", "Standard advisory engagement");
  });

  it("never approves a quote computed with the provisional formula", async () => {
    const id = await ops.createAdminQuote(owner, appId);
    const r = await q1<{ formula_provisional: boolean; output: { equity: string } }>("select formula_provisional, output from compensation_results where id = $1", [id]);
    expect(r!.formula_provisional).toBe(true);
    await expect(ops.approveQuote(owner, id)).rejects.toThrow(/provisional/);
  });

  it("owner approves a formula; approved formulas are immutable", async () => {
    await ops.createFormulaDraft(owner, "v1.0", "20", false, "Initial");
    const f = await q1<{ id: string }>("select id from formula_versions where version = 'v1.0'");
    await ops.approveFormula(owner, f!.id);
    await expect(q("update formula_versions set config = '{}'::jsonb where id = $1", [f!.id])).rejects.toThrow(/immutable/);
  });

  it("prepares and approves an exact quote; stored results cannot be altered", async () => {
    const id = await ops.createAdminQuote(owner, appId);
    await ops.approveQuote(owner, id);
    const r = await q1<{ output: Record<string, string> }>("select output from compensation_results where id = $1", [id]);
    // revenue 90,000 → 95; amount 300,000 → 90; score 93 → equity 46.85, upfront 47.55, backend 47.9
    expect(r!.output.score).toBe("93");
    expect(r!.output.equity).toBe("46.85");
    expect(r!.output.backend).toBe("47.9");
    expect(r!.output.revenueShare).toBe("11.975");
    expect(r!.output.profitShare).toBe("35.925");
    await expect(q("update compensation_results set output = '{}'::jsonb where id = $1", [id])).rejects.toThrow();
    await ops.setApplicationStatus(owner, appId, "approved_for_terms", "ok");
  });

  let issueId = "", token = "";
  it("requires legally reviewed and owner-approved master terms before drafting", async () => {
    const quote = await q1<{ id: string }>("select id from compensation_results where application_id = $1 and approved_at is not null", [appId]);
    const versionId = await ag.importMasterTermsVersion(owner);
    await expect(ag.createIssue(owner, appId, quote!.id, schedule)).rejects.toThrow(/No approved master terms/);
    await expect(ag.approveMasterVersion(owner, versionId!)).rejects.toThrow(/Legal review/);
    await ag.markLegalReviewed(legal, versionId!);
    await ag.approveMasterVersion(owner, versionId!);
    await expect(q("update agreement_versions set body_md = 'x' where id = $1", [versionId])).rejects.toThrow(/immutable/);
    issueId = await ag.createIssue(owner, appId, quote!.id, schedule);
    const issue = await q1<{ document_md: string; document_sha256: string }>("select document_md, document_sha256 from agreement_issues where id = $1", [issueId]);
    expect(sha256(issue!.document_md)).toBe(issue!.document_sha256);
    expect(issue!.document_md).toContain("46.85%");
    expect(issue!.document_md).toContain("11.975%");
    expect(issue!.document_md).toContain("Laws of the State of Delaware");
  });

  it("requires verified identity and authority before approval, then issues a hashed link", async () => {
    await expect(ag.approveIssue(owner, issueId)).rejects.toThrow(/verified identity/);
    await ops.recordIdentity(compliance, appId, "video_call", "verified", true, "1234", "Passport checked on call");
    // An AI recommendation citing an unverified authority blocks legal approval until a person verifies or rejects it.
    const rec = await q1<{ id: string }>("insert into ai_recommendations (application_id, model, prompt_version, output) values ($1,'test','t','{}') returning id", [appId]);
    const auth = await q1<{ id: string }>("insert into legal_authorities (ai_recommendation_id, kind, citation, jurisdiction) values ($1,'statute','Fictional Act s.1','XX') returning id", [rec!.id]);
    await expect(ag.approveIssue(owner, issueId)).rejects.toThrow(/unverified/);
    await expect(verifyAuthority(legal, auth!.id, "verified", null)).rejects.toThrow(/https source URL/);
    await verifyAuthority(legal, auth!.id, "rejected", null);
    await ag.approveIssue(owner, issueId);
    token = await ag.issueToClient(owner, issueId);
    const stored = await q1<{ access_token_hash: string }>("select access_token_hash from agreement_issues where id = $1", [issueId]);
    expect(stored!.access_token_hash).toBe(sha256(token));
    expect(stored!.access_token_hash).not.toContain(token);
    await expect(q("update agreement_issues set document_md = 'tampered' where id = $1", [issueId])).rejects.toThrow(/frozen/);
  });

  it("client signs with email OTP; wrong codes count, replays fail", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    await ag.sendSigningOtp(token);
    const code = /signing code is (\d{6})/.exec(String(spy.mock.calls.at(-1)?.[0]))![1];
    spy.mockRestore();
    const issue = await ag.getIssueByToken(token);
    const now = new Date().toISOString();
    const acks = Object.fromEntries(ag.ACKNOWLEDGMENTS.map((a) => [a.key, now])) as Record<ag.AckKey, string>;
    const input = { typedName: "Ada Obi", otp: code === "000000" ? "111111" : "000000", documentSha256: issue!.documentSha256, acknowledgments: acks, scrollCompletedAt: now, signingIntent: "I, Ada Obi, intend to sign." };
    await expect(ag.clientSign(token, input, "1.2.3.4", "test")).rejects.toThrow(/Incorrect/);
    const attempts = await q1<{ attempts: number }>("select attempts from signing_otps where issue_id = $1 order by created_at desc limit 1", [issueId]);
    expect(attempts!.attempts).toBe(1);
    const missing = { ...acks } as Partial<typeof acks>;
    delete missing.master_terms;
    await expect(ag.clientSign(token, { ...input, otp: code, acknowledgments: missing as typeof acks }, null, null)).rejects.toThrow(/Acknowledgment required/);
    await expect(ag.clientSign(token, { ...input, otp: code, documentSha256: "0".repeat(64) }, null, null)).rejects.toThrow(/changed/);
    const r = await ag.clientSign(token, { ...input, otp: code }, "1.2.3.4", "test");
    expect(r.recordSha).toMatch(/^[a-f0-9]{64}$/);
    await expect(ag.clientSign(token, { ...input, otp: code }, null, null)).rejects.toThrow();
    await expect(q("update signatures set typed_name = 'X' where issue_id = $1", [issueId])).rejects.toThrow();
  });

  it("cannot activate before countersignature; countersign creates an immutable executed PDF", async () => {
    await expect(ag.activate(owner, issueId, "Board resolution 2026-12")).rejects.toThrow(/countersigned/);
    await expect(q("update agreement_issues set status = 'active' where id = $1", [issueId])).rejects.toThrow(/Activation requires/);
    await ag.countersign(owner, "Owner", issueId);
    const snap = await q1<{ pdf: Buffer; pdf_sha256: string; document_sha256: string }>("select pdf, pdf_sha256, document_sha256 from executed_snapshots where issue_id = $1", [issueId]);
    expect(snap!.pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(sha256(snap!.pdf)).toBe(snap!.pdf_sha256);
    const parsed = await PDFDocument.load(snap!.pdf);
    expect(parsed.getSubject()).toContain(snap!.document_sha256);
    expect(parsed.getPageCount()).toBeGreaterThan(3);
    await expect(q("update executed_snapshots set pdf_sha256 = 'x' where issue_id = $1", [issueId])).rejects.toThrow();
    await ag.activate(owner, issueId, "Board resolution 2026-12 confirmed");
    const app = await q1<{ status: string }>("select status from applications where id = $1", [appId]);
    expect(app!.status).toBe("active");
  });

  it("introductions require prospect permission and a cleared proposal", async () => {
    const ref = (await q1<{ reference: string }>("select reference from applications where id = $1", [appId]))!.reference;
    await ops.addProspect(owner, "Buyer Co Contact", "Buyer Co", "GH", "none", "");
    const pr = await q1<{ id: string }>("select id from prospects where name = 'Buyer Co Contact'");
    await expect(ops.upsertIntroduction(owner, ref, pr!.id, null, "introduced")).rejects.toThrow(/permission/);
    await ops.setProspectPermission(owner, pr!.id, "direct_granted");
    await ops.recordProposal(owner, ref, new Date().toISOString(), "Proposal v1", "");
    const prop = await q1<{ id: string }>("select id from proposal_references where application_id = $1", [appId]);
    await expect(ops.upsertIntroduction(owner, ref, pr!.id, prop!.id, "introduced")).rejects.toThrow(/not cleared/);
    await expect(ops.setProposalStatus(owner, prop!.id, "cleared_to_share")).rejects.toThrow(/client must approve/);
    await ops.setProposalStatus(owner, prop!.id, "client_approved");
    await ops.setProposalStatus(compliance, prop!.id, "cleared_to_share");
    await ops.upsertIntroduction(owner, ref, pr!.id, prop!.id, "introduced");
    expect((await q1<{ status: string }>("select status from introductions where prospect_id = $1", [pr!.id]))!.status).toBe("introduced");
  });

  it("keeps an intact, append-only audit chain", async () => {
    const chain = await verifyAuditChain();
    expect(chain.ok).toBe(true);
    expect(chain.checked).toBeGreaterThan(15);
    await expect(q("update audit_events set action = 'x' where id = (select min(id) from audit_events)")).rejects.toThrow();
    await expect(q("delete from audit_events")).rejects.toThrow();
  });
});
