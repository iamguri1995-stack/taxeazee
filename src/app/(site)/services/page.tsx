import type { Metadata } from "next";
import { getCategories, getServices } from "@/lib/data";
import { ServiceCard } from "@/components/site/service-card";
import { CategoryIcon } from "@/components/ui/icon";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";

export const revalidate = 300;
export const metadata: Metadata = { title: "All Services – ITR, GST, TDS, EPF/ESIC, Company & LLP, ROC", description: "Complete catalogue of online tax, GST, TDS, payroll, incorporation and ROC compliance services across India with transparent pricing.", alternates: { canonical: "/services" } };

export default async function ServicesPage() {
  const [cats, services] = await Promise.all([getCategories(), getServices()]);
  return (
    <>
      <PageHero title="Our services" sub="Every service shows what is included, the documents needed, the timeline and the exact price.">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Services", href: "/services" }]} />
      </PageHero>
      <div className="sticky top-16 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <nav className="container-x flex gap-2 overflow-x-auto py-3" aria-label="Service categories">
          {cats.map((c) => <a key={c.slug} href={`#${c.slug}`} className="badge shrink-0 border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:border-brand-300 hover:text-brand-700">{c.name}</a>)}
        </nav>
      </div>
      <div className="container-x space-y-16 py-12">
        {cats.map((c) => {
          const list = services.filter((s) => s.category_id === c.id);
          if (!list.length) return null;
          return (
            <section key={c.slug} id={c.slug} className="scroll-mt-32">
              <div className="mb-6 flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>
                <div><h2 className="text-2xl font-bold">{c.name}</h2><p className="text-sm text-slate-600">{c.description}</p></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
            </section>
          );
        })}
      </div>
    </>
  );
}
