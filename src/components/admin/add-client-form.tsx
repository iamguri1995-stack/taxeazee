"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { AlertTriangle, CheckCircle2, CloudDownload, Loader2, Search } from "lucide-react";
import { Msg, Submit } from "@/components/forms/auth-forms";
import { addClient } from "@/lib/actions/admin";
import { ENTITY_TYPES } from "@/lib/constants";

type Facts = { gstin: string; valid: boolean; error: string | null; state: string; pan: string | null; panHolder: string | null; entityType: string | null };
type Online = { ok: true; data: { legalName: string; tradeName: string; status: string; constitution: string; entityType: string | null; registeredOn: string; address: string; city: string; pincode: string; state: string } } | { ok: false; error: string };
type CheckResult = { facts: Facts; existing: { id: string; full_name: string; business_name: string | null } | null; online: Online | null; onlineAvailable: boolean };

const EMPTY = { full_name: "", business_name: "", entity_type: "", pan: "", phone: "", email: "", address: "", city: "", state: "", pincode: "" };

export function AddClientForm() {
  const [state, act] = useActionState(addClient, undefined);
  const [gstin, setGstin] = useState("");
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState<"" | "check" | "online">("");
  const [res, setRes] = useState<CheckResult | null>(null);
  const [netErr, setNetErr] = useState("");
  const [source, setSource] = useState("manual");
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function check(online: boolean) {
    setBusy(online ? "online" : "check"); setNetErr("");
    try {
      const r = await fetch(`/api/admin/gstin?gstin=${encodeURIComponent(gstin)}${online ? "&online=1" : ""}`);
      const j = (await r.json()) as CheckResult & { error?: string };
      if (!r.ok) { setNetErr(j.error ?? "Could not check the GSTIN"); return; }
      setRes(j);
      if (j.facts.valid) {
        // Fill only what is empty, so staff edits are never overwritten.
        setF((x) => ({ ...x, pan: x.pan || j.facts.pan || "", state: x.state || j.facts.state, entity_type: x.entity_type || j.facts.entityType || "" }));
        setSource("gstin");
      }
      if (j.online?.ok) {
        const d = j.online.data;
        setF((x) => ({
          ...x, full_name: x.full_name || d.legalName, business_name: x.business_name || d.tradeName || d.legalName,
          entity_type: d.entityType || x.entity_type, address: x.address || d.address, city: x.city || d.city, pincode: x.pincode || d.pincode, state: x.state || d.state,
        }));
        setSource("gst_lookup");
      }
    } catch { setNetErr("Network problem – please try again"); } finally { setBusy(""); }
  }

  const facts = res?.facts;
  const online = res?.online;
  return (
    <form action={act} className="space-y-4">
      <input type="hidden" name="source" value={source} />
      <div>
        <label className="label" htmlFor="ac-gstin">GSTIN <span className="font-normal text-slate-500">(if registered)</span></label>
        <div className="flex gap-2">
          <input id="ac-gstin" name="gstin" className="input font-mono uppercase" maxLength={15} placeholder="01ABCDE1234F1Z5" value={gstin}
            onChange={(e) => { setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "")); setRes(null); }} />
          <button type="button" className="btn-outline shrink-0" disabled={gstin.length !== 15 || !!busy} onClick={() => check(false)}>
            {busy === "check" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />}Check
          </button>
        </div>
        {netErr && <p className="mt-1 text-xs text-red-600" role="alert">{netErr}</p>}
        {facts && !facts.valid && <p className="mt-2 flex gap-1.5 text-xs text-red-600" role="alert"><AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />{facts.error}</p>}
        {facts?.valid && (
          <div className="mt-2 space-y-2 rounded-lg border border-accent-200 bg-accent-50 p-3 text-xs text-slate-700" aria-live="polite">
            <p className="flex items-center gap-1.5 font-medium text-accent-800"><CheckCircle2 className="h-4 w-4" aria-hidden />Valid GSTIN</p>
            <p>State: <b>{facts.state || "—"}</b>{facts.pan && <> · PAN: <b className="font-mono">{facts.pan}</b></>}{facts.panHolder && <> · PAN holder: <b>{facts.panHolder}</b></>}</p>
            {res?.existing && <p className="font-medium text-amber-800">Already a client: <Link className="underline" href={`/admin/customers/${res.existing.id}`}>{res.existing.full_name || res.existing.business_name || "open"}</Link></p>}
            {online?.ok && (
              <div className="border-t border-accent-200 pt-2">
                <p><b>{online.data.legalName}</b>{online.data.tradeName && online.data.tradeName !== online.data.legalName && <> · trade name {online.data.tradeName}</>}</p>
                <p>{[online.data.constitution, online.data.registeredOn && `registered ${online.data.registeredOn}`].filter(Boolean).join(" · ")}</p>
                {online.data.status && <p className={/active/i.test(online.data.status) ? "text-accent-800" : "font-medium text-red-700"}>GST status: {online.data.status}</p>}
              </div>
            )}
            {online && !online.ok && <p className="text-red-700">{online.error}</p>}
            {res?.onlineAvailable && !online && (
              <button type="button" className="btn-outline btn-sm" disabled={!!busy} onClick={() => check(true)}>
                {busy === "online" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CloudDownload className="h-4 w-4" aria-hidden />}Fetch name &amp; address from GST
              </button>
            )}
            {res && !res.onlineAvailable && <p className="text-slate-500">Name and address are filled in by hand. Automatic fetching from the GST database can be switched on with a GST lookup service.</p>}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="ac-name">Client / contact name *</label><input id="ac-name" name="full_name" className="input" required value={f.full_name} onChange={set("full_name")} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="ac-biz">Business / trade name</label><input id="ac-biz" name="business_name" className="input" value={f.business_name} onChange={set("business_name")} /></div>
        <div><label className="label" htmlFor="ac-ent">Business type</label><select id="ac-ent" name="entity_type" className="input" value={f.entity_type} onChange={set("entity_type")}><option value="">—</option>{ENTITY_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label className="label" htmlFor="ac-pan">PAN</label><input id="ac-pan" name="pan" className="input font-mono uppercase" maxLength={10} value={f.pan} onChange={(e) => setF((x) => ({ ...x, pan: e.target.value.toUpperCase() }))} /></div>
        <div><label className="label" htmlFor="ac-phone">Mobile</label><input id="ac-phone" name="phone" className="input" inputMode="tel" maxLength={14} value={f.phone} onChange={set("phone")} /></div>
        <div><label className="label" htmlFor="ac-email">Email <span className="font-normal text-slate-500">(optional)</span></label><input id="ac-email" name="email" type="email" className="input" value={f.email} onChange={set("email")} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="ac-addr">Address</label><input id="ac-addr" name="address" className="input" value={f.address} onChange={set("address")} /></div>
        <div><label className="label" htmlFor="ac-city">City</label><input id="ac-city" name="city" className="input" value={f.city} onChange={set("city")} /></div>
        <div><label className="label" htmlFor="ac-pin">PIN code</label><input id="ac-pin" name="pincode" className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={set("pincode")} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="ac-state">State</label><input id="ac-state" name="state" className="input" value={f.state} onChange={set("state")} /></div>
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="invite" className="mt-0.5 h-4 w-4 rounded" disabled={!f.email} />
        <span>Email the client a login invite<span className="block text-xs text-slate-500">{f.email ? "They set a password and can then see orders and upload documents." : "Add an email to send an invite. Without one, you manage the client yourself."}</span></span></label>
      <Msg s={state} />
      <Submit>Add client</Submit>
    </form>
  );
}
