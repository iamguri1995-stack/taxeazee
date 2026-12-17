"use client";
import Link from "next/link";
import { useState } from "react";
import { Download, Info } from "lucide-react";
import { calculateGst, gstRateLabel, STATES } from "@/lib/gst";
import { inr } from "@/lib/pricing";
import { makePdf, rs } from "./pdf";

export function GstCalculator({ rates, business }: { rates: number[]; business: string }) {
  const [amount, setAmount] = useState(10000);
  const [rate, setRate] = useState(18);
  const [mode, setMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [supplyType, setSupplyType] = useState<"intra" | "inter">("intra");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const r = calculateGst({ amount: amount || 0, rate, mode, supplyType, supplierState: from || undefined, recipientState: to || undefined });
  const stateName = (c: string) => STATES.find((s) => s.code === c)?.name ?? "—";

  const pdf = () => makePdf({
    business, title: "GST Calculation", filename: "gst-calculation.pdf",
    subtitle: `${mode === "exclusive" ? "GST added to base amount" : "GST removed from inclusive amount"} · ${r.supplyType === "intra" ? "Intra-state" : "Inter-state"} supply${from ? ` · Supplier: ${stateName(from)}` : ""}${to ? ` · Recipient: ${stateName(to)}` : ""}`,
    tables: [{ head: ["Particulars", "Amount"], body: [["Taxable value", rs(r.taxableValue, 2)], ["GST rate", `${rate}%`], ["CGST", rs(r.cgst, 2)], [r.stateTaxLabel, rs(r.sgst, 2)], ["IGST", rs(r.igst, 2)], ["Total GST", rs(r.totalGst, 2)], ["Invoice amount", rs(r.invoiceAmount, 2)]] }],
    notes: ["This is a mathematical calculation. The legally applicable GST rate depends on the HSN/SAC classification of the goods or services and the applicable notifications. Place of supply rules determine whether IGST or CGST+SGST applies."],
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="card space-y-5 p-6">
        <div role="radiogroup" aria-label="Calculation mode" className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {([["exclusive", "Add GST"], ["inclusive", "Remove GST"]] as const).map(([k, l]) => (
            <button key={k} role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={`rounded-lg py-2 text-sm font-semibold transition ${mode === k ? "bg-white text-brand-800 shadow-sm" : "text-slate-600"}`}>{l}</button>
          ))}
        </div>
        <div><label className="label" htmlFor="g-amt">{mode === "exclusive" ? "Taxable amount (excluding GST)" : "Inclusive amount (including GST)"}</label>
          <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₹</span><input id="g-amt" type="number" min={0} className="input pl-7 text-lg" value={amount || ""} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} /></div>
        </div>
        <div>
          <p className="label">GST rate</p>
          <div className="flex flex-wrap gap-2">{rates.map((x) => <button key={x} onClick={() => setRate(x)} aria-pressed={rate === x} className={`rounded-lg border px-3.5 py-2 text-sm font-semibold ${rate === x ? "border-brand-600 bg-brand-700 text-white" : "border-slate-300 bg-white hover:border-brand-400"}`}>{gstRateLabel(x)}</button>)}</div>
          <p className="mt-2 text-xs text-slate-500">From 22 Sep 2025 the main GST slabs are 5% and 18%, plus 40% for specified luxury and sin goods. 12% and 28% (old) are for invoices before that date and for tobacco items still taxed at the old rate plus cess.</p>
        </div>
        <div><label className="label" htmlFor="g-type">Transaction type</label>
          <select id="g-type" className="input" value={from && to ? r.supplyType : supplyType} onChange={(e) => setSupplyType(e.target.value as "intra" | "inter")} disabled={Boolean(from && to)}>
            <option value="intra">Intra-state (CGST + SGST/UTGST)</option><option value="inter">Inter-state (IGST)</option>
          </select>
          {from && to && <p className="mt-1 text-xs text-slate-500">Determined automatically from the selected states.</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="g-from">State of supplier (optional)</label><select id="g-from" className="input" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">—</option>{STATES.map((s) => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}</select></div>
          <div><label className="label" htmlFor="g-to">State of recipient / place of supply (optional)</label><select id="g-to" className="input" value={to} onChange={(e) => setTo(e.target.value)}><option value="">—</option>{STATES.map((s) => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}</select></div>
        </div>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start" aria-live="polite">
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-br from-brand-800 to-brand-950 p-5 text-white"><p className="text-sm text-brand-200">Final invoice amount</p><p className="text-4xl font-bold">{inr(r.invoiceAmount, 2)}</p><p className="mt-1 text-sm text-brand-200">{r.supplyType === "intra" ? "Intra-state supply" : "Inter-state supply"} · GST @ {rate}%</p></div>
          <dl className="divide-y divide-slate-100 p-5 text-sm">
            {[["Taxable value", r.taxableValue], [`CGST @ ${rate / 2}%`, r.cgst], [`${r.stateTaxLabel} @ ${rate / 2}%`, r.sgst], [`IGST @ ${rate}%`, r.igst], ["Total GST", r.totalGst]].map(([l, v]) => (
              <div key={l as string} className="flex justify-between py-2"><dt className="text-slate-600">{l}</dt><dd className="font-semibold tabular-nums">{inr(v as number, 2)}</dd></div>
            ))}
          </dl>
        </div>
        <button className="btn-outline w-full" onClick={pdf}><Download className="h-4 w-4" />Download PDF</button>
        <div className="card grid grid-cols-2 gap-2 border-accent-200 bg-accent-50 p-5">
          <p className="col-span-2 font-semibold text-slate-900">Need help with GST?</p>
          <Link href="/book/gstr-3b-filing" className="btn-accent">File GST returns</Link>
          <Link href="/book/new-gst-registration" className="btn-outline">GST registration</Link>
        </div>
        <p className="flex gap-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-600"><Info className="h-4 w-4 shrink-0" aria-hidden />This is a mathematical calculation. The legally applicable rate depends on HSN/SAC classification and notifications, and IGST vs CGST+SGST depends on place-of-supply rules. Consult us to determine the correct rate.</p>
      </aside>
    </div>
  );
}
