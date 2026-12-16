import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle } from "@/components/app/shell";
import { ActionButton } from "@/components/app/widgets";
import { Empty } from "@/components/ui/misc";
import { markAllRead } from "@/lib/actions/customer";
import { fmtDateTime } from "@/lib/utils";
export default async function Notifications() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const { data } = await sb.from("notifications").select("*").eq("user_id", u.id).eq("channel", "in_app").order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <PageTitle title="Notifications" actions={<ActionButton action={markAllRead}>Mark all as read</ActionButton>} />
      {data?.length ? <ul className="card divide-y divide-slate-100">{data.map((n) => (
        <li key={n.id} className={`flex gap-3 p-5 ${n.read_at ? "" : "bg-brand-50/50"}`}>{!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}<div><p className="font-medium text-slate-900">{n.link ? <Link href={n.link}>{n.title}</Link> : n.title}</p>{n.body && <p className="text-sm text-slate-600">{n.body}</p>}<p className="mt-1 text-xs text-slate-500">{fmtDateTime(n.created_at)}</p></div></li>
      ))}</ul> : <Empty title="No notifications yet" />}
    </>
  );
}
