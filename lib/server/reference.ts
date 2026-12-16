import "server-only";
import crypto from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I ambiguity

/** e.g. VC-261216-7KQ2MX — date-prefixed, 6 random chars (~30 bits). Uniqueness enforced by DB. */
export function newReference(prefix: "VC" | "VN", now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  const bytes = crypto.randomBytes(6);
  const tail = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${prefix}-${d}-${tail}`;
}
