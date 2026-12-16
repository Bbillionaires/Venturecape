import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { hasPermission } from "@/lib/server/permissions";
import { q, q1 } from "@/lib/server/db";
import { Badge, Dl, Flash, Panel, fmtDate } from "@/components/admin/ui";
import * as A from "../../../actions";

export const metadata = { title: "Edit content" };

export default async function ContentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requireAdmin("content.edit");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const sp = await searchParams;
  const p = await q1<{ kind: string; slug: string; status: string; frontmatter: Record<string, unknown> & { externalReferences?: { title: string; url: string; verified: boolean }[]; keywordMetrics?: string }; body_md: string; word_count: number; revision: number;
    founder_approved_at: Date | null; editorial_approved_at: Date | null; compliance_approved_at: Date | null; published_at: Date | null; scheduled_publish_at: Date | null }>(
    `select p.*, r.frontmatter, r.body_md, r.word_count, r.revision from content_pages p join content_revisions r on r.id = p.current_revision_id where p.id = $1`, [id]);
  if (!p) notFound();
  const revisions = await q<{ revision: number; word_count: number; created_at: Date }>("select revision, word_count, created_at from content_revisions where page_id = $1 order by revision desc", [id]);
  const can = (x: Parameters<typeof hasPermission>[1]) => hasPermission(s.roles, x);
  const refs = p.frontmatter.externalReferences ?? [];
  const publicPath = p.kind === "service" ? `/services/${p.slug}` : `/services/category/${p.slug}`;
  return (
    <>
      <p className="text-sm"><Link className="text-gold-light" href="/admin/content">← Content</Link></p>
      <h1 className="mb-2 mt-2 font-display text-3xl text-white">{p.slug}</h1>
      <p className="mb-6 text-muted">{p.kind} · revision {p.revision} · <Badge>{p.status}</Badge> · <a className="underline" href={publicPath} target="_blank" rel="noopener">view</a></p>
      <Flash ok={sp.ok} error={sp.error} />
      <Panel title="Approvals">
        <Dl rows={[
          ["Words", String(p.word_count)],
          ["Founder", fmtDate(p.founder_approved_at)], ["Editorial", fmtDate(p.editorial_approved_at)], ["Compliance", fmtDate(p.compliance_approved_at)],
          ["Keyword metrics", p.frontmatter.keywordMetrics ?? "unverified"],
          ["External references", `${refs.filter((r) => r.verified).length}/${refs.length} verified`],
          ["Published", fmtDate(p.published_at)], ["Scheduled", fmtDate(p.scheduled_publish_at)],
        ]} />
        <div className="mt-4 flex flex-wrap gap-2">
          {(["founder", "editorial", "compliance"] as const).filter((k) => can(`content.approve.${k}`) && !p[`${k}_approved_at`]).map((k) => (
            <form key={k} action={A.approveContentAction}><input type="hidden" name="pageId" value={id} /><input type="hidden" name="kind" value={k} /><button className="btn-outline">Approve as {k}</button></form>
          ))}
          {can("content.publish") && p.status === "approved" && (
            <form action={A.publishContentAction} className="flex flex-wrap items-center gap-2"><input type="hidden" name="pageId" value={id} />
              <input type="datetime-local" name="scheduleAt" aria-label="Schedule (optional)" className="field-input !w-auto" />
              <button className="btn-gold">Publish / schedule</button></form>
          )}
          {can("content.publish") && p.status === "published" && <form action={A.archiveContentAction}><input type="hidden" name="pageId" value={id} /><button className="btn-outline">Unpublish (archive)</button></form>}
        </div>
      </Panel>
      <Panel title="Edit (creates a new revision and resets approvals)">
        <form action={A.saveRevisionAction} className="space-y-3">
          <input type="hidden" name="pageId" value={id} />
          <label className="field-label" htmlFor="fm">Frontmatter (JSON) — set externalReferences[].verified only after checking each source</label>
          <textarea id="fm" name="frontmatter" rows={14} defaultValue={JSON.stringify(p.frontmatter, null, 2)} className="field-input font-mono text-xs" />
          <label className="field-label" htmlFor="body">Body (Markdown)</label>
          <textarea id="body" name="body" rows={30} defaultValue={p.body_md} className="field-input font-mono text-xs" />
          <button className="btn-gold">Save new revision</button>
        </form>
      </Panel>
      <Panel title="Revision history">
        <ul className="text-sm">{revisions.map((r) => <li key={r.revision}>#{r.revision} · {r.word_count} words · {fmtDate(r.created_at)}</li>)}</ul>
      </Panel>
    </>
  );
}
