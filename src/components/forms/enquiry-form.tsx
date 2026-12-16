"use client";
import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

export function EnquiryForm({ services, defaultService, source = "website", compact }: { services: { slug: string; name: string }[]; defaultService?: string; source?: string; compact?: boolean }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("loading"); setError("");
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries());
    const res = await fetch("/api/enquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, consent: fd.get("consent") === "on", source }) });
    const json = await res.json().catch(() => ({}));
    if (res.ok) setState("done");
    else { setState("error"); setError(json.error || "Something went wrong. Please try again or contact us on WhatsApp."); }
  }
  if (state === "done") return (
    <div className="flex flex-col items-center rounded-2xl bg-accent-50 p-8 text-center">
      <CheckCircle2 className="h-10 w-10 text-accent-600" aria-hidden />
      <p className="mt-3 text-lg font-semibold text-slate-900">Thank you! We have received your request.</p>
      <p className="mt-1 text-sm text-slate-600">A member of our team will contact you during business hours.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate={false}>
      <div><label className="label" htmlFor="eq-name">Full name *</label><input id="eq-name" name="name" required minLength={2} maxLength={100} className="input" autoComplete="name" /></div>
      <div><label className="label" htmlFor="eq-phone">Mobile number *</label><input id="eq-phone" name="phone" required pattern="[6-9][0-9]{9}" title="10-digit Indian mobile number" inputMode="numeric" maxLength={10} className="input" autoComplete="tel-national" /></div>
      <div><label className="label" htmlFor="eq-email">Email</label><input id="eq-email" name="email" type="email" maxLength={150} className="input" autoComplete="email" /></div>
      <div><label className="label" htmlFor="eq-service">Service needed</label>
        <select id="eq-service" name="service_slug" defaultValue={defaultService ?? ""} className="input">
          <option value="">Not sure / general consultation</option>
          {services.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
        </select>
      </div>
      {!compact && <div className="sm:col-span-2"><label className="label" htmlFor="eq-msg">Message</label><textarea id="eq-msg" name="message" rows={3} maxLength={2000} className="input" placeholder="Briefly describe what you need" /></div>}
      <input type="text" name="website" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />
      <label className="flex items-start gap-2 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 rounded border-slate-300" />
        <span>I consent to being contacted by phone, email or WhatsApp about this enquiry, and I have read the <a href="/privacy" className="underline">Privacy Policy</a>.</span>
      </label>
      {state === "error" && <p className="text-sm text-red-600 sm:col-span-2" role="alert">{error}</p>}
      <button className="btn-primary sm:col-span-2" disabled={state === "loading"}>{state === "loading" && <Loader2 className="h-4 w-4 animate-spin" />}Request free consultation</button>
    </form>
  );
}
