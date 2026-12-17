// Main slabs from 22 Sep 2025 (56th GST Council, "GST 2.0"): 5%, 18% and 40% for specified goods.
// 12% and 28% are kept for invoices dated before 22 Sep 2025 and for tobacco products
// that stay at the old rate plus compensation cess until the cess loans are repaid.
export const GST_RATES = [0, 0.1, 0.25, 3, 5, 18, 40, 12, 28] as const;
export const OLD_GST_SLABS: readonly number[] = [12, 28];
export const gstRateLabel = (r: number) => `${r}%${OLD_GST_SLABS.includes(r) ? " (old)" : ""}`;

export const STATES: { code: string; name: string; utgst?: boolean }[] = [
  { code: "01", name: "Jammu and Kashmir" }, { code: "02", name: "Himachal Pradesh" }, { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh", utgst: true }, { code: "05", name: "Uttarakhand" }, { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" }, { code: "08", name: "Rajasthan" }, { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" }, { code: "11", name: "Sikkim" }, { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" }, { code: "14", name: "Manipur" }, { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" }, { code: "17", name: "Meghalaya" }, { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" }, { code: "20", name: "Jharkhand" }, { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" }, { code: "23", name: "Madhya Pradesh" }, { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu", utgst: true }, { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" }, { code: "30", name: "Goa" }, { code: "31", name: "Lakshadweep", utgst: true },
  { code: "32", name: "Kerala" }, { code: "33", name: "Tamil Nadu" }, { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman and Nicobar Islands", utgst: true }, { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" }, { code: "38", name: "Ladakh", utgst: true },
];

export interface GstInput {
  amount: number;
  rate: number; // percent e.g. 18
  mode: "exclusive" | "inclusive"; // exclusive: amount is taxable value; inclusive: amount includes GST
  supplyType: "intra" | "inter";
  supplierState?: string;
  recipientState?: string;
}

export interface GstResult {
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  invoiceAmount: number;
  supplyType: "intra" | "inter";
  stateTaxLabel: "SGST" | "UTGST";
  rate: number;
}

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Resolve intra/inter-state from states if both given, otherwise use the selected supply type. */
export function resolveSupplyType(i: GstInput): "intra" | "inter" {
  if (i.supplierState && i.recipientState) return i.supplierState === i.recipientState ? "intra" : "inter";
  return i.supplyType;
}

export function calculateGst(i: GstInput): GstResult {
  if (!(i.amount >= 0) || !(i.rate >= 0) || i.rate > 100) throw new Error("Invalid amount or rate");
  const supplyType = resolveSupplyType(i);
  const taxableValue = i.mode === "inclusive" ? r2((i.amount * 100) / (100 + i.rate)) : r2(i.amount);
  let cgst = 0, sgst = 0, igst = 0;
  if (supplyType === "inter") igst = r2((taxableValue * i.rate) / 100);
  else {
    cgst = r2((taxableValue * i.rate) / 200);
    sgst = cgst;
  }
  const totalGst = r2(cgst + sgst + igst);
  const invoiceAmount = i.mode === "inclusive" ? r2(i.amount) : r2(taxableValue + totalGst);
  const st = STATES.find((s) => s.code === (i.supplierState || ""));
  return { taxableValue: i.mode === "inclusive" ? r2(invoiceAmount - totalGst) : taxableValue, cgst, sgst, igst, totalGst, invoiceAmount, supplyType, stateTaxLabel: st?.utgst && supplyType === "intra" ? "UTGST" : "SGST", rate: i.rate };
}
