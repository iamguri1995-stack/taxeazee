import type { Metadata } from "next";
import { getSettings, getTaxRuleSets } from "@/lib/data";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";
import { IncomeTaxCalculator } from "@/components/calculators/income-tax-calculator";

export const revalidate = 300;
export const metadata: Metadata = { title: "Income Tax Calculator – Old vs New Regime (Tax Year 2026-27 & FY 2025-26)", description: "Free income tax calculator for India. Compare old and new regimes with HRA, 80C, 80D, capital gains, 87A rebate, surcharge and cess. Download a PDF report.", alternates: { canonical: "/calculators/income-tax" } };

export default async function Page() {
  const [rules, s] = await Promise.all([getTaxRuleSets(), getSettings()]);
  const ld = { "@context": "https://schema.org", "@type": "WebApplication", name: "Income Tax Calculator", applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "INR" } };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <PageHero title="Income Tax Calculator" sub="Compare the old and new tax regimes side by side – including deductions, capital gains, rebate, surcharge and cess.">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Calculators", href: "/calculators/income-tax" }, { name: "Income Tax", href: "/calculators/income-tax" }]} />
      </PageHero>
      <div className="container-x py-10"><IncomeTaxCalculator ruleSets={rules} business={s.business.name} /></div>
    </>
  );
}
