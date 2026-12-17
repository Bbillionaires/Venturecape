import "server-only";
// Kept free of next/* imports so CLI scripts (admin:bootstrap) can use it.
import { q, q1, tx } from "./db";
import { hashPassword, timingSafeEqualStr } from "./crypto";
import { env } from "./env";
import { audit } from "./audit";
import type { AdminRole } from "./permissions";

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


export async function adminCount(): Promise<number> {
  const r = await q1<{ n: number }>("select count(*)::int as n from admin_users");
  return r?.n ?? 0;
}

/** True while the one-time owner setup page may be used. */
export async function ownerSetupOpen(): Promise<boolean> {
  return !!env.setupToken && (await adminCount()) === 0;
}

export class SetupError extends Error {}

/**
 * Creates the first owner account. Works only while no admin exists and only
 * with the SETUP_TOKEN configured on the server; afterwards it is closed for
 * good (further staff are added by the owner).
 */
export async function createInitialOwner(input: { token: string; email: string; displayName: string; password: string }) {
  const expected = env.setupToken;
  if (!expected || !timingSafeEqualStr(input.token, expected)) throw new SetupError("Invalid setup code");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) throw new SetupError("Enter a valid email address");
  if (input.displayName.trim().length < 2) throw new SetupError("Enter your name");
  if (input.password.length < 14) throw new SetupError("Use a password of at least 14 characters");
  return tx(async (c) => {
    await q("select pg_advisory_xact_lock(7710002)", [], c);
    const n = await q1<{ n: number }>("select count(*)::int as n from admin_users", [], c);
    if ((n?.n ?? 0) > 0) throw new SetupError("Setup has already been completed");
    const row = await q1<{ id: string }>(
      "insert into admin_users (email, display_name, password_hash) values ($1,$2,$3) returning id",
      [input.email.toLowerCase(), input.displayName.trim(), hashPassword(input.password)],
      c,
    );
    await q("insert into admin_role_grants (admin_id, role) values ($1,'owner')", [row!.id], c);
    await audit(c, { actorType: "system", action: "admin.owner_setup", entityType: "admin_user", entityId: row!.id, details: { roles: ["owner"] } });
    return row!.id;
  });
}
