/**
 * GSTR-1: convert rows from the GSTN offline Excel template (v2.1, HSN split into B2B / B2C from May 2025)
 * into the JSON accepted by the GST portal's "Prepare Offline → Upload" option, and validate the data.
 *
 * Pure functions – no I/O – so they can be unit-tested. Excel reading lives in ./excel.ts.
 * The JSON layout follows the published GSTR-1 offline-tool schema. Always open the generated file
 * in the GST Offline Tool (or upload to the portal) and check the summary before filing.
 */
import { validateGstin } from "./gstin";

export const GSTR1_JSON_VERSION = "GST3.2.4"; // as produced by the GST offline tool (checked against a Nov 2026 return)
export const VALID_RATES = [0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40];
export const B2CL_LIMIT = 100000; // invoice value above which an inter-state B2C invoice goes to B2CL (from 1-Aug-2024)

export type Row = { _row: number } & Record<string, unknown>;
export type Sheets = Partial<Record<SheetKey, Row[]>>;
export type SheetKey = "b2b" | "b2cl" | "b2cs" | "cdnr" | "cdnur" | "exp" | "at" | "atadj" | "exemp" | "hsn_b2b" | "hsn_b2c" | "hsn_old" | "docs" | "amendments";
export interface Issue { level: "error" | "warning"; sheet: string; row?: number; message: string }
export interface SectionSummary { key: string; label: string; records: number; value: number; taxable: number; igst: number; cgst: number; sgst: number; cess: number }
export interface Gstr1Summary { gstin: string; fp: string; sections: SectionSummary[]; total: Omit<SectionSummary, "key" | "label" | "records"> & { records: number } }

/** Normalise an Excel header ("GSTIN/UIN of Recipient" → "gstinuinofrecipient"). */
export const normHeader = (h: unknown) => String(h ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** Map a sheet name from the template to our key. */
export function sheetKey(name: string): SheetKey | null {
  const n = name.toLowerCase().replace(/\s/g, "");
  if (n === "b2b,sez,de" || n === "b2b") return "b2b";
  if (n === "hsn(b2b)" || n === "hsnb2b") return "hsn_b2b";
  if (n === "hsn(b2c)" || n === "hsnb2c") return "hsn_b2c";
  if (n === "hsn") return "hsn_old";
  if (["b2cl", "b2cs", "cdnr", "cdnur", "exp", "at", "atadj", "exemp", "docs"].includes(n)) return n as SheetKey;
  if (["b2ba", "b2cla", "b2csa", "cdnra", "cdnura", "expa", "ata", "atadja"].includes(n)) return "amendments";
  return null;
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function get(row: Row, ...keys: string[]): unknown {
  for (const k of keys) if (row[k] !== undefined && row[k] !== null && row[k] !== "") return row[k];
  for (const k of keys) { const hit = Object.keys(row).find((h) => h.startsWith(k)); if (hit && row[hit] !== "" && row[hit] != null) return row[hit]; }
  return undefined;
}
const str = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());
const num = (v: unknown) => { if (typeof v === "number") return v; const n = Number(String(v ?? "").replace(/[,\s₹]/g, "")); return Number.isFinite(n) ? n : NaN; };

/** Excel dates arrive as Date objects, serial numbers or text like 01-Apr-25 / 01/04/2025. Returns dd-mm-yyyy. */
export function toPortalDate(v: unknown): string | null {
  let d: Date | null = null;
  if (v instanceof Date) d = new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
  else if (typeof v === "number" && v > 20000 && v < 80000) d = new Date(Date.UTC(1899, 11, 30) + v * 864e5);
  else {
    const s = str(v);
    let m = s.match(/^(\d{1,2})[-/. ]([A-Za-z]{3})[A-Za-z]*[-/. ](\d{2,4})$/);
    if (m) { const mo = MONTHS.indexOf(m[2].toLowerCase()); const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]); if (mo >= 0) d = new Date(Date.UTC(y, mo, Number(m[1]))); }
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }
  if (!d || isNaN(d.getTime())) return null;
  return `${String(d.getUTCDate()).padStart(2, "0")}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${d.getUTCFullYear()}`;
}
const dateValue = (dmy: string) => { const [d, m, y] = dmy.split("-").map(Number); return Date.UTC(y, m - 1, d); };

/** "01-Jammu & Kashmir" / "1" / "01" → "01" */
export function posCode(v: unknown): string | null {
  const m = str(v).match(/^(\d{1,2})/);
  if (!m) return null;
  const c = m[1].padStart(2, "0"); const n = Number(c);
  return (n >= 1 && n <= 38) || n === 96 || n === 97 ? c : null;
}

const INV_TYPES: [RegExp, string][] = [[/^(regular|r)\b/i, "R"], [/sez.*without/i, "SEWOP"], [/sez.*with/i, "SEWP"], [/deemed/i, "DE"], [/intra.*igst|^cbw$/i, "CBW"]];
const invType = (v: unknown) => { const s = str(v) || "Regular B2B"; return INV_TYPES.find(([re]) => re.test(s))?.[1] ?? null; };
const yn = (v: unknown) => (/^y/i.test(str(v)) ? "Y" : "N");
const appl = (v: unknown) => { const n = num(v); return Number.isFinite(n) && n > 0 && n < 100 ? n : null; };

const DOC_NATURE: [RegExp, number][] = [
  [/outward/i, 1], [/inward.*unregistered/i, 2], [/revised/i, 3], [/debit/i, 4], [/credit/i, 5], [/receipt/i, 6], [/payment/i, 7], [/refund/i, 8],
  [/job\s*work/i, 9], [/approval/i, 10], [/liquid/i, 11], [/other/i, 12],
];
const NIL_TYPES: [RegExp, string][] = [[/inter.*unregistered/i, "INTRB2C"], [/intra.*unregistered/i, "INTRAB2C"], [/inter.*registered/i, "INTRB2B"], [/intra.*registered/i, "INTRAB2B"]];

export interface ConvertInput { gstin: string; fp: string; sheets: Sheets; /** How to treat an old single "hsn" sheet: auto-detect, or put all rows in B2B / B2C. */ singleHsnAs?: "auto" | "b2b" | "b2c" }

/** Portal item number: one item per tax rate, numbered rate × 100 + 1 (5% → 501, 18% → 1801). */
const itemNum = (rt: number) => Math.round(rt * 100) + 1;
type Det = { rt: number; txval: number; iamt?: number; camt?: number; samt?: number; csamt: number };
type Itm = { num: number; itm_det: Det };
/** Add an item line, merging lines of the same rate within one invoice / note as the portal requires. */
function pushItem(itms: Itm[], det: Det) {
  const n = itemNum(det.rt); const cur = itms.find((i) => i.num === n);
  if (!cur) { itms.push({ num: n, itm_det: { ...det } }); return; }
  for (const k of ["txval", "iamt", "camt", "samt", "csamt"] as const) if (det[k] !== undefined) cur.itm_det[k] = r2((cur.itm_det[k] ?? 0) + det[k]!);
}
const DOC_TYPES: Record<number, string> = {
  1: "Invoices for outward supply", 2: "Invoices for inward supply from unregistered person", 3: "Revised Invoice", 4: "Debit Note", 5: "Credit Note",
  6: "Receipt voucher", 7: "Payment Voucher", 8: "Refund voucher", 9: "Delivery Challan for job work", 10: "Delivery Challan for supply on approval",
  11: "Delivery Challan in case of liquid gas", 12: "Delivery Challan in cases other than by way of supply (excluding at S no. 9 to 11)",
};
export interface ConvertResult { json: Record<string, unknown>; summary: Gstr1Summary; issues: Issue[] }

export function convertGstr1(input: ConvertInput): ConvertResult {
  const issues: Issue[] = [];
  const err = (sheet: string, row: number | undefined, message: string) => issues.push({ level: "error", sheet, row, message });
  const warn = (sheet: string, row: number | undefined, message: string) => issues.push({ level: "warning", sheet, row, message });
  const gstin = input.gstin.trim().toUpperCase();
  const gErr = validateGstin(gstin); if (gErr) err("Setup", undefined, `Your client's GSTIN: ${gErr}`);
  if (!/^(0[1-9]|1[0-2])\d{4}$/.test(input.fp)) err("Setup", undefined, "Return period must be MMYYYY, e.g. 042026");
  const home = gstin.slice(0, 2);
  const fpEnd = /^\d{6}$/.test(input.fp) ? Date.UTC(Number(input.fp.slice(2)), Number(input.fp.slice(0, 2)), 0) : Infinity;
  const S: Sheets = { ...input.sheets };
  const sec: Record<string, SectionSummary> = {};
  const add = (key: string, label: string, a: { value?: number; taxable?: number; igst?: number; cgst?: number; sgst?: number; cess?: number }, records = 1) => {
    const s = (sec[key] ??= { key, label, records: 0, value: 0, taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
    s.records += records; s.value += a.value ?? 0; s.taxable += a.taxable ?? 0; s.igst += a.igst ?? 0; s.cgst += a.cgst ?? 0; s.sgst += a.sgst ?? 0; s.cess += a.cess ?? 0;
  };
  const tax = (txval: number, rt: number, ap: number | null, inter: boolean) => { const t = r2((txval * rt * (ap ? ap / 100 : 1)) / 100); return inter ? { iamt: t, camt: 0, samt: 0 } : { iamt: 0, camt: r2(t / 2), samt: r2(t / 2) }; };
  const seenInv = new Map<string, string>();
  const checkInum = (sheet: string, row: number, inum: string, kind = "Invoice") => {
    if (!inum) { err(sheet, row, `${kind} number is missing`); return false; }
    if (inum.length > 16) err(sheet, row, `${kind} number "${inum}" is longer than 16 characters`);
    if (!/^[A-Za-z0-9/-]+$/.test(inum)) err(sheet, row, `${kind} number "${inum}" may contain only letters, digits, / and -`);
    if (/^[/-]|[/-]$/.test(inum)) warn(sheet, row, `${kind} number "${inum}" should not start or end with / or -`);
    return true;
  };
  const checkDate = (sheet: string, row: number, v: unknown, what = "Invoice date") => {
    const d = toPortalDate(v);
    if (!d) { err(sheet, row, `${what} "${str(v)}" is not a valid date`); return ""; }
    if (dateValue(d) > fpEnd) err(sheet, row, `${what} ${d} is after the end of the return period`);
    return d;
  };
  const checkRate = (sheet: string, row: number, rt: number) => { if (!VALID_RATES.includes(rt)) err(sheet, row, `GST rate ${Number.isNaN(rt) ? "(blank)" : rt + "%"} is not a valid rate`); };
  const checkNum = (sheet: string, row: number, n: number, what: string) => { if (!Number.isFinite(n)) { err(sheet, row, `${what} is missing or not a number`); return 0; } return n; };
  const json: Record<string, unknown> = { gstin, fp: input.fp, version: GSTR1_JSON_VERSION, hash: "hash" };

  // ---------------- B2B (incl. SEZ / deemed exports)
  if (S.b2b?.length) {
    const byCtin = new Map<string, Map<string, { inv: Record<string, unknown>; itms: Record<string, unknown>[] }>>();
    for (const r of S.b2b) {
      const sh = "b2b,sez,de"; const ctin = str(get(r, "gstinuinofrecipient", "gstin")).toUpperCase();
      const e = validateGstin(ctin); if (e) err(sh, r._row, `Recipient GSTIN ${ctin || "(blank)"}: ${e}`);
      if (ctin && ctin === gstin) err(sh, r._row, "Recipient GSTIN is the same as your own GSTIN");
      const inum = str(get(r, "invoicenumber")); if (!checkInum(sh, r._row, inum)) continue;
      const idt = checkDate(sh, r._row, get(r, "invoicedate"));
      const val = checkNum(sh, r._row, num(get(r, "invoicevalue")), "Invoice value");
      const pos = posCode(get(r, "placeofsupply")); if (!pos) err(sh, r._row, "Place of supply is missing or invalid");
      const typ = invType(get(r, "invoicetype")); if (!typ) err(sh, r._row, `Unknown invoice type "${str(get(r, "invoicetype"))}"`);
      const rt = num(get(r, "rate")); checkRate(sh, r._row, rt);
      const txval = checkNum(sh, r._row, num(get(r, "taxablevalue")), "Taxable value");
      const cess = num(get(r, "cessamount")) || 0; const ap = appl(get(r, "applicableoftaxrate"));
      const inter = typ === "SEWP" || typ === "SEWOP" || typ === "CBW" || (pos ?? home) !== home;
      const t = typ === "SEWOP" ? { iamt: 0, camt: 0, samt: 0 } : tax(txval, rt, ap, inter);
      const key = `${ctin}|${inum.toUpperCase()}`;
      const other = seenInv.get(inum.toUpperCase()); if (other && other !== key) err(sh, r._row, `Invoice number ${inum} is used more than once`); seenInv.set(inum.toUpperCase(), key);
      const invs = byCtin.get(ctin) ?? new Map(); byCtin.set(ctin, invs);
      let inv = invs.get(inum.toUpperCase());
      if (!inv) { inv = { inv: { inum, idt, val: r2(val), pos: pos ?? "", rchrg: yn(get(r, "reversecharge")), inv_typ: typ ?? "R", ...(ap ? { diff_percent: ap / 100 } : {}), ...(str(get(r, "ecommercegstin")) ? { etin: str(get(r, "ecommercegstin")).toUpperCase() } : {}) }, itms: [] }; invs.set(inum.toUpperCase(), inv); add("b2b", "B2B, SEZ, Deemed exports (4A, 4B, 6B, 6C)", { value: val }, 1); }
      else if (inv.inv.idt !== idt || Number(inv.inv.val) !== r2(val)) warn(sh, r._row, `Invoice ${inum}: date / value differ between its rows – first row used`);
      const itm = inter ? { txval: r2(txval), rt, iamt: t.iamt, csamt: r2(cess) } : { txval: r2(txval), rt, camt: t.camt, samt: t.samt, csamt: r2(cess) };
      pushItem(inv.itms as Itm[], itm);
      add("b2b", "", { taxable: txval, igst: t.iamt, cgst: t.camt, sgst: t.samt, cess }, 0);
    }
    json.b2b = [...byCtin].map(([ctin, invs]) => ({ ctin, inv: [...invs.values()].map((x) => ({ ...x.inv, itms: x.itms })) }));
  }

  // ---------------- B2CL (inter-state B2C, invoice value above limit)
  if (S.b2cl?.length) {
    const byPos = new Map<string, Map<string, { inv: Record<string, unknown>; itms: Record<string, unknown>[] }>>();
    for (const r of S.b2cl) {
      const sh = "b2cl"; const inum = str(get(r, "invoicenumber")); if (!checkInum(sh, r._row, inum)) continue;
      const idt = checkDate(sh, r._row, get(r, "invoicedate")); const val = checkNum(sh, r._row, num(get(r, "invoicevalue")), "Invoice value");
      const pos = posCode(get(r, "placeofsupply")); if (!pos) err(sh, r._row, "Place of supply is missing or invalid"); else if (pos === home) err(sh, r._row, "B2CL is only for inter-state supplies – place of supply is your own state");
      if (val <= B2CL_LIMIT) warn(sh, r._row, `Invoice value ₹${val} is not above ₹${B2CL_LIMIT.toLocaleString("en-IN")} – it may belong in B2CS`);
      const rt = num(get(r, "rate")); checkRate(sh, r._row, rt); const txval = checkNum(sh, r._row, num(get(r, "taxablevalue")), "Taxable value");
      const cess = num(get(r, "cessamount")) || 0; const ap = appl(get(r, "applicableoftaxrate")); const t = tax(txval, rt, ap, true);
      const other = seenInv.get(inum.toUpperCase()); if (other && other !== `b2cl|${inum.toUpperCase()}`) err(sh, r._row, `Invoice number ${inum} is used more than once`); seenInv.set(inum.toUpperCase(), `b2cl|${inum.toUpperCase()}`);
      const invs = byPos.get(pos ?? "") ?? new Map(); byPos.set(pos ?? "", invs);
      let inv = invs.get(inum.toUpperCase());
      if (!inv) { inv = { inv: { inum, idt, val: r2(val), ...(ap ? { diff_percent: ap / 100 } : {}), ...(str(get(r, "ecommercegstin")) ? { etin: str(get(r, "ecommercegstin")).toUpperCase() } : {}) }, itms: [] }; invs.set(inum.toUpperCase(), inv); add("b2cl", "B2C Large (5)", { value: val }); }
      pushItem(inv.itms as Itm[], { txval: r2(txval), rt, iamt: t.iamt, csamt: r2(cess) });
      add("b2cl", "", { taxable: txval, igst: t.iamt, cess }, 0);
    }
    json.b2cl = [...byPos].map(([pos, invs]) => ({ pos, inv: [...invs.values()].map((x) => ({ ...x.inv, itms: x.itms })) }));
  }

  // ---------------- B2CS (summary by place of supply + rate)
  if (S.b2cs?.length) {
    const g = new Map<string, Record<string, unknown>>();
    for (const r of S.b2cs) {
      const sh = "b2cs"; const pos = posCode(get(r, "placeofsupply")); if (!pos) { err(sh, r._row, "Place of supply is missing or invalid"); continue; }
      const rt = num(get(r, "rate")); checkRate(sh, r._row, rt); const txval = checkNum(sh, r._row, num(get(r, "taxablevalue")), "Taxable value");
      const cess = num(get(r, "cessamount")) || 0; const ap = appl(get(r, "applicableoftaxrate")); const etin = str(get(r, "ecommercegstin")).toUpperCase();
      const typRaw = str(get(r, "type")).toUpperCase(); const typ = etin || typRaw === "E" ? "E" : "OE";
      const inter = pos !== home; const k = [pos, rt, ap ?? "", typ, etin].join("|");
      const cur = g.get(k) ?? { sply_ty: inter ? "INTER" : "INTRA", pos, typ, ...(etin ? { etin } : {}), ...(ap ? { diff_percent: ap / 100 } : {}), rt, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
      const t = tax(txval, rt, ap, inter);
      cur.txval = r2(Number(cur.txval) + txval); cur.iamt = r2(Number(cur.iamt) + t.iamt); cur.camt = r2(Number(cur.camt) + t.camt); cur.samt = r2(Number(cur.samt) + t.samt); cur.csamt = r2(Number(cur.csamt) + cess);
      g.set(k, cur); add("b2cs", "B2C Small (7)", { taxable: txval, value: txval + t.iamt + t.camt + t.samt + cess, igst: t.iamt, cgst: t.camt, sgst: t.samt, cess });
    }
    json.b2cs = [...g.values()].map((x) => { const o = { ...x }; if (o.sply_ty === "INTER") { delete o.camt; delete o.samt; } else delete o.iamt; return o; });
  }

  // ---------------- Credit / debit notes – registered (CDNR)
  if (S.cdnr?.length) {
    const byCtin = new Map<string, Map<string, { nt: Record<string, unknown>; itms: Record<string, unknown>[] }>>();
    for (const r of S.cdnr) {
      const sh = "cdnr"; const ctin = str(get(r, "gstinuinofrecipient", "gstin")).toUpperCase();
      const e = validateGstin(ctin); if (e) err(sh, r._row, `Recipient GSTIN ${ctin || "(blank)"}: ${e}`);
      const nt_num = str(get(r, "notenumber", "notenumer", "notevouchernumber")); if (!checkInum(sh, r._row, nt_num, "Note")) continue;
      const nt_dt = checkDate(sh, r._row, get(r, "notedate", "notevoucherdate"), "Note date");
      const ntty = /^d/i.test(str(get(r, "notetype", "documenttype"))) ? "D" : "C";
      const pos = posCode(get(r, "placeofsupply")); if (!pos) err(sh, r._row, "Place of supply is missing or invalid");
      const typ = invType(get(r, "notesupplytype", "supplytype")); if (!typ) err(sh, r._row, `Unknown note supply type "${str(get(r, "notesupplytype"))}"`);
      const val = checkNum(sh, r._row, num(get(r, "notevalue", "notevouchervalue")), "Note value");
      const rt = num(get(r, "rate")); checkRate(sh, r._row, rt); const txval = checkNum(sh, r._row, num(get(r, "taxablevalue")), "Taxable value");
      const cess = num(get(r, "cessamount")) || 0; const ap = appl(get(r, "applicableoftaxrate"));
      const inter = typ === "SEWP" || typ === "SEWOP" || typ === "CBW" || (pos ?? home) !== home;
      const t = typ === "SEWOP" ? { iamt: 0, camt: 0, samt: 0 } : tax(txval, rt, ap, inter);
      const notes = byCtin.get(ctin) ?? new Map(); byCtin.set(ctin, notes);
      let nt = notes.get(nt_num.toUpperCase());
      const sign = ntty === "C" ? -1 : 1;
      if (!nt) { nt = { nt: { ntty, nt_num, nt_dt, val: r2(val), pos: pos ?? "", rchrg: yn(get(r, "reversecharge")), inv_typ: typ ?? "R", ...(ap ? { diff_percent: ap / 100 } : {}) }, itms: [] }; notes.set(nt_num.toUpperCase(), nt); add("cdnr", "Credit/debit notes – registered (9B)", { value: sign * val }); }
      pushItem(nt.itms as Itm[], inter ? { txval: r2(txval), rt, iamt: t.iamt, csamt: r2(cess) } : { txval: r2(txval), rt, camt: t.camt, samt: t.samt, csamt: r2(cess) });
      add("cdnr", "", { taxable: sign * txval, igst: sign * t.iamt, cgst: sign * t.camt, sgst: sign * t.samt, cess: sign * cess }, 0);
    }
    json.cdnr = [...byCtin].map(([ctin, notes]) => ({ ctin, nt: [...notes.values()].map((x) => ({ ...x.nt, itms: x.itms })) }));
  }

  // ---------------- Credit / debit notes – unregistered (CDNUR)
  if (S.cdnur?.length) {
    const notes = new Map<string, { nt: Record<string, unknown>; itms: Record<string, unknown>[] }>();
    for (const r of S.cdnur) {
      const sh = "cdnur"; const typ = str(get(r, "urtype")).toUpperCase().replace(/\s/g, "");
      if (!["B2CL", "EXPWP", "EXPWOP"].includes(typ)) { err(sh, r._row, `UR Type must be B2CL, EXPWP or EXPWOP (found "${typ}")`); continue; }
      const nt_num = str(get(r, "notenumber", "notevouchernumber")); if (!checkInum(sh, r._row, nt_num, "Note")) continue;
      const nt_dt = checkDate(sh, r._row, get(r, "notedate", "notevoucherdate"), "Note date");
      const ntty = /^d/i.test(str(get(r, "notetype", "documenttype"))) ? "D" : "C";
      const pos = typ === "B2CL" ? posCode(get(r, "placeofsupply")) : null; if (typ === "B2CL" && !pos) err(sh, r._row, "Place of supply is required for B2CL notes");
      const val = checkNum(sh, r._row, num(get(r, "notevalue", "notevouchervalue")), "Note value");
      const rt = num(get(r, "rate")); checkRate(sh, r._row, rt); const txval = checkNum(sh, r._row, num(get(r, "taxablevalue")), "Taxable value");
      const cess = num(get(r, "cessamount")) || 0; const ap = appl(get(r, "applicableoftaxrate"));
      const t = typ === "EXPWOP" ? { iamt: 0, camt: 0, samt: 0 } : tax(txval, rt, ap, true); const sign = ntty === "C" ? -1 : 1;
      let nt = notes.get(nt_num.toUpperCase());
      if (!nt) { nt = { nt: { typ, ntty, nt_num, nt_dt, val: r2(val), ...(pos ? { pos } : {}), ...(ap ? { diff_percent: ap / 100 } : {}) }, itms: [] }; notes.set(nt_num.toUpperCase(), nt); add("cdnur", "Credit/debit notes – unregistered (9B)", { value: sign * val }); }
      pushItem(nt.itms as Itm[], { txval: r2(txval), rt, iamt: t.iamt, csamt: r2(cess) });
      add("cdnur", "", { taxable: sign * txval, igst: sign * t.iamt, cess: sign * cess }, 0);
    }
    json.cdnur = [...notes.values()].map((x) => ({ ...x.nt, itms: x.itms }));
  }

  // ---------------- Exports
  if (S.exp?.length) {
    const byType = new Map<string, Map<string, { inv: Record<string, unknown>; itms: Record<string, unknown>[] }>>();
    for (const r of S.exp) {
      const sh = "exp"; const exp_typ = /wo/i.test(str(get(r, "exporttype"))) ? "WOPAY" : /w/i.test(str(get(r, "exporttype"))) ? "WPAY" : "";
      if (!exp_typ) { err(sh, r._row, "Export type must be WPAY or WOPAY"); continue; }
      const inum = str(get(r, "invoicenumber")); if (!checkInum(sh, r._row, inum)) continue;
      const idt = checkDate(sh, r._row, get(r, "invoicedate")); const val = checkNum(sh, r._row, num(get(r, "invoicevalue")), "Invoice value");
      const rt = num(get(r, "rate")); checkRate(sh, r._row, rt); const txval = checkNum(sh, r._row, num(get(r, "taxablevalue")), "Taxable value");
      const cess = num(get(r, "cessamount")) || 0; const iamt = exp_typ === "WPAY" ? r2((txval * rt) / 100) : 0;
      const sbpcode = str(get(r, "portcode")); const sbnum = str(get(r, "shippingbillnumber")); const sbdtRaw = get(r, "shippingbilldate");
      if (sbpcode && !/^[A-Z0-9]{6}$/i.test(sbpcode)) err(sh, r._row, `Port code "${sbpcode}" must be 6 characters`);
      const other = seenInv.get(inum.toUpperCase()); if (other && other !== `exp|${inum.toUpperCase()}`) err(sh, r._row, `Invoice number ${inum} is used more than once`); seenInv.set(inum.toUpperCase(), `exp|${inum.toUpperCase()}`);
      const invs = byType.get(exp_typ) ?? new Map(); byType.set(exp_typ, invs);
      let inv = invs.get(inum.toUpperCase());
      if (!inv) { inv = { inv: { inum, idt, val: r2(val), ...(sbpcode ? { sbpcode: sbpcode.toUpperCase() } : {}), ...(sbnum ? { sbnum } : {}), ...(sbdtRaw ? { sbdt: toPortalDate(sbdtRaw) ?? "" } : {}) }, itms: [] }; invs.set(inum.toUpperCase(), inv); add("exp", "Exports (6A)", { value: val }); }
      inv.itms.push({ txval: r2(txval), rt, iamt, csamt: r2(cess) });
      add("exp", "", { taxable: txval, igst: iamt, cess }, 0);
    }
    json.exp = [...byType].map(([exp_typ, invs]) => ({ exp_typ, inv: [...invs.values()].map((x) => ({ ...x.inv, itms: x.itms })) }));
  }

  // ---------------- Advances received (AT) / adjusted (ATADJ → txpd)
  for (const [k, jsonKey, amtKey, label] of [["at", "at", "grossadvancereceived", "Advances received (11A)"], ["atadj", "txpd", "grossadvanceadjusted", "Advances adjusted (11B)"]] as const) {
    if (!S[k]?.length) continue;
    const byPos = new Map<string, Record<string, unknown>[]>();
    for (const r of S[k]!) {
      const pos = posCode(get(r, "placeofsupply")); if (!pos) { err(k, r._row, "Place of supply is missing or invalid"); continue; }
      const rt = num(get(r, "rate")); checkRate(k, r._row, rt); const ad = checkNum(k, r._row, num(get(r, amtKey, "grossadvance")), "Advance amount");
      const cess = num(get(r, "cessamount")) || 0; const ap = appl(get(r, "applicableoftaxrate")); const inter = pos !== home; const t = tax(ad, rt, ap, inter);
      const list = byPos.get(pos) ?? []; byPos.set(pos, list);
      list.push(inter ? { rt, ad_amt: r2(ad), iamt: t.iamt, csamt: r2(cess) } : { rt, ad_amt: r2(ad), camt: t.camt, samt: t.samt, csamt: r2(cess) });
      const sign = k === "atadj" ? -1 : 1;
      add(k, label, { taxable: sign * ad, igst: sign * t.iamt, cgst: sign * t.camt, sgst: sign * t.samt, cess: sign * cess });
    }
    json[jsonKey] = [...byPos].map(([pos, itms]) => ({ pos, sply_ty: pos !== home ? "INTER" : "INTRA", itms }));
  }

  // ---------------- Nil rated / exempt / non-GST
  if (S.exemp?.length) {
    const inv: Record<string, unknown>[] = []; const byType = new Map<string, { nil_amt: number; expt_amt: number; ngsup_amt: number }>();
    for (const r of S.exemp) {
      const d = str(get(r, "description")); const sply_ty = NIL_TYPES.find(([re]) => re.test(d))?.[1];
      if (!sply_ty) { err("exemp", r._row, `Unrecognised description "${d}"`); continue; }
      const nil_amt = num(get(r, "nilratedsupplies")) || 0, expt_amt = num(get(r, "exemptedotherthannilratednongstsupply", "exempted")) || 0, ngsup_amt = num(get(r, "nongstsupplies")) || 0;
      const cur = byType.get(sply_ty) ?? { nil_amt: 0, expt_amt: 0, ngsup_amt: 0 }; byType.set(sply_ty, cur);
      cur.nil_amt += nil_amt; cur.expt_amt += expt_amt; cur.ngsup_amt += ngsup_amt;
      if (nil_amt || expt_amt || ngsup_amt) add("exemp", "Nil rated / exempt / non-GST (8)", { value: nil_amt + expt_amt + ngsup_amt, taxable: 0 });
    }
    // The offline tool writes all four supply types, including zero rows.
    for (const t of ["INTRB2B", "INTRAB2B", "INTRB2C", "INTRAB2C"]) { const v = byType.get(t) ?? { nil_amt: 0, expt_amt: 0, ngsup_amt: 0 }; inv.push({ sply_ty: t, expt_amt: r2(v.expt_amt), nil_amt: r2(v.nil_amt), ngsup_amt: r2(v.ngsup_amt) }); }
    if (sec.exemp) json.nil = { inv };
  }

  // ---------------- HSN summary (split B2B / B2C from May 2025)
  if (S.hsn_old?.length && !S.hsn_b2b?.length && !S.hsn_b2c?.length) {
    // Old template: one "hsn" sheet. The portal needs separate B2B and B2C HSN tables, which cannot be derived from a combined sheet.
    const b2bTx = ["b2b", "cdnr"].reduce((a, k) => a + Math.abs(sec[k]?.taxable ?? 0), 0), b2cTx = ["b2cl", "b2cs", "cdnur", "exp"].reduce((a, k) => a + Math.abs(sec[k]?.taxable ?? 0), 0);
    const mode = input.singleHsnAs ?? "auto";
    const target = mode === "b2b" || mode === "b2c" ? mode : b2cTx === 0 ? "b2b" : b2bTx === 0 ? "b2c" : null;
    if (!target) err("hsn", undefined, `This file has one combined HSN sheet, but the return has both B2B (₹${r2(b2bTx).toLocaleString("en-IN")}) and B2C (₹${r2(b2cTx).toLocaleString("en-IN")}) sales. The portal needs HSN split into B2B and B2C. Either use template v2.1 with "hsn(b2b)" and "hsn(b2c)" sheets, or choose "If the Excel has one combined HSN sheet → B2B / B2C" on the upload form and correct the HSN tables on the portal.`);
    else {
      S[target === "b2b" ? "hsn_b2b" : "hsn_b2c"] = S.hsn_old;
      if (mode !== "auto") warn("hsn", undefined, `The combined HSN sheet was placed in the HSN ${target.toUpperCase()} table as you chose. ${target === "b2b" && b2cTx ? `B2C sales of ₹${r2(b2cTx).toLocaleString("en-IN")} have no HSN B2C rows – correct the HSN tables on the portal before filing.` : target === "b2c" && b2bTx ? `B2B sales of ₹${r2(b2bTx).toLocaleString("en-IN")} have no HSN B2B rows – correct the HSN tables on the portal before filing.` : ""}`.trim());
    }
  }
  const hsn: Record<string, unknown> = {}; let hsnTaxable = 0;
  for (const [k, jsonKey, label] of [["hsn_b2b", "hsn_b2b", "HSN summary – B2B (12)"], ["hsn_b2c", "hsn_b2c", "HSN summary – B2C (12)"]] as const) {
    if (!S[k]?.length) continue;
    hsn[jsonKey] = S[k]!.map((r, i) => {
      const sh = k === "hsn_b2b" ? "hsn(b2b)" : "hsn(b2c)";
      const hsn_sc = str(get(r, "hsn")).replace(/\s/g, ""); if (!/^\d{4,8}$/.test(hsn_sc)) err(sh, r._row, `HSN/SAC "${hsn_sc}" must be 4 to 8 digits`);
      const uqc = str(get(r, "uqc")).split("-")[0].trim().toUpperCase() || "NA";
      const rt = num(get(r, "rate")); checkRate(sh, r._row, rt);
      const txval = checkNum(sh, r._row, num(get(r, "taxablevalue")), "Taxable value");
      const iamt = num(get(r, "integratedtaxamount")) || 0, camt = num(get(r, "centraltaxamount")) || 0, samt = num(get(r, "stateuttaxamount", "statetaxamount")) || 0, csamt = num(get(r, "cessamount")) || 0;
      const exp = r2((txval * rt) / 100); if (Math.abs(iamt + camt + samt - exp) > Math.max(1, exp * 0.01) && rt > 0) warn(sh, r._row, `Tax amount ₹${r2(iamt + camt + samt)} does not match ${rt}% of taxable value (₹${exp})`);
      hsnTaxable += txval; add(k, label, { taxable: txval, igst: iamt, cgst: camt, sgst: samt, cess: csamt });
      const desc = str(get(r, "description"));
      return { num: i + 1, hsn_sc, desc: desc.slice(0, 30), uqc, qty: r2(num(get(r, "totalquantity")) || 0), rt, txval: r2(txval), iamt: r2(iamt), camt: r2(camt), samt: r2(samt), csamt: r2(csamt) };
    });
  }
  if (Object.keys(hsn).length) json.hsn = hsn;
  else if (!S.hsn_old?.length && (S.b2b?.length || S.b2cs?.length || S.b2cl?.length)) warn("hsn", undefined, "No HSN summary found – Table 12 is mandatory when there are outward supplies");
  const outward = ["b2b", "b2cl", "b2cs", "exp", "cdnr", "cdnur"].reduce((a, k) => a + (sec[k]?.taxable ?? 0), 0);
  if (Object.keys(hsn).length && Math.abs(outward - hsnTaxable) > 1) warn("hsn", undefined, `HSN taxable value ₹${r2(hsnTaxable).toLocaleString("en-IN")} does not match invoices / notes ₹${r2(outward).toLocaleString("en-IN")} – the portal may flag this`);

  // ---------------- Documents issued (13)
  if (S.docs?.length) {
    const groups = new Map<number, Record<string, unknown>[]>();
    for (const r of S.docs) {
      const nature = str(get(r, "natureofdocument")); const doc_num = DOC_NATURE.find(([re]) => re.test(nature))?.[1];
      if (!doc_num) { err("docs", r._row, `Unrecognised nature of document "${nature}"`); continue; }
      const from = str(get(r, "srnofrom")), to = str(get(r, "srnoto")); const totnum = num(get(r, "totalnumber")) || 0, cancel = num(get(r, "cancelled")) || 0;
      if (cancel > totnum) err("docs", r._row, "Cancelled documents cannot exceed total number");
      const list = groups.get(doc_num) ?? []; groups.set(doc_num, list);
      list.push({ num: list.length + 1, from, to, totnum, cancel, net_issue: totnum - cancel });
      add("docs", "Documents issued (13)", {});
    }
    json.doc_issue = { doc_det: [...groups].sort(([a], [b]) => a - b).map(([doc_num, docs]) => ({ doc_num, doc_typ: DOC_TYPES[doc_num], docs })) };
  }

  if (S.amendments?.length) warn("amendments", undefined, `${S.amendments.length} row(s) found in amendment sheets (B2BA, CDNRA…). These are not converted – enter amendments directly on the portal.`);
  if (!["b2b", "b2cl", "b2cs", "cdnr", "cdnur", "exp", "at", "atadj", "exemp", "hsn_b2b", "hsn_b2c", "docs"].some((k) => sec[k])) err("Excel", undefined, "No data found. Check that the sheet names and header row match the GSTN template.");

  const sections = Object.values(sec).map((s) => ({ ...s, value: r2(s.value), taxable: r2(s.taxable), igst: r2(s.igst), cgst: r2(s.cgst), sgst: r2(s.sgst), cess: r2(s.cess) }));
  const taxSecs = sections.filter((s) => !s.key.startsWith("hsn") && s.key !== "docs");
  const total = { records: taxSecs.reduce((a, s) => a + s.records, 0), value: r2(taxSecs.reduce((a, s) => a + s.value, 0)), taxable: r2(taxSecs.reduce((a, s) => a + s.taxable, 0)), igst: r2(taxSecs.reduce((a, s) => a + s.igst, 0)), cgst: r2(taxSecs.reduce((a, s) => a + s.cgst, 0)), sgst: r2(taxSecs.reduce((a, s) => a + s.sgst, 0)), cess: r2(taxSecs.reduce((a, s) => a + s.cess, 0)) };
  return { json, summary: { gstin, fp: input.fp, sections, total }, issues };
}

/** Summarise a GSTR-1 JSON (from the offline tool or other software) without changing it. */
export function summariseGstr1Json(j: Record<string, unknown>): { summary: Gstr1Summary; issues: Issue[] } {
  const issues: Issue[] = [];
  const gstin = String(j.gstin ?? ""); const fp = String(j.fp ?? "");
  if (validateGstin(gstin)) issues.push({ level: "error", sheet: "JSON", message: `GSTIN in file: ${validateGstin(gstin)}` });
  const sec: SectionSummary[] = [];
  const itmSum = (itms: unknown[]) => itms.reduce<{ taxable: number; igst: number; cgst: number; sgst: number; cess: number }>((a, it) => { const d = ((it as Record<string, unknown>).itm_det ?? it) as Record<string, number>; return { taxable: a.taxable + (d.txval ?? d.ad_amt ?? 0), igst: a.igst + (d.iamt ?? 0), cgst: a.cgst + (d.camt ?? 0), sgst: a.sgst + (d.samt ?? 0), cess: a.cess + (d.csamt ?? 0) }; }, { taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
  const push = (key: string, label: string, docs: Record<string, unknown>[], sign = 1) => {
    if (!docs.length) return;
    const t = docs.reduce<{ value: number; taxable: number; igst: number; cgst: number; sgst: number; cess: number }>((a, d) => { const s = itmSum((d.itms as unknown[]) ?? []); const sg = key.startsWith("cdn") && d.ntty === "C" ? -1 : sign; return { value: a.value + sg * Number(d.val ?? 0), taxable: a.taxable + sg * s.taxable, igst: a.igst + sg * s.igst, cgst: a.cgst + sg * s.cgst, sgst: a.sgst + sg * s.sgst, cess: a.cess + sg * s.cess }; }, { value: 0, taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
    sec.push({ key, label, records: docs.length, value: r2(t.value), taxable: r2(t.taxable), igst: r2(t.igst), cgst: r2(t.cgst), sgst: r2(t.sgst), cess: r2(t.cess) });
  };
  const arr = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  push("b2b", "B2B, SEZ, Deemed exports", arr(j.b2b).flatMap((c) => arr(c.inv)));
  push("b2cl", "B2C Large", arr(j.b2cl).flatMap((c) => arr(c.inv)));
  const b2cs = arr(j.b2cs); if (b2cs.length) { const s = itmSum(b2cs); sec.push({ key: "b2cs", label: "B2C Small", records: b2cs.length, value: r2(s.taxable + s.igst + s.cgst + s.sgst + s.cess), ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, r2(v)])) } as SectionSummary); }
  push("cdnr", "Credit/debit notes – registered", arr(j.cdnr).flatMap((c) => arr(c.nt)));
  push("cdnur", "Credit/debit notes – unregistered", arr(j.cdnur));
  push("exp", "Exports", arr(j.exp).flatMap((c) => arr(c.inv)));
  push("at", "Advances received", arr(j.at)); push("atadj", "Advances adjusted", arr(j.txpd), -1);
  const nil = arr((j.nil as Record<string, unknown> | undefined)?.inv).reduce((a, x) => a + Number(x.nil_amt ?? 0) + Number(x.expt_amt ?? 0) + Number(x.ngsup_amt ?? 0), 0);
  if (nil) sec.push({ key: "exemp", label: "Nil rated / exempt / non-GST", records: 1, value: r2(nil), taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
  const total = sec.reduce((a, s) => ({ records: a.records + s.records, value: r2(a.value + s.value), taxable: r2(a.taxable + s.taxable), igst: r2(a.igst + s.igst), cgst: r2(a.cgst + s.cgst), sgst: r2(a.sgst + s.sgst), cess: r2(a.cess + s.cess) }), { records: 0, value: 0, taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
  if (!sec.length) issues.push({ level: "warning", sheet: "JSON", message: "No invoice sections found in this file" });
  // HSN and documents: shown for cross-checking, not added to the totals.
  const hsnObj = (j.hsn ?? {}) as Record<string, unknown>;
  for (const [k, label] of [["hsn_b2b", "HSN summary – B2B"], ["hsn_b2c", "HSN summary – B2C"], ["data", "HSN summary"]] as const) {
    const rows = arr(hsnObj[k]); if (!rows.length) continue;
    const t = rows.reduce<{ taxable: number; igst: number; cgst: number; sgst: number; cess: number }>((a, h) => ({ taxable: a.taxable + Number(h.txval ?? 0), igst: a.igst + Number(h.iamt ?? 0), cgst: a.cgst + Number(h.camt ?? 0), sgst: a.sgst + Number(h.samt ?? 0), cess: a.cess + Number(h.csamt ?? 0) }), { taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
    sec.push({ key: k === "data" ? "hsn_b2b" : k, label, records: rows.length, value: 0, taxable: r2(t.taxable), igst: r2(t.igst), cgst: r2(t.cgst), sgst: r2(t.sgst), cess: r2(t.cess) });
  }
  const hsnTax = sec.filter((x) => x.key.startsWith("hsn")).reduce((a, x) => a + x.igst + x.cgst + x.sgst, 0);
  const invTax = total.igst + total.cgst + total.sgst;
  if (sec.some((x) => x.key.startsWith("hsn")) && Math.abs(hsnTax - invTax) > 1) issues.push({ level: "warning", sheet: "HSN", message: `HSN tax ₹${r2(hsnTax).toLocaleString("en-IN")} does not match invoices and notes ₹${r2(invTax).toLocaleString("en-IN")}` });
  const docs = arr((j.doc_issue as Record<string, unknown> | undefined)?.doc_det).flatMap((d) => arr(d.docs));
  if (docs.length) sec.push({ key: "docs", label: `Documents issued – ${docs.reduce((a, d) => a + Number(d.net_issue ?? 0), 0)} net`, records: docs.length, value: 0, taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
  return { summary: { gstin, fp, sections: sec, total }, issues };
}
