import type { Metadata } from "next";
import { Clock, Languages, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getServices, getSettings } from "@/lib/data";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import { waLink } from "@/lib/utils";
export const revalidate = 300;
export const metadata: Metadata = { title: "Contact Us – Free Consultation", description: "Talk to a tax and compliance professional. Request a free consultation by phone, WhatsApp or email.", alternates: { canonical: "/contact" } };
export default async function Contact() {
  const [s, services] = await Promise.all([getSettings(), getServices()]);
  const b = s.business; const wa = waLink(b.whatsapp, "Hello, I would like a free consultation.");
  return (
    <>
      <PageHero title="Get a free consultation" sub="Tell us what you need and a real person will get back to you."><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Contact", href: "/contact" }]} /></PageHero>
      <div className="container-x grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="card p-6 sm:p-8"><EnquiryForm services={services.map((x) => ({ slug: x.slug, name: x.name }))} source="consultation" /></div>
        <aside className="space-y-4">
          <div className="card space-y-4 p-6 text-sm">
            <p className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-accent-600" aria-hidden /><span>{b.address}{b.maps_url && <><br /><a href={b.maps_url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 underline">Open in Google Maps</a></>}</span></p>
            {b.phone && <p className="flex gap-3"><Phone className="h-5 w-5 text-accent-600" aria-hidden /><a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="font-medium hover:text-brand-700">{b.phone}</a></p>}
            {b.email && <p className="flex gap-3"><Mail className="h-5 w-5 text-accent-600" aria-hidden /><a href={`mailto:${b.email}`} className="font-medium hover:text-brand-700">{b.email}</a></p>}
            <p className="flex gap-3"><Clock className="h-5 w-5 text-accent-600" aria-hidden />{b.hours}</p>
            {b.languages && <p className="flex gap-3"><Languages className="h-5 w-5 shrink-0 text-accent-600" aria-hidden />We speak {b.languages}</p>}
          </div>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#25D366] py-3 text-white"><MessageCircle className="h-5 w-5" />Chat on WhatsApp</a>}
        </aside>
      </div>
    </>
  );
}
