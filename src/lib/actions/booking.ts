"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { buildQuote, type CouponRule, type Quote } from "@/lib/pricing";
import { notify, notifyAdmin } from "@/lib/notify";
import { inr } from "@/lib/pricing";
import type { BookingQuestion } from "@/lib/types";
import { isGstRegistered } from "@/lib/data";

type Target = { kind: "service" | "package"; slug: string };

async function loadTarget(t: Target) {
  const sb = createSupabaseAdmin();
  const g = (r: unknown) => (gstOn ? Number(r) : 0);
  const gstOn = await isGstRegistered();
  if (t.kind === "service") {
    const { data } = await sb.from("services").select("*").eq("slug", t.slug).eq("is_active", true).single();
    if (!data) return null;
    return { id: data.id as string, title: data.name as string, type: data.pricing_type as string, fee: Number(data.special_price ?? data.professional_fee), gov: Number(data.government_fee), gst: g(data.gst_rate), extras: (data.additional_charges ?? []) as { label: string; amount: number; optional?: boolean }[], questions: (data.booking_questions ?? []) as BookingQuestion[] };
  }
  const { data } = await sb.from("packages").select("*").eq("slug", t.slug).eq("is_active", true).single();
  if (!data) return null;
  return { id: data.id as string, title: `${data.name} package`, type: "fixed", fee: Number(data.price), gov: 0, gst: g(data.gst_rate), extras: [], questions: [] as BookingQuestion[] };
}

async function loadCoupon(code?: string | null): Promise<CouponRule | null> {
  if (!code) return null;
  const { data } = await createSupabaseAdmin().from("coupons").select("*").eq("code", code.trim().toUpperCase()).maybeSingle();
  return (data as CouponRule) ?? { code: code.toUpperCase(), discount_type: "flat", value: 0, is_active: false };
}

function quoteFor(t: NonNullable<Awaited<ReturnType<typeof loadTarget>>>, coupon: CouponRule | null, chosenExtras: string[], kind: Target["kind"]): Quote {
  const extras = t.extras.filter((e) => !e.optional || chosenExtras.includes(e.label));
  return buildQuote({ professionalFee: t.fee, governmentFee: t.gov, gstRate: t.gst, additionalCharges: extras, coupon, serviceId: kind === "service" ? t.id : undefined });
}

export async function previewQuote(target: Target, couponCode: string, extras: string[]): Promise<Quote | { error: string }> {
  const t = await loadTarget(target);
  if (!t) return { error: "Service not available" };
  if (t.type === "quote") return { error: "Custom quotation" };
  return quoteFor(t, await loadCoupon(couponCode), extras, target.kind);
}

const bookingSchema = z.object({ kind: z.enum(["service", "package"]), slug: z.string().min(1), coupon: z.string().max(40).optional(), answers: z.record(z.string(), z.string().max(2000)), extras: z.array(z.string()).default([]), notes: z.string().max(2000).optional() });

export async function createOrder(input: z.infer<typeof bookingSchema>): Promise<{ error: string } | void> {
  const user = await getSessionUser();
  if (!user) return { error: "Please log in to continue" };
  const p = bookingSchema.safeParse(input);
  if (!p.success) return { error: "Invalid booking details" };
  const t = await loadTarget({ kind: p.data.kind, slug: p.data.slug });
  if (!t) return { error: "This service is not available" };
  for (const q of t.questions) if (q.required && !p.data.answers[q.key]?.trim()) return { error: `Please answer: ${q.label}` };

  const sb = createSupabaseAdmin();
  const isQuote = t.type === "quote";
  const coupon = isQuote ? null : await loadCoupon(p.data.coupon);
  const quote = isQuote ? null : quoteFor(t, coupon, p.data.extras, p.data.kind);
  if (quote?.couponError) return { error: quote.couponError };

  const { data: order, error } = await sb.from("orders").insert({
    customer_id: user.id, title: t.title,
    service_id: p.data.kind === "service" ? t.id : null, package_id: p.data.kind === "package" ? t.id : null,
    answers: { ...p.data.answers, ...(p.data.notes ? { notes: p.data.notes } : {}) },
    status: isQuote ? "quote_requested" : "payment_pending", is_quote: isQuote, quote_status: isQuote ? "requested" : null,
    payment_status: isQuote ? "not_applicable" : "unpaid",
    coupon_code: quote && quote.discount ? coupon!.code : null,
    professional_fee: quote?.professionalFee ?? 0, additional_charges: quote?.additional ?? 0, discount: quote?.discount ?? 0,
    gst_amount: quote?.gst ?? 0, government_fee: quote?.governmentFee ?? 0, total: quote?.total ?? 0,
  }).select("id, order_number").single();
  if (error || !order) return { error: "Could not create your order. Please try again." };
  if (quote) await sb.from("order_items").insert(quote.lines.filter((l) => l.amount !== 0 || l.kind === "professional").map((l) => ({ order_id: order.id, description: l.label, kind: l.kind, amount: l.amount })));

  await notify({ userId: user.id, template: "booking", vars: { order: order.order_number, service: t.title, amount: quote ? inr(quote.total, 2) : "to be quoted" }, link: `/dashboard/orders/${order.id}` });
  await notifyAdmin(`New ${isQuote ? "quote request" : "order"} ${order.order_number}`, `${user.full_name} booked ${t.title}.`);
  redirect(`/dashboard/orders/${order.id}?new=1`);
}

export async function respondToQuote(orderId: string, accept: boolean) {
  const user = await getSessionUser();
  if (!user) return { error: "Please log in" };
  const sb = createSupabaseAdmin();
  const { data: o } = await sb.from("orders").select("customer_id, quote_status").eq("id", orderId).single();
  if (!o || o.customer_id !== user.id || o.quote_status !== "sent") return { error: "Quotation not available" };
  await sb.from("orders").update(accept ? { quote_status: "accepted", status: "payment_pending", payment_status: "unpaid" } : { quote_status: "rejected", status: "cancelled" }).eq("id", orderId);
  redirect(`/dashboard/orders/${orderId}`);
}
