import Link from "next/link";
import { can, requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { AddClientForm } from "@/components/admin/add-client-form";
import { ENTITY_TYPES } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; entity?: string; status?: string }> }) {
  const sp = await searchParams; const u = await requireStaff("customers.view_all");
  const sb = await createSupabaseServer();
  let q = sb.from("profiles").select("id, full_name, email, phone, entity_type, business_name, gstin, city, state, is_active, created_at, deletion_requested_at").eq("role", "customer").order("created_at", { ascending: false }).limit(200);
  if (sp.q) { const t = sp.q.replace(/[%,()]/g, "").trim(); q = q.or(`full_name.ilike.%${t}%,email.ilike.%${t}%,phone.ilike.%${t}%,business_name.ilike.%${t}%,gstin.ilike.%${t.toUpperCase()}%`); }
  if (sp.entity) q = q.eq("entity_type", sp.entity);
  if (sp.status) q = q.eq("is_active", sp.status === "active");
  const { data } = await q;
  return (
    <>
      <PageTitle title="Customers" />
      <form className="card mb-4 flex flex-wrap gap-2 p-3"><input name="q" defaultValue={sp.q} placeholder="Name, GSTIN, phone, email or business" className="input max-w-xs" aria-label="Search" />
        <select name="entity" defaultValue={sp.entity ?? ""} className="input max-w-[200px]" aria-label="Entity"><option value="">All entity types</option>{ENTITY_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select name="status" defaultValue={sp.status ?? ""} className="input max-w-[160px]" aria-label="Status"><option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select><button className="btn-primary">Filter</button></form>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="card overflow-x-auto"><table className="table min-w-[720px]"><thead><tr><th>Name</th><th>Contact</th><th>Entity</th><th>Location</th><th>Joined</th><th>Status</th></tr></thead>
          <tbody>{(data ?? []).map((c) => <tr key={c.id}><td><Link href={`/admin/customers/${c.id}`} className="font-medium text-brand-700">{c.full_name || "—"}</Link>{c.business_name && <p className="text-xs text-slate-500">{c.business_name}</p>}{c.gstin && <p className="font-mono text-xs text-slate-500">{c.gstin}</p>}</td><td className="text-sm">{c.email || <span className="text-slate-400">No email</span>}<p className="text-xs text-slate-500">{c.phone}</p></td><td className="text-sm">{ENTITY_TYPES.find(([v]) => v === c.entity_type)?.[1] ?? "—"}</td><td className="text-sm">{[c.city, c.state].filter(Boolean).join(", ") || "—"}</td><td className="text-sm">{fmtDate(c.created_at)}</td><td>{c.deletion_requested_at ? <StatusBadge status="pending" label="Deletion requested" /> : <StatusBadge status={c.is_active ? "approved" : "closed"} label={c.is_active ? "Active" : "Inactive"} />}</td></tr>)}</tbody></table></div>
        {can(u, "customers.manage") && <section id="add" className="card h-fit p-5"><h2 className="mb-1 font-semibold">Add client</h2><p className="mb-4 text-xs text-slate-500">Start with the GSTIN to fill in the state, PAN and business type. Clients you add here can be linked to orders and the return filing desk.</p><AddClientForm /></section>}
      </div>
    </>
  );
}
