import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ACKNOWLEDGMENTS, clientSign } from "@/lib/server/agreements";
import { assertSameOrigin, clientIp, handleError, noStore, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { hashIp } from "@/lib/server/crypto";

const iso = z.string().datetime();
const SignSchema = z.object({
  typedName: z.string().trim().min(3).max(160),
  otp: z.string().regex(/^\d{6}$/),
  documentSha256: z.string().regex(/^[a-f0-9]{64}$/),
  acknowledgments: z.object(Object.fromEntries(ACKNOWLEDGMENTS.map((a) => [a.key, iso])) as Record<(typeof ACKNOWLEDGMENTS)[number]["key"], typeof iso>).strict(),
  scrollCompletedAt: iso,
  signingIntent: z.string().min(10).max(300),
}).strict();

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    assertSameOrigin(req);
    const ip = clientIp(req);
    const rl = await rateLimit(`sign:${hashIp(ip) ?? "unknown"}`, 10, 900);
    if (!rl.ok) return NextResponse.json({ error: "Too many attempts. Please wait." }, { status: 429, headers: noStore });
    const { token } = await params;
    const input = SignSchema.parse(await readJson(req));
    const r = await clientSign(token, input, ip, req.headers.get("user-agent"));
    return NextResponse.json({ ok: true, recordSha: r.recordSha }, { headers: noStore });
  } catch (e) {
    return handleError(e, "sign.submit");
  }
}
