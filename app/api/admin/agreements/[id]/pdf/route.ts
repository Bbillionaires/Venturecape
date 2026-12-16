import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/server/auth";
import { hasPermission } from "@/lib/server/permissions";
import { q1 } from "@/lib/server/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getAdminSession();
  if (!s?.mfaPassed || !hasPermission(s.roles, "agreements.draft")) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const row = await q1<{ pdf: Buffer; pdf_sha256: string }>("select pdf, pdf_sha256 from executed_snapshots where issue_id = $1", [id]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(row.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="venturecape-executed-${id.slice(0, 8)}.pdf"`,
      "X-Content-SHA256": row.pdf_sha256,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
