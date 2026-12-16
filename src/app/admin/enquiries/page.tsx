import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { ActionButton } from "@/components/app/widgets";
import { Empty } from "@/components/ui/misc";
import { addManualLead, convertEnquiry, updateEnquiry } from "@/lib/actions/admin";
import { fmtDate, fmtDateTime, waLink } from "@/lib/utils";
export default async function Enquiries({ searchParams }: { searchParams: Promise<{ status?: string; error?: string }> }) {
  const sp = await searchParams; await requireStaff("enquiries.manage");
  const sb = await createSupabaseServer();
  let q = sb.from("enquiries").select("*").order("created_at", { ascending: false }).limit(200);
  if (sp.status) q = q.eq("status", sp.status);
  const [{ data }, { data: staff }] = await Promise.all([q, sb.from("profiles").select("id, full_name").neq("role", "customer").eq("is_active", true)]);
  const statuses = ["new", "contacted", "follow_up", "converted", "closed"];
  return (
    <>
      <PageTitle title="Enquiries & leads" sub="Website, consultation, calculator and manually-added leads." />
      {sp.error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.error}</p>}
      <nav className="mb-4 flex flex-wrap gap-2">{["", ...statuses].map((s) => <a key={s} href={s ? `?status=${s}` : "?"} className={`badge border px-3 py-1.5 text-sm ${sp.status === s || (!sp.status && !s) ? "border-brand-600 bg-brand-700 text-white" : "border-slate-200 bg-white"}`}>{s ? s.replace("_", " ") : "All"}</a>)}</nav>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          {data?.length ? data.map((e) => (
            <details key={e.id} className="card group p-4">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                <span><span className="font-semibold text-slate-900">{e.name}</span> <span className="text-sm text-slate-500">· {e.phone}{e.email && ` · ${e.email}`}</span><span className="block text-xs text-slate-500">{e.service_slug ?? "General"} · {e.source} · {fmtDateTime(e.created_at)}{e.follow_up_on && ` · follow up ${fmtDate(e.follow_up_on)}`}</span></span>
                <StatusBadge status={e.status} />
              </summary>
              {e.message && <p className="mt-3 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm">{e.message}</p>}
              <p className="mt-2 text-xs text-slate-500">Contact consent: {e.consent ? "Yes" : "No"}</p>
              <div className="mt-3 flex flex-wrap gap-2"><a className="btn-outline btn-sm" href={`tel:${e.phone}`}>Call</a>{waLink(e.phone.length === 10 ? `91${e.phone}` : e.phone, `Hello ${e.name}, thank you for your enquiry.`) && <a className="btn-outline btn-sm" target="_blank" rel="noopener noreferrer" href={waLink(e.phone.length === 10 ? `91${e.phone}` : e.phone, `Hello ${e.name}, thank you for your enquiry.`)}>WhatsApp</a>}{e.status !== "converted" && <ActionButton className="btn-accent btn-sm" confirmText="Create a customer account (invite email) and an order for this lead?" action={convertEnquiry.bind(null, e.id)}>Convert to customer & order</ActionButton>}</div>
              <ActionForm action={updateEnquiry.bind(null, e.id)} className="mt-4 grid gap-3 sm:grid-cols-3" submitClass="btn-primary btn-sm">
                <div><label className="label" htmlFor={`s-${e.id}`}>Status</label><select id={`s-${e.id}`} name="status" defaultValue={e.status} className="input">{statuses.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select></div>
                <div><label className="label" htmlFor={`a-${e.id}`}>Assigned to</label><select id={`a-${e.id}`} name="assigned_to" defaultValue={e.assigned_to ?? ""} className="input"><option value="">—</option>{staff?.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></div>
                <Field label="Follow-up date" name="follow_up_on" type="date" defaultValue={e.follow_up_on} />
                <Field label="Remarks" name="remarks" textarea rows={2} defaultValue={e.remarks} />
              </ActionForm>
            </details>
          )) : <Empty title="No enquiries" />}
        </div>
        <section className="card h-fit p-5"><h2 className="mb-4 font-semibold">Add lead (phone / WhatsApp / walk-in)</h2>
          <ActionForm action={addManualLead} submit="Add lead"><Field label="Name" name="name" required /><Field label="Mobile" name="phone" required pattern="[6-9]\d{9}" /><Field label="Email" name="email" type="email" /><Field label="Service slug" name="service_slug" help="e.g. itr-1-filing" />
            <div><label className="label" htmlFor="src">Source</label><select id="src" name="source" className="input"><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option><option value="walk_in">Walk-in</option><option value="referral">Referral</option></select></div>
            <Field label="Message" name="message" textarea rows={2} /><Check label="Customer consented to be contacted" name="consent" /></ActionForm></section>
      </div>
    </>
  );
}
