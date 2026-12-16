/** Read key figures from return JSON files (ITR utility JSON, GSTR-3B JSON). Read-only – the file is never modified. */
import { maskPan } from "@/lib/utils";

type J = Record<string, unknown>;
/** Depth-first search for the first value under any of the given keys. */
export function findKey(o: unknown, keys: string[], depth = 0): unknown {
  if (!o || typeof o !== "object" || depth > 12) return undefined;
  for (const k of keys) if (k in (o as J) && (o as J)[k] !== null && typeof (o as J)[k] !== "object") return (o as J)[k];
  for (const v of Object.values(o as J)) { const r = findKey(v, keys, depth + 1); if (r !== undefined) return r; }
  return undefined;
}
const n = (v: unknown) => (v === undefined || v === "" ? null : Number(v));

export interface ReturnFact { label: string; value: string | number | null; money?: boolean }
export type DetectedType = "ITR" | "GSTR1" | "GSTR3B" | "OTHER";

export function detectJsonType(j: J): DetectedType {
  if (j.ITR || findKey(j, ["FormName"]) !== undefined && String(findKey(j, ["FormName"])).startsWith("ITR")) return "ITR";
  if ("b2b" in j || "b2cs" in j || "b2cl" in j || "hsn" in j || "doc_issue" in j) return "GSTR1";
  if ("sup_details" in j || "itc_elg" in j) return "GSTR3B";
  return "OTHER";
}

/** Key facts from an ITR JSON produced by the Income Tax Department utility (ITR-1 to ITR-7). */
export function summariseItr(j: J): { facts: ReturnFact[]; form: string; ay: string; issues: string[] } {
  const form = String(findKey(j, ["FormName"]) ?? (j.ITR ? Object.keys(j.ITR as J)[0] : "") ?? "");
  const ayRaw = String(findKey(j, ["AssessmentYear"]) ?? "");
  const ay = /^\d{4}$/.test(ayRaw) ? `${ayRaw}-${String(Number(ayRaw.slice(2)) + 1).padStart(2, "0")}` : ayRaw;
  const pan = String(findKey(j, ["PAN"]) ?? "");
  const first = findKey(j, ["FirstName"]), sur = findKey(j, ["SurNameOrOrgName"]);
  const issues: string[] = [];
  if (!form) issues.push("Could not find the ITR form name – is this an ITR utility JSON?");
  if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) issues.push("PAN in the file looks invalid");
  const facts: ReturnFact[] = [
    { label: "Form", value: form || null }, { label: "Assessment year", value: ay || null },
    { label: "Name", value: [first, sur].filter(Boolean).join(" ") || null }, { label: "PAN", value: pan ? maskPan(pan) : null },
    { label: "Gross total income", value: n(findKey(j, ["GrossTotIncome", "GrossTotalIncome"])), money: true },
    { label: "Total deductions (Chapter VI-A)", value: n(findKey(j, ["TotalChapVIADeductions", "DeductionsUnderChapVIA", "TotalChapVIADed"])), money: true },
    { label: "Total income", value: n(findKey(j, ["TotalIncome"])), money: true },
    { label: "Tax payable (after rebate, incl. cess)", value: n(findKey(j, ["GrossTaxPayable", "TotalTaxPayable", "GrossTaxLiability"])), money: true },
    { label: "Taxes paid (TDS / TCS / advance / self-assessment)", value: n(findKey(j, ["TotalTaxesPaid"])), money: true },
    { label: "Balance tax payable", value: n(findKey(j, ["BalTaxPayable"])), money: true },
    { label: "Refund due", value: n(findKey(j, ["RefundDue"])), money: true },
    { label: "Tax regime", value: (() => { const r = findKey(j, ["OptOutNewTaxRegime"]); return r === undefined ? null : String(r) === "Y" ? "Old regime (opted out of new regime)" : "New regime"; })() },
  ];
  return { facts: facts.filter((f) => f.value !== null && f.value !== ""), form, ay, issues };
}

/** Key figures from a GSTR-3B JSON. */
export function summariseGstr3b(j: J): { facts: ReturnFact[]; gstin: string; period: string } {
  const o = ((j.sup_details as J)?.osup_det ?? {}) as Record<string, number>;
  const net = ((j.itc_elg as J)?.itc_net ?? {}) as Record<string, number>;
  const facts: ReturnFact[] = [
    { label: "GSTIN", value: String(j.gstin ?? "") || null }, { label: "Return period", value: String(j.ret_period ?? "") || null },
    { label: "Outward taxable value (3.1a)", value: o.txval ?? null, money: true },
    { label: "Output IGST", value: o.iamt ?? null, money: true }, { label: "Output CGST", value: o.camt ?? null, money: true }, { label: "Output SGST/UTGST", value: o.samt ?? null, money: true },
    { label: "Net ITC – IGST", value: net.iamt ?? null, money: true }, { label: "Net ITC – CGST", value: net.camt ?? null, money: true }, { label: "Net ITC – SGST", value: net.samt ?? null, money: true },
  ];
  return { facts: facts.filter((f) => f.value !== null), gstin: String(j.gstin ?? ""), period: String(j.ret_period ?? "") };
}
