import { NextResponse, type NextRequest } from "next/server";
import { NetworkSchema } from "@/lib/validation/forms";
import { assertSameOrigin, clientIp, handleError, HttpError, noStore, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { hashIp } from "@/lib/server/crypto";
import { createNetworkMember } from "@/lib/server/submissions";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const ipHash = hashIp(clientIp(req));
    const rl = await rateLimit(`network:${ipHash ?? "unknown"}`, 5, 3600);
    if (!rl.ok) throw new HttpError(429, "Too many submissions. Please try again later.");
    const raw = await readJson(req);
    if (raw && typeof raw === "object" && (raw as { website?: string }).website) {
      return NextResponse.json({ reference: "VN-000000-SPAM00" }, { status: 201, headers: noStore });
    }
    const input = NetworkSchema.parse(raw);
    return NextResponse.json(await createNetworkMember(input, ipHash), { status: 201, headers: noStore });
  } catch (e) {
    return handleError(e, "api.network");
  }
}
