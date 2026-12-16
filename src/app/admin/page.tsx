import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, Stat, StatusBadge } from "@/components/app/shell";
import { inr } from "@/lib/pricing";
import { fmtDateTime } from "@/lib/utils";
import { CheckCircle2 } from "lucide-react";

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
  const [docsToReview, newEnq, openTickets, unassigned, { data: reviewDocs }] = await Promise.all([
    cnt(sb.from("documents").select("id", head).eq("status", "uploaded").eq("is_deliverable", false)),
    cnt(sb.from("enquiries").select("id", head).eq("status", "new")),
    cnt(sb.from("support_tickets").select("id", head).eq("status", "open")),
    cnt(sb.from("orders").select("id", head).is("assigned_to", null).not("status", "in", "(completed,cancelled,enquiry_received)")),
    sb.from("documents").select("id, name, created_at, order_id, orders(order_number, title)").eq("status", "uploaded").eq("is_deliverable", false).not("order_id", "is", null).order("created_at").limit(5),
  ]);
  const todo = [
    { n: docsToReview, label: "documents to review", href: reviewDocs?.[0]?.order_id ? `/admin/orders/${reviewDocs[0].order_id}` : "/admin/orders" },
    { n: newEnq, label: "new enquiries", href: "/admin/enquiries?status=new" },
    { n: quotes, label: "quotations to prepare", href: "/admin/orders?status=quote_requested" },
    { n: openTickets, label: "open support tickets", href: "/admin/support" },
    { n: unassigned, label: "orders not assigned", href: "/admin/orders" },
  ].filter((t) => t.n > 0);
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
      <section className="card mb-6 p-5">
        <h2 className="font-semibold">Needs your attention</h2>
        {todo.length ? <div className="mt-3 flex flex-wrap gap-2">{todo.map((t) => <Link key={t.label} href={t.href} className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 hover:bg-amber-100"><strong className="text-base">{t.n}</strong>{t.label}</Link>)}</div>
          : <p className="mt-2 flex items-center gap-2 text-sm text-accent-700"><CheckCircle2 className="h-4 w-4" />All caught up – nothing is waiting on you.</p>}
        {(reviewDocs?.length ?? 0) > 0 && <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">{reviewDocs!.map((d) => { const ord = d.orders as unknown as { order_number: string; title: string } | null; return <li key={d.id}><Link href={`/admin/orders/${d.order_id}`} className="flex justify-between gap-3 py-2 hover:text-brand-700"><span className="truncate">Review <strong>{d.name}</strong> · {ord?.order_number} {ord?.title}</span><span className="shrink-0 text-xs text-slate-500">{fmtDateTime(d.created_at)}</span></Link></li>; })}</ul>}
      </section>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total customers" value={customers} hint={`${newCustomers} new this week`} />
        <Stat label="Total enquiries" value={enquiries} hint={`${todayEnq} today`} />
        <Stat label="Total orders" value={orders} hint={`${active} active`} />
        <Stat label="Completed services" value={completed} tone="accent" />
        <Stat label="Awaiting customer docs" value={pendingDocs} tone="amber" hint={`${quotes} quotes to prepare`} />
        {canPay && <Stat label="Pending payments" value={inr(pending)} tone="amber" />}
      </div>
      {canPay && <div className="mt-4 grid gap-4 sm:grid-cols-2"><Stat label="Total revenue (captured)" value={inr(revenue)} tone="accent" /><Stat label="This month" value={inr(monthRevenue)} tone="accent" /></div>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden"><div className="flex justify-between border-b border-slate-100 p-5"><h2 className="font-semibold">Recent orders</h2><Link href="/admin/orders" className="text-sm text-brand-700">All orders</Link></div>
          {!(recentOrders ?? []).length && <p className="p-5 text-sm text-slate-500">No orders yet. New bookings appear here.</p>}
          <ul className="divide-y divide-slate-100">{(recentOrders ?? []).map((o) => <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"><span className="min-w-0"><span className="block truncate text-sm font-medium">{o.title}</span><span className="text-xs text-slate-500">{o.order_number} · {(o.profiles as unknown as { full_name: string } | null)?.full_name}</span></span><StatusBadge status={o.status} /></Link></li>)}</ul>
        </section>
        {canPay && <section className="card overflow-hidden"><div className="flex justify-between border-b border-slate-100 p-5"><h2 className="font-semibold">Recent transactions</h2><Link href="/admin/payments" className="text-sm text-brand-700">All payments</Link></div>
          {!(pays ?? []).length && <p className="p-5 text-sm text-slate-500">No payments yet.</p>}
          <ul className="divide-y divide-slate-100">{(pays ?? []).slice(0, 8).map((p) => <li key={p.id} className="flex justify-between gap-3 px-5 py-3 text-sm"><span><span className="block font-medium">{(p.orders as unknown as { title: string } | null)?.title}</span><span className="text-xs text-slate-500">{fmtDateTime(p.created_at)} · {p.mode}</span></span><span className="font-semibold text-accent-700">{inr(Number(p.amount), 2)}</span></li>)}</ul>
        </section>}
      </div>
    </>
  );
}
