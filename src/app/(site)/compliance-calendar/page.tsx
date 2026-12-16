import type { Metadata } from "next";
import { getComplianceDates } from "@/lib/data";
import { COMPLIANCE_DATES } from "@/data/catalog";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";
import { fmtDate } from "@/lib/utils";
export const revalidate = 300;
export const metadata: Metadata = { title: "Compliance Calendar – GST, TDS, ITR, PF/ESIC & ROC Due Dates", alternates: { canonical: "/compliance-calendar" } };
export default async function Page() {
  const dates = await getComplianceDates();
  return (
    <>
      <PageHero title="Compliance calendar" sub="Upcoming statutory due dates. Due dates can be extended by notification – always confirm with the latest official announcement."><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Compliance Calendar", href: "/compliance-calendar" }]} /></PageHero>
      <div className="container-x grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section>
          <h2 className="mb-4 text-xl font-bold">Upcoming due dates</h2>
          {dates.length ? (
            <ul className="space-y-3">{dates.map((d) => (
              <li key={d.id} className="card flex gap-4 p-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand-50 text-center text-xs font-bold text-brand-800">{fmtDate(d.due_date).slice(0, 6)}</span><span><span className="block font-semibold text-slate-900">{d.title}</span><span className="text-xs text-slate-500">{d.category}{d.description && ` · ${d.description}`}</span></span></li>
            ))}</ul>
          ) : <p className="text-slate-500">Specific dated deadlines are published by the firm from Admin → Content → Compliance dates.</p>}
        </section>
        <aside className="card h-fit p-6">
          <h2 className="mb-3 font-semibold">Recurring monthly deadlines</h2>
          <ul className="space-y-3 text-sm">{COMPLIANCE_DATES.map((d) => <li key={d.title} className="flex justify-between gap-3"><span>{d.title}</span><span className="shrink-0 font-semibold">{d.day}th</span></li>)}</ul>
          <p className="mt-4 text-xs text-slate-500">Indicative general dates; specific categories of taxpayers (e.g. QRMP) have different dates.</p>
        </aside>
      </div>
    </>
  );
}
