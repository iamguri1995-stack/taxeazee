"use client";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/** Rupee sign is not in the core PDF fonts, so "Rs." is used in PDF output. */
export const rs = (v: number, frac = 0) => "Rs. " + new Intl.NumberFormat("en-IN", { maximumFractionDigits: frac, minimumFractionDigits: frac }).format(v || 0);

export function makePdf(opts: { business: string; title: string; subtitle: string; tables: { head: string[]; body: (string | number)[][] }[]; notes: string[]; filename: string }) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(21, 34, 89); doc.rect(0, 0, W, 70, "F");
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text(opts.business, 40, 32);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(opts.title, 40, 52);
  doc.setTextColor(60); doc.setFontSize(9); doc.text(opts.subtitle, 40, 92);
  let y = 104;
  for (const t of opts.tables) {
    autoTable(doc, { startY: y, head: [t.head], body: t.body.map((r) => r.map(String)), theme: "grid", styles: { fontSize: 9, cellPadding: 5 }, headStyles: { fillColor: [31, 54, 158] }, margin: { left: 40, right: 40 } });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
  }
  doc.setFontSize(8); doc.setTextColor(90);
  for (const n of opts.notes) { const lines = doc.splitTextToSize(n, W - 80); if (y + lines.length * 10 > 800) { doc.addPage(); y = 50; } doc.text(lines, 40, y); y += lines.length * 10 + 4; }
  doc.text(`Generated on ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`, 40, 820);
  doc.save(opts.filename);
}
