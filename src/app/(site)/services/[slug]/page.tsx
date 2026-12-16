import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, FileCheck2, Info, XCircle } from "lucide-react";
import { getServices, getService, getSettings } from "@/lib/data";
import { Breadcrumbs, FaqList } from "@/components/ui/misc";
import { PriceTag } from "@/components/ui/price";
import { ServiceCard } from "@/components/site/service-card";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import { buildQuote, inr } from "@/lib/pricing";
import { siteUrl, waLink } from "@/lib/utils";

export const revalidate = 300;
export async function generateStaticParams() { try { return (await getServices()).map((s) => ({ slug: s.slug })); } catch { return []; } } // pages render on demand if the database is unreachable at build time
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await getService((await params).slug);
  if (!s) return {};
  return { title: s.seo_title || s.name, description: s.seo_description || s.short_description, alternates: { canonical: `/services/${s.slug}` }, openGraph: { title: s.seo_title || s.name, description: s.seo_description || s.short_description, url: `/services/${s.slug}` } };
}

function List({ items, icon: I = CheckCircle2, color = "text-accent-600" }: { items?: string[] | null; icon?: typeof CheckCircle2; color?: string }) {
  if (!items?.length) return null;
  return <ul className="space-y-2.5">{items.map((x) => <li key={x} className="flex gap-2.5 text-slate-700"><I className={`mt-0.5 h-5 w-5 shrink-0 ${color}`} aria-hidden />{x}</li>)}</ul>;
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [s, all, settings] = await Promise.all([getService(slug), getServices(), getSettings()]);
  if (!s) notFound();
  const q = s.pricing_type !== "quote" ? buildQuote({ professionalFee: s.special_price ?? s.professional_fee, governmentFee: s.government_fee, gstRate: s.gst_rate }) : null;
  const wa = waLink(settings.business.whatsapp, s.whatsapp_message || `Hello, I need help with ${s.name}.`);
  const related = all.filter((x) => x.category_id === s.category_id && x.id !== s.id).slice(0, 4);
  const ld = {
    "@context": "https://schema.org", "@type": "Service", name: s.name, description: s.short_description, areaServed: { "@type": "Country", name: "India" },
    provider: { "@type": "ProfessionalService", name: settings.business.name, url: siteUrl() }, url: `${siteUrl()}/services/${s.slug}`,
    ...(s.pricing_type !== "quote" ? { offers: { "@type": "Offer", priceCurrency: "INR", price: s.special_price ?? s.professional_fee } } : {}),
  };
  const sections: [string, string, React.ReactNode][] = [
    ["who", "Who needs this service?", <List key="w" items={s.who_needs} />],
    ["benefits", "Benefits", <List key="b" items={s.benefits} />],
    ["documents", "Documents required", <List key="d" items={s.documents_required} icon={FileCheck2} color="text-brand-600" />],
    ["eligibility", "Eligibility", <List key="e" items={s.eligibility} icon={Info} color="text-brand-600" />],
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="border-b border-slate-200 bg-gradient-to-b from-brand-50/70 to-white">
        <div className="container-x py-10">
          <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Services", href: "/services" }, { name: s.category?.name ?? "Category", href: `/services#${s.category?.slug ?? ""}` }, { name: s.name, href: `/services/${s.slug}` }]} />
          <h1 className="text-3xl font-bold sm:text-5xl">{s.name}</h1>
          <p className="mt-4 max-w-3xl text-lg text-slate-600">{s.intro || s.short_description}</p>
          {s.turnaround && <p className="mt-4 flex items-center gap-2 text-sm text-slate-600"><Clock className="h-4 w-4 text-accent-600" aria-hidden />Expected turnaround: <strong className="font-semibold text-slate-800">{s.turnaround}</strong></p>}
        </div>
      </section>
      <div className="container-x grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-10">
          {sections.map(([id, title, node]) => (
            <section key={id} id={id}><h2 className="mb-4 text-2xl font-bold">{title}</h2>{node}</section>
          ))}
          {s.process_steps?.length ? (
            <section id="process"><h2 className="mb-4 text-2xl font-bold">Step-by-step process</h2>
              <ol className="relative space-y-5 border-l-2 border-brand-100 pl-6">
                {s.process_steps.map((p, i) => <li key={p} className="relative"><span className="absolute -left-[37px] grid h-7 w-7 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">{i + 1}</span><p className="pt-0.5 text-slate-700">{p}</p></li>)}
              </ol>
            </section>
          ) : null}
          <section id="pricing" className="grid gap-6 md:grid-cols-2">
            <div className="card p-5"><h3 className="mb-3 font-semibold">What’s included</h3><List items={s.inclusions} /></div>
            <div className="card p-5"><h3 className="mb-3 font-semibold">Not included</h3><List items={s.exclusions} icon={XCircle} color="text-slate-400" /></div>
          </section>
          {s.faqs?.length ? <section id="faqs"><h2 className="mb-4 text-2xl font-bold">Frequently asked questions</h2><FaqList faqs={s.faqs} /></section> : null}
          <section className="card p-6"><h2 className="mb-1 text-xl font-bold">Have a question first?</h2><p className="mb-5 text-sm text-slate-600">Send us your query and we’ll call you back.</p><EnquiryForm services={[{ slug: s.slug, name: s.name }]} defaultService={s.slug} compact /></section>
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6 shadow-lift">
            <PriceTag s={s} size="lg" />
            {q && (
              <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-slate-600">Professional fee</dt><dd className="font-medium">{inr(q.professionalFee, 2)}</dd></div>
                {s.gst_rate > 0 && <div className="flex justify-between"><dt className="text-slate-600">GST @ {s.gst_rate}%</dt><dd className="font-medium">{inr(q.gst, 2)}</dd></div>}
                <div className="flex justify-between"><dt className="text-slate-600">Government fee</dt><dd className="font-medium">{q.governmentFee ? inr(q.governmentFee, 2) : s.government_fee_note ? "As applicable" : inr(0)}</dd></div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base"><dt className="font-semibold text-slate-900">{s.pricing_type === "starting" ? "Starting total" : "Total payable"}</dt><dd className="font-bold text-slate-900">{inr(q.total, 2)}</dd></div>
              </dl>
            )}
            {s.government_fee_note && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{s.government_fee_note}</p>}
            {s.pricing_type === "starting" && <p className="mt-3 text-xs text-slate-500">Final price depends on complexity; you will see the exact amount before paying.</p>}
            <Link href={`/book/${s.slug}`} className="btn-primary mt-5 w-full py-3 text-base">{s.pricing_type === "quote" ? "Request a quotation" : "Book now"}</Link>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn mt-2 w-full bg-[#25D366] py-3 text-base text-white hover:brightness-95">WhatsApp enquiry</a>}
            <p className="mt-4 text-center text-xs text-slate-500">We do not claim government approval or guarantee outcomes decided by authorities.</p>
          </div>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="container-x pb-4"><h2 className="mb-5 text-2xl font-bold">Related services</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{related.map((r) => <ServiceCard key={r.id} s={r} />)}</div></section>
      )}
    </>
  );
}
