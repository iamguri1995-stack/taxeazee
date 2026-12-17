import { describe, expect, it } from "vitest";
import { gstinCheckChar, validateGstin } from "@/lib/filing/gstin";
import { convertGstr1, posCode, summariseGstr1Json, toPortalDate } from "@/lib/filing/gstr1";
import { readGstr1Workbook } from "@/lib/filing/excel";
import { detectJsonType, summariseItr } from "@/lib/filing/returns-json";
import { makeWorkbook } from "./fixtures/make-gstr1-xlsx";

const g = (first14: string) => first14 + gstinCheckChar(first14);
const ME = g("01ABCDE1234F1Z");      // supplier in Jammu & Kashmir (01)
const BUYER_JK = g("01PQRST5678K1Z"); // registered buyer, same state
const BUYER_DL = g("07ABCDE1234F1Z"); // registered buyer, Delhi

describe("GSTIN validation", () => {
  it("accepts published sample GSTINs and rejects a wrong check digit", () => {
    expect(validateGstin("27AAPFU0939F1ZV")).toBeNull();
    expect(validateGstin("29AAGCB7383J1Z4")).toBeNull();
    expect(validateGstin("27AAPFU0939F1ZA")).toMatch(/check digit/);
    expect(validateGstin("27AAPFU0939")).toMatch(/15 characters/);
    expect(validateGstin("45AAPFU0939F1ZV")).toMatch(/state code/);
  });
});

describe("helpers", () => {
  it("parses template dates and place of supply", () => {
    expect(toPortalDate("05-Apr-26")).toBe("05-04-2026");
    expect(toPortalDate("5/4/2026")).toBe("05-04-2026");
    expect(toPortalDate(new Date(Date.UTC(2026, 3, 5)))).toBe("05-04-2026");
    expect(toPortalDate(46117)).toBe("05-04-2026"); // Excel serial number
    expect(toPortalDate("not a date")).toBeNull();
    expect(posCode("01-Jammu & Kashmir")).toBe("01");
    expect(posCode("7")).toBe("07");
    expect(posCode("99-Nowhere")).toBeNull();
  });
});

describe("GSTR-1 conversion", () => {
  const base = { gstin: ME, fp: "042026" };
  it("B2B: intra-state → CGST+SGST, inter-state → IGST; multi-rate invoice grouped", () => {
    const r = convertGstr1({ ...base, sheets: { b2b: [
      { _row: 5, gstinuinofrecipient: BUYER_JK, invoicenumber: "INV/001", invoicedate: "05-Apr-26", invoicevalue: 11800, placeofsupply: "01-Jammu & Kashmir", reversecharge: "N", invoicetype: "Regular B2B", rate: 18, taxablevalue: 10000 },
      { _row: 6, gstinuinofrecipient: BUYER_DL, invoicenumber: "INV/002", invoicedate: "06-Apr-26", invoicevalue: 1680, placeofsupply: "07-Delhi", reversecharge: "N", invoicetype: "Regular B2B", rate: 12, taxablevalue: 1000 },
      { _row: 7, gstinuinofrecipient: BUYER_DL, invoicenumber: "INV/002", invoicedate: "06-Apr-26", invoicevalue: 1680, placeofsupply: "07-Delhi", reversecharge: "N", invoicetype: "Regular B2B", rate: 28, taxablevalue: 2000 / 4 },
    ] } });
    expect(r.issues.filter((i) => i.level === "error")).toEqual([]);
    const b2b = r.json.b2b as { ctin: string; inv: { inum: string; idt: string; pos: string; itms: { num: number; itm_det: Record<string, number> }[] }[] }[];
    const jk = b2b.find((x) => x.ctin === BUYER_JK)!.inv[0];
    expect(jk.idt).toBe("05-04-2026");
    expect(jk.itms[0].itm_det).toEqual({ txval: 10000, rt: 18, camt: 900, samt: 900, csamt: 0 });
    const dl = b2b.find((x) => x.ctin === BUYER_DL)!.inv[0];
    expect(dl.pos).toBe("07");
    expect(dl.itms).toHaveLength(2);
    expect(dl.itms[0].itm_det).toEqual({ txval: 1000, rt: 12, iamt: 120, csamt: 0 });
    expect(dl.itms[1].itm_det).toEqual({ txval: 500, rt: 28, iamt: 140, csamt: 0 });
    expect(dl.itms.map((i) => i.num)).toEqual([1201, 2801]); // portal numbering: rate × 100 + 1
    expect(jk.itms[0].num).toBe(1801);
    expect(r.summary.total).toMatchObject({ records: 2, taxable: 11500, igst: 260, cgst: 900, sgst: 900 });
  });
  it("applies the 65% applicable tax rate and handles SEZ without payment", () => {
    const r = convertGstr1({ ...base, sheets: { b2b: [
      { _row: 5, gstinuinofrecipient: BUYER_JK, invoicenumber: "A1", invoicedate: "05-Apr-26", invoicevalue: 1117, placeofsupply: "01", applicableoftaxrate: 65, invoicetype: "Regular B2B", rate: 18, taxablevalue: 1000 },
      { _row: 6, gstinuinofrecipient: BUYER_DL, invoicenumber: "A2", invoicedate: "05-Apr-26", invoicevalue: 5000, placeofsupply: "07", invoicetype: "SEZ supplies without payment", rate: 18, taxablevalue: 5000 },
    ] } });
    const b2b = r.json.b2b as { inv: { diff_percent?: number; inv_typ: string; itms: { itm_det: Record<string, number> }[] }[] }[];
    expect(b2b[0].inv[0].diff_percent).toBe(0.65);
    expect(b2b[0].inv[0].itms[0].itm_det).toMatchObject({ camt: 58.5, samt: 58.5 }); // 1000 × 18% × 65% = 117
    expect(b2b[1].inv[0]).toMatchObject({ inv_typ: "SEWOP" });
    expect(b2b[1].inv[0].itms[0].itm_det.iamt).toBe(0);
  });
  it("B2CS is summarised by place of supply and rate", () => {
    const r = convertGstr1({ ...base, sheets: { b2cs: [
      { _row: 5, type: "OE", placeofsupply: "01-Jammu & Kashmir", rate: 5, taxablevalue: 1000 },
      { _row: 6, type: "OE", placeofsupply: "01-Jammu & Kashmir", rate: 5, taxablevalue: 3000 },
      { _row: 7, type: "OE", placeofsupply: "03-Punjab", rate: 18, taxablevalue: 500 },
    ] } });
    expect(r.json.b2cs).toEqual([
      { sply_ty: "INTRA", pos: "01", typ: "OE", rt: 5, txval: 4000, camt: 100, samt: 100, csamt: 0 },
      { sply_ty: "INTER", pos: "03", typ: "OE", rt: 18, txval: 500, iamt: 90, csamt: 0 },
    ]);
  });
  it("credit notes reduce totals; nil/exempt and documents mapped", () => {
    const r = convertGstr1({ ...base, sheets: {
      cdnr: [{ _row: 5, gstinuinofrecipient: BUYER_DL, notenumber: "CN-1", notedate: "10-Apr-26", notetype: "C", placeofsupply: "07-Delhi", reversecharge: "N", notesupplytype: "Regular B2B", notevalue: 1180, rate: 18, taxablevalue: 1000 }],
      exemp: [{ _row: 5, description: "Intra-State supplies to unregistered persons", nilratedsupplies: 2500 }],
      docs: [{ _row: 5, natureofdocument: "Invoices for outward supply", srnofrom: "INV/001", srnoto: "INV/050", totalnumber: 50, cancelled: 2 }],
    } });
    const nt = (r.json.cdnr as { nt: Record<string, unknown>[] }[])[0].nt[0];
    expect(nt).toMatchObject({ ntty: "C", nt_num: "CN-1", nt_dt: "10-04-2026", pos: "07", inv_typ: "R" });
    expect(r.summary.sections.find((s) => s.key === "cdnr")).toMatchObject({ taxable: -1000, igst: -180 });
    expect(r.json.nil).toEqual({ inv: [
      { sply_ty: "INTRB2B", expt_amt: 0, nil_amt: 0, ngsup_amt: 0 }, { sply_ty: "INTRAB2B", expt_amt: 0, nil_amt: 0, ngsup_amt: 0 },
      { sply_ty: "INTRB2C", expt_amt: 0, nil_amt: 0, ngsup_amt: 0 }, { sply_ty: "INTRAB2C", expt_amt: 0, nil_amt: 2500, ngsup_amt: 0 },
    ] });
    expect(r.json.doc_issue).toEqual({ doc_det: [{ doc_num: 1, doc_typ: "Invoices for outward supply", docs: [{ num: 1, from: "INV/001", to: "INV/050", totnum: 50, cancel: 2, net_issue: 48 }] }] });
  });
  it("reports errors: bad GSTIN, duplicate invoice, wrong rate, date after period, B2CL in own state", () => {
    const r = convertGstr1({ ...base, sheets: {
      b2b: [
        { _row: 5, gstinuinofrecipient: "07ABCDE1234F1ZX", invoicenumber: "X1", invoicedate: "05-Apr-26", invoicevalue: 100, placeofsupply: "07", invoicetype: "Regular B2B", rate: 18, taxablevalue: 100 },
        { _row: 6, gstinuinofrecipient: BUYER_JK, invoicenumber: "X1", invoicedate: "05-May-26", invoicevalue: 100, placeofsupply: "01", invoicetype: "Regular B2B", rate: 17, taxablevalue: 100 },
      ],
      b2cl: [{ _row: 5, invoicenumber: "L1", invoicedate: "05-Apr-26", invoicevalue: 50000, placeofsupply: "01", rate: 18, taxablevalue: 42000 }],
    } });
    const msgs = r.issues.map((i) => `${i.level}:${i.message}`).join("\n");
    expect(msgs).toMatch(/error:Recipient GSTIN 07ABCDE1234F1ZX: GSTIN check digit/);
    expect(msgs).toMatch(/error:Invoice number X1 is used more than once/);
    expect(msgs).toMatch(/error:GST rate 17% is not a valid rate/);
    expect(msgs).toMatch(/error:Invoice date 05-05-2026 is after the end of the return period/);
    expect(msgs).toMatch(/error:B2CL is only for inter-state/);
    expect(msgs).toMatch(/warning:Invoice value ₹50000 is not above/);
  });
  it("flags the old single-HSN template and HSN totals that do not match", () => {
    const r = convertGstr1({ ...base, sheets: {
      b2cs: [{ _row: 5, type: "OE", placeofsupply: "01", rate: 18, taxablevalue: 1000 }],
      hsn_b2c: [{ _row: 5, hsn: "998231", uqc: "NA-NOT APPLICABLE", totalquantity: 0, rate: 18, taxablevalue: 900, centraltaxamount: 81, stateuttaxamount: 81 }],
    } });
    expect(r.issues.some((i) => /HSN taxable value/.test(i.message))).toBe(true);
    expect((r.json.hsn as { hsn_b2c: Record<string, unknown>[] }).hsn_b2c[0]).toEqual({ num: 1, hsn_sc: "998231", desc: "", uqc: "NA", qty: 0, rt: 18, txval: 900, iamt: 0, camt: 81, samt: 81, csamt: 0 });
  });
  it("old single HSN sheet: auto when sales are all B2B, error when mixed unless staff choose a table", () => {
    const b2b = [{ _row: 5, gstinuinofrecipient: BUYER_JK, invoicenumber: "A1", invoicedate: "05-Apr-26", invoicevalue: 1180, placeofsupply: "01", invoicetype: "Regular B2B", rate: 18, taxablevalue: 1000 }];
    const b2cs = [{ _row: 5, type: "OE", placeofsupply: "01", rate: 18, taxablevalue: 500 }];
    const hsn_old = [{ _row: 5, hsn: "85161000", uqc: "NOS-NUMBERS", totalquantity: 3, rate: 18, taxablevalue: 1500, centraltaxamount: 135, stateuttaxamount: 135 }];
    const onlyB2b = convertGstr1({ ...base, sheets: { b2b, hsn_old: [{ ...hsn_old[0], taxablevalue: 1000, centraltaxamount: 90, stateuttaxamount: 90 }] } });
    expect(onlyB2b.issues).toEqual([]);
    expect((onlyB2b.json.hsn as Record<string, unknown>).hsn_b2b).toHaveLength(1);
    const mixed = convertGstr1({ ...base, sheets: { b2b, b2cs, hsn_old } });
    expect(mixed.issues.some((i) => i.level === "error" && /combined HSN sheet/.test(i.message))).toBe(true);
    const chosen = convertGstr1({ ...base, sheets: { b2b, b2cs, hsn_old }, singleHsnAs: "b2b" });
    expect(chosen.issues.filter((i) => i.level === "error")).toEqual([]);
    expect(chosen.issues.some((i) => /B2C sales of ₹500/.test(i.message))).toBe(true);
    expect((chosen.json.hsn as { hsn_b2b: Record<string, unknown>[] }).hsn_b2b[0]).toMatchObject({ hsn_sc: "85161000", uqc: "NOS", qty: 3, txval: 1500 });
  });
  it("merges same-rate lines of one invoice into one item, as the offline tool does", () => {
    const row = { gstinuinofrecipient: BUYER_JK, invoicenumber: "M1", invoicedate: "05-Apr-26", invoicevalue: 2360, placeofsupply: "01", invoicetype: "Regular B2B", rate: 18 };
    const r = convertGstr1({ ...base, sheets: { b2b: [{ _row: 5, ...row, taxablevalue: 1200 }, { _row: 6, ...row, taxablevalue: 800 }] } });
    const itms = (r.json.b2b as { inv: { itms: { num: number; itm_det: Record<string, number> }[] }[] }[])[0].inv[0].itms;
    expect(itms).toEqual([{ num: 1801, itm_det: { txval: 2000, rt: 18, camt: 180, samt: 180, csamt: 0 } }]);
    expect(r.json.version).toBe("GST3.2.4");
  });
  it("summarising the generated JSON gives the same totals", () => {
    const r = convertGstr1({ ...base, sheets: {
      b2b: [{ _row: 5, gstinuinofrecipient: BUYER_DL, invoicenumber: "S1", invoicedate: "05-Apr-26", invoicevalue: 1180, placeofsupply: "07", invoicetype: "Regular B2B", rate: 18, taxablevalue: 1000 }],
      b2cs: [{ _row: 5, type: "OE", placeofsupply: "01", rate: 5, taxablevalue: 2000 }],
    } });
    const s = summariseGstr1Json(r.json);
    expect(s.summary.total).toMatchObject({ taxable: 3000, igst: 180, cgst: 50, sgst: 50 });
    expect(detectJsonType(r.json)).toBe("GSTR1");
  });
});

describe("reading the Excel template", () => {
  it("reads sheets with headers on row 4 and converts end to end", async () => {
    const buf = await makeWorkbook({
      "b2b,sez,de": [[BUYER_DL, "Delhi Traders", "INV-101", "05-Apr-26", 11800, "07-Delhi", "N", "", "Regular B2B", "", 18, 10000, 0]],
      b2cs: [["OE", "01-Jammu & Kashmir", "", 5, 2000, 0, ""]],
      "hsn(b2b)": [["8471", "Computers", "NOS-NUMBERS", 2, 11800, 18, 10000, 1800, 0, 0, 0]],
      "hsn(b2c)": [["8471", "Computers", "NOS-NUMBERS", 1, 2100, 5, 2000, 0, 50, 50, 0]],
      docs: [["Invoices for outward supply", "INV-101", "INV-101", 1, 0]],
    });
    const { sheets, found } = await readGstr1Workbook(buf);
    expect(found).toEqual(["b2b,sez,de (1)", "b2cs (1)", "hsn(b2b) (1)", "hsn(b2c) (1)", "docs (1)"]);
    const r = convertGstr1({ gstin: ME, fp: "042026", sheets });
    expect(r.issues).toEqual([]);
    expect(r.summary.total).toMatchObject({ taxable: 12000, igst: 1800, cgst: 50, sgst: 50 });
    expect(Object.keys(r.json)).toEqual(["gstin", "fp", "version", "hash", "b2b", "b2cs", "hsn", "doc_issue"]);
  });
});

describe("ITR JSON", () => {
  it("reads key figures from an ITR utility JSON", () => {
    const itr = { ITR: { ITR1: { Form_ITR1: { FormName: "ITR-1", AssessmentYear: "2026" }, PersonalInfo: { AssesseeName: { FirstName: "Asha", SurNameOrOrgName: "Sharma" }, PAN: "ABCPS1234K" },
      FilingStatus: { OptOutNewTaxRegime: "N" }, ITR1_IncomeDeductions: { GrossTotIncome: 1275000, TotalIncome: 1200000 }, ITR1_TaxComputation: { GrossTaxLiability: 0 },
      TaxPaid: { TaxesPaid: { TotalTaxesPaid: 15000 }, BalTaxPayable: 0 }, Refund: { RefundDue: 15000 } } } };
    expect(detectJsonType(itr)).toBe("ITR");
    const s = summariseItr(itr);
    expect(s.form).toBe("ITR-1"); expect(s.ay).toBe("2026-27"); expect(s.issues).toEqual([]);
    const f = Object.fromEntries(s.facts.map((x) => [x.label, x.value]));
    expect(f).toMatchObject({ Name: "Asha Sharma", PAN: "XXXXX1234K", "Total income": 1200000, "Refund due": 15000, "Tax regime": "New regime" });
  });
});

describe("GSTIN decoding and lookup parsing", () => {
  it("reads state, PAN and holder type from the GSTIN itself", async () => {
    const { decodeGstin, entityFromConstitution } = await import("@/lib/filing/gstin");
    const d = decodeGstin("27AAPFU0939F1ZV");
    expect(d).toMatchObject({ valid: true, state: "Maharashtra", pan: "AAPFU0939F", panHolder: "Firm / LLP", entityType: "partnership" });
    expect(decodeGstin(g("01ABCPE1234F1Z")).entityType).toBe("proprietorship");
    expect(decodeGstin("27AAPFU0939F1ZX").valid).toBe(false);
    expect(entityFromConstitution("Limited Liability Partnership")).toBe("llp");
    expect(entityFromConstitution("Private Limited Company")).toBe("private_limited");
  });
  it("parses GSTN-style and flat provider replies", async () => {
    const { parseGstLookup } = await import("@/lib/gst/lookup");
    const gstn = parseGstLookup({ data: { data: { gstin: "x", lgnm: "ABC TRADERS PVT LTD", tradeNam: "ABC Mart", sts: "Active", ctb: "Private Limited Company", rgdt: "01/07/2017",
      pradr: { addr: { bno: "12", bnm: "City Plaza", st: "Residency Road", loc: "Jammu", dst: "Jammu", stcd: "Jammu and Kashmir", pncd: "180001" } } } } });
    expect(gstn).toMatchObject({ legalName: "ABC TRADERS PVT LTD", tradeName: "ABC Mart", status: "Active", entityType: "private_limited", city: "Jammu", pincode: "180001", address: "12, City Plaza, Residency Road, Jammu" });
    const flat = parseGstLookup({ result: { legal_name: "XYZ", trade_name: "XYZ Store", status: "Cancelled", principal_place_address: "Main Bazar, Kathua 184101" } });
    expect(flat).toMatchObject({ legalName: "XYZ", status: "Cancelled", pincode: "184101" });
    expect(parseGstLookup({ error: "not found" })).toBeNull();
  });
});
