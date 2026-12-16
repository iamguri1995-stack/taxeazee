import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { FilingUploadForm } from "@/components/filing/upload-form";
import { fmtDateTime } from "@/lib/utils";
import { ExternalLink, ShieldCheck } from "lucide-react";

export const metadata = { title: "Return filing desk" };
const TYPE: Record<string, string> = { GSTR1: "GSTR-1", GSTR3B: "GSTR-3B", ITR: "ITR", TDS: "TDS", OTHER: "Other" };
const STATUS: Record<string, string> = { analysed: "Analysed", sent_for_approval: "Waiting for client", approved: "Approved – ready to file", changes_requested: "Changes requested", filed: "Filed" };

export default async function Filings({ searchParams }: { searchParams: Promise<{ order?: string; status?: string }> }) {
  const sp = await searchParams;
  await requireStaff("orders.manage");
  const sb = await createSupabaseServer();
  let q = sb.from("return_filings").select("id, return_type, gstin, period, status, source_name, issues, created_at, ack_number, profiles:customer_id(full_name), orders(order_number)").order("created_at", { ascending: false }).limit(200);
  if (sp.status) q = q.eq("status", sp.status);
  const [{ data: rows }, { data: orders }, { data: customers }] = await Promise.all([
    q,
    sb.from("orders").select("id, order_number, title, profiles:customer_id(full_name)").not("status", "in", "(completed,cancelled)").order("created_at", { ascending: false }).limit(500),
    sb.from("profiles").select("id, full_name, email, business_name, gstin").eq("role", "customer").eq("is_active", true).order("full_name").limit(1000),
  ]);
  const name = (p: unknown) => (p as { full_name: string } | null)?.full_name ?? "—";
  return (
    <>
      <PageTitle title="Return filing desk" sub="Upload a GSTR-1 Excel or a return JSON, check it, get the client’s approval, then file on the official portal and record the acknowledgement." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold">New filing</h2>
          <FilingUploadForm defaultOrder={sp.order}
            orders={(orders ?? []).map((o) => ({ id: o.id, label: `${o.order_number} · ${name(o.profiles)} · ${o.title}` }))}
            customers={(customers ?? []).map((c) => ({ id: c.id, label: `${c.full_name || c.email}${c.business_name ? ` (${c.business_name})` : ""}${c.gstin ? ` · ${c.gstin}` : ""}`, gstin: c.gstin }))} />
        </section>
        <section className="space-y-4">
          <div className="card p-5 text-sm">
            <h2 className="font-semibold">How it works</h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-slate-700">
              <li><strong>Analyse</strong> – the file is read and checked: GSTINs (with check digit), invoice numbers, dates, rates, place of supply, duplicates, HSN totals.</li>
              <li><strong>GSTR-1 Excel</strong> → a portal-ready JSON is generated. Download it.</li>
              <li><strong>Client approval</strong> – send the summary to the client; they approve from their dashboard.</li>
              <li><strong>File</strong> on the official portal (upload the JSON, verify with DSC/EVC) and record the ARN / acknowledgement here. The client is notified.</li>
            </ol>
            <p className="mt-3 text-xs text-slate-500">The latest GSTR-1 Excel template is on the GST portal under Downloads → Offline Tools → Returns Offline Tool.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn-outline btn-sm" href="https://services.gst.gov.in/services/login" target="_blank" rel="noopener noreferrer">GST portal <ExternalLink className="h-3.5 w-3.5" /></a>
              <a className="btn-outline btn-sm" href="https://eportal.incometax.gov.in/iec/foservices/#/login" target="_blank" rel="noopener noreferrer">Income tax portal <ExternalLink className="h-3.5 w-3.5" /></a>
            </div>
          </div>
          <div className="card border-brand-100 bg-brand-50/50 p-5 text-sm text-slate-700">
            <p className="flex items-center gap-2 font-semibold text-brand-900"><ShieldCheck className="h-4 w-4" />Client portal passwords are not stored</p>
            <p className="mt-1">Direct filing through an API needs a licensed GST Suvidha Provider (GSP) or an Income Tax e-Return Intermediary (ERI) connection, with the client’s OTP consent. It can be connected here later. Until then, staff upload the generated JSON on the portal themselves.</p>
          </div>
        </section>
      </div>
      <section className="card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
          <h2 className="mr-2 font-semibold">Filings</h2>
          {[["", "All"], ...Object.entries(STATUS)].map(([k, l]) => <Link key={k} href={k ? `/admin/filings?status=${k}` : "/admin/filings"} className={`rounded-full px-3 py-1 text-xs font-medium ${(sp.status ?? "") === k ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{l}</Link>)}
        </div>
        <div className="overflow-x-auto"><table className="table">
          <thead><tr><th>Return</th><th>Client</th><th>Period</th><th>Order</th><th>Checks</th><th>Status</th><th>Uploaded</th></tr></thead>
          <tbody>
            {!(rows ?? []).length && <tr><td colSpan={7} className="py-10 text-center text-slate-500">No filings yet. Upload a file above to start.</td></tr>}
            {(rows ?? []).map((r) => { const iss = r.issues as { level: string }[]; const e = iss.filter((i) => i.level === "error").length, w = iss.length - e; return (
              <tr key={r.id} className="hover:bg-slate-50">
                <td><Link href={`/admin/filings/${r.id}`} className="font-semibold text-brand-700">{TYPE[r.return_type]}</Link><p className="max-w-[14rem] truncate text-xs text-slate-500">{r.source_name}</p></td>
                <td>{name(r.profiles)}<p className="font-mono text-xs text-slate-500">{r.gstin}</p></td>
                <td>{r.period ?? "—"}</td>
                <td className="font-mono text-xs">{(r.orders as unknown as { order_number: string } | null)?.order_number ?? "—"}</td>
                <td className="text-xs">{e ? <span className="font-semibold text-red-600">{e} error{e > 1 ? "s" : ""}</span> : <span className="text-accent-700">No errors</span>}{w ? <span className="text-amber-700"> · {w} warning{w > 1 ? "s" : ""}</span> : null}</td>
                <td><StatusBadge status={r.status} label={STATUS[r.status]} />{r.ack_number && <p className="mt-1 font-mono text-xs text-slate-500">{r.ack_number}</p>}</td>
                <td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(r.created_at)}</td>
              </tr>); })}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
