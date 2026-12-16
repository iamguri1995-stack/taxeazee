import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { InvoiceView } from "@/components/app/invoice-view";
export default async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; await requireUser();
  const sb = await createSupabaseServer();
  const { data } = await sb.from("invoices").select("*, orders(order_number), payments(razorpay_payment_id, reference, method, mode)").eq("id", id).maybeSingle();
  if (!data) notFound();
  return <InvoiceView inv={data} settings={await getSettings()} />;
}
