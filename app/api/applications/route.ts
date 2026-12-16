import { NextResponse, type NextRequest } from "next/server";
import { ApplicationSchema } from "@/lib/validation/forms";
import { assertSameOrigin, clientIp, handleError, HttpError, noStore, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { hashIp } from "@/lib/server/crypto";
import { createApplication } from "@/lib/server/submissions";
import { FxUnavailableError } from "@/lib/server/fx";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const ipHash = hashIp(clientIp(req));
    const rl = await rateLimit(`apply:${ipHash ?? "unknown"}`, 5, 3600);
    if (!rl.ok) throw new HttpError(429, "Too many submissions. Please try again later.");
    const raw = await readJson(req);
    if (raw && typeof raw === "object" && (raw as { website?: string }).website) {
      return NextResponse.json({ reference: "VC-000000-SPAM00" }, { status: 201, headers: noStore }); // honeypot: silently drop
    }
    const input = ApplicationSchema.parse(raw);
    const { reference } = await createApplication(input, ipHash);
    return NextResponse.json({ reference }, { status: 201, headers: noStore });
  } catch (e) {
    if (e instanceof FxUnavailableError) return NextResponse.json({ error: e.message, fields: [{ path: "currency", message: e.message }] }, { status: 422 });
    return handleError(e, "api.applications");
  }
}
