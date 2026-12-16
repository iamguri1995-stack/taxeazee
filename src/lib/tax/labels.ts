/**
 * Year and section wording. From 1 April 2026 the Income-tax Act, 2025 applies:
 * "previous year" + "assessment year" are replaced by a single "tax year", and
 * section numbers change. Years before 2026-27 keep the 1961-Act wording (FY/AY).
 */
export const usesNewAct = (fy: string) => fy >= "2026-27";

export const yearLabel = (r: { fy: string; ay: string }) =>
  usesNewAct(r.fy) ? `Tax Year ${r.fy}` : `FY ${r.fy} (AY ${r.ay})`;

/** 1961 Act → Income-tax Act 2025 (commonly used sections only). */
const NEW_SECTION: Record<string, string> = { "87A": "156", "115BAC": "202", "111A": "196", "112": "197", "112A": "198", "80C": "123" };

export const sec = (fy: string, old: string) => (usesNewAct(fy) && NEW_SECTION[old] ? NEW_SECTION[old] : old);

/** Replace old section numbers inside a label, e.g. "New Tax Regime (115BAC)". */
export const relabel = (fy: string, text: string) =>
  usesNewAct(fy) ? text.replace(/\(115BAC\)/g, "(Sec 202)").replace(/\b(115BAC|87A|111A|112A|112)\b/g, (m) => NEW_SECTION[m] ?? m) : text;
