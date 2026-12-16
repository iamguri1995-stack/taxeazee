import { inr } from "@/lib/pricing";
import type { SectionSummary } from "@/lib/filing/gstr1";

type Summary = { kind?: string; sections?: SectionSummary[]; total?: Omit<SectionSummary, "key" | "label">; facts?: { label: string; value: string | number | null; money?: boolean }[] };
const m = (n: number) => inr(n, 2);

export function FilingSummary({ summary }: { summary: Summary }) {
  if (summary.kind === "gstr1" && summary.sections) {
    const t = summary.total!;
    return (
      <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="table">
        <thead><tr><th>Section</th><th className="text-right">Records</th><th className="text-right">Value</th><th className="text-right">Taxable</th><th className="text-right">IGST</th><th className="text-right">CGST</th><th className="text-right">SGST/UTGST</th><th className="text-right">Cess</th></tr></thead>
        <tbody>
          {summary.sections.map((s) => <tr key={s.key}><td className="min-w-[13rem] font-medium">{s.label}</td><td className="text-right">{s.records}</td><td className="text-right">{s.key === "docs" || s.key.startsWith("hsn") ? "—" : m(s.value)}</td><td className="text-right">{s.key === "docs" ? "—" : m(s.taxable)}</td><td className="text-right">{m(s.igst)}</td><td className="text-right">{m(s.cgst)}</td><td className="text-right">{m(s.sgst)}</td><td className="text-right">{m(s.cess)}</td></tr>)}
          <tr className="bg-brand-50/60 font-semibold"><td className="min-w-[13rem]">Total (excluding HSN & documents)</td><td className="text-right">{t.records}</td><td className="text-right">{m(t.value)}</td><td className="text-right">{m(t.taxable)}</td><td className="text-right">{m(t.igst)}</td><td className="text-right">{m(t.cgst)}</td><td className="text-right">{m(t.sgst)}</td><td className="text-right">{m(t.cess)}</td></tr>
        </tbody>
      </table></div>
    );
  }
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {(summary.facts ?? []).map((f) => <div key={f.label} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{f.label}</dt><dd className="mt-0.5 font-semibold text-slate-900">{f.money && typeof f.value === "number" ? m(f.value) : String(f.value)}</dd></div>)}
    </dl>
  );
}
