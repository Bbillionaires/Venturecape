"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { beginMfaEnrolment, getAdminSession, login, logout, requireAdmin, setSessionCookie, verifyMfa } from "@/lib/server/auth";
import { hashIp, randomToken } from "@/lib/server/crypto";
import { rateLimit } from "@/lib/server/rate-limit";
import { logError } from "@/lib/server/redact";
import { HttpError } from "@/lib/server/http";
import * as ops from "@/lib/server/admin-ops";
import { createInitialOwner, SetupError } from "@/lib/server/admin-users";
import * as agreements from "@/lib/server/agreements";
import { runAiRecommendation, verifyAuthority } from "@/lib/server/ai";
import { ScheduleInputSchema } from "@/lib/server/schedules";
import type { Permission } from "@/lib/server/permissions";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const uuid = z.string().uuid();

function msg(e: unknown): string {
  if (e instanceof HttpError) return e.message;
  if (e instanceof z.ZodError) return e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  if (e instanceof Error && /check_violation|insufficient_privilege|Illegal application status|requires|immutable|frozen/i.test(e.message)) return e.message;
  logError("admin.action", e);
  return "The action failed. See server logs.";
}

/** Runs an admin mutation behind a permission check, then redirects back with a status message. */
async function act(permission: Permission, back: string, fn: (adminId: string, name: string) => Promise<string | void>) {
  const s = await requireAdmin(permission); // redirects if not allowed (outside try so redirect propagates)
  let target = back;
  try {
    const ok = (await fn(s.adminId, s.displayName)) || "Saved";
    target = `${back}${back.includes("?") ? "&" : "?"}ok=${encodeURIComponent(ok)}`;
  } catch (e) {
    target = `${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg(e))}`;
  }
  redirect(target);
}

// ---- Authentication ------------------------------------------------------
export async function loginAction(fd: FormData) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || null;
  const rl = await rateLimit(`admin-login:${hashIp(ip) ?? "unknown"}`, 10, 900);
  if (!rl.ok) redirect("/admin/login?error=" + encodeURIComponent("Too many attempts. Try again later."));
  let token: string | null = null;
  try {
    token = await login(str(fd, "email"), String(fd.get("password") ?? ""), hashIp(ip), h.get("user-agent"));
  } catch (e) {
    if (!(e instanceof Error && e.message === "Invalid email or password")) logError("admin.login", e);
  }
  if (!token) redirect("/admin/login?error=" + encodeURIComponent("Invalid email or password"));
  await setSessionCookie(token);
  redirect("/admin/mfa");
}

export async function setupOwnerAction(fd: FormData) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || null;
  const back = (msg: string) => redirect("/admin/setup?error=" + encodeURIComponent(msg));
  const rl = await rateLimit(`admin-setup:${hashIp(ip) ?? "unknown"}`, 5, 3600);
  if (!rl.ok) back("Too many attempts. Try again later.");
  const password = String(fd.get("password") ?? "");
  if (password !== String(fd.get("confirm") ?? "")) back("Passwords do not match");
  let error: string | null = null;
  try {
    await createInitialOwner({ token: String(fd.get("token") ?? ""), email: str(fd, "email"), displayName: str(fd, "displayName"), password });
  } catch (e) {
    if (e instanceof SetupError) error = e.message;
    else { logError("admin.setup", e); error = "Setup failed. Please try again."; }
  }
  if (error) back(error);
  redirect("/admin/login?ok=" + encodeURIComponent("Owner account created. Sign in to set up two-step verification."));
}

export async function startMfaSetupAction() {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  if (s.mfaEnabled) redirect("/admin/mfa");
  await beginMfaEnrolment(s.adminId);
  redirect("/admin/mfa/setup?started=" + randomToken(4));
}

export async function verifyMfaAction(fd: FormData) {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  const rl = await rateLimit(`admin-mfa:${s.sessionId}`, 6, 900);
  const code = str(fd, "code").replace(/\s/g, "");
  const ok = rl.ok && /^\d{6}$/.test(code) && (await verifyMfa(s, code));
  if (!ok) redirect((s.mfaEnabled ? "/admin/mfa" : "/admin/mfa/setup") + "?error=" + encodeURIComponent(rl.ok ? "Incorrect code" : "Too many attempts"));
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

// ---- Applications --------------------------------------------------------
export async function setStatusAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("applications.write", `/admin/applications/${id}`, async (a) => {
    await ops.setApplicationStatus(a, id, z.enum(ops.APPLICATION_STATUSES).parse(str(fd, "status")), str(fd, "note"));
    return "Status updated";
  });
}

export async function verifyProfitAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("applications.write", `/admin/applications/${id}`, async (a) => {
    await ops.verifyProfit(a, uuid.parse(str(fd, "financialInputId")), str(fd, "verified") === "true", str(fd, "evidence"));
    return "Profit verification recorded";
  });
}

export async function complianceAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("compliance.write", `/admin/applications/${id}`, async (a) => {
    await ops.recordCompliance(a, id, z.enum(["pending", "cleared", "cleared_with_conditions", "blocked"]).parse(str(fd, "outcome")), str(fd, "conditions"));
    return "Compliance assessment recorded";
  });
}

export async function identityAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("compliance.write", `/admin/applications/${id}`, async (a) => {
    await ops.recordIdentity(a, id, z.enum(["email_otp", "document_review", "third_party", "video_call"]).parse(str(fd, "method")),
      z.enum(["pending", "verified", "failed"]).parse(str(fd, "status")), str(fd, "authority") === "on", str(fd, "last4"), str(fd, "notes"));
    return "Identity record saved";
  });
}

export async function quoteAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("applications.write", `/admin/applications/${id}`, async (a) => { await ops.createAdminQuote(a, id); return "Quote prepared"; });
}

export async function approveQuoteAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("formula.approve", `/admin/applications/${id}`, async (a) => { await ops.approveQuote(a, uuid.parse(str(fd, "resultId"))); return "Quote approved"; });
}

export async function aiAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("ai.run", `/admin/applications/${id}`, async (a) => { await runAiRecommendation(a, id); return "AI analysis stored (unverified)"; });
}

export async function verifyAuthorityAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("legal.verify", `/admin/applications/${id}`, async (a) => {
    await verifyAuthority(a, uuid.parse(str(fd, "authorityId")), z.enum(["verified", "rejected"]).parse(str(fd, "status")), str(fd, "url") || null);
    return "Authority updated";
  });
}

// ---- Agreements ----------------------------------------------------------
export async function draftIssueAction(fd: FormData) {
  const id = uuid.parse(str(fd, "id"));
  await act("agreements.draft", `/admin/applications/${id}`, async (a) => {
    const input = ScheduleInputSchema.parse(Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)])));
    await agreements.createIssue(a, id, uuid.parse(str(fd, "resultId")), input);
    return "Agreement package drafted";
  });
}

export async function approveIssueAction(fd: FormData) {
  const back = `/admin/agreements`;
  await act("agreements.approve", back, async (a) => { await agreements.approveIssue(a, uuid.parse(str(fd, "issueId"))); return "Agreement approved for issue"; });
}

export async function sendIssueAction(fd: FormData) {
  const s = await requireAdmin("agreements.approve");
  const issueId = uuid.parse(str(fd, "issueId"));
  let target: string;
  try {
    const token = await agreements.issueToClient(s.adminId, issueId);
    // The raw link is shown once to the owner; only its hash is stored.
    target = `/admin/agreements?ok=${encodeURIComponent("Issued")}&link=${encodeURIComponent(token)}`;
  } catch (e) {
    target = `/admin/agreements?error=${encodeURIComponent(msg(e))}`;
  }
  redirect(target);
}

export async function countersignAction(fd: FormData) {
  await act("agreements.countersign", "/admin/agreements", async (a, name) => {
    if (str(fd, "confirm") !== "on") throw new HttpError(422, "Confirm you have authority to countersign");
    await agreements.countersign(a, name, uuid.parse(str(fd, "issueId")));
    return "Countersigned; executed snapshot created";
  });
}

export async function activateAction(fd: FormData) {
  await act("agreements.countersign", "/admin/agreements", async (a) => {
    const note = str(fd, "note");
    if (note.length < 10) throw new HttpError(422, "Record which corporate approvals were confirmed");
    await agreements.activate(a, uuid.parse(str(fd, "issueId")), note);
    return "Engagement activated";
  });
}

export async function importMasterAction() {
  await act("agreements.draft", "/admin/agreements", async (a) => {
    const id = await agreements.importMasterTermsVersion(a);
    return id ? "Master terms version imported" : "That version is already imported";
  });
}

export async function legalReviewAction(fd: FormData) {
  await act("legal.verify", "/admin/agreements", async (a) => { await agreements.markLegalReviewed(a, uuid.parse(str(fd, "versionId"))); return "Legal review recorded"; });
}

export async function approveMasterAction(fd: FormData) {
  await act("agreements.approve", "/admin/agreements", async (a) => { await agreements.approveMasterVersion(a, uuid.parse(str(fd, "versionId"))); return "Master terms approved"; });
}

// ---- Network & formulas --------------------------------------------------
export async function networkStatusAction(fd: FormData) {
  await act("network.write", "/admin/network", async (a) => { await ops.setNetworkStatus(a, uuid.parse(str(fd, "id")), str(fd, "status")); return "Updated"; });
}

export async function formulaDraftAction(fd: FormData) {
  await act("formula.approve", "/admin/formulas", async (a) => {
    await ops.createFormulaDraft(a, str(fd, "version"), z.enum(["20", "5"]).parse(str(fd, "standardFloor") || "20"), str(fd, "reducedFloorApproved") === "on", str(fd, "notes"));
    return "Draft created";
  });
}

export async function formulaApproveAction(fd: FormData) {
  await act("formula.approve", "/admin/formulas", async (a) => {
    if (str(fd, "confirm") !== "on") throw new HttpError(422, "Confirm the approval");
    await ops.approveFormula(a, uuid.parse(str(fd, "id")));
    return "Formula approved";
  });
}

// ---- CMS -----------------------------------------------------------------
function revalidateContent(kind: string, slug: string) {
  revalidatePath(kind === "service" ? `/services/${slug}` : `/services/category/${slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/services");
}

export async function importContentAction() {
  await act("content.edit", "/admin/content", async (a) => {
    const r = await ops.importContentFromFiles(a);
    return `Imported: ${r.created} new, ${r.revised} revised`;
  });
}

export async function saveRevisionAction(fd: FormData) {
  const id = uuid.parse(str(fd, "pageId"));
  await act("content.edit", `/admin/content/${id}`, async (a) => {
    await ops.saveRevision(a, id, String(fd.get("frontmatter") ?? ""), String(fd.get("body") ?? ""));
    return "New revision saved; approvals reset";
  });
}

export async function approveContentAction(fd: FormData) {
  const id = uuid.parse(str(fd, "pageId"));
  const kind = z.enum(["founder", "editorial", "compliance"]).parse(str(fd, "kind"));
  await act(`content.approve.${kind}` as Permission, `/admin/content/${id}`, async (a) => { await ops.approveContent(a, id, kind); return `${kind} approval recorded`; });
}

export async function publishContentAction(fd: FormData) {
  const id = uuid.parse(str(fd, "pageId"));
  await act("content.publish", `/admin/content/${id}`, async (a) => {
    const r = await ops.publishContent(a, id, str(fd, "scheduleAt") || null);
    revalidateContent(r.kind, r.slug);
    return str(fd, "scheduleAt") ? "Scheduled" : "Published";
  });
}

export async function archiveContentAction(fd: FormData) {
  const id = uuid.parse(str(fd, "pageId"));
  await act("content.publish", `/admin/content/${id}`, async (a) => { await ops.unpublishContent(a, id); return "Archived"; });
}

// ---- Relationships -------------------------------------------------------
export async function recordProposalAction(fd: FormData) {
  await act("applications.write", "/admin/relationships", async (a) => {
    await ops.recordProposal(a, str(fd, "reference"), str(fd, "receivedAt") || new Date().toISOString(), str(fd, "subject"), str(fd, "sha256").toLowerCase());
    return "Proposal version recorded";
  });
}

export async function proposalStatusAction(fd: FormData) {
  const status = z.enum(["client_approved", "cleared_to_share", "withdrawn"]).parse(str(fd, "status"));
  await act(status === "cleared_to_share" ? "compliance.write" : "applications.write", "/admin/relationships", async (a) => {
    await ops.setProposalStatus(a, uuid.parse(str(fd, "id")), status);
    return "Proposal updated";
  });
}

export async function addProspectAction(fd: FormData) {
  await act("network.write", "/admin/relationships", async (a) => {
    await ops.addProspect(a, z.string().trim().min(2).max(160).parse(str(fd, "name")), str(fd, "organization"), str(fd, "country").toUpperCase().slice(0, 2), str(fd, "permission"), str(fd, "notes"));
    return "Prospect added";
  });
}

export async function prospectPermissionAction(fd: FormData) {
  await act("network.write", "/admin/relationships", async (a) => { await ops.setProspectPermission(a, uuid.parse(str(fd, "id")), str(fd, "permission")); return "Permission updated"; });
}

export async function introductionAction(fd: FormData) {
  await act("network.write", "/admin/relationships", async (a) => {
    const proposal = str(fd, "proposalId");
    await ops.upsertIntroduction(a, str(fd, "reference"), uuid.parse(str(fd, "prospectId")), proposal ? uuid.parse(proposal) : null, str(fd, "status"));
    return "Introduction recorded";
  });
}

export async function introductionStatusAction(fd: FormData) {
  await act("network.write", "/admin/relationships", async (a) => { await ops.setIntroductionStatus(a, uuid.parse(str(fd, "id")), str(fd, "status")); return "Introduction updated"; });
}
