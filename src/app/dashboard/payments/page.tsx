import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, Stat, StatusBadge } from "@/components/app/shell";
import { MessageBox } from "@/components/app/widgets";
import { Empty } from "@/components/ui/misc";
import { requestPaymentClarification } from "@/lib/actions/customer";
import { inr } from "@/lib/pricing";
import { fmtDateTime } from "@/lib/utils";
export default async function Payments() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const [{ data: pays }, { data: invs }, { data: orders }] = await Promise.all([
    sb.from("payments").select("*, orders(order_number, title)").eq("customer_id", u.id).neq("status", "created").order("created_at", { ascending: false }),
    sb.from("invoices").select("id, invoice_number, total, issued_at, orders(order_number)").eq("customer_id", u.id).order("issued_at", { ascending: false }),
    sb.from("orders").select("id, order_number, title, total, amount_paid, status, payment_status").eq("customer_id", u.id).in("payment_status", ["unpaid", "partial"]).neq("status", "cancelled"),
  ]);
  const outstanding = (orders ?? []).reduce((a, o) => a + Number(o.total) - Number(o.amount_paid), 0);
  return (
    <>
      <PageTitle title="Payments & invoices" />
      <div className="mb-6 grid gap-4 sm:grid-cols-3"><Stat label="Outstanding" value={inr(outstanding, 2)} tone="amber" /><Stat label="Total paid" value={inr((pays ?? []).filter((p) => p.status === "captured").reduce((a, p) => a + Number(p.amount), 0), 2)} tone="accent" /><Stat label="Invoices" value={invs?.length ?? 0} /></div>
      {(orders?.length ?? 0) > 0 && <section className="card mb-6 p-5"><h2 className="mb-3 font-semibold">Outstanding amounts</h2><ul className="divide-y divide-slate-100">{orders!.map((o) => <li key={o.id} className="flex items-center justify-between py-3 text-sm"><span>{o.title} <span className="text-slate-500">({o.order_number})</span></span><span className="flex items-center gap-3"><strong>{inr(Number(o.total) - Number(o.amount_paid), 2)}</strong><Link href={`/dashboard/orders/${o.id}`} className="btn-accent btn-sm">Pay now</Link></span></li>)}</ul></section>}
      <section className="card mb-6 overflow-x-auto"><h2 className="p-5 pb-0 font-semibold">Payment history</h2>
        {pays?.length ? <table className="table mt-3 min-w-[700px]"><thead><tr><th>Date</th><th>Order</th><th>Amount</th><th>Method</th><th>Status</th><th>Reference</th><th>Query</th></tr></thead><tbody>{pays.map((p) => (
          <tr key={p.id}><td>{fmtDateTime(p.created_at)}</td><td>{(p.orders as { order_number: string } | null)?.order_number}</td><td className="font-medium">{inr(Number(p.amount), 2)}</td><td className="capitalize">{p.mode === "offline" ? "Offline" : p.method ?? "—"}</td><td><StatusBadge status={p.status} /></td><td className="font-mono text-xs">{p.razorpay_payment_id ?? p.reference ?? "—"}</td>
            <td className="min-w-[220px]">{p.clarification_request ? <p className="text-xs text-slate-600">Sent: {p.clarification_request}</p> : <details><summary className="cursor-pointer text-xs text-brand-700">Ask about this payment</summary><div className="mt-2"><MessageBox action={requestPaymentClarification.bind(null, p.id)} placeholder="Describe the issue" button="Send" /></div></details>}</td></tr>
        ))}</tbody></table> : <div className="p-5"><Empty title="No payments yet" /></div>}
      </section>
      <section className="card p-5"><h2 className="mb-3 font-semibold">Invoices & receipts</h2>
        {invs?.length ? <ul className="divide-y divide-slate-100">{invs.map((i) => <li key={i.id} className="flex items-center justify-between py-3 text-sm"><span><span className="font-medium">{i.invoice_number}</span> <span className="text-slate-500">· {(i.orders as unknown as { order_number: string } | null)?.order_number} · {fmtDateTime(i.issued_at)}</span></span><span className="flex items-center gap-3">{inr(Number(i.total), 2)}<Link href={`/dashboard/invoices/${i.id}`} className="btn-outline btn-sm">View / download</Link></span></li>)}</ul> : <p className="text-sm text-slate-500">Invoices are generated automatically after each payment.</p>}
      </section>
    </>
  );
}
