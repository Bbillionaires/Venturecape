/**
 * Applies supabase/migrations/*.sql in order, once each, inside transactions.
 * Works against Supabase Postgres (DATABASE_URL = the direct/session connection
 * string) or any PostgreSQL 15+. `--bootstrap-local` first creates the Supabase
 * roles locally (never use that flag against Supabase).
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    if (process.argv.includes("--bootstrap-local")) {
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
