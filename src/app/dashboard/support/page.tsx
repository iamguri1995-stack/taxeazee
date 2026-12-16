import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { TicketForm } from "@/components/app/ticket-form";
import { fmtDateTime, waLink } from "@/lib/utils";
export default async function Support() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const [{ data: tickets }, { data: orders }, s] = await Promise.all([
    sb.from("support_tickets").select("*").eq("customer_id", u.id).order("updated_at", { ascending: false }),
    sb.from("orders").select("id, order_number, title").eq("customer_id", u.id).order("created_at", { ascending: false }),
    getSettings(),
  ]);
  const wa = waLink(s.business.whatsapp, "Hello, I need help with my account.");
  return (
    <>
      <PageTitle title="Support" sub="Raise a ticket and our team will respond here. You will also receive an email update." actions={wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-[#25D366] text-white">WhatsApp us</a> : undefined} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="card overflow-hidden">
          <h2 className="border-b border-slate-100 p-5 font-semibold">Your tickets</h2>
          {tickets?.length ? <ul className="divide-y divide-slate-100">{tickets.map((t) => <li key={t.id}><Link href={`/dashboard/support/${t.id}`} className="flex items-center justify-between gap-3 p-5 hover:bg-slate-50"><span><span className="block font-medium">{t.subject}</span><span className="text-xs text-slate-500">Updated {fmtDateTime(t.updated_at)}</span></span><StatusBadge status={t.status} /></Link></li>)}</ul> : <p className="p-5 text-sm text-slate-500">No tickets yet.</p>}
        </section>
        <section className="card p-5"><h2 className="mb-4 font-semibold">New ticket</h2><TicketForm orders={orders ?? []} /></section>
      </div>
    </>
  );
}
