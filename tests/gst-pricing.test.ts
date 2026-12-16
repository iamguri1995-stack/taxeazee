import { describe, expect, it } from "vitest";
import { calculateGst } from "@/lib/gst";
import { buildQuote } from "@/lib/pricing";

describe("GST", () => {
  it("₹10,000 @18% intra-state", () => {
    const r = calculateGst({ amount: 10000, rate: 18, mode: "exclusive", supplyType: "intra" });
    expect([r.cgst, r.sgst, r.igst, r.totalGst, r.invoiceAmount]).toEqual([900, 900, 0, 1800, 11800]);
  });
  it("inclusive ₹11,800 @18% inter-state", () => {
    const r = calculateGst({ amount: 11800, rate: 18, mode: "inclusive", supplyType: "intra", supplierState: "01", recipientState: "07" });
    expect(r.supplyType).toBe("inter"); expect(r.taxableValue).toBe(10000); expect(r.igst).toBe(1800);
  });
  it("same state resolves intra; UT without legislature uses UTGST label", () => {
    expect(calculateGst({ amount: 100, rate: 5, mode: "exclusive", supplyType: "inter", supplierState: "01", recipientState: "01" }).supplyType).toBe("intra");
    expect(calculateGst({ amount: 100, rate: 5, mode: "exclusive", supplyType: "intra", supplierState: "38", recipientState: "38" }).stateTaxLabel).toBe("UTGST");
  });
  it("fractional rates", () => expect(calculateGst({ amount: 100000, rate: 0.25, mode: "exclusive", supplyType: "inter" }).igst).toBe(250));
  it("rejects invalid input", () => expect(() => calculateGst({ amount: -1, rate: 18, mode: "exclusive", supplyType: "intra" })).toThrow());
});

describe("Quotation", () => {
  it("GST only on professional fee, gov fee passed through", () => {
    const q = buildQuote({ professionalFee: 999, governmentFee: 500, gstRate: 18 });
    expect(q.gst).toBe(179.82); expect(q.total).toBe(1678.82);
  });
  it("percent coupon with cap", () => {
    const q = buildQuote({ professionalFee: 5000, governmentFee: 0, gstRate: 18, coupon: { code: "X", discount_type: "percent", value: 20, max_discount: 500, is_active: true } });
    expect(q.discount).toBe(500); expect(q.total).toBe(5310);
  });
  it("expired coupon rejected", () => {
    const q = buildQuote({ professionalFee: 1000, governmentFee: 0, gstRate: 18, coupon: { code: "OLD", discount_type: "flat", value: 100, valid_to: "2020-01-01", is_active: true } });
    expect(q.discount).toBe(0); expect(q.couponError).toMatch(/expired/);
  });
});
