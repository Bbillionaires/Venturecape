import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { publishDueContent } from "@/lib/server/admin-ops";
import { loadActiveFormula } from "@/lib/server/compensation";
import { isAiConfigured } from "@/lib/server/ai";
import { emailProviderLabel, isEmailConfigured } from "@/lib/server/email";
import { env } from "@/lib/server/env";
import { Badge, Flash, Panel, Table, fmtDate } from "@/components/admin/ui";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const s = await requireAdmin();
  const { denied } = await searchParams;
  await publishDueContent().catch(() => []);
  const [byStatus, recent, network, events, formula, pendingIssues] = await Promise.all([
    q<{ status: string; n: string }>("select status, count(*) as n from applications group by status order by status"),
    q<{ id: string; reference: string; company_name: string; status: string; created_at: Date; operating_country: string }>(
      "select id, reference, company_name, status, created_at, operating_country from applications order by created_at desc limit 10"),
    q<{ status: string; n: string }>("select status, count(*) as n from network_members group by status"),
    q<{ event: string; n: string }>("select event, count(*) as n from analytics_events where occurred_at > now() - interval '30 days' group by event order by n desc limit 12"),
    loadActiveFormula(),
    q<{ status: string; n: string }>("select status, count(*) as n from agreement_issues group by status"),
  ]);
  return (
    <>
      <h1 className="mb-6 font-display text-3xl text-white">Welcome, {s.displayName}</h1>
      <Flash error={denied ? "You do not have permission for that action." : undefined} />
      <Panel title="Readiness">
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          <li>Formula: {formula.provisional ? <Badge tone="warn">No owner-approved version — quotes cannot be approved</Badge> : <Badge tone="good">{formula.config.version} approved</Badge>}</li>
          <li>Email delivery: {isEmailConfigured() ? <Badge tone="good">configured — {emailProviderLabel()}</Badge> : <Badge tone="warn">not configured (dev log only)</Badge>}</li>
          <li>AI analysis: {isAiConfigured() ? <Badge tone="good">configured ({env.openaiModel})</Badge> : <Badge tone="warn">OPENAI_API_KEY missing</Badge>}</li>
          <li>FX provider: {env.fxProvider === "none" ? <Badge tone="warn">none — non-USD submissions blocked</Badge> : <Badge tone="good">{env.fxProvider}</Badge>}</li>
          <li>Content preview mode: {env.contentPreview ? <Badge tone="warn">ON — drafts visible (noindex)</Badge> : <Badge tone="good">off</Badge>}</li>
        </ul>
      </Panel>
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Applications by status">
          <ul className="space-y-1 text-sm">{byStatus.length ? byStatus.map((r) => <li key={r.status}>{r.status}: <strong>{r.n}</strong></li>) : <li className="text-muted">None yet</li>}</ul>
        </Panel>
        <Panel title="Network members">
          <ul className="space-y-1 text-sm">{network.length ? network.map((r) => <li key={r.status}>{r.status}: <strong>{r.n}</strong></li>) : <li className="text-muted">None yet</li>}</ul>
        </Panel>
        <Panel title="Agreements">
          <ul className="space-y-1 text-sm">{pendingIssues.length ? pendingIssues.map((r) => <li key={r.status}>{r.status}: <strong>{r.n}</strong></li>) : <li className="text-muted">None yet</li>}</ul>
        </Panel>
      </div>
      <Panel title="Recent applications" actions={<Link className="text-sm text-gold-light" href="/admin/applications">All →</Link>}>
        <Table head={["Reference", "Company", "Country", "Status", "Received"]}>
          {recent.map((a) => (
            <tr key={a.id}>
              <td className="py-2 pr-4"><Link className="text-gold-light underline" href={`/admin/applications/${a.id}`}>{a.reference}</Link></td>
              <td className="pr-4">{a.company_name}</td><td className="pr-4">{a.operating_country}</td>
              <td className="pr-4"><Badge>{a.status}</Badge></td><td>{fmtDate(a.created_at)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel title="Funnel events (30 days, cookieless)">
        <ul className="grid gap-1 text-sm sm:grid-cols-3">{events.map((e) => <li key={e.event}>{e.event}: <strong>{e.n}</strong></li>)}</ul>
      </Panel>
    </>
  );
}
