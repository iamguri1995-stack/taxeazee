import { CATEGORIES, type Faq, type ServiceSeed } from "@/data/catalog";

export interface BookingQuestion { key: string; label: string; type: "text" | "select" | "number" | "textarea"; options?: string[]; required?: boolean; help?: string }

const QUESTIONS: Record<string, BookingQuestion[]> = {
  "income-tax": [
    { key: "assessment_year", label: "Year of income", type: "select", options: ["FY 2025-26 (AY 2026-27) – return due in 2026", "Tax Year 2026-27 (new Income-tax Act, 2025)", "FY 2024-25 (AY 2025-26) – belated / updated return", "Other"], required: true },
    { key: "residential_status", label: "Residential status", type: "select", options: ["Resident", "Non-resident (NRI)", "Not sure"], required: true },
    { key: "income_sources", label: "Main income sources", type: "text", help: "e.g. salary, rent, capital gains, business", required: true },
  ],
  gst: [
    { key: "gstin", label: "GSTIN (if already registered)", type: "text" },
    { key: "period", label: "Return period / month", type: "text", help: "e.g. November 2026" },
    { key: "invoice_volume", label: "Approx. invoices per month", type: "select", options: ["NIL", "1–50", "51–200", "200+"] },
  ],
  "tds-tcs": [
    { key: "tan", label: "TAN", type: "text", required: true },
    { key: "quarter", label: "Quarter & FY", type: "text", help: "e.g. Q2 FY 2026-27", required: true },
    { key: "deductees", label: "Number of deductees", type: "number" },
  ],
  "epf-esic": [
    { key: "employees", label: "Number of employees", type: "number", required: true },
    { key: "state", label: "State of establishment", type: "text", required: true },
  ],
  "company-llp-incorporation": [
    { key: "proposed_names", label: "Proposed names (in order of preference)", type: "textarea", required: true },
    { key: "members", label: "Number of directors / partners", type: "number", required: true },
    { key: "state", label: "State of registered office", type: "text", required: true },
  ],
  "mca-roc-compliance": [
    { key: "cin", label: "CIN / LLPIN", type: "text", required: true },
    { key: "fy", label: "Financial year", type: "text" },
  ],
  "business-services": [{ key: "details", label: "Briefly describe your requirement", type: "textarea", required: true }],
};

export function serviceDetail(s: ServiceSeed) {
  const c = CATEGORIES.find((x) => x.slug === s.category)!;
  const faqs: Faq[] = [
    { q: `What is included in ${s.name}?`, a: `${c.inclusions.join("; ")}. Exclusions: ${c.exclusions.join("; ")}.` },
    { q: "How long will it take?", a: `${s.turnaround}. Timelines depend on receiving complete and correct documents and on government portal processing, which is outside our control.` },
    ...(s.extraFaqs ?? []),
    ...c.faqs,
  ];
  return {
    intro: `${s.short} Our team handles ${s.name} end-to-end for clients anywhere in India – you upload documents online, track progress in your dashboard and receive the final acknowledgement digitally.`,
    who: s.who ?? c.who,
    benefits: c.benefits,
    documents: s.documents ?? c.documents,
    eligibility: c.eligibility,
    process: c.process,
    faqs,
    inclusions: c.inclusions,
    exclusions: c.exclusions,
    questions: QUESTIONS[s.category] ?? [],
    whatsapp: s.whatsapp ?? `Hello, I need help with ${s.name}.`,
    seoTitle: `${s.name} Online – Pan India`,
    seoDescription: `${s.short} Transparent pricing, secure document upload and expert support across India.`.slice(0, 160),
  };
}
