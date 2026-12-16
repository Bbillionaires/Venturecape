import { requireAdmin } from "@/lib/server/auth";
import { hasPermission } from "@/lib/server/permissions";
import { q } from "@/lib/server/db";
import type { FormulaConfig } from "@/lib/server/compensation-core";
import { Badge, Flash, Panel, Table, fmtDate } from "@/components/admin/ui";
import { formulaApproveAction, formulaDraftAction } from "../../actions";

export const metadata = { title: "Formulas" };

export default async function Formulas({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requireAdmin("formula.read");
  const sp = await searchParams;
  const owner = hasPermission(s.roles, "formula.approve");
  const rows = await q<{ id: string; version: string; status: string; config: FormulaConfig; reduced_floor_approved: boolean; notes: string | null; approved_at: Date | null; created_at: Date }>(
    "select * from formula_versions order by created_at desc");
  return (
    <>
      <h1 className="mb-6 font-display text-3xl text-white">Compensation formula versions</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <Panel title="Versions">
        <p className="mb-3 text-xs text-muted">Approved versions are immutable (database-enforced). Only the owner approves. Until a version is approved, all calculations are labelled provisional and quotes cannot be approved.</p>
        <Table head={["Version", "Status", "Standard floor", "5% floor approved", "Notes", "Approved", ""]}>
          {rows.map((f) => (
            <tr key={f.id}>
              <td className="py-2 pr-4">{f.version}</td><td className="pr-4"><Badge tone={f.status === "approved" ? "good" : "neutral"}>{f.status}</Badge></td>
              <td className="pr-4">{f.config.backend.standardFloor}%</td><td className="pr-4">{f.reduced_floor_approved ? "Yes (net profit ≥ USD 500k, verified)" : "No"}</td>
              <td className="pr-4">{f.notes ?? "—"}</td><td className="pr-4">{fmtDate(f.approved_at)}</td>
              <td>{owner && f.status === "draft" && (
                <form action={formulaApproveAction} className="flex items-center gap-2"><input type="hidden" name="id" value={f.id} />
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="confirm" required /> I approve this formula as owner</label>
                  <button className="btn-gold !px-2 !py-1">Approve</button></form>)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      {owner && (
        <Panel title="New draft version">
          <form action={formulaDraftAction} className="grid gap-3 sm:grid-cols-4">
            <input name="version" required pattern="v[0-9]+(\.[0-9]+)*" placeholder="v1.1" aria-label="Version" className="field-input" />
            <select name="standardFloor" aria-label="Standard floor" className="field-input"><option value="20">Standard backend floor 20%</option></select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reducedFloorApproved" /> Approve 5% floor for verified net profit ≥ USD 500k</label>
            <input name="notes" placeholder="Notes" aria-label="Notes" className="field-input" />
            <button className="btn-outline sm:justify-self-start">Create draft</button>
          </form>
        </Panel>
      )}
    </>
  );
}
