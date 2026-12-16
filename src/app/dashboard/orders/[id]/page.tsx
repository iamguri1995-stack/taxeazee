import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, FileText } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { OrderTimeline } from "@/components/app/order-timeline";
import { ActionButton, DocActions, FeedbackForm, MessageBox, PayButton, Uploader } from "@/components/app/widgets";
import { addOrderMessage, submitFeedback } from "@/lib/actions/customer";
import { respondToQuote } from "@/lib/actions/booking";
import { inr } from "@/lib/pricing";
import { fmtDate, fmtDateTime, waLink } from "@/lib/utils";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { FilingSummary } from "@/components/filing/summary";
import { ActionForm, Field } from "@/components/app/action-form";
import { respondToFiling } from "@/lib/actions/filing";

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params; const { new: isNew } = await searchParams;
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const { data: o } = await sb.from("orders").select("*, services(slug, name, documents_required, allow_partial_payment, min_advance_percent)").eq("id", id).maybeSingle();
  if (!o || o.customer_id !== u.id) notFound();
  const [{ data: items }, { data: stages }, { data: history }, { data: docs }, { data: reqs }, { data: notes }, { data: invoices }, { data: fb }, settings] = await Promise.all([
    sb.from("order_items").select("*").eq("order_id", id),
    sb.from("workflow_stages").select("*").order("sort_order"),
    sb.from("order_status_history").select("to_status, created_at").eq("order_id", id).order("created_at"),
    sb.from("documents").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    sb.from("document_requests").select("*").eq("order_id", id).order("created_at"),
    sb.from("order_notes").select("id, body, created_at, author_id, profiles:author_id(full_name)").eq("order_id", id).eq("is_internal", false).order("created_at"),
    sb.from("invoices").select("id, invoice_number, total, issued_at").eq("order_id", id),
    sb.from("testimonials").select("id").eq("order_id", id).limit(1),
    getSettings(),
  ]);
  const svc = o.services as { slug: string; documents_required: string[] | null; allow_partial_payment: boolean; min_advance_percent: number } | null;
  const label = stages?.find((s) => s.code === o.status)?.label ?? o.status;
  const due = Math.max(0, Number(o.total) - Number(o.amount_paid));
  const canPay = due > 0 && o.status !== "cancelled" && (!o.is_quote || o.quote_status === "accepted");
  const pendingReqs = (reqs ?? []).filter((r) => r.status === "pending");
  const { data: filingRows } = await sb.from("return_filings").select("id, return_type, period, status, summary, ack_number, filed_on").eq("order_id", o.id).order("created_at", { ascending: false });
  const filings = filingRows ?? [];
  return (
    <>
      {isNew && <div className="mb-5 flex gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4 text-accent-900"><CheckCircle2 className="h-5 w-5 shrink-0" />Order {o.order_number} created. {o.is_quote ? "We’ll share a quotation shortly." : "Complete the payment and upload your documents to get started."}</div>}
      <PageTitle title={o.title} sub={`Order ${o.order_number} · booked ${fmtDate(o.created_at)}`} actions={<StatusBadge status={o.status} label={label} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {o.is_quote && o.quote_status === "sent" && (
            <section className="card border-brand-200 p-5">
              <h2 className="font-semibold">Your quotation</h2>
              {o.quote_note && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{o.quote_note}</p>}
              <p className="mt-3 text-2xl font-bold">{inr(Number(o.total), 2)}</p>
              <div className="mt-4 flex gap-2"><ActionButton className="btn-primary" action={respondToQuote.bind(null, o.id, true)}>Accept quotation</ActionButton><ActionButton className="btn-outline" confirmText="Decline this quotation?" action={respondToQuote.bind(null, o.id, false)}>Decline</ActionButton></div>
            </section>
          )}
          {canPay && (
            <section className="card p-5">
              <h2 className="font-semibold">Payment</h2>
              <p className="mb-4 mt-1 text-sm text-slate-600">Amount due: <strong className="text-slate-900">{inr(due, 2)}</strong>{Number(o.amount_paid) > 0 && ` (paid so far ${inr(Number(o.amount_paid), 2)})`}</p>
              {isRazorpayConfigured() && <PayButton orderId={o.id} business={settings.business.name} label={`Pay ${inr(due, 2)}`} allowAdvance={Boolean(svc?.allow_partial_payment && Number(o.amount_paid) === 0)} advanceLabel={`Pay ${svc?.min_advance_percent}% advance`} />}
              {(settings.payment?.upi_id || settings.payment?.bank_details) ? (
                <div className={`${isRazorpayConfigured() ? "mt-5 border-t border-slate-100 pt-4" : ""} text-sm`}>
                  <p className="font-medium text-slate-900">{isRazorpayConfigured() ? "Or pay directly by UPI / bank transfer" : "Pay by UPI / bank transfer"}</p>
                  <dl className="mt-2 space-y-2 rounded-xl bg-slate-50 p-4">
                    {settings.payment.upi_id && <div><dt className="text-xs text-slate-500">UPI ID</dt><dd className="font-mono font-semibold text-slate-900 select-all">{settings.payment.upi_id}</dd></div>}
                    {settings.payment.bank_details && <div><dt className="text-xs text-slate-500">Bank account</dt><dd className="whitespace-pre-line text-slate-800">{settings.payment.bank_details}</dd></div>}
                  </dl>
                  <p className="mt-2 text-slate-600">{settings.payment.instructions || `After paying, send the UTR / reference number in Messages below with your order number ${o.order_number}. We will confirm the payment and update your order.`}</p>
                </div>
              ) : !isRazorpayConfigured() && (
                <p className="text-sm text-slate-600">Our team will share payment details with you shortly.{settings.business.whatsapp && <> You can also <a className="font-medium text-brand-700 underline" href={waLink(settings.business.whatsapp, `Hi, I would like to pay for order ${o.order_number}`)} target="_blank" rel="noopener">message us on WhatsApp</a>.</>}</p>
              )}
            </section>
          )}
          {filings.map((fl) => (
            <section key={fl.id} className={`card p-5 ${fl.status === "sent_for_approval" ? "border-amber-300 ring-1 ring-amber-200" : ""}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{fl.status === "filed" ? "Filed return" : "Draft return for your approval"} · {({ GSTR1: "GSTR-1", GSTR3B: "GSTR-3B", ITR: "Income tax return", TDS: "TDS return", OTHER: "Return" } as Record<string, string>)[fl.return_type]}{fl.period ? ` (${fl.period})` : ""}</h2>
                <StatusBadge status={fl.status} label={({ sent_for_approval: "Awaiting your approval", approved: "Approved", changes_requested: "Changes requested", filed: "Filed" } as Record<string, string>)[fl.status]} />
              </div>
              <FilingSummary summary={fl.summary as never} />
              {fl.status === "filed" && fl.ack_number && <p className="mt-3 text-sm">Acknowledgement / ARN: <strong className="font-mono">{fl.ack_number}</strong> · filed on {fmtDate(fl.filed_on)}</p>}
              {fl.status === "sent_for_approval" && (
                <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
                  <ActionForm action={respondToFiling.bind(null, fl.id, true)} submit="Approve – please file" className="space-y-3"><p className="text-sm text-slate-600">Check your details and the figures above. Approve if everything is correct.</p></ActionForm>
                  <ActionForm action={respondToFiling.bind(null, fl.id, false)} submit="Request changes" submitClass="btn-outline" className="space-y-3"><Field label="What should we change?" name="note" textarea rows={2} /></ActionForm>
                </div>
              )}
            </section>
          ))}
          {pendingReqs.length > 0 && (
            <section className="card border-amber-200 p-5"><h2 className="font-semibold text-amber-900">Documents requested by our team</h2>
              <ul className="mt-3 space-y-4">{pendingReqs.map((r) => <li key={r.id}><p className="font-medium text-slate-900">{r.name}</p>{r.note && <p className="mb-2 text-sm text-slate-600">{r.note}</p>}<Uploader orderId={o.id} requestId={r.id} label={`Upload ${r.name}`} maxMb={settings.documents.max_upload_mb} /></li>)}</ul>
            </section>
          )}
          <section className="card p-5">
            <h2 className="font-semibold">Documents</h2>
            {svc?.documents_required?.length ? <details className="mt-2 text-sm"><summary className="cursor-pointer text-brand-700">Document checklist for this service</summary><ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">{svc.documents_required.map((d) => <li key={d}>{d}</li>)}</ul></details> : null}
            <div className="mt-4"><Uploader orderId={o.id} maxMb={settings.documents.max_upload_mb} /></div>
            {docs?.length ? <ul className="mt-4 divide-y divide-slate-100">{docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-3"><span className="flex min-w-0 items-center gap-3"><FileText className={`h-5 w-5 shrink-0 ${d.is_deliverable ? "text-accent-600" : "text-slate-400"}`} /><span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900">{d.name}</span><span className="text-xs text-slate-500">{d.is_deliverable ? "Shared by us · " : ""}{fmtDateTime(d.created_at)} · {(d.size_bytes / 1024).toFixed(0)} KB</span></span></span>
                <span className="flex items-center gap-2"><StatusBadge status={d.status} /><DocActions id={d.id} canDelete={!d.is_deliverable && d.uploaded_by === u.id && d.status !== "approved"} /></span></li>
            ))}</ul> : <p className="mt-4 text-sm text-slate-500">No documents uploaded yet.</p>}
          </section>
          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Messages</h2>
            <ul className="mb-4 space-y-3">{(notes ?? []).map((n) => { const mine = n.author_id === u.id; return (
              <li key={n.id} className={`max-w-[85%] rounded-2xl p-3 text-sm ${mine ? "ml-auto bg-brand-700 text-white" : "bg-slate-100 text-slate-800"}`}><p className="whitespace-pre-line">{n.body}</p><p className={`mt-1 text-[11px] ${mine ? "text-brand-200" : "text-slate-500"}`}>{mine ? "You" : (n.profiles as unknown as { full_name: string } | null)?.full_name || "Team"} · {fmtDateTime(n.created_at)}</p></li>
            ); })}</ul>
            <MessageBox action={addOrderMessage.bind(null, o.id)} placeholder="Ask a question or share details with our team…" />
          </section>
          {o.status === "completed" && !fb?.length && <section className="card p-5"><h2 className="mb-3 font-semibold">How did we do?</h2><FeedbackForm onSubmit={submitFeedback.bind(null, o.id)} /></section>}
        </div>
        <aside className="space-y-6">
          <section className="card p-5"><h2 className="mb-4 font-semibold">Progress</h2><OrderTimeline stages={stages ?? []} current={o.status} history={history ?? []} /></section>
          {(o.acknowledgement_number || o.filed_on) && <section className="card p-5 text-sm"><h2 className="mb-2 font-semibold">Filing details</h2>{o.acknowledgement_number && <p>Acknowledgement: <span className="font-mono">{o.acknowledgement_number}</span></p>}{o.filed_on && <p>Filed on: {fmtDate(o.filed_on)}</p>}{o.completed_on && <p>Completed on: {fmtDate(o.completed_on)}</p>}</section>}
          {(items?.length ?? 0) > 0 && <section className="card p-5"><h2 className="mb-3 font-semibold">Price breakdown</h2><table className="w-full text-sm"><tbody>{items!.map((i) => <tr key={i.id}><td className="py-1 text-slate-600">{i.description}</td><td className="py-1 text-right tabular-nums">{inr(Number(i.amount), 2)}</td></tr>)}<tr className="border-t border-slate-200 font-semibold"><td className="pt-2">Total</td><td className="pt-2 text-right">{inr(Number(o.total), 2)}</td></tr></tbody></table></section>}
          {(invoices?.length ?? 0) > 0 && <section className="card p-5"><h2 className="mb-3 font-semibold">Invoices</h2><ul className="space-y-2 text-sm">{invoices!.map((i) => <li key={i.id} className="flex justify-between"><Link href={`/dashboard/invoices/${i.id}`} className="text-brand-700 underline">{i.invoice_number}</Link><span>{inr(Number(i.total), 2)}</span></li>)}</ul></section>}
          <Link href="/dashboard/support" className="btn-outline w-full">Need help? Raise a ticket</Link>
        </aside>
      </div>
    </>
  );
}
