/** GSTIN structure + check-digit validation (mod-36 algorithm used by GSTN). */
const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const GSTIN_RE = /^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]$/;
// UIN / NRTP / OIDAR / TDS-TCS registrations also use 15 characters with the same check digit.
const ANY_15 = /^[0-9]{2}[0-9A-Z]{13}$/;

export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(first14[i]);
    if (v < 0) return "";
    const p = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

export function validateGstin(raw: string): string | null {
  const g = (raw ?? "").trim().toUpperCase();
  if (!ANY_15.test(g)) return "GSTIN must be 15 characters (2-digit state code + 13 letters/digits)";
  const st = Number(g.slice(0, 2));
  if (!((st >= 1 && st <= 38) || st === 97 || st === 99)) return `Invalid state code ${g.slice(0, 2)} in GSTIN`;
  if (gstinCheckChar(g.slice(0, 14)) !== g[14]) return "GSTIN check digit is wrong (typing mistake?)";
  return null;
}

/** GST state / UT codes (first two digits of a GSTIN). */
export const GST_STATES: Record<string, string> = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh",
  "23": "Madhya Pradesh", "24": "Gujarat", "25": "Dadra & Nagar Haveli and Daman & Diu", "26": "Dadra & Nagar Haveli and Daman & Diu",
  "27": "Maharashtra", "28": "Andhra Pradesh", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman & Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh", "97": "Other Territory", "99": "Centre Jurisdiction",
};

/** 4th character of a PAN → our entity type (a starting guess; staff can change it). */
const PAN_HOLDER: Record<string, [string, string]> = {
  P: ["proprietorship", "Individual / Proprietor"], C: ["private_limited", "Company"], F: ["partnership", "Firm / LLP"], H: ["huf", "HUF"],
  T: ["trust", "Trust"], A: ["other", "Association of Persons"], B: ["other", "Body of Individuals"], G: ["other", "Government"],
  J: ["other", "Artificial juridical person"], L: ["other", "Local authority"],
};

export interface GstinFacts { gstin: string; valid: boolean; error: string | null; stateCode: string; state: string; pan: string | null; panHolder: string | null; entityType: string | null }

/** Everything that can be read from the GSTIN itself, with no internet lookup. */
export function decodeGstin(raw: string): GstinFacts {
  const gstin = (raw ?? "").trim().toUpperCase();
  const error = validateGstin(gstin);
  const stateCode = gstin.slice(0, 2);
  const panPart = gstin.slice(2, 12);
  const pan = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panPart) ? panPart : null;
  const holder = pan ? PAN_HOLDER[pan[3]] : undefined;
  return { gstin, valid: !error, error, stateCode, state: GST_STATES[stateCode] ?? "", pan, panHolder: holder?.[1] ?? null, entityType: holder?.[0] ?? null };
}

/** GST "constitution of business" text → our entity type. */
export function entityFromConstitution(c: string): string | null {
  const s = c.toLowerCase();
  if (/limited liability partnership|\bllp\b/.test(s)) return "llp";
  if (/one person/.test(s)) return "opc";
  if (/private limited/.test(s)) return "private_limited";
  if (/partnership/.test(s)) return "partnership";
  if (/proprietor/.test(s)) return "proprietorship";
  if (/hindu undivided|\bhuf\b/.test(s)) return "huf";
  if (/trust|society/.test(s)) return "trust";
  return s ? "other" : null;
}
