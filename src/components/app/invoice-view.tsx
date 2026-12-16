import { inr } from "@/lib/pricing";
import { fmtDate } from "@/lib/utils";
import type { Settings } from "@/lib/types";
import { PrintButton } from "./print-button";
type Inv = { invoice_number: string; issued_at: string; billing: Record<string, string | null>; items: { description: string; kind: string; amount: number }[]; taxable_value: number; cgst: number; sgst: number; igst: number; government_fee: number; total: number; orders?: { order_number: string } | null; payments?: { razorpay_payment_id: string | null; reference: string | null; method: string | null; mode: string } | null };
export function InvoiceView({ inv, settings }: { inv: Inv; settings: Settings }) {
  const b = settings.business; const c = inv.billing;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-4 flex justify-end"><PrintButton /></div>
      <article className="card p-8 print:border-0 print:shadow-none">
        <header className="flex flex-wrap justify-between gap-6 border-b border-slate-200 pb-6">
          <div><p className="font-display text-2xl font-bold text-slate-900">{b.name}</p><p className="mt-1 text-sm text-slate-600">{b.address}</p>{b.gstin && <p className="text-sm text-slate-600">GSTIN: {b.gstin}</p>}{b.email && <p className="text-sm text-slate-600">{b.email}</p>}</div>
          <div className="text-right"><p className="text-xl font-bold text-brand-800">{b.gstin ? "TAX INVOICE" : "INVOICE / RECEIPT"}</p><p className="mt-1 text-sm">No. <strong>{inv.invoice_number}</strong></p><p className="text-sm">Date: {fmtDate(inv.issued_at)}</p>{inv.orders && <p className="text-sm">Order: {inv.orders.order_number}</p>}</div>
        </header>
        <section className="grid gap-4 py-6 text-sm sm:grid-cols-2">
          <div><p className="text-xs font-semibold uppercase text-slate-500">Billed to</p><p className="mt-1 font-semibold">{c.business_name || c.full_name}</p>{c.business_name && <p>{c.full_name}</p>}<p className="text-slate-600">{[c.address, c.city, c.state, c.pincode].filter(Boolean).join(", ")}</p>{c.gstin && <p>GSTIN: {c.gstin}</p>}{c.email && <p className="text-slate-600">{c.email}</p>}</div>
          <div className="sm:text-right"><p className="text-xs font-semibold uppercase text-slate-500">Place of supply</p><p className="mt-1">{c.place_of_supply}</p><p className="mt-2 text-xs text-slate-500">SAC: {settings.invoice.sac}</p></div>
        </section>
        <table className="w-full text-sm"><thead><tr className="border-y border-slate-200 bg-slate-50 text-left"><th className="p-2">Description</th><th className="p-2 text-right">Amount</th></tr></thead>
          <tbody>{inv.items.map((i, k) => <tr key={k} className="border-b border-slate-100"><td className="p-2">{i.description}</td><td className="p-2 text-right tabular-nums">{inr(Number(i.amount), 2)}</td></tr>)}</tbody></table>
        <dl className="ml-auto mt-4 max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><dt>Taxable value</dt><dd>{inr(Number(inv.taxable_value), 2)}</dd></div>
          {Number(inv.cgst) > 0 && <div className="flex justify-between"><dt>CGST</dt><dd>{inr(Number(inv.cgst), 2)}</dd></div>}
          {Number(inv.sgst) > 0 && <div className="flex justify-between"><dt>SGST/UTGST</dt><dd>{inr(Number(inv.sgst), 2)}</dd></div>}
          {Number(inv.igst) > 0 && <div className="flex justify-between"><dt>IGST</dt><dd>{inr(Number(inv.igst), 2)}</dd></div>}
          {Number(inv.government_fee) > 0 && <div className="flex justify-between"><dt>Government fee (reimbursement, at actuals)</dt><dd>{inr(Number(inv.government_fee), 2)}</dd></div>}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>Total paid</dt><dd>{inr(Number(inv.total), 2)}</dd></div>
        </dl>
        {inv.payments && <p className="mt-6 text-xs text-slate-500">Payment: {inv.payments.mode === "offline" ? "Offline" : `Online (${inv.payments.method ?? "Razorpay"})`} · Ref: {inv.payments.razorpay_payment_id ?? inv.payments.reference ?? "—"}</p>}
        <p className="mt-6 text-xs text-slate-500">This is a computer-generated document. Government fees are collected as a pure agent at actuals and are not subject to GST.</p>
      </article>
    </div>
  );
}
