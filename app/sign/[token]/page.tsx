import { getIssueByToken, ACKNOWLEDGMENTS } from "@/lib/server/agreements";
import { renderMarkdown } from "@/lib/content/markdown";
import { isDbConfigured } from "@/lib/server/db";
import { SignForm } from "@/components/sign/SignForm";

export default async function SignPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const issue = isDbConfigured() ? await getIssueByToken(token) : null;
  if (!issue || issue.expired || !["issued", "client_signed", "countersigned", "active"].includes(issue.status)) {
    return (
      <div className="card p-8">
        <h1 className="font-display text-3xl text-white">This link is not available</h1>
        <p className="mt-3 text-muted">The signing link is invalid, has expired or has been withdrawn. Please contact your VentureCape representative for a new link.</p>
      </div>
    );
  }
  if (issue.status !== "issued") {
    return (
      <div className="card p-8">
        <h1 className="font-display text-3xl text-white">Signed</h1>
        <p className="mt-3 text-ink/90">This agreement ({issue.reference}) has been signed by the client{issue.status !== "client_signed" ? " and countersigned by VentureCape" : " and is awaiting VentureCape countersignature"}.</p>
        <p className="mt-2 font-mono text-xs text-muted">Document SHA-256: {issue.documentSha256}</p>
        {issue.status !== "client_signed" && <p className="mt-4"><a className="btn-gold" href={`/api/sign/${token}/executed`}>Download executed PDF</a></p>}
      </div>
    );
  }
  const { html } = renderMarkdown(issue.documentMd);
  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">VentureCape · {issue.reference}</p>
      <h1 className="mt-2 font-display text-4xl text-white">Review your agreement</h1>
      <p className="mt-3 text-ink/85">
        Prepared for {issue.companyName}. Please read the complete document, including the personalized schedules at the end. You may download
        this exact version and take independent legal advice before signing. Nothing here is investment, legal or tax advice, and no results are guaranteed.
      </p>
      <SignForm token={token} html={html} documentSha256={issue.documentSha256} acknowledgments={ACKNOWLEDGMENTS.map((a) => ({ ...a }))} maskedEmail={issue.email.replace(/^(.).*(@.*)$/, "$1•••$2")} />
    </>
  );
}
