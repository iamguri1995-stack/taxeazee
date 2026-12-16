import { z } from "zod";

export const slabSchema = z.object({ upTo: z.number().nullable(), rate: z.number().min(0).max(1) });

export const regimeSchema = z.object({
  label: z.string(),
  slabs: z.object({ below60: z.array(slabSchema), senior: z.array(slabSchema), superSenior: z.array(slabSchema) }),
  standardDeduction: z.number().min(0),
  allowsChapterVIA: z.boolean(),
  allowsSalaryExemptions: z.boolean(),
  selfOccupiedInterestCap: z.number().min(0),
  houseLossSetOffCap: z.number().min(0),
  employerNpsCapPercent: z.number().min(0).max(1),
  rebate87A: z.object({
    maxTotalIncome: z.number(),
    maxRebate: z.number(),
    marginalRelief: z.boolean(),
    excludedSpecialKeys: z.array(z.string()),
  }),
  surcharge: z.array(z.object({ threshold: z.number(), rate: z.number() })),
});

export const specialIncomeSchema = z.object({
  key: z.string(),
  label: z.string(),
  section: z.string(),
  rate: z.number().min(0).max(1),
  surchargeCapped: z.boolean(),
  exemptionGroup: z.string().optional(),
  basicExemptionAdjustable: z.boolean(),
});

export const taxRuleSetSchema = z.object({
  fy: z.string().regex(/^\d{4}-\d{2}$/),
  ay: z.string().regex(/^\d{4}-\d{2}$/),
  lastUpdated: z.string(),
  verified: z.boolean(),
  notes: z.array(z.string()),
  sources: z.array(z.string()),
  cessRate: z.number(),
  specialSurchargeCap: z.number(),
  specialIncome: z.array(specialIncomeSchema),
  exemptionGroups: z.record(z.string(), z.number()),
  deductionCaps: z.object({
    sec80C: z.number(),
    sec80CCD1B: z.number(),
    sec80DSelf: z.number(),
    sec80DSelfSenior: z.number(),
    sec80DParents: z.number(),
    sec80DParentsSenior: z.number(),
    sec80TTA: z.number(),
    sec80TTB: z.number(),
    selfOccupiedInterest: z.number(),
  }),
  regimes: z.object({ old: regimeSchema, new: regimeSchema }),
});

export type TaxRuleSet = z.infer<typeof taxRuleSetSchema>;
export type RegimeRules = z.infer<typeof regimeSchema>;
export type Slab = z.infer<typeof slabSchema>;
export type AgeCategory = "below60" | "senior" | "superSenior";
export type RegimeKey = "old" | "new";

export interface TaxInput {
  ageCategory: AgeCategory;
  resident: boolean;
  salary: {
    gross: number; // gross salary incl. allowances (excluding pension)
    basicDA: number; // basic + DA forming part of retirement benefits (for HRA / NPS caps)
    hraReceived: number;
    rentPaid: number;
    metroCity: boolean;
    otherExemptAllowances: number; // e.g. LTA claimed, other sec.10 exemptions (old regime only)
    professionalTax: number;
    employerNps: number; // employer contribution u/s 80CCD(2) (already included in gross)
  };
  pension: number;
  houseProperty: { selfOccupiedInterest: number; letOutRent: number; municipalTaxPaid: number; letOutInterest: number };
  businessIncome: number;
  interestIncome: number; // savings / deposit interest
  otherIncome: number; // dividends, other sources taxed at slab
  specialIncome: Record<string, number>;
  deductions: {
    sec80C: number;
    sec80CCD1B: number;
    sec80DSelf: number;
    sec80DParents: number;
    parentsSenior: boolean;
    sec80E: number;
    sec80G: number;
    otherDeductions: number;
  };
}

export interface LineItem { label: string; amount: number }

export interface RegimeResult {
  regime: RegimeKey;
  label: string;
  grossTotalIncome: number;
  exemptions: LineItem[];
  totalExemptions: number;
  deductions: LineItem[];
  totalDeductions: number;
  normalIncome: number;
  specialIncome: { key: string; label: string; gross: number; exempt: number; basicAdjusted: number; taxable: number; rate: number; tax: number }[];
  taxableIncome: number;
  slabTax: number;
  specialTax: number;
  incomeTax: number;
  rebate87A: number;
  marginalRelief87A: number;
  surcharge: number;
  surchargeRate: number;
  marginalReliefSurcharge: number;
  cess: number;
  totalTax: number;
  effectiveRate: number;
}

export interface Comparison {
  fy: string;
  ay: string;
  old: RegimeResult;
  new: RegimeResult;
  recommended: RegimeKey | "either";
  savings: number;
}
