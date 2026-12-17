"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { compareRegimes, emptyTaxInput } from "@/lib/tax/engine";
import type { TaxRuleSet } from "@/lib/tax/types";
import { calculateGst, GST_RATES, gstRateLabel } from "@/lib/gst";
import { inr } from "@/lib/pricing";

export function QuickTax({ rules }: { rules: TaxRuleSet }) {
  const [salary, setSalary] = useState(1500000);
  const [ded, setDed] = useState(150000);
  const r = useMemo(() => { const i = emptyTaxInput(); i.salary.gross = salary; i.deductions.sec80C = ded; return compareRegimes(rules, i); }, [salary, ded, rules]);
  return (
    <div className="card p-6">
      <p className="eyebrow">Income Tax · FY {rules.fy}</p>
      <h3 className="mt-2 text-xl font-bold">Old vs New regime in seconds</h3>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="qt-s">Annual salary (₹)</label><input id="qt-s" type="number" min={0} className="input" value={salary || ""} onChange={(e) => setSalary(Number(e.target.value))} /></div>
        <div><label className="label" htmlFor="qt-d">80C investments (₹)</label><input id="qt-d" type="number" min={0} className="input" value={ded || ""} onChange={(e) => setDed(Number(e.target.value))} /></div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {(["old", "new"] as const).map((k) => (
          <div key={k} className={`rounded-xl border p-4 ${r.recommended === k ? "border-accent-400 bg-accent-50" : "border-slate-200"}`}>
            <p className="text-xs font-medium text-slate-500">{k === "old" ? "Old regime" : "New regime"}</p>
            <p className="text-xl font-bold text-slate-900">{inr(r[k].totalTax)}</p>
            {r.recommended === k && <p className="text-xs font-semibold text-accent-700">Lower tax</p>}
          </div>
        ))}
      </div>
      <Link href="/calculators/income-tax" className="btn-outline mt-5 w-full">Open full calculator</Link>
    </div>
  );
}

export function QuickGst() {
  const [amt, setAmt] = useState(10000);
  const [rate, setRate] = useState(18);
  const r = calculateGst({ amount: amt || 0, rate, mode: "exclusive", supplyType: "intra" });
  return (
    <div className="card p-6">
      <p className="eyebrow">GST Calculator</p>
      <h3 className="mt-2 text-xl font-bold">Add GST to any amount</h3>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="qg-a">Taxable amount (₹)</label><input id="qg-a" type="number" min={0} className="input" value={amt || ""} onChange={(e) => setAmt(Number(e.target.value))} /></div>
        <div><label className="label" htmlFor="qg-r">GST rate</label><select id="qg-r" className="input" value={rate} onChange={(e) => setRate(Number(e.target.value))}>{GST_RATES.map((x) => <option key={x} value={x}>{gstRateLabel(x)}</option>)}</select></div>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">CGST</dt><dd className="font-bold">{inr(r.cgst, 2)}</dd></div>
        <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">SGST</dt><dd className="font-bold">{inr(r.sgst, 2)}</dd></div>
        <div className="rounded-xl bg-brand-50 p-3"><dt className="text-xs text-brand-700">Total</dt><dd className="font-bold text-brand-800">{inr(r.invoiceAmount, 2)}</dd></div>
      </dl>
      <Link href="/calculators/gst" className="btn-outline mt-5 w-full">Open full GST calculator</Link>
    </div>
  );
}
