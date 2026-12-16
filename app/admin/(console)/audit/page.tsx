import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { verifyAuditChain } from "@/lib/server/audit";
import { Badge, Panel, Table, fmtDate } from "@/components/admin/ui";

export const metadata = { title: "Audit" };

export default async function Audit() {
  await requireAdmin("audit.read");
  const [chain, rows] = await Promise.all([
    verifyAuditChain(),
    q<{ id: string; occurred_at: Date; actor_type: string; actor_id: string | null; action: string; entity_type: string | null; entity_id: string | null }>(
      "select id, occurred_at, actor_type, actor_id, action, entity_type, entity_id from audit_events order by id desc limit 300"),
  ]);
  return (
    <>
      <h1 className="mb-6 font-display text-3xl text-white">Audit log</h1>
      <Panel title="Chain integrity">
        {chain.ok ? <Badge tone="good">Intact — {chain.checked} records verified</Badge> : <Badge tone="bad">BROKEN at record {chain.brokenAt}</Badge>}
      </Panel>
      <Panel title="Latest 300 events">
        <Table head={["#", "When", "Actor", "Action", "Entity"]}>
          {rows.map((r) => (
            <tr key={r.id}><td className="py-1 pr-4">{r.id}</td><td className="pr-4">{fmtDate(r.occurred_at)}</td><td className="pr-4">{r.actor_type}{r.actor_id ? ` ${r.actor_id.slice(0, 8)}` : ""}</td>
              <td className="pr-4">{r.action}</td><td>{r.entity_type ?? ""} {r.entity_id?.slice(0, 8) ?? ""}</td></tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
