import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, Stat, StatusBadge } from "@/components/app/shell";
import { inr } from "@/lib/pricing";
import { fmtDateTime } from "@/lib/utils";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const u = await requireStaff();
  const sb = await createSupabaseServer();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const cnt = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
  const head = { count: "exact" as const, head: true };
  const [customers, newCustomers, enquiries, todayEnq, orders, active, completed, pendingDocs, quotes] = await Promise.all([
    cnt(sb.from("profiles").select("id", head).eq("role", "customer")),
    cnt(sb.from("profiles").select("id", head).eq("role", "customer").gte("created_at", weekAgo)),
    cnt(sb.from("enquiries").select("id", head)),
    cnt(sb.from("enquiries").select("id", head).gte("created_at", today.toISOString())),
    cnt(sb.from("orders").select("id", head)),
    cnt(sb.from("orders").select("id", head).not("status", "in", "(completed,cancelled)")),
    cnt(sb.from("orders").select("id", head).eq("status", "completed")),
    cnt(sb.from("document_requests").select("id", head).eq("status", "pending")),
    cnt(sb.from("orders").select("id", head).eq("status", "quote_requested")),
  ]);
  const canPay = u.permissions.includes("payments.view");
  const [{ data: pays }, { data: unpaid }, { data: recentOrders }] = await Promise.all([
    canPay ? sb.from("payments").select("id, amount, status, created_at, mode, orders(order_number, title)").eq("status", "captured").order("created_at", { ascending: false }).limit(500) : Promise.resolve({ data: [] as never[] }),
    sb.from("orders").select("total, amount_paid").in("payment_status", ["unpaid", "partial"]).neq("status", "cancelled"),
    sb.from("orders").select("id, order_number, title, status, created_at, profiles:customer_id(full_name)").order("created_at", { ascending: false }).limit(8),
  ]);
  const revenue = (pays ?? []).reduce((a, p) => a + Number(p.amount), 0);
  const monthRevenue = (pays ?? []).filter((p) => p.created_at >= monthStart).reduce((a, p) => a + Number(p.amount), 0);
  const pending = (unpaid ?? []).reduce((a, o) => a + Number(o.total) - Number(o.amount_paid), 0);
  return (
    <>
      {denied && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">You do not have permission to access that section ({denied}).</p>}
      <PageTitle title={`Good day, ${u.full_name.split(" ")[0] || "team"}`} sub="Business at a glance." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total customers" value={customers} hint={`${newCustomers} new this week`} />
        <Stat label="Total enquiries" value={enquiries} hint={`${todayEnq} today`} />
        <Stat label="Total orders" value={orders} hint={`${active} active`} />
        <Stat label="Completed services" value={completed} tone="accent" />
        <Stat label="Pending documents" value={pendingDocs} tone="amber" hint={`${quotes} quotes to prepare`} />
        {canPay && <Stat label="Pending payments" value={inr(pending)} tone="amber" />}
      </div>
      {canPay && <div className="mt-4 grid gap-4 sm:grid-cols-2"><Stat label="Total revenue (captured)" value={inr(revenue)} tone="accent" /><Stat label="This month" value={inr(monthRevenue)} tone="accent" /></div>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden"><div className="flex justify-between border-b border-slate-100 p-5"><h2 className="font-semibold">Recent orders</h2><Link href="/admin/orders" className="text-sm text-brand-700">All orders</Link></div>
          <ul className="divide-y divide-slate-100">{(recentOrders ?? []).map((o) => <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"><span className="min-w-0"><span className="block truncate text-sm font-medium">{o.title}</span><span className="text-xs text-slate-500">{o.order_number} · {(o.profiles as unknown as { full_name: string } | null)?.full_name}</span></span><StatusBadge status={o.status} /></Link></li>)}</ul>
        </section>
        {canPay && <section className="card overflow-hidden"><div className="flex justify-between border-b border-slate-100 p-5"><h2 className="font-semibold">Recent transactions</h2><Link href="/admin/payments" className="text-sm text-brand-700">All payments</Link></div>
          <ul className="divide-y divide-slate-100">{(pays ?? []).slice(0, 8).map((p) => <li key={p.id} className="flex justify-between gap-3 px-5 py-3 text-sm"><span><span className="block font-medium">{(p.orders as unknown as { title: string } | null)?.title}</span><span className="text-xs text-slate-500">{fmtDateTime(p.created_at)} · {p.mode}</span></span><span className="font-semibold text-accent-700">{inr(Number(p.amount), 2)}</span></li>)}</ul>
        </section>}
      </div>
    </>
  );
}
