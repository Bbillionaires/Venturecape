import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { publishDueContent } from "@/lib/server/admin-ops";
import { timingSafeEqualStr } from "@/lib/server/crypto";
import { handleError } from "@/lib/server/http";

/** Publishes approved content whose schedule is due. Call with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || secret.length < 32 || !timingSafeEqualStr(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  try {
    const pages = await publishDueContent();
    for (const p of pages) revalidatePath(p.kind === "service" ? `/services/${p.slug}` : `/services/category/${p.slug}`);
    if (pages.length) revalidatePath("/sitemap.xml");
    return NextResponse.json({ published: pages.length });
  } catch (e) {
    return handleError(e, "cron.publish");
  }
}
