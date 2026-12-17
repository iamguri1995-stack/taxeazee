import type { Metadata } from "next";
import { getFaqs } from "@/lib/data";
import { CATEGORIES } from "@/data/catalog";
import { Breadcrumbs, FaqList, PageHero } from "@/components/ui/misc";
export const revalidate = 300;
export const metadata: Metadata = { title: "Frequently Asked Questions", alternates: { canonical: "/faq" } };
const DEFAULTS = [
  { q: "How does the online process work?", a: "Choose a service, see the price, sign up, upload documents, pay securely and track progress in your dashboard. We share drafts for approval before filing.", category: "general" },
  { q: "Which payment methods are accepted?", a: "UPI, credit and debit cards, net banking and wallets through Razorpay. We never store card details.", category: "payments" },
  { q: "Will I get a GST invoice?", a: "Yes. A tax invoice is generated automatically for every payment and can be downloaded from your dashboard.", category: "payments" },
  { q: "What is your refund policy?", a: "See our Refund Policy page. Government fees already paid to authorities cannot be refunded by us.", category: "payments" },
  { q: "How do I delete my data?", a: "You can request account deletion from your profile. Some records must be retained for the period required by law.", category: "privacy" },
  // Latest rule changes, taken from the service FAQs so there is one source of truth.
  ...CATEGORIES.flatMap((c) => c.faqs)
    .filter((f) => ["What are the GST rates now?", "Can I edit the tax liability in GSTR-3B?", "Is 'assessment year' still used?", "What is the due date for filing?", "Do directors still file DIR-3 KYC every year?", "Is my company a 'small company'?"].includes(f.q))
    .map((f) => ({ ...f, category: "latest rule changes" })),
];
export default async function Faq() {
  const db = await getFaqs();
  const faqs = db.length ? db : DEFAULTS;
  const cats = [...new Set(faqs.map((f) => f.category))];
  return (
    <>
      <PageHero title="Frequently asked questions"><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "FAQs", href: "/faq" }]} /></PageHero>
      <div className="container-x max-w-4xl space-y-10 py-12">
        {cats.map((c) => <section key={c}><h2 className="mb-4 text-xl font-bold capitalize">{c}</h2><FaqList faqs={faqs.filter((f) => f.category === c)} /></section>)}
      </div>
    </>
  );
}
