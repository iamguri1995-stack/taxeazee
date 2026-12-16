"use client";
import { useActionState } from "react";
import { updateProfile } from "@/lib/actions/customer";
import { Msg, Submit } from "@/components/forms/auth-forms";
import { ENTITY_TYPES } from "@/lib/constants";
import { STATES } from "@/lib/gst";
type P = Record<string, string | boolean | null | undefined>;
export function ProfileForm({ p }: { p: P }) {
  const [s, act] = useActionState(updateProfile, undefined);
  const f = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div><label className="label" htmlFor={`p-${name}`}>{label}</label><input id={`p-${name}`} name={name} defaultValue={(p[name] as string) ?? ""} className="input" {...props} /></div>
  );
  return (
    <form action={act} className="grid gap-4 sm:grid-cols-2">
      <h2 className="font-semibold sm:col-span-2">Personal & contact</h2>
      {f("full_name", "Full name", { required: true })}
      {f("phone", "Mobile number", { required: true, pattern: "[6-9]\\d{9}", maxLength: 10, inputMode: "numeric" })}
      <h2 className="mt-2 font-semibold sm:col-span-2">Business details (if applicable)</h2>
      <div><label className="label" htmlFor="p-entity">Entity type</label><select id="p-entity" name="entity_type" defaultValue={(p.entity_type as string) ?? ""} className="input"><option value="">—</option>{ENTITY_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      {f("business_name", "Business name")}
      {f("gstin", "GSTIN", { maxLength: 15, className: "input uppercase" })}
      <div><label className="label" htmlFor="p-pan">PAN</label><input id="p-pan" name="pan" maxLength={10} className="input uppercase" placeholder={(p.pan_masked as string) !== "—" ? `${p.pan_masked} (enter to change)` : "ABCDE1234F"} autoComplete="off" /><p className="mt-1 text-xs text-slate-500">Stored securely and shown masked.</p></div>
      <h2 className="mt-2 font-semibold sm:col-span-2">Address (used on invoices)</h2>
      <div className="sm:col-span-2">{f("address", "Address")}</div>
      {f("city", "City")}
      <div><label className="label" htmlFor="p-state">State</label><select id="p-state" name="state" defaultValue={(p.state as string) ?? ""} className="input"><option value="">—</option>{STATES.map((x) => <option key={x.code}>{x.name}</option>)}</select></div>
      {f("pincode", "PIN code", { pattern: "\\d{6}", maxLength: 6, inputMode: "numeric" })}
      <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" name="marketing_consent" defaultChecked={Boolean(p.marketing_consent)} className="mt-0.5 h-4 w-4" />Send me due-date reminders and updates by email/WhatsApp</label>
      <div className="sm:col-span-2"><Msg s={s} /></div>
      <div className="sm:col-span-2"><Submit className="btn-primary">Save changes</Submit></div>
    </form>
  );
}
