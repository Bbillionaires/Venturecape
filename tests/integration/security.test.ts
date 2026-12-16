import { afterAll, describe, expect, it } from "vitest";
import { hasDb } from "./env";
import { pool, q, q1, tx } from "@/lib/server/db";

/** Runs a query as a Supabase client role (anon / authenticated) inside a rolled-back transaction. */
async function asRole<T>(role: "anon" | "authenticated", sql: string): Promise<T[]> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    await c.query(`set local role ${role}`);
    const r = await c.query(sql);
    return r.rows as T[];
  } finally {
    await c.query("rollback").catch(() => {});
    c.release();
  }
}

describe.skipIf(!hasDb)("database security", () => {
  afterAll(async () => { await pool().end(); });

  it("enables row level security on every public table", async () => {
    const rows = await q<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  const privateTables = [
    "applications", "identities", "financial_inputs", "compensation_results", "admin_users", "admin_sessions", "audit_events",
    "network_members", "agreement_issues", "signatures", "signing_otps", "executed_snapshots", "ai_recommendations", "payments", "formula_versions",
  ];
  for (const role of ["anon", "authenticated"] as const) {
    for (const t of privateTables) {
      it(`${role} cannot read ${t}`, async () => {
        await expect(asRole(role, `select * from ${t} limit 1`)).rejects.toThrow(/permission denied/);
      });
    }
    it(`${role} cannot insert applications`, async () => {
      await expect(asRole(role, "insert into applications (reference) values ('VC-000000-AAAAAA')")).rejects.toThrow(/permission denied/);
    });
  }

  it("anon can read published content only", async () => {
    const page = await q1<{ id: string }>(
      "insert into content_pages (kind, slug, category_slug, status) values ('service', 'rls-draft-test', 'business-growth', 'draft') returning id");
    const rows = await asRole<{ slug: string }>("anon", "select slug from content_pages");
    expect(rows.find((r) => r.slug === "rls-draft-test")).toBeUndefined();
    const countries = await asRole<{ n: string }>("anon", "select count(*) as n from countries");
    expect(Number(countries[0].n)).toBeGreaterThan(200);
    await q("delete from content_pages where id = $1", [page!.id]);
  });

  it("refuses to publish content without all three approvals", async () => {
    await expect(q("insert into content_pages (kind, slug, category_slug, status) values ('service', 'x-unapproved', 'business-growth', 'published')")).rejects.toThrow(/check/);
  });

  it("refuses an introduction to a prospect without contact permission", async () => {
    await expect(tx(async (c) => {
      const app = await q1<{ id: string }>("select id from applications limit 1", [], c);
      if (!app) throw new Error("check_violation: no app (lifecycle suite seeds one)");
      const p = await q1<{ id: string }>("insert into prospects (name) values ('Prospect') returning id", [], c);
      await q("insert into introductions (application_id, prospect_id, status) values ($1,$2,'introduced')", [app.id, p!.id], c);
    })).rejects.toThrow(/permission|check_violation/);
  });

  it("prevents truncating the audit log", async () => {
    await expect(q("truncate audit_events")).rejects.toThrow();
  });
});
