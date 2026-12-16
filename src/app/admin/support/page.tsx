import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { Empty } from "@/components/ui/misc";
import { fmtDateTime } from "@/lib/utils";
export default async function Support() {
  await requireStaff("support.manage");
  const sb = await createSupabaseServer();
  const { data } = await sb.from("support_tickets").select("*, profiles:customer_id(full_name)").order("updated_at", { ascending: false }).limit(200);
  return (<><PageTitle title="Support tickets" />{data?.length ? <ul className="card divide-y divide-slate-100">{data.map((t) => <li key={t.id}><Link href={`/admin/support/${t.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50"><span><span className="block font-medium">{t.subject}</span><span className="text-xs text-slate-500">{(t.profiles as { full_name: string } | null)?.full_name} · {fmtDateTime(t.updated_at)}</span></span><StatusBadge status={t.status} /></Link></li>)}</ul> : <Empty title="No tickets" />}</>);
}
