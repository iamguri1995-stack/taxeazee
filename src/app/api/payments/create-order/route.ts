import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { isRazorpayConfigured, rzpCreateOrder } from "@/lib/razorpay";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  if (!isRazorpayConfigured()) return NextResponse.json({ error: "Online payments are not enabled yet. Please contact us to pay offline." }, { status: 503 });
  if (!rateLimit(`pay:${user.id}:${clientIp(req.headers)}`, 15, 10 * 60_000)) return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
  const p = z.object({ orderId: z.string().uuid(), mode: z.enum(["full", "advance"]).default("full") }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const sb = createSupabaseAdmin();
  const { data: order } = await sb.from("orders").select("*, services(allow_partial_payment, min_advance_percent)").eq("id", p.data.orderId).single();
  if (!order || order.customer_id !== user.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.is_quote && order.quote_status !== "accepted") return NextResponse.json({ error: "Please accept the quotation first" }, { status: 400 });
  const due = Math.round((Number(order.total) - Number(order.amount_paid)) * 100) / 100;
  if (due <= 0) return NextResponse.json({ error: "Nothing due on this order" }, { status: 400 });
  let amount = due;
  const svc = order.services as { allow_partial_payment: boolean; min_advance_percent: number } | null;
  if (p.data.mode === "advance" && svc?.allow_partial_payment && Number(order.amount_paid) === 0) amount = Math.ceil((Number(order.total) * svc.min_advance_percent) / 100);
  const rzp = await rzpCreateOrder(Math.round(amount * 100), order.order_number, { order_id: order.id, order_number: order.order_number });
  await sb.from("payments").insert({ order_id: order.id, customer_id: user.id, amount, razorpay_order_id: rzp.id, status: "created" });
  return NextResponse.json({ keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, razorpayOrderId: rzp.id, amount: rzp.amount, currency: "INR", orderNumber: order.order_number, prefill: { name: user.full_name, email: user.email, contact: user.phone } });
}
