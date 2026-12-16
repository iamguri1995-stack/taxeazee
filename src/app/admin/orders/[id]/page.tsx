import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Field } from "@/components/app/action-form";
import { ActionButton, DocActions, MessageBox, Uploader } from "@/components/app/widgets";
import { OrderTimeline } from "@/components/app/order-timeline";
import { addInternalNote, recordOfflinePayment, refundPayment, replyToCustomer, requestDocument, reviewDocument, sendQuote, updateOrder } from "@/lib/actions/admin";
import { inr } from "@/lib/pricing";
import { fmtDate, fmtDateTime, maskPan } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/types";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await requireStaff();
  const sb = await createSupabaseServer();
  const { data: o } = await sb.from("orders").select("*, services(name, slug, documents_required), customer:customer_id(id, full_name, email, phone, pan, gstin, entity_type, business_name)").eq("id", id).maybeSingle();
  if (!o) notFound();
  const { data: filings } = await sb.from("return_filings").select("id, return_type, period, status").eq("order_id", id).order("created_at", { ascending: false });
  const [{ data: stages }, { data: staff }, { data: history }, { data: docs }, { data: reqs }, { data: notes }, { data: pays }, { data: items }] = await Promise.all([
    sb.from("workflow_stages").select("*").order("sort_order"),
    sb.from("profiles").select("id, full_name, role").neq("role", "customer").eq("is_active", true).order("full_name"),
    sb.from("order_status_history").select("to_status, from_status, created_at, note, profiles:changed_by(full_name)").eq("order_id", id).order("created_at"),
    sb.from("documents").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    sb.from("document_requests").select("*").eq("order_id", id).order("created_at"),
    sb.from("order_notes").select("id, body, is_internal, created_at, author_id, profiles:author_id(full_name, role)").eq("order_id", id).order("created_at"),
    can(u, "payments.view") ? sb.from("payments").select("*, refunds(amount, status)").eq("order_id", id).order("created_at") : Promise.resolve({ data: null }),
    sb.from("order_items").select("*").eq("order_id", id),
  ]);
  const c = o.customer as { id: string; full_name: string; email: string; phone: string; pan: string | null; gstin: string | null; entity_type: string | null; business_name: string | null };
  const svc = o.services as { name: string; slug: string; documents_required: string[] | null } | null;
  const due = Number(o.total) - Number(o.amount_paid);
  return (
    <>
      <PageTitle title={o.title} sub={`${o.order_number} · created ${fmtDateTime(o.created_at)}`} actions={<div className="flex gap-2"><StatusBadge status={o.status} label={stages?.find((s) => s.code === o.status)?.label} /><StatusBadge status={o.payment_status} /></div>} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          {can(u, "orders.manage") && (
            <section className="card p-5"><h2 className="mb-4 font-semibold">Update application</h2>
              <ActionForm action={updateOrder.bind(null, id)} className="grid gap-4 sm:grid-cols-2" submit="Save & notify customer">
                <div><label className="label" htmlFor="st">Status</label><select id="st" name="status" defaultValue={o.status} className="input">{stages?.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}</select></div>
                <div><label className="label" htmlFor="as">Assigned to</label><select id="as" name="assigned_to" defaultValue={o.assigned_to ?? ""} disabled={!can(u, "orders.assign")} className="input"><option value="">Unassigned</option>{staff?.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({ROLE_LABELS[s.role]})</option>)}</select></div>
                <Field label="Acknowledgement / ARN / SRN number" name="acknowledgement_number" defaultValue={o.acknowledgement_number} />
                <Field label="Statutory due date" name="due_date" type="date" defaultValue={o.due_date} />
                <Field label="Filing date" name="filed_on" type="date" defaultValue={o.filed_on} />
                <Field label="Completion date" name="completed_on" type="date" defaultValue={o.completed_on} />
                <Field label="Message to customer (optional – visible to customer)" name="customer_message" textarea rows={2} />
              </ActionForm>
            </section>
          )}
          {o.is_quote && can(u, "orders.manage") && ["requested", "sent"].includes(o.quote_status ?? "") && (
            <section className="card border-brand-200 p-5"><h2 className="mb-4 font-semibold">Prepare quotation</h2>
              <ActionForm action={sendQuote.bind(null, id)} className="grid gap-4 sm:grid-cols-3" submit={o.quote_status === "sent" ? "Update quotation" : "Send quotation"}>
                <Field label="Professional fee (₹)" name="professional_fee" type="number" min={0} step="0.01" defaultValue={Number(o.professional_fee) || ""} required />
                <Field label="GST rate (%)" name="gst_rate" type="number" step="0.01" defaultValue={18} />
                <Field label="Government fee (₹)" name="government_fee" type="number" min={0} step="0.01" defaultValue={Number(o.government_fee) || 0} />
                <Field label="Scope / note for customer" name="quote_note" textarea defaultValue={o.quote_note} />
              </ActionForm>
            </section>
          )}
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Documents</h2>
            {(reqs?.length ?? 0) > 0 && <ul className="mb-4 space-y-1 text-sm">{reqs!.map((r) => <li key={r.id} className="flex items-center gap-2"><StatusBadge status={r.status} />{r.name}{r.note && <span className="text-slate-500">– {r.note}</span>}</li>)}</ul>}
            {docs?.length ? <ul className="divide-y divide-slate-100">{docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="flex min-w-0 items-center gap-3"><FileText className={`h-5 w-5 ${d.is_deliverable ? "text-accent-600" : "text-slate-400"}`} /><span><span className="block text-sm font-medium">{d.name}</span><span className="text-xs text-slate-500">{d.is_deliverable ? "Deliverable · " : ""}{fmtDateTime(d.created_at)} · {(d.size_bytes / 1024).toFixed(0)} KB</span></span></span>
                <span className="flex items-center gap-1"><StatusBadge status={d.status} />{can(u, "documents.manage") && !d.is_deliverable && d.status === "uploaded" && <><ActionButton action={reviewDocument.bind(null, d.id, id, "approved", "")}>Approve</ActionButton><ActionButton className="btn-ghost btn-sm text-red-600" action={reviewDocument.bind(null, d.id, id, "rejected", "Please upload a clearer / correct copy")}>Reject</ActionButton></>}<DocActions id={d.id} canDelete={can(u, "documents.manage")} /></span></li>
            ))}</ul> : <p className="text-sm text-slate-500">No documents yet.</p>}
            {can(u, "orders.manage") && <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div><p className="label">Request a document from customer</p><ActionForm action={requestDocument.bind(null, id)} submit="Send request" submitClass="btn-outline btn-sm"><input name="name" required placeholder="e.g. Form 16 from employer" className="input" aria-label="Document name" list="doc-suggestions" /><datalist id="doc-suggestions">{svc?.documents_required?.map((d) => <option key={d} value={d} />)}</datalist><input name="note" placeholder="Note (optional)" className="input" aria-label="Note" /></ActionForm></div>
              {can(u, "documents.manage") && <div><p className="label">Upload final document for customer</p><Uploader orderId={id} deliverable label="Upload deliverable (ITR-V, certificate…)" /></div>}
            </div>}
          </section>
          <section className="card p-5"><h2 className="mb-4 font-semibold">Communication</h2>
            <ul className="mb-4 space-y-3">{(notes ?? []).map((n) => { const a = n.profiles as unknown as { full_name: string; role: string } | null; const staffNote = a?.role !== "customer"; return (
              <li key={n.id} className={`rounded-xl p-3 text-sm ${n.is_internal ? "border border-amber-200 bg-amber-50" : staffNote ? "bg-brand-50" : "bg-slate-100"}`}><p className="whitespace-pre-line">{n.body}</p><p className="mt-1 text-[11px] text-slate-500">{n.is_internal ? "🔒 Internal · " : ""}{a?.full_name} · {fmtDateTime(n.created_at)}</p></li>
            ); })}</ul>
            {can(u, "orders.manage") && <div className="grid gap-4 md:grid-cols-2"><div><p className="label">Reply to customer</p><MessageBox action={replyToCustomer.bind(null, id)} placeholder="Visible to the customer" /></div><div><p className="label">Internal note</p><MessageBox action={addInternalNote.bind(null, id)} placeholder="Only staff can see this" button="Add note" /></div></div>}
          </section>
        </div>
        <aside className="space-y-6">
          <section className="card p-5 text-sm"><h2 className="mb-3 font-semibold">Customer</h2>
            <p className="font-medium">{c.full_name}</p>{c.business_name && <p>{c.business_name}</p>}<p className="text-slate-600">{c.email}</p><p className="text-slate-600">{c.phone}</p>
            <p className="mt-2 text-slate-600">PAN: {maskPan(c.pan)} · GSTIN: {c.gstin ?? "—"}</p>
            {can(u, "customers.view_all") && <Link href={`/admin/customers/${c.id}`} className="btn-outline btn-sm mt-3">Customer profile</Link>}
          </section>
          <section className="card p-5 text-sm"><h2 className="mb-3 font-semibold">Service answers</h2>
            <dl className="space-y-2">{Object.entries((o.answers ?? {}) as Record<string, string>).map(([k, v]) => <div key={k}><dt className="text-xs capitalize text-slate-500">{k.replace(/_/g, " ")}</dt><dd className="whitespace-pre-line">{v || "—"}</dd></div>)}</dl>
          </section>
          <section className="card p-5 text-sm"><h2 className="mb-3 font-semibold">Billing</h2>
            <table className="w-full"><tbody>{(items ?? []).map((i) => <tr key={i.id}><td className="py-0.5 text-slate-600">{i.description}</td><td className="text-right">{inr(Number(i.amount), 2)}</td></tr>)}<tr className="border-t font-semibold"><td className="pt-1">Total</td><td className="pt-1 text-right">{inr(Number(o.total), 2)}</td></tr><tr><td>Paid</td><td className="text-right text-accent-700">{inr(Number(o.amount_paid), 2)}</td></tr><tr><td>Due</td><td className="text-right text-amber-700">{inr(Math.max(0, due), 2)}</td></tr></tbody></table>
            {o.coupon_code && <p className="mt-2 text-xs text-slate-500">Coupon: {o.coupon_code}</p>}
            {pays && pays.length > 0 && <ul className="mt-4 space-y-3 border-t pt-3">{pays.map((p) => (
              <li key={p.id}><div className="flex justify-between"><span>{fmtDate(p.created_at)} · {p.mode}</span><span className="font-medium">{inr(Number(p.amount), 2)}</span></div><div className="flex items-center justify-between text-xs text-slate-500"><span className="font-mono">{p.razorpay_payment_id ?? p.reference ?? "—"}</span><StatusBadge status={p.status} /></div>
                {p.clarification_request && <p className="mt-1 rounded bg-amber-50 p-2 text-xs">Customer query: {p.clarification_request}</p>}
                {can(u, "payments.manage") && ["captured", "partially_refunded"].includes(p.status) && <details className="mt-1"><summary className="cursor-pointer text-xs text-red-600">Refund…</summary><ActionForm action={refundPayment.bind(null, p.id, id)} submit="Process refund" submitClass="btn-danger btn-sm" className="mt-2 space-y-2"><input name="amount" type="number" step="0.01" min="1" max={Number(p.amount)} required placeholder="Amount" className="input" aria-label="Refund amount" /><input name="reason" required placeholder="Reason" className="input" aria-label="Reason" /></ActionForm></details>}</li>
            ))}</ul>}
            {can(u, "payments.manage") && due > 0 && <details className="mt-4 border-t pt-3"><summary className="cursor-pointer font-medium text-brand-700">Record offline payment</summary>
              <ActionForm action={recordOfflinePayment.bind(null, id)} className="mt-3 space-y-2" submit="Record payment"><input name="amount" type="number" step="0.01" min="1" defaultValue={due} required className="input" aria-label="Amount" /><select name="method" className="input" aria-label="Method"><option>bank transfer</option><option>UPI (direct)</option><option>cash</option><option>cheque</option></select><input name="reference" required placeholder="UTR / cheque no. / receipt ref" className="input" aria-label="Reference" /></ActionForm></details>}
          </section>
          <section className="card p-5"><h2 className="mb-2 font-semibold">Return filing</h2>
            {(filings ?? []).length ? <ul className="mb-3 space-y-1 text-sm">{filings!.map((fl) => <li key={fl.id}><Link className="text-brand-700" href={`/admin/filings/${fl.id}`}>{fl.return_type}{fl.period ? ` · ${fl.period}` : ""}</Link> <StatusBadge status={fl.status} /></li>)}</ul> : <p className="mb-3 text-sm text-slate-500">Upload the GSTR-1 Excel or return JSON to check it and send it to the client for approval.</p>}
            <Link href={`/admin/filings?order=${id}`} className="btn-outline btn-sm w-full">Upload return file</Link>
          </section>
          <section className="card p-5"><h2 className="mb-4 font-semibold">Workflow</h2><OrderTimeline stages={stages ?? []} current={o.status} history={history ?? []} />
            <details className="mt-4 text-xs"><summary className="cursor-pointer text-brand-700">Full activity history</summary><ul className="mt-2 space-y-1">{(history ?? []).map((h, i) => <li key={i}>{fmtDateTime(h.created_at)} – {h.from_status ?? "created"} → {h.to_status} {(h.profiles as unknown as { full_name: string } | null)?.full_name && `by ${(h.profiles as unknown as { full_name: string }).full_name}`}</li>)}</ul></details>
          </section>
        </aside>
      </div>
    </>
  );
}
