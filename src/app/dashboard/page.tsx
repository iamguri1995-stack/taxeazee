import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, Stat, StatusBadge } from "@/components/app/shell";
import { Empty } from "@/components/ui/misc";
import { inr } from "@/lib/pricing";
import { fmtDateTime } from "@/lib/utils";
import { getServices } from "@/lib/data";
import { ArrowRight } from "lucide-react";

export default async function Overview() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const [{ data: orders }, { data: requests }, { data: history }, { data: stages }] = await Promise.all([
    sb.from("orders").select("id, order_number, title, status, total, amount_paid, payment_status, created_at").eq("customer_id", u.id).order("created_at", { ascending: false }),
    sb.from("document_requests").select("id, name, order_id, orders!inner(customer_id, order_number)").eq("status", "pending").eq("orders.customer_id", u.id),
    sb.from("order_status_history").select("id, to_status, created_at, orders!inner(order_number, title, customer_id, id)").eq("orders.customer_id", u.id).order("created_at", { ascending: false }).limit(8),
    sb.from("workflow_stages").select("code,label"),
  ]);
  const o = orders ?? [];
  const label = (c: string) => stages?.find((s) => s.code === c)?.label ?? c;
  const active = o.filter((x) => !["completed", "cancelled"].includes(x.status));
  const due = o.filter((x) => x.payment_status !== "not_applicable" && x.status !== "cancelled").reduce((a, x) => a + Math.max(0, Number(x.total) - Number(x.amount_paid)), 0);
  return (
    <>
      <PageTitle title={`Welcome, ${u.full_name.split(" ")[0] || "there"} 👋`} sub="Here’s where all your services stand." actions={<Link href="/services" className="btn-primary">Book a new service</Link>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Services purchased" value={o.length} />
        <Stat label="Active applications" value={active.length} />
        <Stat label="Pending documents" value={requests?.length ?? 0} tone="amber" />
        <Stat label="Completed" value={o.filter((x) => x.status === "completed").length} tone="accent" />
        <Stat label="Pending payments" value={inr(due)} tone="amber" />
      </div>
      {(requests?.length ?? 0) > 0 && (
        <div className="card mt-6 border-amber-200 bg-amber-50 p-5">
          <p className="font-semibold text-amber-900">Action needed: documents requested</p>
          <ul className="mt-2 space-y-1 text-sm">{requests!.map((r) => <li key={r.id}><Link className="text-amber-900 underline" href={`/dashboard/orders/${r.order_id}`}>{r.name} – {(r.orders as unknown as { order_number: string }).order_number}</Link></li>)}</ul>
        </div>
      )}
      {o.length === 0 && <GetStarted />}
      {o.length > 0 && <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 p-5"><h2 className="font-semibold">Active services</h2><Link href="/dashboard/orders" className="text-sm text-brand-700">View all</Link></div>
          {active.length ? <ul className="divide-y divide-slate-100">{active.slice(0, 6).map((x) => (
            <li key={x.id}><Link href={`/dashboard/orders/${x.id}`} className="flex items-center justify-between gap-3 p-5 hover:bg-slate-50"><span><span className="block font-medium text-slate-900">{x.title}</span><span className="text-xs text-slate-500">{x.order_number}</span></span><StatusBadge status={x.status} label={label(x.status)} /></Link></li>
          ))}</ul> : <div className="p-5"><Empty title="No active services" sub="Book a service to get started." /></div>}
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Recent activity</h2>
          {history?.length ? <ol className="space-y-4">{history.map((h) => { const ord = h.orders as unknown as { order_number: string; title: string; id: string }; return (
            <li key={h.id} className="flex gap-3"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" /><div><p className="text-sm text-slate-800"><Link href={`/dashboard/orders/${ord.id}`} className="font-medium">{ord.title}</Link> → {label(h.to_status)}</p><p className="text-xs text-slate-500">{fmtDateTime(h.created_at)}</p></div></li>
          ); })}</ol> : <p className="text-sm text-slate-500">No activity yet.</p>}
        </section>
      </div>}
    </>
  );
}

async function GetStarted() {
  const popular = (await getServices()).filter((x) => x.is_popular).slice(0, 6);
  const steps = [["Choose a service", "Pick what you need and see the full price upfront."], ["Pay & upload documents", "Pay securely and upload documents to your private vault."], ["Track until done", "Get updates here, by email and WhatsApp, until it is filed."]];
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_1.3fr]">
      <section className="card p-6">
        <h2 className="text-lg font-semibold">How it works</h2>
        <ol className="mt-4 space-y-4">{steps.map(([t, d], i) => <li key={t} className="flex gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">{i + 1}</span><div><p className="font-medium text-slate-900">{t}</p><p className="text-sm text-slate-600">{d}</p></div></li>)}</ol>
        <Link href="/services" className="btn-primary mt-6 w-full">Browse all services</Link>
      </section>
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Popular services</h2>
        <p className="mt-1 text-sm text-slate-500">Book in under two minutes.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">{popular.map((x) => (
          <li key={x.id}><Link href={`/book/${x.slug}`} className="group flex h-full items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50/40"><span><span className="block font-medium text-slate-900">{x.name}</span><span className="text-sm text-slate-500">{x.pricing_type === "quote" ? "Get a quote" : `${x.pricing_type === "starting" ? "From " : ""}${inr(Number(x.special_price ?? x.professional_fee))}`}</span></span><ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700" /></Link></li>
        ))}</ul>
      </section>
    </div>
  );
}
