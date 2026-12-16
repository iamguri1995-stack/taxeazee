import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { rzpFetchPayment, verifyCheckoutSignature } from "@/lib/razorpay";
import { capturePayment } from "@/lib/orders";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  const p = z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = p.data;
  if (!verifyCheckoutSignature(oid, pid, sig)) return NextResponse.json({ error: "Payment verification failed" }, { status: 400 });
  const sb = createSupabaseAdmin();
  const { data: pay } = await sb.from("payments").select("customer_id, amount").eq("razorpay_order_id", oid).single();
  if (!pay || pay.customer_id !== user.id) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  // Server-side confirmation with Razorpay that the payment is captured for the right amount
  const rp = await rzpFetchPayment(pid);
  if (rp.order_id !== oid || rp.amount !== Math.round(Number(pay.amount) * 100)) return NextResponse.json({ error: "Payment mismatch" }, { status: 400 });
  if (rp.status !== "captured") return NextResponse.json({ status: rp.status, message: "Payment is being processed. Your order will update automatically once confirmed." }, { status: 202 });
  await capturePayment(sb, oid, pid, rp.method, rp);
  return NextResponse.json({ ok: true });
}
