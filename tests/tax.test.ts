import { describe, expect, it } from "vitest";
import { computeRegime, emptyTaxInput } from "@/lib/tax/engine";
import { FY_2024_25, FY_2025_26 } from "@/lib/tax/rules";
import { taxRuleSetSchema, type TaxInput } from "@/lib/tax/types";

const make = (p: (i: TaxInput) => void) => { const i = emptyTaxInput(); p(i); return i; };
const biz = (amt: number, age: TaxInput["ageCategory"] = "below60") => make((i) => { i.businessIncome = amt; i.ageCategory = age; });

describe("rule sets are valid", () => {
  it("parse with schema", () => { expect(() => taxRuleSetSchema.parse(FY_2025_26)).not.toThrow(); expect(() => taxRuleSetSchema.parse(FY_2024_25)).not.toThrow(); });
});

describe("FY 2025-26 new regime", () => {
  it("salary 12.75L → taxable 12L, full rebate, nil tax", () => {
    const r = computeRegime(FY_2025_26, "new", make((i) => { i.salary.gross = 1275000; }));
    expect(r.taxableIncome).toBe(1200000); expect(r.incomeTax).toBe(60000); expect(r.rebate87A).toBe(60000); expect(r.totalTax).toBe(0);
  });
  it("taxable 12.10L → marginal relief limits tax to ₹10,000 + cess", () => {
    const r = computeRegime(FY_2025_26, "new", make((i) => { i.salary.gross = 1285000; }));
    expect(r.slabTax).toBe(61500); expect(r.marginalRelief87A).toBe(51500); expect(r.totalTax).toBe(10400);
  });
  it("taxable 16L", () => expect(computeRegime(FY_2025_26, "new", biz(1600000)).totalTax).toBe(124800));
  it("taxable 25L", () => expect(computeRegime(FY_2025_26, "new", biz(2500000)).totalTax).toBe(343200));
  it("taxable 60L with 10% surcharge", () => { const r = computeRegime(FY_2025_26, "new", biz(6000000)); expect(r.surcharge).toBe(138000); expect(r.totalTax).toBe(1578720); });
  it("taxable 51L with surcharge marginal relief", () => { const r = computeRegime(FY_2025_26, "new", biz(5100000)); expect(r.marginalReliefSurcharge).toBe(41000); expect(r.totalTax).toBe(1227200); });
  it("LTCG 112A with ₹1.25L exemption at 12.5%", () => {
    const r = computeRegime(FY_2025_26, "new", make((i) => { i.businessIncome = 2000000; i.specialIncome = { ltcg112a: 325000 }; }));
    expect(r.specialTax).toBe(25000); expect(r.totalTax).toBe(234000);
  });
  it("STCG 111A: basic exemption shortfall adjusted, no 87A rebate on special-rate tax", () => {
    const r = computeRegime(FY_2025_26, "new", make((i) => { i.specialIncome = { stcg111a: 500000 }; }));
    expect(r.specialTax).toBe(20000); expect(r.rebate87A).toBe(0); expect(r.totalTax).toBe(20800);
  });
  it("chapter VI-A deductions ignored in new regime", () => {
    const r = computeRegime(FY_2025_26, "new", make((i) => { i.businessIncome = 1600000; i.deductions.sec80C = 150000; }));
    expect(r.totalTax).toBe(124800);
  });
});

describe("FY 2025-26 old regime", () => {
  it("taxable 10L below 60", () => expect(computeRegime(FY_2025_26, "old", biz(1000000)).totalTax).toBe(117000));
  it("taxable 10L senior", () => expect(computeRegime(FY_2025_26, "old", biz(1000000, "senior")).totalTax).toBe(114400));
  it("taxable 10L super senior", () => expect(computeRegime(FY_2025_26, "old", biz(1000000, "superSenior")).totalTax).toBe(104000));
  it("taxable 5L → rebate ₹12,500 → nil", () => expect(computeRegime(FY_2025_26, "old", biz(500000)).totalTax).toBe(0));
  it("taxable 51L with surcharge marginal relief", () => expect(computeRegime(FY_2025_26, "old", biz(5100000)).totalTax).toBe(1469000));
  it("HRA exemption, standard deduction and 80C", () => {
    const r = computeRegime(FY_2025_26, "old", make((i) => {
      Object.assign(i.salary, { gross: 1000000, basicDA: 500000, hraReceived: 200000, rentPaid: 240000, metroCity: true });
      i.deductions.sec80C = 200000;
    }));
    expect(r.exemptions[0].amount).toBe(190000); expect(r.taxableIncome).toBe(610000); expect(r.totalTax).toBe(35880);
  });
  it("STCG 111A only: basic exemption adjusted, rebate allowed in old regime", () => {
    expect(computeRegime(FY_2025_26, "old", make((i) => { i.specialIncome = { stcg111a: 500000 }; })).totalTax).toBe(39000);
  });
});

describe("FY 2024-25", () => {
  it("new regime taxable 7L → nil", () => expect(computeRegime(FY_2024_25, "new", biz(700000)).totalTax).toBe(0));
  it("new regime taxable 7.10L → marginal relief", () => expect(computeRegime(FY_2024_25, "new", biz(710000)).totalTax).toBe(10400));
  it("new regime taxable 10L", () => expect(computeRegime(FY_2024_25, "new", biz(1000000)).totalTax).toBe(52000));
  it("112A exemption applied to higher-rate (post 23-Jul) gains first", () => {
    const r = computeRegime(FY_2024_25, "old", make((i) => { i.businessIncome = 2000000; i.specialIncome = { ltcg112a_pre: 100000, ltcg112a: 100000 }; }));
    expect(r.specialTax).toBe(7500);
  });
});
