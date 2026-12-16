const SENSITIVE = /email|phone|address|name|ip|password|token|secret|otp|code|last4|id_number|registration_number|description|relationships/i;

/** Redacts likely-personal fields before anything is logged or audited. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[depth]";
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = SENSITIVE.test(k) ? "[redacted]" : redact(v, depth + 1);
    return out;
  }
  return value;
}

export function logError(context: string, err: unknown, meta?: Record<string, unknown>) {
  const e = err as Error;
  console.error(JSON.stringify({ level: "error", context, message: e?.message ?? String(err), name: e?.name, meta: meta ? redact(meta) : undefined }));
}
