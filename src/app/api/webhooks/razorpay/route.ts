import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { capturePayment } from "@/lib/orders";

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, sig)) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  const evt = JSON.parse(raw);
  const sb = createSupabaseAdmin();
  const payment = evt.payload?.payment?.entity;
  try {
    if (evt.event === "payment.captured" && payment) {
      await capturePayment(sb, payment.order_id, payment.id, payment.method, payment);
    } else if (evt.event === "payment.failed" && payment) {
      await sb.from("payments").update({ status: "failed", razorpay_payment_id: payment.id, failure_reason: payment.error_description ?? null, raw: payment })
        .eq("razorpay_order_id", payment.order_id).eq("status", "created");
    } else if (evt.event === "refund.processed") {
      const refund = evt.payload?.refund?.entity;
      if (refund) await sb.from("refunds").update({ status: "processed" }).eq("razorpay_refund_id", refund.id);
    }
  } catch (e) {
    console.error("webhook error", e);
    return NextResponse.json({ error: "processing error" }, { status: 500 }); // Razorpay retries
  }
  return NextResponse.json({ ok: true });
}
