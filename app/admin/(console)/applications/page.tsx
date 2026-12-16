import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { APPLICATION_STATUSES } from "@/lib/server/admin-ops";
import { Badge, Panel, Table, fmtDate } from "@/components/admin/ui";

export const metadata = { title: "Applications" };

export default async function Applications({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin("applications.read");
  const sp = await searchParams;
  const status = APPLICATION_STATUSES.includes(sp.status as never) ? sp.status! : null;
  const term = (sp.q ?? "").slice(0, 80);
  const rows = await q<{ id: string; reference: string; company_name: string; legal_name: string; status: string; operating_country: string; service_slug: string | null; amount_usd: string | null; created_at: Date }>(
    `select a.id, a.reference, a.company_name, a.legal_name, a.status, a.operating_country, a.service_slug, f.amount_usd, a.created_at
       from applications a left join lateral (select amount_usd from financial_inputs where application_id = a.id order by created_at desc limit 1) f on true
      where ($1::application_status is null or a.status = $1) and ($2 = '' or a.reference ilike '%' || $2 || '%' or a.company_name ilike '%' || $2 || '%')
      order by a.created_at desc limit 200`,
    [status, term],
  );
  return (
    <>
      <h1 className="mb-6 font-display text-3xl text-white">Applications</h1>
      <form className="mb-6 flex flex-wrap gap-3" role="search">
        <label className="sr-only" htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={status ?? ""} className="field-input !w-auto">
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="sr-only" htmlFor="q">Search</label>
        <input id="q" name="q" defaultValue={term} placeholder="Reference or company" className="field-input !w-64" />
        <button className="btn-outline">Filter</button>
      </form>
      <Panel title={`${rows.length} shown`}>
        <Table head={["Reference", "Company", "Signer", "Country", "Service", "Amount (USD)", "Status", "Received"]}>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="py-2 pr-4"><Link className="text-gold-light underline" href={`/admin/applications/${a.id}`}>{a.reference}</Link></td>
              <td className="pr-4">{a.company_name}</td><td className="pr-4">{a.legal_name}</td><td className="pr-4">{a.operating_country}</td>
              <td className="pr-4">{a.service_slug ?? "—"}</td><td className="pr-4">{a.amount_usd ? Number(a.amount_usd).toLocaleString("en-US") : "—"}</td>
              <td className="pr-4"><Badge>{a.status}</Badge></td><td>{fmtDate(a.created_at)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
