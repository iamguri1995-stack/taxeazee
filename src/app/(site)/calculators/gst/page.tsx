import type { Metadata } from "next";
import { getGstRates, getSettings } from "@/lib/data";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";
import { GstCalculator } from "@/components/calculators/gst-calculator";
export const revalidate = 300;
export const metadata: Metadata = { title: "GST Calculator – CGST, SGST & IGST (Inclusive / Exclusive)", description: "Free GST calculator: add or remove GST, split CGST/SGST/IGST for intra and inter-state supplies at all GST rates. Download PDF.", alternates: { canonical: "/calculators/gst" } };
export default async function Page() {
  const [rates, s] = await Promise.all([getGstRates(), getSettings()]);
  return (
    <>
      <PageHero title="GST Calculator" sub="Add or remove GST and split it into CGST, SGST/UTGST and IGST instantly.">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Calculators", href: "/calculators/gst" }, { name: "GST", href: "/calculators/gst" }]} />
      </PageHero>
      <div className="container-x py-10"><GstCalculator rates={rates} business={s.business.name} /></div>
    </>
  );
}
