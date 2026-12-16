import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { Badge, Flash, Panel, Table, fmtDate } from "@/components/admin/ui";
import * as A from "../../actions";

export const metadata = { title: "Relationships" };

const INTRO = ["planned", "permission_requested", "introduced", "declined", "in_discussion", "closed"];

export default async function Relationships({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin("network.read");
  const sp = await searchParams;
  const [proposals, prospects, intros] = await Promise.all([
    q<{ id: string; reference: string; version: number; status: string; subject: string | null; sha256: string | null; received_at: Date }>(
      "select p.id, a.reference, p.version, p.status, p.subject, p.sha256, p.received_at from proposal_references p join applications a on a.id = p.application_id order by p.created_at desc limit 200"),
    q<{ id: string; name: string; organization: string | null; country: string | null; contact_permission: string; permission_recorded_at: Date | null }>(
      "select id, name, organization, country, contact_permission, permission_recorded_at from prospects order by created_at desc limit 300"),
    q<{ id: string; reference: string; prospect: string; version: number | null; status: string; introduced_at: Date | null }>(
      `select i.id, a.reference, p.name as prospect, pr.version, i.status, i.introduced_at from introductions i join applications a on a.id = i.application_id
         join prospects p on p.id = i.prospect_id left join proposal_references pr on pr.id = i.proposal_reference_id order by i.created_at desc limit 300`),
  ]);
  return (
    <>
      <h1 className="mb-2 font-display text-3xl text-white">Relationships</h1>
      <p className="mb-6 text-sm text-muted">Confidential. Proposals arrive by email quoting the application reference; each version must be approved by the client and cleared before sharing. Prospects are contacted only with recorded permission (enforced by the database).</p>
      <Flash ok={sp.ok} error={sp.error} />
      <Panel title="Client proposals">
        <form action={A.recordProposalAction} className="mb-4 grid gap-3 sm:grid-cols-5">
          <input name="reference" required placeholder="VC-YYMMDD-XXXXXX" aria-label="Application reference" className="field-input" />
          <input name="receivedAt" type="datetime-local" aria-label="Received at" className="field-input" />
          <input name="subject" placeholder="Email subject" aria-label="Subject" className="field-input" />
          <input name="sha256" placeholder="File SHA-256 (optional)" aria-label="SHA-256" className="field-input" />
          <button className="btn-outline">Record version</button>
        </form>
        <Table head={["Application", "Version", "Subject", "Received", "Status", ""]}>
          {proposals.map((p) => (
            <tr key={p.id}><td className="py-2 pr-4">{p.reference}</td><td className="pr-4">v{p.version}</td><td className="pr-4">{p.subject ?? "—"}</td><td className="pr-4">{fmtDate(p.received_at)}</td>
              <td className="pr-4"><Badge tone={p.status === "cleared_to_share" ? "good" : "neutral"}>{p.status}</Badge></td>
              <td><form action={A.proposalStatusAction} className="flex gap-1"><input type="hidden" name="id" value={p.id} />
                {p.status === "received" && <button name="status" value="client_approved" className="btn-outline !px-2 !py-1">Client approved</button>}
                {p.status === "client_approved" && <button name="status" value="cleared_to_share" className="btn-outline !px-2 !py-1">Clear to share</button>}
                {p.status !== "withdrawn" && <button name="status" value="withdrawn" className="btn-outline !px-2 !py-1">Withdraw</button>}
              </form></td></tr>
          ))}
        </Table>
      </Panel>
      <Panel title="Prospects">
        <form action={A.addProspectAction} className="mb-4 grid gap-3 sm:grid-cols-6">
          <input name="name" required placeholder="Name" aria-label="Name" className="field-input" />
          <input name="organization" placeholder="Organization" aria-label="Organization" className="field-input" />
          <input name="country" maxLength={2} placeholder="ISO country" aria-label="Country" className="field-input" />
          <select name="permission" aria-label="Contact permission" className="field-input"><option value="none">No permission yet</option><option value="via_member">Via network member</option><option value="direct_granted">Direct, granted</option></select>
          <input name="notes" placeholder="Notes" aria-label="Notes" className="field-input" />
          <button className="btn-outline">Add</button>
        </form>
        <Table head={["Name", "Organization", "Country", "Permission", "Recorded", ""]}>
          {prospects.map((p) => (
            <tr key={p.id}><td className="py-2 pr-4">{p.name}</td><td className="pr-4">{p.organization ?? "—"}</td><td className="pr-4">{p.country ?? "—"}</td>
              <td className="pr-4"><Badge tone={["via_member", "direct_granted"].includes(p.contact_permission) ? "good" : "warn"}>{p.contact_permission}</Badge></td><td className="pr-4">{fmtDate(p.permission_recorded_at)}</td>
              <td><form action={A.prospectPermissionAction} className="flex gap-1"><input type="hidden" name="id" value={p.id} />
                <select name="permission" defaultValue={p.contact_permission} aria-label="Permission" className="field-input !py-1">{["none", "via_member", "direct_granted", "revoked"].map((x) => <option key={x}>{x}</option>)}</select>
                <button className="btn-outline !px-2 !py-1">Set</button></form></td></tr>
          ))}
        </Table>
      </Panel>
      <Panel title="Introductions">
        <form action={A.introductionAction} className="mb-4 grid gap-3 sm:grid-cols-5">
          <input name="reference" required placeholder="Application reference" aria-label="Application reference" className="field-input" />
          <select name="prospectId" required aria-label="Prospect" className="field-input">{prospects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select name="proposalId" aria-label="Proposal" className="field-input"><option value="">No proposal</option>{proposals.filter((p) => p.status === "cleared_to_share").map((p) => <option key={p.id} value={p.id}>{p.reference} v{p.version}</option>)}</select>
          <select name="status" aria-label="Status" className="field-input">{INTRO.map((x) => <option key={x}>{x}</option>)}</select>
          <button className="btn-outline">Record</button>
        </form>
        <Table head={["Application", "Prospect", "Proposal", "Status", "Introduced", ""]}>
          {intros.map((i) => (
            <tr key={i.id}><td className="py-2 pr-4">{i.reference}</td><td className="pr-4">{i.prospect}</td><td className="pr-4">{i.version ? `v${i.version}` : "—"}</td>
              <td className="pr-4"><Badge>{i.status}</Badge></td><td className="pr-4">{fmtDate(i.introduced_at)}</td>
              <td><form action={A.introductionStatusAction} className="flex gap-1"><input type="hidden" name="id" value={i.id} />
                <select name="status" defaultValue={i.status} aria-label="Status" className="field-input !py-1">{INTRO.map((x) => <option key={x}>{x}</option>)}</select>
                <button className="btn-outline !px-2 !py-1">Set</button></form></td></tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
