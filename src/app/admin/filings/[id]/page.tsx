import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CircleX, Download, FileJson } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { ActionButton } from "@/components/app/widgets";
import { FilingSummary } from "@/components/filing/summary";
import { deleteFiling, markFilingFiled, sendFilingForApproval } from "@/lib/actions/filing";
import { fmtDate, fmtDateTime } from "@/lib/utils";

const TYPE: Record<string, string> = { GSTR1: "GSTR-1", GSTR3B: "GSTR-3B", ITR: "Income tax return", TDS: "TDS return", OTHER: "Return" };
const STATUS: Record<string, string> = { analysed: "Analysed", sent_for_approval: "Waiting for client", approved: "Approved by client", changes_requested: "Changes requested", filed: "Filed" };

export default async function FilingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff("orders.manage");
  const sb = await createSupabaseServer();
  const { data: f } = await sb.from("return_filings").select("*, profiles:customer_id(full_name, email), orders(id, order_number, title)").eq("id", id).maybeSingle();
  if (!f) notFound();
  const issues = (f.issues ?? []) as { level: "error" | "warning"; sheet: string; row?: number; message: string }[];
  const errors = issues.filter((i) => i.level === "error"), warnings = issues.filter((i) => i.level === "warning");
  const cust = f.profiles as { full_name: string; email: string } | null; const ord = f.orders as { id: string; order_number: string; title: string } | null;
  const sheets = (f.summary as { sheetsFound?: string[] }).sheetsFound;
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/filings" className="text-brand-700">← Return filing desk</Link></p>
      <PageTitle title={`${TYPE[f.return_type]}${f.period ? ` · ${f.period}` : ""}`} sub={`${cust?.full_name ?? ""}${f.gstin ? ` · ${f.gstin}` : ""} · uploaded ${fmtDateTime(f.created_at)} from ${f.source_name}`} actions={<StatusBadge status={f.status} label={STATUS[f.status]} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Summary</h2>
              <div className="flex flex-wrap gap-2">
                {f.output_path && <a href={`/api/filings/${f.id}?file=output`} className="btn-primary btn-sm"><FileJson className="h-4 w-4" />Download portal JSON</a>}
                <a href={`/api/filings/${f.id}?file=source`} className="btn-outline btn-sm"><Download className="h-4 w-4" />Original file</a>
              </div>
            </div>
            {f.source_kind === "excel" && !f.output_path && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">The portal JSON was not generated because the file has errors. Correct the Excel and upload it again.</p>}
            {f.source_kind === "excel" && f.output_path && <p className="mb-4 rounded-lg bg-accent-50 p-3 text-sm text-accent-900">Portal JSON generated. On the GST portal: Returns Dashboard → GSTR-1 → Prepare Offline → Upload. Check the portal’s summary against the totals below before filing.</p>}
            <FilingSummary summary={f.summary as never} />
            {sheets?.length ? <p className="mt-3 text-xs text-slate-500">Sheets read: {sheets.join(", ")}</p> : null}
          </section>
          <section className="card p-5">
            <h2 className="text-lg font-semibold">Checks</h2>
            {!issues.length && <p className="mt-2 text-sm text-accent-700">No problems found.</p>}
            {issues.length > 0 && <p className="mt-1 text-sm text-slate-600">{errors.length} error{errors.length === 1 ? "" : "s"} (must fix) · {warnings.length} warning{warnings.length === 1 ? "" : "s"} (please review)</p>}
            {issues.length > 0 && <div className="mt-3 max-h-[480px] overflow-auto rounded-xl border border-slate-200"><table className="table">
              <thead><tr><th></th><th>Sheet</th><th>Row</th><th>Problem</th></tr></thead>
              <tbody>{[...errors, ...warnings].slice(0, 500).map((i, k) => <tr key={k}><td>{i.level === "error" ? <CircleX className="h-4 w-4 text-red-600" aria-label="Error" /> : <AlertTriangle className="h-4 w-4 text-amber-500" aria-label="Warning" />}</td><td className="whitespace-nowrap">{i.sheet}</td><td>{i.row ?? "—"}</td><td>{i.message}</td></tr>)}</tbody>
            </table></div>}
            {issues.length > 500 && <p className="mt-2 text-xs text-slate-500">Showing the first 500.</p>}
          </section>
        </div>
        <aside className="space-y-6">
          <section className="card p-5 text-sm">
            <h2 className="mb-2 font-semibold">Client</h2>
            <p className="font-medium">{cust?.full_name}</p><p className="text-slate-500">{cust?.email}</p>
            {ord ? <p className="mt-2">Order <Link className="font-mono text-brand-700" href={`/admin/orders/${ord.id}`}>{ord.order_number}</Link> · {ord.title}</p> : <p className="mt-2 text-slate-500">Not linked to an order – client approval and notifications are not available.</p>}
            {f.customer_note && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-900"><strong>Client’s note:</strong> {f.customer_note}</p>}
          </section>
          {ord && f.status !== "filed" && (
            <section className="card p-5">
              <h2 className="mb-1 font-semibold">1. Send to client for approval</h2>
              <p className="mb-3 text-sm text-slate-600">The client sees this summary in their dashboard and can approve it or ask for changes.</p>
              {f.status === "sent_for_approval" ? <p className="text-sm text-amber-700">Waiting for the client’s response.</p> :
                <ActionForm action={sendFilingForApproval.bind(null, f.id)} submit={f.status === "approved" ? "Send again" : "Send for approval"} submitClass="btn-outline w-full"><Field label="Note to client (optional)" name="note" textarea rows={2} /></ActionForm>}
            </section>
          )}
          <section className="card p-5">
            <h2 className="mb-1 font-semibold">{ord ? "2. " : ""}After filing on the portal</h2>
            {f.status === "filed" ? <p className="text-sm">Filed on <strong>{fmtDate(f.filed_on)}</strong><br />ARN / acknowledgement: <span className="font-mono font-semibold">{f.ack_number}</span></p> :
              <ActionForm action={markFilingFiled.bind(null, f.id)} submit="Record as filed & notify client">
                <Field label="ARN / acknowledgement number" name="ack_number" required />
                <Field label="Filing date" name="filed_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
                {ord && f.status !== "approved" && <Check label="Client has not approved here – record anyway (e.g. approved by phone / email)" name="override" />}
              </ActionForm>}
          </section>
          {f.status !== "filed" && <ActionButton className="btn-ghost btn-sm w-full text-red-600" confirmText="Delete this filing and its files?" action={deleteFiling.bind(null, f.id)}>Delete filing</ActionButton>}
        </aside>
      </div>
    </>
  );
}
