import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { Empty } from "@/components/ui/misc";
import { inr } from "@/lib/pricing";
import { fmtDate } from "@/lib/utils";
export default async function Orders() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  const [{ data: orders }, { data: stages }] = await Promise.all([
    sb.from("orders").select("id, order_number, title, status, total, amount_paid, payment_status, created_at, acknowledgement_number, services(slug)").eq("customer_id", u.id).order("created_at", { ascending: false }),
    sb.from("workflow_stages").select("code,label"),
  ]);
  const label = (c: string) => stages?.find((s) => s.code === c)?.label ?? c;
  return (
    <>
      <PageTitle title="My services" sub="Every service you have booked, with live status and filing history." />
      {orders?.length ? (
        <div className="card overflow-x-auto"><table className="table min-w-[720px]">
          <thead><tr><th>Order</th><th>Service</th><th>Status</th><th>Payment</th><th>Amount</th><th>Booked</th><th /></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o.id}><td className="font-mono text-xs">{o.order_number}</td><td className="font-medium text-slate-900">{o.title}{o.acknowledgement_number && <p className="text-xs font-normal text-slate-500">Ack: {o.acknowledgement_number}</p>}</td>
              <td><StatusBadge status={o.status} label={label(o.status)} /></td><td><StatusBadge status={o.payment_status} /></td><td>{o.total ? inr(Number(o.total), 2) : "Quote"}</td><td>{fmtDate(o.created_at)}</td>
              <td className="whitespace-nowrap"><Link href={`/dashboard/orders/${o.id}`} className="btn-outline btn-sm">Open</Link>{(o.services as unknown as { slug: string } | null)?.slug && ["completed", "filed"].includes(o.status) && <Link href={`/book/${(o.services as unknown as { slug: string }).slug}`} className="btn-ghost btn-sm">Book again</Link>}</td></tr>
          ))}</tbody></table></div>
      ) : <Empty title="You haven’t booked any services yet" action={<Link href="/services" className="btn-primary">Browse services</Link>} />}
    </>
  );
}
