"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { buildQuote, inr } from "@/lib/pricing";

type S = { slug: string; name: string; fee: number; gov: number; gst: number; type: string };
export function PriceEstimator({ services }: { services: S[] }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [sel, setSel] = useState("");
  const items = picked.map((p) => services.find((s) => s.slug === p)!).filter(Boolean);
  const quotes = items.map((s) => buildQuote({ professionalFee: s.fee, governmentFee: s.gov, gstRate: s.gst }));
  const total = (k: "professionalFee" | "gst" | "governmentFee" | "total") => quotes.reduce((a, q) => a + q[k], 0);
  return (
    <div className="card p-6">
      <h2 className="text-2xl font-bold">Service price estimator</h2>
      <p className="mt-1 text-sm text-slate-600">Add the services you need to see an indicative total. “Starts at” prices may increase based on complexity.</p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="est-svc">Service</label>
        <select id="est-svc" className="input" value={sel} onChange={(e) => setSel(e.target.value)}>
          <option value="">Select a service…</option>
          {services.filter((s) => !picked.includes(s.slug)).map((s) => <option key={s.slug} value={s.slug}>{s.name} – {inr(s.fee)}</option>)}
        </select>
        <button className="btn-primary shrink-0" disabled={!sel} onClick={() => { setPicked([...picked, sel]); setSel(""); }}><Plus className="h-4 w-4" />Add</button>
      </div>
      {items.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <table className="table">
            <thead><tr><th>Service</th><th>Fee</th><th>GST</th><th>Govt. fee</th><th>Total</th><th /></tr></thead>
            <tbody>
              {items.map((s, i) => <tr key={s.slug}><td>{s.name}{s.type === "starting" && <span className="ml-1 text-xs text-slate-500">(from)</span>}</td><td>{inr(quotes[i].professionalFee)}</td><td>{inr(quotes[i].gst, 2)}</td><td>{inr(quotes[i].governmentFee)}</td><td className="font-semibold">{inr(quotes[i].total, 2)}</td><td><button aria-label={`Remove ${s.name}`} className="btn-ghost btn-sm" onClick={() => setPicked(picked.filter((p) => p !== s.slug))}><Trash2 className="h-4 w-4" /></button></td></tr>)}
              <tr className="bg-brand-50/60 font-semibold"><td>Estimated total</td><td>{inr(total("professionalFee"))}</td><td>{inr(total("gst"), 2)}</td><td>{inr(total("governmentFee"))}</td><td className="text-brand-800">{inr(total("total"), 2)}</td><td /></tr>
            </tbody>
          </table>
          <Link href="/contact" className="btn-outline mt-4">Request a combined quote</Link>
        </div>
      )}
    </div>
  );
}
