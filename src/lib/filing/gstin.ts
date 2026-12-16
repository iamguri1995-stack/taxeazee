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
