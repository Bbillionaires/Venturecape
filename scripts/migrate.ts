/**
 * Applies supabase/migrations/*.sql in order, once each, inside transactions.
 * Works against Supabase Postgres (DATABASE_URL = the direct/session connection
 * string) or any PostgreSQL 15+. `--bootstrap-local` first creates the Supabase
 * roles locally. Roles are also created automatically when missing (plain
 * PostgreSQL such as Railway). `--if-configured` exits quietly without a URL.
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    // Deploy builds call this with --if-configured: no database yet means nothing to migrate.
    if (process.argv.includes("--if-configured")) {
      console.log("DATABASE_URL not set; skipping migrations");
      return;
    }
    throw new Error("DATABASE_URL is not set");
  }
  let host = "";
  try { host = new URL(url).hostname; } catch { /* let pg report the malformed URL */ }
  if (host.endsWith(".railway.internal") && !process.env.RAILWAY_ENVIRONMENT) {
    throw new Error(
      "DATABASE_URL points at Railway's private network (*.railway.internal), which is only reachable from inside Railway. " +
        "Use the Postgres service's DATABASE_PUBLIC_URL (host *.proxy.rlwy.net) instead.",
    );
  }
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    // Plain PostgreSQL (local, Railway) lacks the Supabase API roles that the
    // RLS migration revokes from; create them (no login) if missing. On
    // Supabase they already exist and this is a no-op.
    const roles = await client.query("select count(*)::int as n from pg_roles where rolname in ('anon','authenticated','service_role')");
    if (roles.rows[0].n < 3 || process.argv.includes("--bootstrap-local")) {
      await client.query(fs.readFileSync(path.join(__dirname, "../tests/db/bootstrap-local.sql"), "utf8"));
    }
    await client.query(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
    await client.query(`alter table schema_migrations enable row level security`);
    const dir = path.join(__dirname, "../supabase/migrations");
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    const done = new Set((await client.query("select name from schema_migrations")).rows.map((r) => r.name));
    for (const f of files) {
      if (done.has(f)) continue;
      process.stdout.write(`applying ${f} … `);
      await client.query("begin");
      try {
        await client.query(fs.readFileSync(path.join(dir, f), "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [f]);
        await client.query("commit");
        console.log("ok");
      } catch (e) {
        await client.query("rollback");
        console.log("FAILED");
        throw e;
      }
    }
  } finally {
    await client.end();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
