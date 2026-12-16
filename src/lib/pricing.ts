export type PricingType = "fixed" | "starting" | "quote";

export interface CouponRule {
  code: string;
  discount_type: "percent" | "flat";
  value: number;
  max_discount?: number | null;
  min_order?: number | null;
  valid_from?: string | null;
  valid_to?: string | null;
  usage_limit?: number | null;
  used_count?: number | null;
  service_ids?: string[] | null;
  is_active: boolean;
}

export interface QuoteInput {
  professionalFee: number;
  governmentFee: number;
  gstRate: number; // percent, applied on professional fee + additional charges only
  additionalCharges?: { label: string; amount: number }[];
  coupon?: CouponRule | null;
  serviceId?: string;
  now?: Date;
}

export interface QuoteLine { label: string; amount: number; kind: "professional" | "additional" | "discount" | "gst" | "government" }
export interface Quote {
  lines: QuoteLine[];
  professionalFee: number;
  additional: number;
  discount: number;
  taxableValue: number;
  gst: number;
  governmentFee: number;
  total: number;
  couponError?: string;
}

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export function validateCoupon(c: CouponRule, base: number, serviceId?: string, now = new Date()): string | null {
  if (!c.is_active) return "This coupon is not active.";
  if (c.valid_from && new Date(c.valid_from) > now) return "This coupon is not valid yet.";
  if (c.valid_to && new Date(c.valid_to) < now) return "This coupon has expired.";
  if (c.usage_limit != null && (c.used_count ?? 0) >= c.usage_limit) return "This coupon has reached its usage limit.";
  if (c.min_order && base < c.min_order) return `Minimum order value for this coupon is ₹${c.min_order}.`;
  if (c.service_ids && c.service_ids.length && serviceId && !c.service_ids.includes(serviceId)) return "This coupon does not apply to the selected service.";
  return null;
}

/** Builds a transparent quotation. Discounts apply only to professional fees; government fees are passed through at actuals without GST. */
export function buildQuote(i: QuoteInput): Quote {
  const prof = r2(Math.max(0, i.professionalFee));
  const add = r2((i.additionalCharges ?? []).reduce((a, c) => a + Math.max(0, c.amount), 0));
  const base = prof + add;
  let discount = 0;
  let couponError: string | undefined;
  if (i.coupon) {
    const err = validateCoupon(i.coupon, base, i.serviceId, i.now);
    if (err) couponError = err;
    else {
      discount = i.coupon.discount_type === "percent" ? (base * i.coupon.value) / 100 : i.coupon.value;
      if (i.coupon.max_discount) discount = Math.min(discount, i.coupon.max_discount);
      discount = r2(Math.min(discount, base));
    }
  }
  const taxable = r2(base - discount);
  const gst = r2((taxable * i.gstRate) / 100);
  const gov = r2(Math.max(0, i.governmentFee));
  const lines: QuoteLine[] = [{ label: "Professional fee", amount: prof, kind: "professional" }];
  for (const c of i.additionalCharges ?? []) if (c.amount > 0) lines.push({ label: c.label, amount: r2(c.amount), kind: "additional" });
  if (discount) lines.push({ label: `Discount (${i.coupon!.code})`, amount: -discount, kind: "discount" });
  if (i.gstRate > 0) lines.push({ label: `GST @ ${i.gstRate}% on professional fee`, amount: gst, kind: "gst" });
  if (gov > 0) lines.push({ label: "Government fee (at actuals, no GST)", amount: gov, kind: "government" });
  return { lines, professionalFee: prof, additional: add, discount, taxableValue: taxable, gst, governmentFee: gov, total: r2(taxable + gst + gov), couponError };
}

export const inr = (v: number, frac = 0) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: frac, minimumFractionDigits: frac }).format(v || 0);
