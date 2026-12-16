import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { q, q1, tx } from "./db";
import { decrypt, encrypt, hashPassword, newTotpSecret, randomToken, sha256, verifyPassword, verifyTotp } from "./crypto";
import { env } from "./env";
import { audit } from "./audit";
import { hasPermission, type AdminRole, type Permission } from "./permissions";

export const SESSION_COOKIE = "vc_admin";
const SESSION_HOURS = 8;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export interface AdminSession {
  sessionId: string;
  adminId: string;
  email: string;
  displayName: string;
  roles: AdminRole[];
  mfaEnabled: boolean;
  mfaPassed: boolean;
}

export async function createAdmin(email: string, displayName: string, password: string, roles: AdminRole[]) {
  if (password.length < 14) throw new Error("Admin passwords must be at least 14 characters");
  return tx(async (c) => {
    const row = await q1<{ id: string }>(
      "insert into admin_users (email, display_name, password_hash) values ($1,$2,$3) returning id",
      [email.toLowerCase(), displayName, hashPassword(password)],
      c,
    );
    for (const r of roles) await q("insert into admin_role_grants (admin_id, role) values ($1,$2)", [row!.id, r], c);
    await audit(c, { actorType: "system", action: "admin.created", entityType: "admin_user", entityId: row!.id, details: { roles } });
    return row!.id;
  });
}

/** Returns a raw session token on success. Generic failure message prevents account enumeration. */
export async function login(email: string, password: string, ipHash: string | null, userAgent: string | null): Promise<string> {
  const user = await q1<{ id: string; password_hash: string; disabled: boolean; failed_logins: number; locked_until: Date | null; mfa_enabled: boolean }>(
    "select id, password_hash, disabled, failed_logins, locked_until, mfa_enabled from admin_users where email = $1",
    [email.toLowerCase()],
  );
  const fail = new Error("Invalid email or password");
  if (!user) {
    hashPassword(password); // equalise timing
    throw fail;
  }
  if (user.disabled || (user.locked_until && new Date(user.locked_until) > new Date())) throw fail;
  if (!verifyPassword(password, user.password_hash)) {
    await tx(async (c) => {
      await q(
        `update admin_users set failed_logins = failed_logins + 1,
           locked_until = case when failed_logins + 1 >= $2 then now() + ($3 || ' minutes')::interval else locked_until end
         where id = $1`,
        [user.id, MAX_FAILED, String(LOCK_MINUTES)],
        c,
      );
      await audit(c, { actorType: "public", action: "admin.login_failed", entityType: "admin_user", entityId: user.id });
    });
    throw fail;
  }
  const token = randomToken();
  await tx(async (c) => {
    await q("update admin_users set failed_logins = 0, locked_until = null where id = $1", [user.id], c);
    await q(
      `insert into admin_sessions (admin_id, token_hash, mfa_passed, csrf_token, ip_hash, user_agent, expires_at)
       values ($1,$2,false,$3,$4,$5, now() + ($6 || ' hours')::interval)`,
      [user.id, sha256(token), randomToken(16), ipHash, userAgent?.slice(0, 300) ?? null, String(SESSION_HOURS)],
      c,
    );
    await audit(c, { actorType: "admin", actorId: user.id, action: "admin.login_password_ok" });
  });
  return token;
}

export async function setSessionCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const row = await q1<{ session_id: string; admin_id: string; email: string; display_name: string; mfa_enabled: boolean; mfa_passed: boolean }>(
    `select s.id as session_id, u.id as admin_id, u.email, u.display_name, u.mfa_enabled, s.mfa_passed
       from admin_sessions s join admin_users u on u.id = s.admin_id
      where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now() and not u.disabled`,
    [sha256(token)],
  );
  if (!row) return null;
  const roles = (await q<{ role: AdminRole }>("select role from admin_role_grants where admin_id = $1", [row.admin_id])).map((r) => r.role);
  await q("update admin_sessions set last_seen_at = now() where id = $1", [row.session_id]);
  return { sessionId: row.session_id, adminId: row.admin_id, email: row.email, displayName: row.display_name, roles, mfaEnabled: row.mfa_enabled, mfaPassed: row.mfa_passed };
}

/**
 * Server-side gate for every admin page and action. MFA is mandatory:
 * admins without MFA are sent to enrolment; with MFA, to verification.
 */
export async function requireAdmin(permission?: Permission): Promise<AdminSession> {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  if (!s.mfaEnabled) redirect("/admin/mfa/setup");
  if (!s.mfaPassed) redirect("/admin/mfa");
  if (permission && !hasPermission(s.roles, permission)) redirect("/admin?denied=1");
  return s;
}

export async function beginMfaEnrolment(adminId: string): Promise<string> {
  const user = await q1<{ mfa_enabled: boolean }>("select mfa_enabled from admin_users where id = $1", [adminId]);
  if (user?.mfa_enabled) throw new Error("MFA already enabled");
  const secret = newTotpSecret();
  await q("update admin_users set totp_secret_enc = $2 where id = $1", [adminId, encrypt(secret)]);
  return secret;
}

export async function verifyMfa(session: AdminSession, code: string): Promise<boolean> {
  const user = await q1<{ totp_secret_enc: string | null }>("select totp_secret_enc from admin_users where id = $1", [session.adminId]);
  if (!user?.totp_secret_enc) return false;
  const ok = verifyTotp(decrypt(user.totp_secret_enc), code);
  await tx(async (c) => {
    if (ok) {
      await q("update admin_sessions set mfa_passed = true where id = $1", [session.sessionId], c);
      if (!session.mfaEnabled) await q("update admin_users set mfa_enabled = true where id = $1", [session.adminId], c);
    }
    await audit(c, { actorType: "admin", actorId: session.adminId, action: ok ? (session.mfaEnabled ? "admin.mfa_ok" : "admin.mfa_enrolled") : "admin.mfa_failed" });
  });
  return ok;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await q("update admin_sessions set revoked_at = now() where token_hash = $1", [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}
