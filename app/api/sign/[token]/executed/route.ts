import { NextResponse } from "next/server";
import { getIssueByToken } from "@/lib/server/agreements";
import { q1 } from "@/lib/server/db";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const issue = await getIssueByToken(token);
  if (!issue || !["countersigned", "active"].includes(issue.status)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const row = await q1<{ pdf: Buffer; pdf_sha256: string }>("select pdf, pdf_sha256 from executed_snapshots where issue_id = $1", [issue.id]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(row.pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="venturecape-${issue.reference}-executed.pdf"`, "X-Content-SHA256": row.pdf_sha256, "Cache-Control": "no-store" },
  });
}
