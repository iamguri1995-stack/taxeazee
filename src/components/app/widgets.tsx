"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Download, Loader2, Star, Trash2, UploadCloud } from "lucide-react";
import Script from "next/script";

export function Uploader({ orderId, requestId, deliverable, label = "Upload document", maxMb = 10 }: { orderId?: string; requestId?: string; deliverable?: boolean; label?: string; maxMb?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setMsg("");
    for (const f of Array.from(files)) {
      if (!["application/pdf", "image/jpeg", "image/png"].includes(f.type)) { setMsg(`${f.name}: only PDF, JPG, PNG allowed`); continue; }
      if (f.size > maxMb * 1024 * 1024) { setMsg(`${f.name}: larger than ${maxMb} MB`); continue; }
      const fd = new FormData(); fd.append("file", f);
      if (orderId) fd.append("orderId", orderId); if (requestId) fd.append("requestId", requestId); if (deliverable) fd.append("deliverable", "1");
      const res = await fetch("/api/documents/upload", { method: "POST", body: fd });
      if (!res.ok) setMsg((await res.json().catch(() => ({}))).error || "Upload failed");
    }
    setBusy(false);
    if (ref.current) ref.current.value = "";
    router.refresh();
  }
  return (
    <div>
      <label className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-white p-5 text-center text-sm transition hover:border-brand-400 hover:bg-brand-50/40 ${busy ? "opacity-60" : ""}`}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}>
        {busy ? <Loader2 className="h-6 w-6 animate-spin text-brand-600" /> : <UploadCloud className="h-6 w-6 text-brand-600" aria-hidden />}
        <span className="font-semibold text-slate-800">{label}</span><span className="text-xs text-slate-500">PDF, JPG or PNG · max {maxMb} MB · drag & drop or click</span>
        <input ref={ref} type="file" multiple accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => onFiles(e.target.files)} disabled={busy} />
      </label>
      {msg && <p className="mt-2 text-sm text-red-600" role="alert">{msg}</p>}
    </div>
  );
}

export function DocActions({ id, canDelete }: { id: string; canDelete: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex gap-1">
      <a href={`/api/documents/${id}`} className="btn-ghost btn-sm" aria-label="Download"><Download className="h-4 w-4" /></a>
      {canDelete && <button className="btn-ghost btn-sm text-red-600" aria-label="Delete" disabled={busy} onClick={async () => { if (!confirm("Delete this document permanently?")) return; setBusy(true); await fetch(`/api/documents/${id}`, { method: "DELETE" }); router.refresh(); }}><Trash2 className="h-4 w-4" /></button>}
    </div>
  );
}

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: { error: { description: string } }) => void) => void } } }

export function PayButton({ orderId, label, allowAdvance, advanceLabel, business }: { orderId: string; label: string; allowAdvance?: boolean; advanceLabel?: string; business: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const router = useRouter();
  async function pay(mode: "full" | "advance") {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/payments/create-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, mode }) });
    const d = await res.json();
    if (!res.ok) { setBusy(false); setMsg({ t: "err", m: d.error }); return; }
    if (!window.Razorpay) { setBusy(false); setMsg({ t: "err", m: "Payment window failed to load. Check your connection and retry." }); return; }
    const rzp = new window.Razorpay({
      key: d.keyId, order_id: d.razorpayOrderId, amount: d.amount, currency: d.currency, name: business, description: `Order ${d.orderNumber}`, prefill: d.prefill, theme: { color: "#1f369e" },
      handler: async (r: Record<string, string>) => {
        const v = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
        const vd = await v.json();
        setBusy(false);
        if (v.status === 200) { setMsg({ t: "ok", m: "Payment verified. Thank you!" }); router.refresh(); }
        else if (v.status === 202) setMsg({ t: "ok", m: vd.message });
        else setMsg({ t: "err", m: vd.error || "Verification failed. If money was debited, it will be reconciled automatically – contact support." });
      },
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on("payment.failed", (r) => { setBusy(false); setMsg({ t: "err", m: `Payment failed: ${r.error.description}. You can try again.` }); });
    rzp.open();
  }
  return (
    <div>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <div className="flex flex-wrap gap-2">
        <button className="btn-accent px-6 py-3 text-base" disabled={busy} onClick={() => pay("full")}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{label}</button>
        {allowAdvance && <button className="btn-outline py-3" disabled={busy} onClick={() => pay("advance")}>{advanceLabel}</button>}
      </div>
      <p className="mt-2 text-xs text-slate-500">Secure payment via Razorpay · UPI, cards, net banking, wallets. We never see or store your card details.</p>
      {msg && <p className={`mt-2 text-sm ${msg.t === "ok" ? "text-accent-700" : "text-red-600"}`} role="status">{msg.m}</p>}
    </div>
  );
}

export function MessageBox({ action, placeholder = "Write a message…", button = "Send", extra }: { action: (body: string) => Promise<unknown>; placeholder?: string; button?: string; extra?: React.ReactNode }) {
  const [v, setV] = useState("");
  const [pending, start] = useTransition();
  return (
    <form onSubmit={(e) => { e.preventDefault(); start(async () => { await action(v); setV(""); }); }} className="space-y-2">
      <label className="sr-only" htmlFor="msgbox">{placeholder}</label>
      <textarea id="msgbox" className="input" rows={3} maxLength={4000} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} required />
      <div className="flex items-center justify-between gap-2">{extra}<button className="btn-primary btn-sm ml-auto" disabled={pending || !v.trim()}>{pending && <Loader2 className="h-3 w-3 animate-spin" />}{button}</button></div>
    </form>
  );
}

export function ActionButton({ action, children, className = "btn-outline btn-sm", confirmText }: { action: () => Promise<unknown>; children: React.ReactNode; className?: string; confirmText?: string }) {
  const [pending, start] = useTransition();
  return <button className={className} disabled={pending} onClick={() => { if (confirmText && !confirm(confirmText)) return; start(async () => { await action(); }); }}>{pending && <Loader2 className="h-3 w-3 animate-spin" />}{children}</button>;
}

export function FeedbackForm({ onSubmit }: { onSubmit: (rating: number, text: string) => Promise<unknown> }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  if (done) return <p className="text-sm text-accent-700">Thank you for your feedback!</p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); start(async () => { await onSubmit(rating, text); setDone(true); }); }} className="space-y-3">
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} stars`} onClick={() => setRating(n)}><Star className={`h-6 w-6 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} /></button>)}</div>
      <textarea className="input" rows={3} required maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="How was your experience?" aria-label="Feedback" />
      <p className="text-xs text-slate-500">With your permission, we may publish your feedback (first name and city only) on our website.</p>
      <button className="btn-primary btn-sm" disabled={pending}>Submit feedback</button>
    </form>
  );
}
