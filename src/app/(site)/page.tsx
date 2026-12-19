import Link from "next/link";
import { ArrowRight, BadgeIndianRupee, CalendarClock, CheckCircle2, FileUp, LockKeyhole, MessagesSquare, Search, ShieldCheck, Star, Wallet } from "lucide-react";
import { getCategories, getComplianceDates, getPackages, getPublishedPosts, getServices, getSettings, getTaxRuleSets, getTestimonials } from "@/lib/data";
import { ServiceCard } from "@/components/site/service-card";
import { CategoryIcon } from "@/components/ui/icon";
import { FaqList, SectionHeading } from "@/components/ui/misc";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import { QuickGst, QuickTax } from "@/components/forms/quick-calcs";
import { inr } from "@/lib/pricing";
import { fmtDate, siteUrl, waLink } from "@/lib/utils";
import { LedgerScene } from "@/components/site/ledger-scene";

export const revalidate = 300;

const STEPS = [
  { icon: Search, title: "Choose a service", text: "Browse services with clear, upfront pricing – or ask us which one you need." },
  { icon: Wallet, title: "Book & pay securely", text: "See the exact amount, including GST and government fees, before you pay via UPI, cards or net banking." },
  { icon: FileUp, title: "Upload documents", text: "Upload documents to your private, encrypted vault. We tell you exactly what is needed." },
  { icon: CheckCircle2, title: "Track until done", text: "Approve drafts, follow every stage and download acknowledgements from your dashboard." },
];
const WHY = [
  { icon: BadgeIndianRupee, title: "Transparent pricing", text: "Professional fees, GST and government fees are shown separately. No hidden charges." },
  { icon: ShieldCheck, title: "Your data stays private", text: "Private document storage, role-based staff access and masked PAN. We never ask for portal passwords or OTPs." },
  { icon: MessagesSquare, title: "Talk to a real person", text: "Reach us by phone, WhatsApp or support ticket – you always know who is handling your work." },
  { icon: CalendarClock, title: "Never miss a due date", text: "Compliance calendar and reminders for ITR, GST, TDS, PF/ESIC and ROC deadlines." },
  { icon: LockKeyhole, title: "Approval before filing", text: "For returns, you review and approve the draft before anything is filed." },
  { icon: CheckCircle2, title: "Pan-India, fully online", text: "Based in Jammu & Kashmir, serving individuals and businesses in every state." },
];
const FAQS = [
  { q: "Can I use your services from any state in India?", a: "Yes. The entire process – booking, payment, document upload, approvals and delivery – happens online, so we can serve clients anywhere in India." },
  { q: "How do I know what I will pay?", a: "Every service shows the professional fee, GST on that fee and any government fee separately. You see the final payable amount before payment. Some complex services are quoted after we review your requirement." },
  { q: "Is my data safe?", a: "Documents are stored in private storage that is never publicly accessible. Only staff assigned to your work can access them, and every download is logged." },
  { q: "Do you guarantee refunds or approvals?", a: "No. Refunds, registrations and approvals are decided by the respective government authorities. We ensure your filings are accurate and complete." },
  { q: "Will you need my income tax or GST portal password?", a: "No. We never ask for passwords or OTPs for government portals." },
];

export default async function Home() {
  const [settings, services, categories, packages, rules, testimonials, posts, dates] = await Promise.all([
    getSettings(), getServices(), getCategories(), getPackages(), getTaxRuleSets(), getTestimonials(), getPublishedPosts(), getComplianceDates(),
  ]);
  const popular = services.filter((s) => s.is_popular).slice(0, 8);
  const b = settings.business;
  const defaultRules = rules.find((r) => r.verified) ?? rules[0];
  const wa = waLink(b.whatsapp, "Hello, I would like a free consultation.");
  const orgLd = {
    "@context": "https://schema.org", "@type": "ProfessionalService", name: b.name, url: siteUrl(), areaServed: "IN",
    address: { "@type": "PostalAddress", addressLocality: b.city, addressRegion: b.state, addressCountry: "IN" },
    ...(b.phone ? { telephone: b.phone } : {}), ...(b.email ? { email: b.email } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-white">
        <LedgerScene variant="hero" className="scene-fade-hero absolute inset-0 hidden lg:block" />
        <div className="container-x relative grid items-center gap-12 py-16 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div>
            <p className="badge mb-5 border border-brand-200 bg-white text-brand-800 shadow-sm"><span className="h-1.5 w-1.5 rounded-full bg-accent-500" />Serving clients across India · Based in {b.city}, {b.state}</p>
            <h1 className="text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-6xl">{settings.homepage.headline.split(". ").map((part, i, arr) => (
              i === arr.length - 1
                ? <span key={i} className="relative inline-block text-brand-700">{part}<svg className="pen-mark absolute -bottom-2 left-0 h-3 w-full" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden><path d="M2 8 C 60 3, 120 10, 180 6 S 270 4, 298 7" fill="none" stroke="#12b393" strokeWidth="3" strokeLinecap="round" /></svg></span>
                : <span key={i}>{part}. </span>
            ))}</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">{settings.homepage.subheadline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/services" className="btn-primary px-6 py-3 text-base">Explore Our Services <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/contact" className="btn-outline px-6 py-3 text-base">Get Free Consultation</Link>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn px-6 py-3 text-base bg-[#25D366] text-white hover:brightness-95">WhatsApp us</a>}
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {["Upfront pricing in ₹", "Secure document vault", "Track every stage online"].map((t) => <li key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-accent-600" aria-hidden />{t}</li>)}
            </ul>
          </div>
          <div className="card relative bg-white/90 p-6 shadow-lift backdrop-blur-sm">
            <p className="text-sm font-semibold text-slate-900">Popular services</p>
            <ul className="mt-4 divide-y divide-slate-100">
              {popular.slice(0, 5).map((s) => (
                <li key={s.id}>
                  <Link href={`/services/${s.slug}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand-700">
                    <span className="text-sm font-medium">{s.name}</span>
                    <span className="text-sm font-bold text-slate-900">{s.pricing_type === "quote" ? "Quote" : `${s.pricing_type === "starting" ? "from " : ""}${inr(s.special_price ?? s.professional_fee)}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/pricing" className="btn-accent mt-4 w-full">See full price list</Link>
            <p className="mt-3 text-center text-xs text-slate-500">GST on professional fees and government fees shown separately.</p>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="container-x py-16">
        <SectionHeading eyebrow="What we do" title="Everything your taxes and business need" sub="From your first ITR to annual company compliance – one trusted partner." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c, i) => (
            <Link data-reveal data-reveal-delay={(i % 4) * 70} key={c.slug} href={`/services#${c.slug}`} className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>
              <h3 className="mt-4 font-semibold">{c.name}</h3>
              <p className="mt-1 text-sm text-slate-600">{c.description}</p>
              <p className="mt-3 text-xs font-medium text-slate-500">{services.filter((s) => s.category_id === c.id).length} services</p>
            </Link>
          ))}
        </div>
      </section>

      {/* POPULAR */}
      <section className="bg-slate-50 py-16">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4"><SectionHeading eyebrow="Most booked" title="Popular services" /><Link href="/services" className="btn-outline mb-10">All services <ArrowRight className="h-4 w-4" /></Link></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{popular.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
        </div>
      </section>

      {/* PACKAGES */}
      <section className="container-x py-16">
        <SectionHeading eyebrow="Transparent pricing" title="Simple packages, honest prices" sub="Prices exclude GST on professional fees and any government fees, which are always shown separately." center />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {packages.map((p, i) => (
            <div data-reveal data-reveal-delay={i * 80} key={p.id} className={`card flex flex-col p-6 ${i === 2 ? "border-brand-300 ring-2 ring-brand-600/20" : ""}`}>
              <p className="font-semibold text-slate-900">{p.name}</p>
              <p className="mt-1 text-sm text-slate-500">{p.description}</p>
              <p className="mt-5"><span className="text-3xl font-bold text-slate-900">{inr(p.price)}</span> <span className="text-sm text-slate-500">{p.billing_period}</span></p>
              {p.gst_rate > 0 && <p className="text-xs text-slate-500">+ GST @ {p.gst_rate}%</p>}
              <ul className="mt-5 space-y-2 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />{f}</li>)}</ul>
              <Link href={`/book/package/${p.slug}`} className={`${i === 2 ? "btn-primary" : "btn-outline"} mt-6`}>Choose {p.name}</Link>
            </div>
          ))}
        </div>
      </section>

      {/* CALCULATORS */}
      <section className="bg-gradient-to-b from-brand-950 to-brand-900 py-16">
        <div className="container-x">
          <div className="mb-10 max-w-2xl"><p className="eyebrow text-accent-300">Free tools</p><h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">Calculate before you file</h2><p className="mt-3 text-lg text-slate-300">Real calculations using versioned tax rules – not a guess.</p></div>
          <div className="grid gap-6 lg:grid-cols-2"><QuickTax rules={defaultRules} /><QuickGst /></div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="container-x py-16">
        <SectionHeading eyebrow="How it works" title="Four simple steps, fully online" center />
        <ol className="grid gap-6 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <li data-reveal data-reveal-delay={i * 90} key={s.title} className="relative text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700"><s.icon className="h-6 w-6" aria-hidden /></span>
              <p className="mt-4 text-xs font-bold text-accent-700">STEP {i + 1}</p>
              <h3 className="mt-1 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* WHY */}
      <section className="bg-slate-50 py-16">
        <div className="container-x">
          <SectionHeading eyebrow="Why choose us" title="Built around trust and clarity" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY.map((w, i) => (
              <div data-reveal data-reveal-delay={(i % 3) * 80} key={w.title} className="card p-6"><w.icon className="h-6 w-6 text-accent-600" aria-hidden /><h3 className="mt-3 font-semibold">{w.title}</h3><p className="mt-1.5 text-sm text-slate-600">{w.text}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS – only genuine, admin-approved reviews are shown */}
      {testimonials.length > 0 && (
        <section className="container-x py-16">
          <SectionHeading eyebrow="Client feedback" title="What our clients say" center />
          <div className="grid gap-5 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure data-reveal key={t.id} className="card p-6">
                <div className="flex gap-0.5 text-amber-400" aria-label={`${t.rating ?? 5} out of 5`}>{Array.from({ length: t.rating ?? 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" aria-hidden />)}</div>
                <blockquote className="mt-3 text-slate-700">“{t.content}”</blockquote>
                <figcaption className="mt-4 text-sm font-semibold text-slate-900">{t.name}{t.location && <span className="font-normal text-slate-500"> · {t.location}</span>}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* UPDATES */}
      <section className="container-x py-16">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Knowledge centre" title="Latest tax & compliance updates" />
            {posts.length ? (
              <ul className="space-y-3">{posts.slice(0, 4).map((p) => (
                <li key={p.id}><Link href={`/blog/${p.slug}`} className="card block p-4 hover:shadow-lift"><p className="text-xs text-slate-500">{p.category} · {fmtDate(p.published_at)}</p><p className="mt-1 font-semibold text-slate-900">{p.title}</p></Link></li>
              ))}</ul>
            ) : <p className="text-slate-500">Articles will appear here once published from the admin panel.</p>}
          </div>
          <div>
            <SectionHeading eyebrow="Due dates" title="Upcoming deadlines" />
            {dates.length ? (
              <ul className="space-y-3">{dates.slice(0, 5).map((d) => (
                <li key={d.id} className="card flex items-center gap-4 p-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent-50 text-center text-xs font-bold leading-tight text-accent-800">{fmtDate(d.due_date).slice(0, 6)}</span><span><span className="block font-semibold text-slate-900">{d.title}</span><span className="text-xs text-slate-500">{d.category}</span></span></li>
              ))}</ul>
            ) : <p className="text-slate-500">See the <Link className="text-brand-700 underline" href="/compliance-calendar">compliance calendar</Link> for recurring due dates.</p>}
          </div>
        </div>
      </section>

      {/* FAQ + CONTACT */}
      <section className="bg-slate-50 py-16">
        <div className="container-x grid gap-12 lg:grid-cols-2">
          <div><SectionHeading eyebrow="FAQs" title="Questions, answered" /><FaqList faqs={FAQS} /></div>
          <div id="contact">
            <SectionHeading eyebrow="Get in touch" title="Talk to an expert – free" sub="Tell us what you need. We will call you back with the right service and an exact price." />
            <div data-reveal className="card p-6"><EnquiryForm services={services.map((s) => ({ slug: s.slug, name: s.name }))} /></div>
          </div>
        </div>
      </section>
    </>
  );
}
