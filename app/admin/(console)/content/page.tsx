import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { Badge, Flash, Panel, Table, fmtDate } from "@/components/admin/ui";
import { importContentAction } from "../../actions";

export const metadata = { title: "Content" };

export default async function Content({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin("content.edit");
  const sp = await searchParams;
  const rows = await q<{ id: string; kind: string; slug: string; status: string; word_count: number; founder: boolean; editorial: boolean; compliance: boolean; published_at: Date | null; scheduled_publish_at: Date | null }>(
    `select p.id, p.kind, p.slug, p.status, r.word_count, p.founder_approved_at is not null as founder, p.editorial_approved_at is not null as editorial,
            p.compliance_approved_at is not null as compliance, p.published_at, p.scheduled_publish_at
       from content_pages p left join content_revisions r on r.id = p.current_revision_id order by p.kind, p.slug`);
  return (
    <>
      <h1 className="mb-6 font-display text-3xl text-white">Content</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <Panel title={`${rows.length} pages in CMS`} actions={<form action={importContentAction}><button className="btn-outline">Import / sync from repository files</button></form>}>
        <p className="mb-3 text-xs text-muted">Publishing requires founder, editorial and compliance approval of the current revision (database-enforced). Any edit creates a new revision and resets approvals. Drafts are never indexed.</p>
        <Table head={["Page", "Kind", "Words", "Founder", "Editorial", "Compliance", "Status", "Published"]}>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="py-2 pr-4"><Link className="text-gold-light underline" href={`/admin/content/${p.id}`}>{p.slug}</Link></td>
              <td className="pr-4">{p.kind}</td><td className="pr-4">{p.word_count}</td>
              {[p.founder, p.editorial, p.compliance].map((v, i) => <td key={i} className="pr-4">{v ? "✓" : "—"}</td>)}
              <td className="pr-4"><Badge tone={p.status === "published" ? "good" : "neutral"}>{p.status}</Badge>{p.scheduled_publish_at && <> scheduled {fmtDate(p.scheduled_publish_at)}</>}</td>
              <td>{fmtDate(p.published_at)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
