import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { Empty } from "@/components/ui/misc";
import { inr } from "@/lib/pricing";
import { fmtDate } from "@/lib/utils";
export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; mine?: string; page?: string }> }) {
  const sp = await searchParams; const u = await requireStaff();
  const sb = await createSupabaseServer();
  const page = Math.max(1, Number(sp.page) || 1), size = 50;
  let q = sb.from("orders").select("id, order_number, title, status, payment_status, total, amount_paid, created_at, due_date, assigned:assigned_to(full_name), customer:customer_id(full_name, phone)", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.mine) q = q.eq("assigned_to", u.id);
  if (sp.q) q = q.or(`order_number.ilike.%${sp.q.replace(/[%,()]/g, "")}%,title.ilike.%${sp.q.replace(/[%,()]/g, "")}%`);
  const [{ data, count }, { data: stages }] = await Promise.all([q, sb.from("workflow_stages").select("code,label").order("sort_order")]);
  return (
    <>
      <PageTitle title="Orders & applications" sub={`${count ?? 0} orders${u.permissions.includes("orders.view_all") ? "" : " assigned to you or your customers/services"}`} />
      <form className="card mb-4 flex flex-wrap gap-2 p-3">
        <input name="q" defaultValue={sp.q} placeholder="Search order no. or service" className="input max-w-xs" aria-label="Search" />
        <select name="status" defaultValue={sp.status ?? ""} className="input max-w-[220px]" aria-label="Status"><option value="">All statuses</option>{stages?.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}</select>
        <label className="flex items-center gap-2 px-2 text-sm"><input type="checkbox" name="mine" value="1" defaultChecked={Boolean(sp.mine)} />Assigned to me</label>
        <button className="btn-primary">Filter</button>
      </form>
      {data?.length ? <div className="card overflow-x-auto"><table className="table min-w-[900px]">
        <thead><tr><th>Order</th><th>Customer</th><th>Service</th><th>Status</th><th>Payment</th><th>Total</th><th>Assigned</th><th>Created</th></tr></thead>
        <tbody>{data.map((o) => { const c = o.customer as unknown as { full_name: string; phone: string } | null; return (
          <tr key={o.id} className="hover:bg-slate-50"><td><Link href={`/admin/orders/${o.id}`} className="font-mono text-xs font-semibold text-brand-700">{o.order_number}</Link></td><td>{c?.full_name}<p className="text-xs text-slate-500">{c?.phone}</p></td><td>{o.title}</td><td><StatusBadge status={o.status} label={stages?.find((s) => s.code === o.status)?.label} /></td><td><StatusBadge status={o.payment_status} /></td><td>{inr(Number(o.total))}</td><td className="text-sm">{(o.assigned as unknown as { full_name: string } | null)?.full_name ?? <span className="text-slate-400">—</span>}</td><td className="text-sm">{fmtDate(o.created_at)}</td></tr>
        ); })}</tbody></table></div> : <Empty title="No orders found" />}
      {(count ?? 0) > size && <div className="mt-4 flex gap-2">{page > 1 && <Link className="btn-outline btn-sm" href={`?${new URLSearchParams({ ...sp, page: String(page - 1) } as Record<string, string>)}`}>Previous</Link>}{page * size < (count ?? 0) && <Link className="btn-outline btn-sm" href={`?${new URLSearchParams({ ...sp, page: String(page + 1) } as Record<string, string>)}`}>Next</Link>}</div>}
    </>
  );
}
