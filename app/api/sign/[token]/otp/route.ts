import { NextRequest, NextResponse } from "next/server";
import { sendSigningOtp } from "@/lib/server/agreements";
import { assertSameOrigin, clientIp, handleError, noStore } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { hashIp } from "@/lib/server/crypto";

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    assertSameOrigin(req);
    const rl = await rateLimit(`sign-otp:${hashIp(clientIp(req)) ?? "unknown"}`, 5, 900);
    if (!rl.ok) return NextResponse.json({ error: "Too many codes requested. Please wait." }, { status: 429, headers: noStore });
    const { token } = await params;
    await sendSigningOtp(token);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return handleError(e, "sign.otp");
  }
}
