"use client";
import { useState, useTransition } from "react";
import { Check, Loader2, Tag } from "lucide-react";
import { createOrder, previewQuote } from "@/lib/actions/booking";
import { inr, type Quote } from "@/lib/pricing";
import type { BookingQuestion } from "@/lib/types";

type Props = { kind: "service" | "package"; slug: string; title: string; isQuote: boolean; questions: BookingQuestion[]; initialQuote: Quote | null; documents: string[]; extras: { label: string; amount: number; optional?: boolean }[] };

export function BookingWizard(p: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [coupon, setCoupon] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [quote, setQuote] = useState<Quote | null>(p.initialQuote);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const steps = ["Your details", p.isQuote ? "Review request" : "Review price", "Confirm"];

  const refresh = (code = coupon, ex = chosen) => start(async () => {
    const q = await previewQuote({ kind: p.kind, slug: p.slug }, code, ex);
    if ("error" in q) setMsg(q.error); else { setQuote(q); setMsg(q.couponError ?? (q.discount ? "Coupon applied" : "")); }
  });
  const missing = p.questions.find((q) => q.required && !answers[q.key]?.trim());

  return (
    <div className="card overflow-hidden">
      <ol className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold sm:text-sm">
        {steps.map((s, i) => <li key={s} className={`flex items-center justify-center gap-2 px-2 py-3 ${i === step ? "text-brand-800" : i < step ? "text-accent-700" : "text-slate-400"}`}><span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${i < step ? "bg-accent-600 text-white" : i === step ? "bg-brand-700 text-white" : "bg-slate-200"}`}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span><span className="hidden sm:inline">{s}</span></li>)}
      </ol>
      <div className="p-6">
        {step === 0 && (
          <div className="space-y-4">
            {p.questions.map((q) => (
              <div key={q.key}>
                <label className="label" htmlFor={`q-${q.key}`}>{q.label}{q.required && " *"}</label>
                {q.type === "select" ? (
                  <select id={`q-${q.key}`} className="input" value={answers[q.key] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })}><option value="">Select…</option>{q.options?.map((o) => <option key={o}>{o}</option>)}</select>
                ) : q.type === "textarea" ? (
                  <textarea id={`q-${q.key}`} className="input" rows={3} maxLength={2000} value={answers[q.key] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })} />
                ) : (
                  <input id={`q-${q.key}`} className="input" type={q.type === "number" ? "number" : "text"} maxLength={200} value={answers[q.key] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })} />
                )}
                {q.help && <p className="mt-1 text-xs text-slate-500">{q.help}</p>}
              </div>
            ))}
            <div><label className="label" htmlFor="notes">Anything else we should know?</label><textarea id="notes" className="input" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" /></div>
            <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Only provide information needed for this service. Never share government portal passwords or OTPs.</p>
            <button className="btn-primary w-full" disabled={Boolean(missing)} onClick={() => setStep(1)}>{missing ? `Please answer: ${missing.label}` : "Continue"}</button>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-5">
            {p.isQuote ? (
              <p className="rounded-xl bg-brand-50 p-4 text-sm text-brand-900">This service is priced after reviewing your requirement. Submit your request and we will share a detailed quotation in your dashboard. You pay only after accepting it.</p>
            ) : quote && (
              <>
                {p.extras.filter((e) => e.optional).length > 0 && (
                  <fieldset><legend className="label">Optional add-ons</legend>{p.extras.filter((e) => e.optional).map((e) => (
                    <label key={e.label} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm"><span className="flex items-center gap-2"><input type="checkbox" checked={chosen.includes(e.label)} onChange={(ev) => { const n = ev.target.checked ? [...chosen, e.label] : chosen.filter((x) => x !== e.label); setChosen(n); refresh(coupon, n); }} />{e.label}</span><span className="font-medium">{inr(e.amount)}</span></label>
                  ))}</fieldset>
                )}
                <table className="w-full text-sm"><tbody>
                  {quote.lines.map((l) => <tr key={l.label} className="border-b border-slate-100"><td className="py-2 text-slate-600">{l.label}</td><td className={`py-2 text-right font-medium tabular-nums ${l.amount < 0 ? "text-accent-700" : ""}`}>{inr(l.amount, 2)}</td></tr>)}
                  <tr><td className="pt-3 text-base font-semibold text-slate-900">Total payable</td><td className="pt-3 text-right text-xl font-bold text-slate-900">{inr(quote.total, 2)}</td></tr>
                </tbody></table>
                <div className="flex gap-2"><label className="sr-only" htmlFor="coupon">Coupon code</label><div className="relative flex-1"><Tag className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden /><input id="coupon" className="input pl-9 uppercase" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} /></div><button className="btn-outline" disabled={!coupon || pending} onClick={() => refresh()}>Apply</button></div>
                {msg && <p className={`text-sm ${quote.couponError ? "text-red-600" : "text-accent-700"}`} role="status">{msg}</p>}
              </>
            )}
            <div className="flex gap-2"><button className="btn-outline" onClick={() => setStep(0)}>Back</button><button className="btn-primary flex-1" onClick={() => setStep(2)}>Continue</button></div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-5">
            <p className="text-slate-700">After you confirm, your order is created and you will be taken to your order page to {p.isQuote ? "upload documents while we prepare your quotation" : "pay securely and upload documents"}.</p>
            {p.documents.length > 0 && <div><p className="label">Keep these documents ready</p><ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">{p.documents.map((d) => <li key={d}>{d}</li>)}</ul></div>}
            {msg && step === 2 && <p className="text-sm text-red-600" role="alert">{msg}</p>}
            <div className="flex gap-2">
              <button className="btn-outline" onClick={() => setStep(1)}>Back</button>
              <button className="btn-primary flex-1 py-3" disabled={pending} onClick={() => start(async () => { const r = await createOrder({ kind: p.kind, slug: p.slug, coupon: quote?.discount ? coupon : undefined, answers, extras: chosen, notes }); if (r?.error) setMsg(r.error); })}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}{p.isQuote ? "Submit quotation request" : `Confirm order${quote ? ` · ${inr(quote.total, 2)}` : ""}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
