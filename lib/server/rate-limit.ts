import "server-only";
import { isDbConfigured, q1 } from "./db";

const memory = new Map<string, { start: number; hits: number }>();

/** Fixed-window limiter; shared across instances via Postgres when configured. */
export async function rateLimit(bucket: string, limit: number, windowSeconds: number): Promise<{ ok: boolean; remaining: number }> {
  const now = Date.now();
  const windowStart = Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000;
  if (isDbConfigured()) {
    const row = await q1<{ hits: number }>(
      `insert into rate_limits (bucket, window_start, hits) values ($1, $2, 1)
       on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
       returning hits`,
      [bucket, new Date(windowStart).toISOString()],
    );
    const hits = row?.hits ?? 1;
    if (Math.random() < 0.01) await q1("delete from rate_limits where window_start < now() - interval '1 day'");
    return { ok: hits <= limit, remaining: Math.max(0, limit - hits) };
  }
  const cur = memory.get(bucket);
  const entry = cur && cur.start === windowStart ? cur : { start: windowStart, hits: 0 };
  entry.hits++;
  memory.set(bucket, entry);
  return { ok: entry.hits <= limit, remaining: Math.max(0, limit - entry.hits) };
}
