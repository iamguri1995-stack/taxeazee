import type { AgeCategory, Comparison, LineItem, RegimeKey, RegimeResult, RegimeRules, Slab, TaxInput, TaxRuleSet } from "./types";

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
/** Section 288A: total income rounded to nearest multiple of 10. */
export const roundIncome = (v: number) => Math.round(v / 10) * 10;
/** Section 288B: tax rounded to nearest multiple of 10. */
export const roundTax = (v: number) => Math.round(v / 10) * 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

export function slabTax(income: number, slabs: Slab[]): number {
  let tax = 0;
  let lower = 0;
  for (const s of slabs) {
    const upper = s.upTo ?? Infinity;
    if (income > lower) tax += (Math.min(income, upper) - lower) * s.rate;
    lower = upper;
    if (income <= upper) break;
  }
  return tax;
}

export function basicExemption(slabs: Slab[]): number {
  return slabs[0] && slabs[0].rate === 0 ? slabs[0].upTo ?? 0 : 0;
}

export function hraExemption(i: TaxInput["salary"]): number {
  if (!i.hraReceived || !i.rentPaid) return 0;
  return Math.max(0, Math.min(n(i.hraReceived), n(i.rentPaid) - 0.1 * n(i.basicDA), (i.metroCity ? 0.5 : 0.4) * n(i.basicDA)));
}

interface Core {
  slabTax: number;
  specialTax: number;
  cappedSpecialTax: number;
  rebate: number;
  relief87: number;
  surchargeRate: number;
  surcharge: number;
  reliefSurcharge: number;
  specialRows: RegimeResult["specialIncome"];
}

/**
 * Tax on a given normal income + special-rate incomes (already net of group exemptions).
 * Handles basic-exemption shortfall, rebate 87A (with marginal relief), surcharge with
 * capped rate for specified capital gains and marginal relief on surcharge.
 */
function computeCore(rules: TaxRuleSet, regime: RegimeRules, age: AgeCategory, resident: boolean, normal: number, special: { key: string; amount: number }[]): Core {
  const slabs = regime.slabs[age];
  const meta = new Map(rules.specialIncome.map((s) => [s.key, s]));
  const total = normal + special.reduce((a, s) => a + s.amount, 0);

  // Resident individuals may adjust unexhausted basic exemption against 111A/112A/112 gains (highest rate first).
  let shortfall = resident ? Math.max(0, basicExemption(slabs) - normal) : 0;
  const ordered = [...special].sort((a, b) => (meta.get(b.key)?.rate ?? 0) - (meta.get(a.key)?.rate ?? 0));
  const rows: Core["specialRows"] = [];
  let specialTax = 0;
  let cappedSpecialTax = 0;
  let rebateEligibleSpecialTax = 0;
  for (const s of ordered) {
    const m = meta.get(s.key)!;
    const adj = m.basicExemptionAdjustable ? Math.min(shortfall, s.amount) : 0;
    shortfall -= adj;
    const taxable = s.amount - adj;
    const tax = taxable * m.rate;
    specialTax += tax;
    if (m.surchargeCapped) cappedSpecialTax += tax;
    if (!regime.rebate87A.excludedSpecialKeys.includes(s.key)) rebateEligibleSpecialTax += tax;
    rows.push({ key: s.key, label: m.label, gross: s.amount, exempt: 0, basicAdjusted: adj, taxable, rate: m.rate, tax });
  }

  const sTax = slabTax(normal, slabs);
  // Rebate u/s 87A (resident individuals only)
  let rebate = 0;
  let relief87 = 0;
  const eligible = sTax + rebateEligibleSpecialTax;
  if (resident) {
    const rb = regime.rebate87A;
    if (total <= rb.maxTotalIncome) rebate = Math.min(eligible, rb.maxRebate);
    else if (rb.marginalRelief) {
      const excess = total - rb.maxTotalIncome;
      if (eligible > excess) relief87 = eligible - excess;
    }
  }
  const taxAfterRebate = sTax + specialTax - rebate - relief87;

  // Surcharge
  let surchargeRate = 0;
  let threshold = 0;
  for (const band of [...regime.surcharge].sort((a, b) => a.threshold - b.threshold)) {
    if (total > band.threshold) { surchargeRate = band.rate; threshold = band.threshold; }
  }
  let surcharge = 0;
  let reliefSurcharge = 0;
  if (surchargeRate > 0) {
    const nonCapped = Math.max(0, taxAfterRebate - cappedSpecialTax);
    surcharge = nonCapped * surchargeRate + cappedSpecialTax * Math.min(surchargeRate, rules.specialSurchargeCap);
    // Marginal relief: tax + surcharge may not exceed tax(+surcharge) at threshold + income above threshold.
    const over = total - threshold;
    let reduceNormal = Math.min(normal, over);
    let rest = over - reduceNormal;
    const reducedSpecial = ordered.map((s) => {
      const cut = Math.min(rest, s.amount);
      rest -= cut;
      return { key: s.key, amount: s.amount - cut };
    });
    const atT = computeCore(rules, regime, age, resident, normal - reduceNormal, reducedSpecial);
    const atTTotal = atT.slabTax + atT.specialTax - atT.rebate - atT.relief87 + atT.surcharge - atT.reliefSurcharge;
    const limit = atTTotal + over;
    const actual = taxAfterRebate + surcharge;
    if (actual > limit) reliefSurcharge = Math.min(surcharge, actual - limit);
  }
  return { slabTax: sTax, specialTax, cappedSpecialTax, rebate, relief87, surchargeRate, surcharge, reliefSurcharge, specialRows: rows };
}

export function computeRegime(rules: TaxRuleSet, regimeKey: RegimeKey, input: TaxInput): RegimeResult {
  const regime = rules.regimes[regimeKey];
  const caps = rules.deductionCaps;
  const sal = input.salary;
  const age = input.ageCategory;
  const exemptions: LineItem[] = [];
  const deductions: LineItem[] = [];

  // ---- Salary / pension ----
  const salaryGross = n(sal.gross) + n(input.pension);
  if (regime.allowsSalaryExemptions) {
    const hra = hraExemption(sal);
    if (hra) exemptions.push({ label: "HRA exemption u/s 10(13A)", amount: hra });
    if (n(sal.otherExemptAllowances)) exemptions.push({ label: "Other allowances exempt u/s 10", amount: n(sal.otherExemptAllowances) });
  }
  const salaryAfterEx = Math.max(0, n(sal.gross) - exemptions.reduce((a, e) => a + e.amount, 0)) + n(input.pension);
  const sd = salaryGross > 0 ? Math.min(regime.standardDeduction, salaryAfterEx) : 0;
  if (sd) deductions.push({ label: "Standard deduction u/s 16(ia)", amount: sd });
  const pt = regime.allowsSalaryExemptions ? Math.min(n(sal.professionalTax), 5000) : 0;
  if (pt) deductions.push({ label: "Professional tax u/s 16(iii)", amount: pt });
  const salaryIncome = Math.max(0, salaryAfterEx - sd - pt);

  // ---- House property ----
  const hp = input.houseProperty;
  const nav = Math.max(0, n(hp.letOutRent) - n(hp.municipalTaxPaid));
  const letOut = n(hp.letOutRent) > 0 ? nav * 0.7 - n(hp.letOutInterest) : 0;
  const soInterest = Math.min(n(hp.selfOccupiedInterest), regime.selfOccupiedInterestCap);
  let hpIncome = letOut - soInterest;
  if (hpIncome < 0) hpIncome = -Math.min(-hpIncome, regime.houseLossSetOffCap);

  const business = n(input.businessIncome);
  const other = n(input.interestIncome) + n(input.otherIncome);
  const gtiNormal = Math.max(0, salaryIncome + hpIncome + business + other);

  // ---- Chapter VI-A ----
  const via: LineItem[] = [];
  const employerNps = Math.min(n(sal.employerNps), regime.employerNpsCapPercent * n(sal.basicDA));
  if (employerNps) via.push({ label: "Employer NPS u/s 80CCD(2)", amount: employerNps });
  if (regime.allowsChapterVIA) {
    const d = input.deductions;
    const senior = age !== "below60";
    const add = (label: string, v: number) => v > 0 && via.push({ label, amount: v });
    add("Section 80C / 80CCC / 80CCD(1)", Math.min(n(d.sec80C), caps.sec80C));
    add("Section 80CCD(1B) – NPS", Math.min(n(d.sec80CCD1B), caps.sec80CCD1B));
    add("Section 80D – self & family", Math.min(n(d.sec80DSelf), senior ? caps.sec80DSelfSenior : caps.sec80DSelf));
    add("Section 80D – parents", Math.min(n(d.sec80DParents), d.parentsSenior ? caps.sec80DParentsSenior : caps.sec80DParents));
    add("Section 80E – education loan interest", n(d.sec80E));
    add("Section 80G – donations (eligible amount)", n(d.sec80G));
    add(senior ? "Section 80TTB – interest (senior citizen)" : "Section 80TTA – savings interest", Math.min(n(input.interestIncome), senior ? caps.sec80TTB : caps.sec80TTA));
    add("Other eligible deductions", n(d.otherDeductions));
  }
  // Chapter VI-A deductions cannot exceed normal (non special-rate) income
  let viaTotal = via.reduce((a, e) => a + e.amount, 0);
  if (viaTotal > gtiNormal) {
    via.push({ label: "Restricted to gross total income (excl. special-rate income)", amount: gtiNormal - viaTotal });
    viaTotal = gtiNormal;
  }
  deductions.push(...via);

  const normalIncome = roundIncome(Math.max(0, gtiNormal - viaTotal));

  // ---- Special rate incomes with group exemptions (e.g. 112A ₹1.25 lakh) ----
  const groupLeft: Record<string, number> = { ...rules.exemptionGroups };
  const specialSorted = rules.specialIncome
    .map((m) => ({ m, amount: n(input.specialIncome?.[m.key]) }))
    .filter((s) => s.amount > 0)
    .sort((a, b) => b.m.rate - a.m.rate);
  const exemptByKey: Record<string, number> = {};
  const specialNet = specialSorted.map(({ m, amount }) => {
    let ex = 0;
    if (m.exemptionGroup && groupLeft[m.exemptionGroup]) {
      ex = Math.min(groupLeft[m.exemptionGroup], amount);
      groupLeft[m.exemptionGroup] -= ex;
    }
    exemptByKey[m.key] = ex;
    return { key: m.key, amount: amount - ex };
  });
  const specialExempt = Object.values(exemptByKey).reduce((a, b) => a + b, 0);
  if (specialExempt) exemptions.push({ label: "LTCG exemption u/s 112A", amount: specialExempt });

  const core = computeCore(rules, regime, age, input.resident, normalIncome, specialNet);
  const specialRows = core.specialRows.map((r) => ({ ...r, gross: r.gross + (exemptByKey[r.key] ?? 0), exempt: exemptByKey[r.key] ?? 0 }));

  const incomeTax = core.slabTax + core.specialTax;
  const afterRebate = incomeTax - core.rebate - core.relief87;
  const netSurcharge = core.surcharge - core.reliefSurcharge;
  const cess = (afterRebate + netSurcharge) * rules.cessRate;
  const totalTax = roundTax(afterRebate + netSurcharge + cess);
  const taxableIncome = normalIncome + specialNet.reduce((a, s) => a + s.amount, 0);
  const grossTotalIncome = salaryGross + hpIncome + business + other + specialSorted.reduce((a, s) => a + s.amount, 0);

  return {
    regime: regimeKey,
    label: regime.label,
    grossTotalIncome: r2(grossTotalIncome),
    exemptions: exemptions.map((e) => ({ ...e, amount: r2(e.amount) })),
    totalExemptions: r2(exemptions.reduce((a, e) => a + e.amount, 0)),
    deductions: deductions.map((e) => ({ ...e, amount: r2(e.amount) })),
    totalDeductions: r2(deductions.reduce((a, e) => a + e.amount, 0)),
    normalIncome,
    specialIncome: specialRows.map((r) => ({ ...r, tax: r2(r.tax) })),
    taxableIncome: r2(taxableIncome),
    slabTax: r2(core.slabTax),
    specialTax: r2(core.specialTax),
    incomeTax: r2(incomeTax),
    rebate87A: r2(core.rebate),
    marginalRelief87A: r2(core.relief87),
    surcharge: r2(core.surcharge),
    surchargeRate: core.surchargeRate,
    marginalReliefSurcharge: r2(core.reliefSurcharge),
    cess: r2(cess),
    totalTax,
    effectiveRate: taxableIncome > 0 ? r2((totalTax / taxableIncome) * 100) : 0,
  };
}

export function compareRegimes(rules: TaxRuleSet, input: TaxInput): Comparison {
  const oldR = computeRegime(rules, "old", input);
  const newR = computeRegime(rules, "new", input);
  const diff = oldR.totalTax - newR.totalTax;
  return { fy: rules.fy, ay: rules.ay, old: oldR, new: newR, recommended: diff === 0 ? "either" : diff > 0 ? "new" : "old", savings: Math.abs(diff) };
}

export function emptyTaxInput(): TaxInput {
  return {
    ageCategory: "below60",
    resident: true,
    salary: { gross: 0, basicDA: 0, hraReceived: 0, rentPaid: 0, metroCity: false, otherExemptAllowances: 0, professionalTax: 0, employerNps: 0 },
    pension: 0,
    houseProperty: { selfOccupiedInterest: 0, letOutRent: 0, municipalTaxPaid: 0, letOutInterest: 0 },
    businessIncome: 0,
    interestIncome: 0,
    otherIncome: 0,
    specialIncome: {},
    deductions: { sec80C: 0, sec80CCD1B: 0, sec80DSelf: 0, sec80DParents: 0, parentsSenior: false, sec80E: 0, sec80G: 0, otherDeductions: 0 },
  };
}
