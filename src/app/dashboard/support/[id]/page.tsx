import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { MessageBox } from "@/components/app/widgets";
import { replyTicket } from "@/lib/actions/customer";
import { fmtDateTime } from "@/lib/utils";
export default async function Ticket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await requireUser();
  const sb = await createSupabaseServer();
  const { data: t } = await sb.from("support_tickets").select("*").eq("id", id).maybeSingle();
  if (!t) notFound();
  const { data: msgs } = await sb.from("ticket_messages").select("id, body, created_at, author_id, profiles:author_id(full_name)").eq("ticket_id", id).order("created_at");
  return (
    <>
      <PageTitle title={t.subject} actions={<StatusBadge status={t.status} />} />
      <div className="card max-w-3xl p-5">
        <ul className="mb-5 space-y-3">{(msgs ?? []).map((m) => { const mine = m.author_id === u.id; return <li key={m.id} className={`max-w-[85%] rounded-2xl p-3 text-sm ${mine ? "ml-auto bg-brand-700 text-white" : "bg-slate-100"}`}><p className="whitespace-pre-line">{m.body}</p><p className={`mt-1 text-[11px] ${mine ? "text-brand-200" : "text-slate-500"}`}>{mine ? "You" : (m.profiles as unknown as { full_name: string } | null)?.full_name || "Support"} · {fmtDateTime(m.created_at)}</p></li>; })}</ul>
        {t.status !== "closed" ? <MessageBox action={replyTicket.bind(null, id)} placeholder="Reply…" /> : <p className="text-sm text-slate-500">This ticket is closed. Open a new ticket if you need more help.</p>}
      </div>
    </>
  );
}
