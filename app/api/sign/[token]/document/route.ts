import { NextResponse } from "next/server";
import { getIssueByToken } from "@/lib/server/agreements";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const issue = await getIssueByToken(token);
  if (!issue || issue.expired || issue.status === "draft" || issue.status === "approved" || issue.status === "revoked") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return new NextResponse(issue.documentMd, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="venturecape-${issue.reference}.md"`,
      "X-Content-SHA256": issue.documentSha256,
      "Cache-Control": "no-store",
    },
  });
}
