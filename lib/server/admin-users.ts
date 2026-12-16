import "server-only";
// Kept free of next/* imports so CLI scripts (admin:bootstrap) can use it.
import { q, q1, tx } from "./db";
import { hashPassword } from "./crypto";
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

