import "server-only";
import { EmailNotConfiguredError } from "./email";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { DbNotConfiguredError } from "./db";
import { env } from "./env";
import { logError } from "./redact";

export function clientIp(req: NextRequest): string | null {
  // Behind a trusted proxy (Vercel/Railway) the first X-Forwarded-For hop is the client.
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
}

/** CSRF defence for state-changing requests: Origin (or Referer) must be this site. */
export function assertSameOrigin(req: NextRequest): void {
  const origin = req.headers.get("origin") ?? (req.headers.get("referer") ? new URL(req.headers.get("referer")!).origin : null);
  const allowed = new Set([new URL(req.url).origin, env.appUrl]);
  if (!origin || !allowed.has(origin)) throw new HttpError(403, "Cross-site request rejected");
  const ct = req.headers.get("content-type") ?? "";
  if (req.method !== "GET" && !ct.includes("application/json")) throw new HttpError(415, "Expected application/json");
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export async function readJson(req: NextRequest, maxBytes = 64_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request too large");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

export function handleError(err: unknown, context: string) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message, details: err.details }, { status: err.status });
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", fields: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
      { status: 422 },
    );
  }
  if (err instanceof EmailNotConfiguredError) {
    return NextResponse.json({ error: "Email delivery is not configured yet. Please contact VentureCape." }, { status: 503 });
  }
  if (err instanceof DbNotConfiguredError) {
    return NextResponse.json({ error: "Submissions are not available yet: storage has not been configured." }, { status: 503 });
  }
  logError(context, err);
  return NextResponse.json({ error: "Something went wrong. Please try again later." }, { status: 500 });
}

export const noStore = { "Cache-Control": "no-store" };
