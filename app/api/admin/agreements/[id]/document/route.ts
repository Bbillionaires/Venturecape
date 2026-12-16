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
  const row = await q1<{ document_md: string; document_sha256: string }>("select document_md, document_sha256 from agreement_issues where id = $1", [id]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(row.document_md, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="agreement-${id.slice(0, 8)}.md"`, "X-Content-SHA256": row.document_sha256, "Cache-Control": "no-store" },
  });
}
