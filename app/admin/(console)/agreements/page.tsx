import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { hasPermission } from "@/lib/server/permissions";
import { q } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { Badge, Flash, Panel, Table, fmtDate } from "@/components/admin/ui";
import * as A from "../../actions";

export const metadata = { title: "Agreements" };

export default async function Agreements({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; link?: string }> }) {
  const s = await requireAdmin("agreements.draft");
  const sp = await searchParams;
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(s.roles, p);
  const [versions, issues] = await Promise.all([
    q<{ id: string; version: string; status: string; sha256: string; legal_reviewed_at: Date | null; approved_at: Date | null; created_at: Date }>(
      "select v.id, v.version, v.status, v.sha256, v.legal_reviewed_at, v.approved_at, v.created_at from agreement_versions v join agreement_templates t on t.id = v.template_id where t.key = 'master-terms' order by v.created_at desc"),
    q<{ id: string; status: string; reference: string; company_name: string; application_id: string; document_sha256: string; token_expires_at: Date | null; created_at: Date; snapshot: string | null }>(
      `select i.id, i.status, a.reference, a.company_name, a.id as application_id, i.document_sha256, i.token_expires_at, i.created_at, e.id as snapshot
         from agreement_issues i join applications a on a.id = i.application_id left join executed_snapshots e on e.issue_id = i.id order by i.created_at desc limit 200`),
  ]);
  const link = sp.link && /^[A-Za-z0-9_-]{40,60}$/.test(sp.link) ? `${env.appUrl}/sign/${sp.link}` : null;
  return (
    <>
      <h1 className="mb-6 font-display text-3xl text-white">Agreements</h1>
      <Flash ok={sp.ok} error={sp.error} />
      {link && (
        <div role="status" className="mb-6 rounded-lg border border-gold/50 bg-gold/10 p-4 text-sm">
          <p className="font-semibold text-gold-light">Signing link (shown once; only its hash is stored). It was also emailed to the client if email is configured.</p>
          <p className="mt-2 select-all break-all font-mono">{link}</p>
        </div>
      )}
      <Panel title="Master terms versions" actions={can("agreements.draft") && <form action={A.importMasterAction}><button className="btn-outline">Import from content/legal</button></form>}>
        <p className="mb-3 text-xs text-muted">No agreement can be issued until a master version has recorded legal review and owner approval. The bundled text is a draft for legal review.</p>
        <Table head={["Version", "Status", "SHA-256", "Legal review", "Approved", ""]}>
          {versions.map((v) => (
            <tr key={v.id}>
              <td className="py-2 pr-4">{v.version}</td><td className="pr-4"><Badge tone={v.status === "approved" ? "good" : "warn"}>{v.status}</Badge></td>
              <td className="pr-4 font-mono text-xs">{v.sha256.slice(0, 16)}…</td><td className="pr-4">{fmtDate(v.legal_reviewed_at)}</td><td className="pr-4">{fmtDate(v.approved_at)}</td>
              <td className="flex gap-2 py-2">
                {can("legal.verify") && v.status === "draft" && <form action={A.legalReviewAction}><input type="hidden" name="versionId" value={v.id} /><button className="btn-outline !px-2 !py-1">Record legal review</button></form>}
                {can("agreements.approve") && v.status === "legal_review" && <form action={A.approveMasterAction}><input type="hidden" name="versionId" value={v.id} /><button className="btn-gold !px-2 !py-1">Owner approve</button></form>}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel title="Issued packages">
        <Table head={["Created", "Application", "Status", "Document SHA-256", "Link expires", "Actions"]}>
          {issues.map((i) => (
            <tr key={i.id}>
              <td className="py-2 pr-4">{fmtDate(i.created_at)}</td>
              <td className="pr-4"><Link className="text-gold-light underline" href={`/admin/applications/${i.application_id}`}>{i.reference}</Link> {i.company_name}</td>
              <td className="pr-4"><Badge>{i.status}</Badge></td><td className="pr-4 font-mono text-xs">{i.document_sha256.slice(0, 16)}…</td>
              <td className="pr-4">{fmtDate(i.token_expires_at)}</td>
              <td className="space-y-2 py-2">
                <a className="text-gold-light underline" href={`/api/admin/agreements/${i.id}/document`}>Document</a>
                {i.snapshot && <> · <a className="text-gold-light underline" href={`/api/admin/agreements/${i.id}/pdf`}>Executed PDF</a></>}
                {can("agreements.approve") && i.status === "draft" && <form action={A.approveIssueAction}><input type="hidden" name="issueId" value={i.id} /><button className="btn-outline !px-2 !py-1">Approve package</button></form>}
                {can("agreements.approve") && i.status === "approved" && <form action={A.sendIssueAction}><input type="hidden" name="issueId" value={i.id} /><button className="btn-gold !px-2 !py-1">Issue signing link</button></form>}
                {can("agreements.countersign") && i.status === "client_signed" && (
                  <form action={A.countersignAction} className="space-y-1"><input type="hidden" name="issueId" value={i.id} />
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="confirm" required /> I am authorized to countersign for One United Enterprise LLC</label>
                    <button className="btn-gold !px-2 !py-1">Countersign</button></form>
                )}
                {can("agreements.countersign") && i.status === "countersigned" && (
                  <form action={A.activateAction} className="space-y-1"><input type="hidden" name="issueId" value={i.id} />
                    <input name="note" required minLength={10} placeholder="Corporate approvals confirmed (board resolution ref…)" aria-label="Corporate approvals" className="field-input !py-1" />
                    <button className="btn-gold !px-2 !py-1">Activate</button></form>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
