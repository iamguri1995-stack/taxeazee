import Link from "next/link";
import { FileText } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { DocActions, Uploader } from "@/components/app/widgets";
import { Empty } from "@/components/ui/misc";
import { fmtDateTime } from "@/lib/utils";
export default async function Docs() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const [{ data: docs }, { data: reqs }, s] = await Promise.all([
    sb.from("documents").select("*, orders(order_number, title)").eq("customer_id", u.id).order("created_at", { ascending: false }),
    sb.from("document_requests").select("id, name, order_id, orders!inner(customer_id, order_number)").eq("status", "pending").eq("orders.customer_id", u.id),
    getSettings(),
  ]);
  const groups = new Map<string, typeof docs>();
  for (const d of docs ?? []) { const k = (d.orders as { order_number: string; title: string } | null) ? `${(d.orders as { order_number: string }).order_number} · ${(d.orders as { title: string }).title}` : "General documents"; groups.set(k, [...(groups.get(k) ?? []), d]); }
  return (
    <>
      <PageTitle title="My documents" sub="Your private document vault, organised by service. Only staff assigned to your work can access these files." />
      {(reqs?.length ?? 0) > 0 && <div className="card mb-6 border-amber-200 bg-amber-50 p-5"><p className="font-semibold text-amber-900">Requested documents</p><ul className="mt-2 space-y-1 text-sm">{reqs!.map((r) => <li key={r.id}><Link href={`/dashboard/orders/${r.order_id}`} className="underline">{r.name} – {(r.orders as unknown as { order_number: string }).order_number}</Link></li>)}</ul></div>}
      <div className="card mb-6 p-5"><p className="mb-3 text-sm font-medium">Upload a general document (e.g. PAN, Aadhaar, address proof)</p><Uploader maxMb={s.documents.max_upload_mb} /></div>
      {groups.size ? [...groups.entries()].map(([k, list]) => (
        <section key={k} className="card mb-4 p-5"><h2 className="mb-2 font-semibold">{k}</h2>
          <ul className="divide-y divide-slate-100">{list!.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-3"><span className="flex min-w-0 items-center gap-3"><FileText className="h-5 w-5 shrink-0 text-slate-400" /><span className="min-w-0"><span className="block truncate text-sm font-medium">{d.name}</span><span className="text-xs text-slate-500">Uploaded {fmtDateTime(d.created_at)}{d.is_deliverable && " · shared by us"}{d.review_note && ` · ${d.review_note}`}</span></span></span>
              <span className="flex items-center gap-2"><StatusBadge status={d.status} /><DocActions id={d.id} canDelete={!d.is_deliverable && d.uploaded_by === u.id && d.status !== "approved"} /></span></li>
          ))}</ul></section>
      )) : <Empty title="No documents yet" />}
    </>
  );
}
