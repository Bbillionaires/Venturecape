/**
 * Recreates the integration-test database and applies all migrations.
 * Runs only when TEST_DATABASE_URL is set (e.g. `npm run test:db`); otherwise
 * integration suites are skipped.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { Client } from "pg";

export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;
  const u = new URL(url);
  const dbName = u.pathname.slice(1);
  if (!/^[a-z0-9_]*test[a-z0-9_]*$/.test(dbName)) throw new Error("Refusing to recreate a database whose name does not contain 'test'");
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const c = new Client({ connectionString: admin.toString() });
  await c.connect();
  await c.query(`drop database if exists ${dbName} with (force)`);
  await c.query(`create database ${dbName}`);
  await c.end();
  execFileSync("npx", ["tsx", path.join(__dirname, "../../scripts/migrate.ts"), "--bootstrap-local"], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}
