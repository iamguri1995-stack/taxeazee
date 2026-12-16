import "server-only";
import { createSupabaseAdmin } from "./supabase/server";
import { notify, notifyAdmin } from "./notify";
import { STATES } from "./gst";
import { inr } from "./pricing";

type Admin = ReturnType<typeof createSupabaseAdmin>;
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Idempotently marks a Razorpay payment as captured, updates the order and issues an invoice.
 * Called from both the client verification endpoint and the webhook.
 */
export async function capturePayment(sb: Admin, rzpOrderId: string, rzpPaymentId: string, method: string | null, raw: unknown) {
  const { data: pay } = await sb.from("payments").select("*").eq("razorpay_order_id", rzpOrderId).single();
  if (!pay) throw new Error("Unknown Razorpay order");
  if (pay.status === "captured") return pay; // idempotent
  const { data: updated, error } = await sb.from("payments")
    .update({ status: "captured", razorpay_payment_id: rzpPaymentId, method, raw })
    .eq("id", pay.id).neq("status", "captured").select().single();
  if (error || !updated) return pay; // concurrent capture already handled
  await applyPaymentToOrder(sb, updated.order_id, Number(updated.amount), updated.id);
  return updated;
}

export async function applyPaymentToOrder(sb: Admin, orderId: string, amount: number, paymentId: string) {
  const { data: order } = await sb.from("orders").select("*, services(name)").eq("id", orderId).single();
  if (!order) return;
  const paid = r2(Number(order.amount_paid) + amount);
  const full = paid >= Number(order.total) - 0.01;
  const status = ["payment_pending", "quote_sent", "enquiry_received"].includes(order.status) ? "payment_confirmed" : order.status;
  await sb.from("orders").update({ amount_paid: paid, payment_status: full ? "paid" : "partial", status }).eq("id", orderId);
  if (order.coupon_code && Number(order.amount_paid) === 0) {
    const { data: c } = await sb.from("coupons").select("id, used_count").eq("code", order.coupon_code).single();
    if (c) await sb.from("coupons").update({ used_count: c.used_count + 1 }).eq("id", c.id);
  }
  const invoice = await issueInvoice(sb, order, amount, paymentId);
  await notify({ userId: order.customer_id, template: "payment", vars: { order: order.order_number, amount: inr(amount, 2), invoice: invoice?.invoice_number ?? "" }, link: `/dashboard/orders/${orderId}`, whatsapp: true });
  await notifyAdmin(`Payment received – ${order.order_number}`, `${inr(amount, 2)} received for ${order.title}.`);
}

/** Issues a tax invoice for a payment. Partial payments are invoiced proportionally. */
export async function issueInvoice(sb: Admin, order: Record<string, unknown> & { id: string; customer_id: string; total: number }, amount: number, paymentId: string) {
  const [{ data: items }, { data: cust }, { data: setting }] = await Promise.all([
    sb.from("order_items").select("description, kind, amount").eq("order_id", order.id),
    sb.from("profiles").select("full_name, email, phone, business_name, gstin, address, city, state, pincode").eq("id", order.customer_id).single(),
    sb.from("site_settings").select("value").eq("key", "invoice").maybeSingle(),
  ]);
  const ratio = Number(order.total) > 0 ? amount / Number(order.total) : 1;
  const scaled = (items ?? []).map((i) => ({ ...i, amount: r2(Number(i.amount) * ratio) }));
  const taxable = r2(scaled.filter((i) => ["professional", "additional", "discount"].includes(i.kind)).reduce((a, i) => a + i.amount, 0));
  const gst = r2(scaled.filter((i) => i.kind === "gst").reduce((a, i) => a + i.amount, 0));
  const gov = r2(scaled.filter((i) => i.kind === "government").reduce((a, i) => a + i.amount, 0));
  const supplierState = (setting?.value as { place_of_supply_state_code?: string })?.place_of_supply_state_code ?? "01";
  const custState = cust?.gstin?.slice(0, 2) || STATES.find((s) => s.name.toLowerCase() === (cust?.state ?? "").toLowerCase())?.code || supplierState;
  const intra = custState === supplierState;
  const { data: num } = await sb.rpc("next_invoice_number");
  const { data: inv } = await sb.from("invoices").insert({
    invoice_number: num, order_id: order.id, payment_id: paymentId, customer_id: order.customer_id,
    billing: { ...cust, place_of_supply: STATES.find((s) => s.code === custState)?.name ?? custState },
    items: scaled.filter((i) => i.kind !== "gst"), taxable_value: taxable,
    cgst: intra ? r2(gst / 2) : 0, sgst: intra ? r2(gst - r2(gst / 2)) : 0, igst: intra ? 0 : gst,
    government_fee: gov, total: r2(amount),
  }).select().single();
  return inv;
}
