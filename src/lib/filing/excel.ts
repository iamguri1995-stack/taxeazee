import "server-only";
import ExcelJS from "exceljs";
import { normHeader, sheetKey, type Row, type Sheets } from "./gstr1";

/** Read a GSTN GSTR-1 template workbook. The header row is detected automatically (row 4 in the official template). */
export async function readGstr1Workbook(buf: Buffer, headerRowHint = 4): Promise<{ sheets: Sheets; found: string[] }> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const sheets: Sheets = {}; const found: string[] = [];
  wb.eachSheet((ws) => {
    const key = sheetKey(ws.name);
    if (!key) return;
    const headerRow = findHeaderRow(ws, headerRowHint);
    if (!headerRow) return;
    const headers: string[] = [];
    ws.getRow(headerRow).eachCell({ includeEmpty: true }, (c, col) => { headers[col] = normHeader(cellText(c.value)); });
    const rows: Row[] = [];
    for (let r = headerRow + 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r); const o: Row = { _row: r }; let any = false;
      row.eachCell({ includeEmpty: false }, (c, col) => { const h = headers[col]; if (!h) return; const v = cellValue(c.value); if (v !== "" && v !== null && v !== undefined) { o[h] = v; any = true; } });
      if (any) rows.push(o);
    }
    if (rows.length) { (sheets[key] ??= []).push(...rows); found.push(`${ws.name} (${rows.length})`); }
  });
  return { sheets, found };
}

function findHeaderRow(ws: ExcelJS.Worksheet, hint: number): number | null {
  const looksLikeHeader = (r: number) => {
    const vals: string[] = []; ws.getRow(r).eachCell((c) => { vals.push(normHeader(cellText(c.value))); });
    return vals.filter((v) => /^(gstinuinofrecipient|invoicenumber|placeofsupply|rate|taxablevalue|hsn|description|natureofdocument|srnofrom|srnoto|totalnumber|cancelled|nilratedsupplies|nongstsupplies|urtype|exporttype|notenumber|notedate|portcode|uqc|type)$/.test(v)).length >= 2;
  };
  if (looksLikeHeader(hint)) return hint;
  for (let r = 1; r <= Math.min(ws.rowCount, 12); r++) if (looksLikeHeader(r)) return r;
  return null;
}
function cellText(v: ExcelJS.CellValue): string { const x = cellValue(v); return x instanceof Date ? x.toISOString() : String(x ?? ""); }
function cellValue(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return "";
  if (v instanceof Date || typeof v === "number" || typeof v === "string" || typeof v === "boolean") return typeof v === "string" ? v.trim() : v;
  if (typeof v === "object") {
    if ("result" in v) return cellValue((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("").trim();
    if ("text" in v) return String((v as ExcelJS.CellHyperlinkValue).text).trim();
  }
  return "";
}
