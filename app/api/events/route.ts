import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isValidCountryCode } from "@/lib/countries";
import { isDbConfigured, q } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/rate-limit";
import { clientIp } from "@/lib/server/http";
import { hashIp } from "@/lib/server/crypto";

const Event = z.object({
  event: z.enum(["service_view", "cta_click", "calculator_run"]),
  path: z.string().max(200).regex(/^\/[\w\-/]*$/),
  country: z.string().optional().refine((c) => !c || isValidCountryCode(c)),
  meta: z.record(z.string().max(40), z.string().max(80)).optional(),
});

/** First-party, cookieless analytics sink. Never stores personal data. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return new NextResponse(null, { status: 403 });
  if (!isDbConfigured()) return new NextResponse(null, { status: 204 });
  const rl = await rateLimit(`ev:${hashIp(clientIp(req)) ?? "x"}`, 120, 600);
  if (!rl.ok) return new NextResponse(null, { status: 204 });
  const parsed = Event.safeParse(await req.json().catch(() => null));
  if (parsed.success) {
    await q("insert into analytics_events (event, path, country, meta) values ($1,$2,$3,$4)", [
      parsed.data.event, parsed.data.path, parsed.data.country ?? null, parsed.data.meta ?? {},
    ]).catch(() => {});
  }
  return new NextResponse(null, { status: 204 });
}
