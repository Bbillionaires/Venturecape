import "server-only";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { env } from "./env";

export class DbNotConfiguredError extends Error {
  constructor() {
    super("Database is not configured (DATABASE_URL missing)");
    this.name = "DbNotConfiguredError";
  }
}

const g = globalThis as unknown as { __vcPool?: Pool };

export function isDbConfigured(): boolean {
  return !!env.databaseUrl;
}

export function pool(): Pool {
  if (!env.databaseUrl) throw new DbNotConfiguredError();
  if (!g.__vcPool) {
    g.__vcPool = new Pool({
      connectionString: env.databaseUrl,
      max: Number(process.env.DATABASE_POOL_MAX || 5),
      ssl: process.env.DATABASE_SSL === "disable" ? undefined : env.databaseUrl.includes("localhost") ? undefined : { rejectUnauthorized: false },
    });
  }
  return g.__vcPool;
}

export type Db = Pick<PoolClient, "query">;

/** Parameterised queries only — never interpolate values into SQL. */
export async function q<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = [], db?: Db): Promise<T[]> {
  const res = await (db ?? pool()).query<T>(sql, params);
  return res.rows;
}

export async function q1<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = [], db?: Db): Promise<T | null> {
  const rows = await q<T>(sql, params, db);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
