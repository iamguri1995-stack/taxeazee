import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, Stat, StatusBadge } from "@/components/app/shell";
import { inr } from "@/lib/pricing";
import { fmtDateTime } from "@/lib/utils";
export default async function Payments({ searchParams }: { searchParams: Promise<{ status?: string; from?: string; to?: string }> }) {
  const sp = await searchParams; await requireStaff("payments.view");
  const sb = await createSupabaseServer();
  let q = sb.from("payments").select("*, orders(id, order_number, title), profiles:customer_id(full_name)").order("created_at", { ascending: false }).limit(300);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.from) q = q.gte("created_at", sp.from);
  if (sp.to) q = q.lte("created_at", sp.to + "T23:59:59");
  const [{ data }, { data: refunds }] = await Promise.all([q, sb.from("refunds").select("amount, status")]);
  const sum = (st: string) => (data ?? []).filter((p) => p.status === st).reduce((a, p) => a + Number(p.amount), 0);
  const qs = new URLSearchParams({ from: sp.from ?? "", to: sp.to ?? "" }).toString();
  return (
    <>
      <PageTitle title="Payments" actions={<div className="flex gap-2"><a className="btn-outline btn-sm" href={`/api/reports/export?type=payments&${qs}`}>Export payments (Excel/CSV)</a><a className="btn-outline btn-sm" href={`/api/reports/export?type=invoices&${qs}`}>Export invoices</a></div>} />
      <div className="mb-4 grid gap-4 sm:grid-cols-4"><Stat label="Successful" value={inr(sum("captured"), 2)} tone="accent" /><Stat label="Failed attempts" value={(data ?? []).filter((p) => p.status === "failed").length} tone="amber" /><Stat label="Refunded" value={inr((refunds ?? []).filter((r) => r.status !== "failed").reduce((a, r) => a + Number(r.amount), 0), 2)} /><Stat label="Abandoned / pending" value={(data ?? []).filter((p) => p.status === "created").length} tone="slate" /></div>
      <form className="card mb-4 flex flex-wrap items-end gap-2 p-3">
        <div><label className="label" htmlFor="f">From</label><input id="f" type="date" name="from" defaultValue={sp.from} className="input" /></div><div><label className="label" htmlFor="t">To</label><input id="t" type="date" name="to" defaultValue={sp.to} className="input" /></div>
        <div><label className="label" htmlFor="s">Status</label><select id="s" name="status" defaultValue={sp.status ?? ""} className="input"><option value="">All</option>{["captured", "failed", "created", "refunded", "partially_refunded"].map((s) => <option key={s}>{s}</option>)}</select></div><button className="btn-primary">Filter</button></form>
      <div className="card overflow-x-auto"><table className="table min-w-[900px]"><thead><tr><th>Date</th><th>Order</th><th>Customer</th><th>Amount</th><th>Mode</th><th>Status</th><th>Reference</th></tr></thead>
        <tbody>{(data ?? []).map((p) => { const o = p.orders as { id: string; order_number: string; title: string } | null; return <tr key={p.id}><td className="text-sm">{fmtDateTime(p.created_at)}</td><td>{o && <Link href={`/admin/orders/${o.id}`} className="font-mono text-xs text-brand-700">{o.order_number}</Link>}<p className="text-xs text-slate-500">{o?.title}</p></td><td>{(p.profiles as { full_name: string } | null)?.full_name}</td><td className="font-medium">{inr(Number(p.amount), 2)}</td><td className="text-sm">{p.mode}{p.method && ` · ${p.method}`}</td><td><StatusBadge status={p.status} />{p.failure_reason && <p className="text-xs text-red-600">{p.failure_reason}</p>}{p.clarification_request && <p className="text-xs text-amber-700">Query raised</p>}</td><td className="font-mono text-xs">{p.razorpay_payment_id ?? p.reference ?? p.razorpay_order_id}</td></tr>; })}</tbody></table></div>
      <p className="mt-3 text-xs text-slate-500">To record an offline payment or issue a refund, open the order.</p>
    </>
  );
}
