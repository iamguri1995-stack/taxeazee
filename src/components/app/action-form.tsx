"use client";
import { useActionState } from "react";
import { Msg, Submit } from "@/components/forms/auth-forms";
import type { FormState } from "@/lib/actions/auth";
export function ActionForm({ action, children, submit = "Save", className = "space-y-4", submitClass = "btn-primary" }: { action: (s: FormState, fd: FormData) => Promise<FormState>; children: React.ReactNode; submit?: string; className?: string; submitClass?: string }) {
  const [s, act] = useActionState(action, undefined);
  return <form action={act} className={className}>{children}<div className="col-span-full space-y-3"><Msg s={s} /><Submit className={submitClass}>{submit}</Submit></div></form>;
}
export function Field({ label, name, defaultValue, type = "text", required, textarea, mono, rows = 3, help, ...rest }: { label: string; name: string; defaultValue?: string | number | null; type?: string; required?: boolean; textarea?: boolean; mono?: boolean; rows?: number; help?: string } & Record<string, unknown>) {
  const id = `fld-${name}`;
  return (
    <div className={textarea ? "col-span-full" : ""}>
      <label className="label" htmlFor={id}>{label}</label>
      {textarea ? <textarea id={id} name={name} defaultValue={defaultValue ?? ""} rows={rows} required={required} className={mono ? "input font-mono text-xs" : "input"} {...rest} /> : <input id={id} name={name} type={type} defaultValue={defaultValue ?? ""} required={required} className="input" {...rest} />}
      {help && <p className="mt-1 text-xs text-slate-500">{help}</p>}
    </div>
  );
}
export function Check({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 rounded" />{label}</label>;
}
