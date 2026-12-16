import "server-only";
import type { Db } from "./db";
import { q, q1 } from "./db";
import { canonicalJson, hmac } from "./crypto";
import { redact } from "./redact";

export interface AuditEvent {
  actorType: "admin" | "client" | "public" | "system";
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  details?: Record<string, unknown>;
}

/**
 * Appends a hash-chained audit record. The chain is serialised with a
 * transaction-scoped advisory lock, so `db` should be a transaction client.
 * hash = HMAC(prev_hash || canonical(record)) → any edit/deletion breaks the chain.
 */
export async function audit(db: Db, ev: AuditEvent): Promise<void> {
  await q("select pg_advisory_xact_lock(7710001)", [], db);
  const prev = await q1<{ hash: string }>("select hash from audit_events order by id desc limit 1", [], db);
  const details = redact(ev.details ?? {}) as Record<string, unknown>;
  const occurredAt = new Date().toISOString();
  const record = { occurredAt, actorType: ev.actorType, actorId: ev.actorId ?? null, action: ev.action, entityType: ev.entityType ?? null, entityId: ev.entityId ?? null, details };
  const hash = hmac(`${prev?.hash ?? "genesis"}|${canonicalJson(record)}`);
  await q(
    `insert into audit_events (occurred_at, actor_type, actor_id, action, entity_type, entity_id, details, prev_hash, hash)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [occurredAt, ev.actorType, ev.actorId ?? null, ev.action, ev.entityType ?? null, ev.entityId ?? null, details, prev?.hash ?? null, hash],
    db,
  );
}

/** Recomputes the chain; returns the id of the first broken link or null. */
export async function verifyAuditChain(db?: Db): Promise<{ ok: boolean; checked: number; brokenAt: number | null }> {
  const rows = await q<{ id: string; occurred_at: Date; actor_type: string; actor_id: string | null; action: string; entity_type: string | null; entity_id: string | null; details: Record<string, unknown>; prev_hash: string | null; hash: string }>(
    "select * from audit_events order by id asc", [], db,
  );
  let prev: string | null = null;
  for (const r of rows) {
    const record = { occurredAt: new Date(r.occurred_at).toISOString(), actorType: r.actor_type, actorId: r.actor_id, action: r.action, entityType: r.entity_type, entityId: r.entity_id, details: r.details };
    const expect = hmac(`${prev ?? "genesis"}|${canonicalJson(record)}`);
    if (r.prev_hash !== prev || r.hash !== expect) return { ok: false, checked: rows.length, brokenAt: Number(r.id) };
    prev = r.hash;
  }
  return { ok: true, checked: rows.length, brokenAt: null };
}
