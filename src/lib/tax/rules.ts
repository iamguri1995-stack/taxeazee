import type { RegimeRules, TaxRuleSet } from "./types";

/**
 * Bundled default tax rule sets, versioned by financial year.
 * These are DEFAULTS only. Admin can override any year from Admin → Tax Rules
 * (stored in table `tax_rule_sets`), and add new years without code changes.
 * A rule set with verified=false shows a warning banner on the calculator.
 */

const oldSlabs = {
  below60: [ { upTo: 250000, rate: 0 }, { upTo: 500000, rate: 0.05 }, { upTo: 1000000, rate: 0.2 }, { upTo: null, rate: 0.3 } ],
  senior: [ { upTo: 300000, rate: 0 }, { upTo: 500000, rate: 0.05 }, { upTo: 1000000, rate: 0.2 }, { upTo: null, rate: 0.3 } ],
  superSenior: [ { upTo: 500000, rate: 0 }, { upTo: 1000000, rate: 0.2 }, { upTo: null, rate: 0.3 } ],
};

const surchargeOld = [ { threshold: 5000000, rate: 0.1 }, { threshold: 10000000, rate: 0.15 }, { threshold: 20000000, rate: 0.25 }, { threshold: 50000000, rate: 0.37 } ];
const surchargeNew = [ { threshold: 5000000, rate: 0.1 }, { threshold: 10000000, rate: 0.15 }, { threshold: 20000000, rate: 0.25 } ];

const oldRegime = (excluded: string[]): RegimeRules => ({
  label: "Old Tax Regime",
  slabs: oldSlabs,
  standardDeduction: 50000,
  allowsChapterVIA: true,
  allowsSalaryExemptions: true,
  selfOccupiedInterestCap: 200000,
  houseLossSetOffCap: 200000,
  employerNpsCapPercent: 0.1,
  rebate87A: { maxTotalIncome: 500000, maxRebate: 12500, marginalRelief: false, excludedSpecialKeys: excluded },
  surcharge: surchargeOld,
});

const caps = {
  sec80C: 150000, sec80CCD1B: 50000, sec80DSelf: 25000, sec80DSelfSenior: 50000,
  sec80DParents: 25000, sec80DParentsSenior: 50000, sec80TTA: 10000, sec80TTB: 50000, selfOccupiedInterest: 200000,
};

const sources = [
  "Income-tax Act, 1961 – sections 2(42), 10, 16, 24, 80C–80U, 87A, 111A, 112, 112A, 115BAC, 288A, 288B",
  "Income Tax Department (incometax.gov.in) – tax slabs and calculator guidance",
];

const newSlabs2526 = [
  { upTo: 400000, rate: 0 }, { upTo: 800000, rate: 0.05 }, { upTo: 1200000, rate: 0.1 }, { upTo: 1600000, rate: 0.15 },
  { upTo: 2000000, rate: 0.2 }, { upTo: 2400000, rate: 0.25 }, { upTo: null, rate: 0.3 },
];

const specialPost = [
  { key: "stcg111a", label: "STCG on listed equity / equity MF (STT paid)", section: "111A", rate: 0.2, surchargeCapped: true, basicExemptionAdjustable: true },
  { key: "ltcg112a", label: "LTCG on listed equity / equity MF (STT paid)", section: "112A", rate: 0.125, surchargeCapped: true, exemptionGroup: "112A", basicExemptionAdjustable: true },
  { key: "ltcg112", label: "LTCG on other assets (property, unlisted shares, gold etc.)", section: "112", rate: 0.125, surchargeCapped: true, basicExemptionAdjustable: true },
];

export const FY_2025_26: TaxRuleSet = {
  fy: "2025-26",
  ay: "2026-27",
  lastUpdated: "2025-04-01",
  verified: true,
  notes: [
    "New regime slabs as per Finance Act 2025. Rebate u/s 87A up to ₹60,000 where total income ≤ ₹12 lakh, with marginal relief.",
    "Rebate u/s 87A under new regime is not allowed against tax on special-rate incomes (111A/112A/112).",
    "Short-term gains other than 111A, and debt mutual fund gains covered by section 50AA, are taxed at slab rates – enter them under 'Other income'.",
  ],
  sources: [...sources, "Finance Act, 2025"],
  cessRate: 0.04,
  specialSurchargeCap: 0.15,
  specialIncome: specialPost,
  exemptionGroups: { "112A": 125000 },
  deductionCaps: caps,
  regimes: {
    old: oldRegime(["ltcg112a"]),
    new: {
      label: "New Tax Regime (115BAC)",
      slabs: { below60: newSlabs2526, senior: newSlabs2526, superSenior: newSlabs2526 },
      standardDeduction: 75000,
      allowsChapterVIA: false,
      allowsSalaryExemptions: false,
      selfOccupiedInterestCap: 0,
      houseLossSetOffCap: 0,
      employerNpsCapPercent: 0.14,
      rebate87A: { maxTotalIncome: 1200000, maxRebate: 60000, marginalRelief: true, excludedSpecialKeys: ["stcg111a", "ltcg112a", "ltcg112"] },
      surcharge: surchargeNew,
    },
  },
};

const newSlabs2425 = [
  { upTo: 300000, rate: 0 }, { upTo: 700000, rate: 0.05 }, { upTo: 1000000, rate: 0.1 },
  { upTo: 1200000, rate: 0.15 }, { upTo: 1500000, rate: 0.2 }, { upTo: null, rate: 0.3 },
];

export const FY_2024_25: TaxRuleSet = {
  fy: "2024-25",
  ay: "2025-26",
  lastUpdated: "2024-08-16",
  verified: true,
  notes: [
    "New regime slabs and ₹75,000 standard deduction as amended by Finance (No. 2) Act 2024.",
    "Capital gains rates changed on 23 July 2024 – enter gains on transfers before and on/after that date separately.",
    "The ₹1.25 lakh exemption u/s 112A applies to the aggregate of 112A gains for the year.",
    "For LTCG u/s 112 on transfers before 23-07-2024, enter the indexed gain (taxed at 20%).",
  ],
  sources: [...sources, "Finance (No. 2) Act, 2024"],
  cessRate: 0.04,
  specialSurchargeCap: 0.15,
  specialIncome: [
    { key: "stcg111a_pre", label: "STCG 111A – transfers before 23-07-2024", section: "111A", rate: 0.15, surchargeCapped: true, basicExemptionAdjustable: true },
    { key: "stcg111a", label: "STCG 111A – transfers on/after 23-07-2024", section: "111A", rate: 0.2, surchargeCapped: true, basicExemptionAdjustable: true },
    { key: "ltcg112a_pre", label: "LTCG 112A – transfers before 23-07-2024", section: "112A", rate: 0.1, surchargeCapped: true, exemptionGroup: "112A", basicExemptionAdjustable: true },
    { key: "ltcg112a", label: "LTCG 112A – transfers on/after 23-07-2024", section: "112A", rate: 0.125, surchargeCapped: true, exemptionGroup: "112A", basicExemptionAdjustable: true },
    { key: "ltcg112_pre", label: "LTCG 112 (indexed) – transfers before 23-07-2024", section: "112", rate: 0.2, surchargeCapped: true, basicExemptionAdjustable: true },
    { key: "ltcg112", label: "LTCG 112 – transfers on/after 23-07-2024", section: "112", rate: 0.125, surchargeCapped: true, basicExemptionAdjustable: true },
  ],
  exemptionGroups: { "112A": 125000 },
  deductionCaps: caps,
  regimes: {
    old: oldRegime(["ltcg112a_pre", "ltcg112a"]),
    new: {
      label: "New Tax Regime (115BAC)",
      slabs: { below60: newSlabs2425, senior: newSlabs2425, superSenior: newSlabs2425 },
      standardDeduction: 75000,
      allowsChapterVIA: false,
      allowsSalaryExemptions: false,
      selfOccupiedInterestCap: 0,
      houseLossSetOffCap: 0,
      employerNpsCapPercent: 0.14,
      rebate87A: { maxTotalIncome: 700000, maxRebate: 25000, marginalRelief: true, excludedSpecialKeys: ["ltcg112a_pre", "ltcg112a"] },
      surcharge: surchargeNew,
    },
  },
};

export const FY_2026_27: TaxRuleSet = {
  ...FY_2025_26,
  fy: "2026-27",
  ay: "2027-28", // kept for data compatibility; the 2025 Act has no assessment year
  lastUpdated: "2026-12-16",
  verified: false,
  notes: [
    "Tax Year 2026-27 is the first year under the Income-tax Act, 2025, which replaces 'previous year' and 'assessment year' with a single 'tax year'.",
    "Union Budget 2026-27 (Finance Act 2026) made no change to slabs, rates, surcharge or cess for either regime. Standard deduction ₹75,000 and the ₹60,000 rebate up to ₹12 lakh (new regime) continue.",
    "New section numbers: new regime 202 (was 115BAC), rebate 156 (was 87A), STCG 196 (was 111A), LTCG 198 (was 112A) and 197 (was 112), deduction 123 (was 80C).",
    "Rebate under the new regime is not allowed against tax on special-rate capital gains.",
    "Short-term gains other than listed equity, and specified debt mutual fund gains, are taxed at slab rates – enter them under 'Other income'.",
  ],
  sources: ["Income-tax Act, 2025", "Finance Act, 2026 / Union Budget 2026-27"],
};

export const BUNDLED_RULE_SETS: TaxRuleSet[] = [FY_2026_27, FY_2025_26, FY_2024_25];
