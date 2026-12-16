import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { getCategories, getPackages, getServices } from "@/lib/data";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";
import { buildQuote, inr } from "@/lib/pricing";
import { PriceEstimator } from "@/components/forms/price-estimator";

export const revalidate = 300;
export const metadata: Metadata = { title: "Pricing – Transparent Fees for ITR, GST, TDS & Company Registration", description: "Clear professional fees in ₹ with GST and government fees shown separately. Packages for individuals, professionals and companies.", alternates: { canonical: "/pricing" } };

export default async function PricingPage() {
  const [cats, services, packages] = await Promise.all([getCategories(), getServices(), getPackages()]);
  return (
    <>
      <PageHero title="Transparent pricing" sub="Professional fees, GST and government fees – always shown separately. What you see is what you pay.">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Pricing", href: "/pricing" }]} />
      </PageHero>
      <div className="container-x py-12">
        <h2 className="mb-6 text-2xl font-bold">Packages</h2>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {packages.map((p) => (
            <div key={p.id} className="card flex flex-col p-6">
              <p className="font-semibold text-slate-900">{p.name}</p><p className="mt-1 text-sm text-slate-500">{p.description}</p>
              <p className="mt-4"><span className="text-3xl font-bold text-slate-900">{inr(p.price)}</span> <span className="text-sm text-slate-500">{p.billing_period}</span></p>
              {p.gst_rate > 0 && <p className="text-xs text-slate-500">+ GST @ {p.gst_rate}% = {inr(p.price * (1 + p.gst_rate / 100), 2)}</p>}
              <ul className="mt-4 space-y-2 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />{f}</li>)}</ul>
              <Link href={`/book/package/${p.slug}`} className="btn-outline mt-6">Choose package</Link>
            </div>
          ))}
        </div>

        <div className="mt-14"><PriceEstimator services={services.filter((s) => s.pricing_type !== "quote").map((s) => ({ slug: s.slug, name: s.name, fee: s.special_price ?? s.professional_fee, gov: s.government_fee, gst: s.gst_rate, type: s.pricing_type }))} /></div>

        <h2 className="mb-2 mt-14 text-2xl font-bold">Service-wise price list</h2>
        <p className="mb-6 text-sm text-slate-600">“Starts at” prices apply to the simplest case; the exact quote is shown before payment. GST applies only to professional fees. Government fees are collected at actuals.</p>
        {cats.map((c) => {
          const list = services.filter((s) => s.category_id === c.id);
          if (!list.length) return null;
          return (
            <section key={c.id} id={c.slug} className="mb-10 scroll-mt-24">
              <h3 className="mb-3 text-lg font-semibold">{c.name}</h3>
              <div className="card overflow-x-auto">
                <table className="table min-w-[760px]">
                  <thead><tr><th>Service</th><th>Professional fee</th><th>GST</th><th>Government fee</th><th>Est. total</th><th>Processing time</th><th className="sr-only">Book</th></tr></thead>
                  <tbody>{list.map((s) => {
                    const q = s.pricing_type === "quote" ? null : buildQuote({ professionalFee: s.special_price ?? s.professional_fee, governmentFee: s.government_fee, gstRate: s.gst_rate });
                    return (
                      <tr key={s.id}>
                        <td><Link href={`/services/${s.slug}`} className="font-medium text-slate-900 hover:text-brand-700">{s.name}</Link>{s.exclusions?.length ? <p className="mt-0.5 text-xs text-slate-500">Excludes: {s.exclusions[0]}</p> : null}</td>
                        <td className="whitespace-nowrap">{q ? <>{s.pricing_type === "starting" && <span className="text-xs text-slate-500">from </span>}{inr(q.professionalFee)}</> : "Custom quote"}</td>
                        <td className="whitespace-nowrap">{q ? inr(q.gst, 2) : `${s.gst_rate}%`}</td>
                        <td className="text-sm">{s.government_fee ? inr(s.government_fee) : s.government_fee_note ? <span className="text-xs">{s.government_fee_note}</span> : "₹0 / as applicable"}</td>
                        <td className="whitespace-nowrap font-semibold">{q ? inr(q.total, 2) : "—"}</td>
                        <td className="text-xs text-slate-600">{s.turnaround}</td>
                        <td><Link href={`/book/${s.slug}`} className="btn-primary btn-sm">{q ? "Book" : "Get quote"}</Link></td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
            </section>
          );
        })}
        <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Taxes, interest, late fees and penalties payable to government authorities are not part of our fees. Additional charges (e.g. extra invoices, additional years) are quoted in advance and require your approval.</p>
      </div>
    </>
  );
}
