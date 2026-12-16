import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/data";
import { renderMarkdown } from "@/lib/markdown";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";
export const revalidate = 300;
export const metadata: Metadata = { title: "About Us", alternates: { canonical: "/about" } };
export default async function About() {
  const s = await getSettings();
  const body = s.about.body ? renderMarkdown(s.about.body).html : "";
  return (
    <>
      <PageHero title={`About ${s.business.name}`} sub={`${s.business.tagline}. Based in ${s.business.city}, ${s.business.state}.`}><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "About", href: "/about" }]} /></PageHero>
      <div className="container-x grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className="prose-lite max-w-3xl text-slate-700">
          {body ? <div dangerouslySetInnerHTML={{ __html: body }} /> : <p className="rounded-xl border border-dashed border-slate-300 p-6 text-slate-500">The firm’s story, qualifications and registrations will appear here once added from Admin → Content. Only genuine, verifiable details should be published.</p>}
          <h2>Our process</h2>
          <ol><li>Understand your requirement and confirm the right service.</li><li>Share a transparent quote before any payment.</li><li>Collect documents securely through your private dashboard.</li><li>Prepare, review and share drafts for your approval.</li><li>File and deliver acknowledgements, then remind you of the next due date.</li></ol>
        </article>
        <aside className="card h-fit p-6">
          <p className="font-semibold text-slate-900">Professional details</p>
          <p className="mt-2 text-sm text-slate-600">{s.business.qualifications || "Qualifications and registration numbers will be listed here by the firm."}</p>
          <Link href="/contact" className="btn-primary mt-5 w-full">Contact us</Link>
        </aside>
      </div>
    </>
  );
}
