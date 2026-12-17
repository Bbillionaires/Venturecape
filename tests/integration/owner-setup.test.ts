import { afterAll, describe, expect, it } from "vitest";
import { hasDb } from "./env";
import { pool, q1 } from "@/lib/server/db";
import { adminCount, createInitialOwner, ownerSetupOpen } from "@/lib/server/admin-users";

const TOKEN = "t".repeat(40);

describe.skipIf(!hasDb)("one-time owner setup", () => {
  const saved = process.env.SETUP_TOKEN;
  afterAll(async () => {
    if (saved === undefined) delete process.env.SETUP_TOKEN; else process.env.SETUP_TOKEN = saved;
    await pool().end();
  });

  it("is closed without a configured setup code", async () => {
    delete process.env.SETUP_TOKEN;
    expect(await ownerSetupOpen()).toBe(false);
    process.env.SETUP_TOKEN = "short";
    expect(await ownerSetupOpen()).toBe(false);
  });

  it("rejects a wrong code and weak input", async () => {
    process.env.SETUP_TOKEN = TOKEN;
    const base = { token: TOKEN, email: "owner-setup@example.test", displayName: "Owner", password: "a-long-enough-passphrase" };
    await expect(createInitialOwner({ ...base, token: "x".repeat(40) })).rejects.toThrow(/Invalid setup code/);
    await expect(createInitialOwner({ ...base, password: "short" })).rejects.toThrow(/14 characters/);
    await expect(createInitialOwner({ ...base, email: "nope" })).rejects.toThrow(/valid email/);
  });

  it("creates exactly one owner, then closes for good", async () => {
    process.env.SETUP_TOKEN = TOKEN;
    const input = { token: TOKEN, email: "owner-setup@example.test", displayName: "Owner", password: "a-long-enough-passphrase" };
    if ((await adminCount()) === 0) {
      expect(await ownerSetupOpen()).toBe(true);
      const id = await createInitialOwner(input);
      const grant = await q1<{ role: string }>("select role from admin_role_grants where admin_id = $1", [id]);
      expect(grant?.role).toBe("owner");
    }
    expect(await ownerSetupOpen()).toBe(false);
    await expect(createInitialOwner({ ...input, email: "second@example.test" })).rejects.toThrow(/already been completed/);
  });
});
