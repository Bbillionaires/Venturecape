import { requireAdmin } from "@/lib/server/auth";
import { hasPermission } from "@/lib/server/permissions";
import { q } from "@/lib/server/db";
import { Badge, Flash, Panel, Table, fmtDate } from "@/components/admin/ui";
import { networkStatusAction } from "../../actions";

export const metadata = { title: "Network" };

export default async function Network({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requireAdmin("network.read");
  const sp = await searchParams;
  const rows = await q<{ id: string; reference: string; full_name: string; company: string | null; country: string; industry: string; role_title: string; email: string; relationship_types: string[]; geographic_reach: string; status: string; created_at: Date }>(
    "select * from network_members order by created_at desc limit 300");
  return (
    <>
      <h1 className="mb-6 font-display text-3xl text-white">Network members</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <Panel title={`${rows.length} members`}>
        <p className="mb-3 text-xs text-muted">Joining the network creates no employment, agency or fiduciary relationship. Prospects are contacted only with recorded permission.</p>
        <Table head={["Reference", "Name", "Company / role", "Country", "Relationships", "Reach", "Status", "Received"]}>
          {rows.map((m) => (
            <tr key={m.id}>
              <td className="py-2 pr-4">{m.reference}</td><td className="pr-4">{m.full_name}<br /><span className="text-xs text-muted">{m.email}</span></td>
              <td className="pr-4">{m.company ?? "—"} / {m.role_title}</td><td className="pr-4">{m.country}</td>
              <td className="pr-4">{m.relationship_types.join(", ")}</td><td className="pr-4">{m.geographic_reach}</td>
              <td className="pr-4">{hasPermission(s.roles, "network.write") ? (
                <form action={networkStatusAction} className="flex gap-1"><input type="hidden" name="id" value={m.id} />
                  <select name="status" defaultValue={m.status} aria-label="Status" className="field-input !py-1">{["submitted", "under_review", "accepted", "declined", "inactive"].map((x) => <option key={x}>{x}</option>)}</select>
                  <button className="btn-outline !px-2 !py-1">Set</button></form>) : <Badge>{m.status}</Badge>}</td>
              <td>{fmtDate(m.created_at)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
