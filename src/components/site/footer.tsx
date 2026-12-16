import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/ui/logo";
import { Mail, MapPin, Phone } from "lucide-react";
import { getCategories, getSettings } from "@/lib/data";
export async function SiteFooter() {
  const [s, cats] = await Promise.all([getSettings(), getCategories()]);
  const b = s.business;
  return (
    <footer className="mt-24 bg-brand-950 text-slate-300">
      <div className="container-x grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-bold text-white"><LogoMark className="h-9 w-9" /><Wordmark name={b.name} dark /></Link>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">{b.tagline}. Based in {b.city}, {b.state} – serving clients across India online.</p>
          {b.qualifications && <p className="mt-3 text-sm text-slate-400">{b.qualifications}</p>}
        </div>
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Services</p>
          <ul className="space-y-2 text-sm">{cats.map((c) => <li key={c.slug}><Link className="hover:text-white" href={`/services#${c.slug}`}>{c.name}</Link></li>)}</ul>
        </div>
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Resources</p>
          <ul className="space-y-2 text-sm">
            {[["Pricing", "/pricing"], ["Income Tax Calculator", "/calculators/income-tax"], ["GST Calculator", "/calculators/gst"], ["Compliance Calendar", "/compliance-calendar"], ["Guides & articles", "/blog"], ["FAQs", "/faq"], ["About us", "/about"]].map(([l, h]) => <li key={h}><Link className="hover:text-white" href={h}>{l}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Contact</p>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-accent-400" aria-hidden /><span>{b.address}{b.maps_url && <> · <a href={b.maps_url} target="_blank" rel="noopener noreferrer" className="text-accent-300 hover:text-white">Directions</a></>}</span></li>
            {b.phone && <li className="flex gap-2"><Phone className="h-4 w-4 text-accent-400" aria-hidden /><a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="hover:text-white">{b.phone}</a></li>}
            {b.email && <li className="flex gap-2"><Mail className="h-4 w-4 text-accent-400" aria-hidden /><a href={`mailto:${b.email}`} className="hover:text-white">{b.email}</a></li>}
            <li className="text-slate-400">{b.hours}</li>
            {b.languages && <li className="text-slate-400">We speak {b.languages}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-3 py-6 text-xs text-slate-400 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {b.name}. All rights reserved. {b.gstin && `GSTIN: ${b.gstin}`}</p>
          <p className="max-w-xl">We are an independent professional services firm and are not affiliated with the Income Tax Department, GSTN, MCA, EPFO, ESIC or any government body.</p>
          <div className="flex gap-4"><Link href="/privacy" className="hover:text-white">Privacy</Link><Link href="/terms" className="hover:text-white">Terms</Link><Link href="/refund-policy" className="hover:text-white">Refunds</Link></div>
        </div>
      </div>
    </footer>
  );
}
