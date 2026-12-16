import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedPosts, getSettings } from "@/lib/data";
import { renderMarkdown } from "@/lib/markdown";
import { Breadcrumbs } from "@/components/ui/misc";
import { fmtDate, siteUrl } from "@/lib/utils";
export const revalidate = 300;
async function find(slug: string) { return (await getPublishedPosts()).find((p) => p.slug === slug) ?? null; }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await find((await params).slug); if (!p) return {};
  return { title: p.seo_title || p.title, description: p.seo_description || p.excerpt || undefined, alternates: { canonical: `/blog/${p.slug}` }, openGraph: { type: "article", title: p.seo_title || p.title, images: p.featured_image ? [p.featured_image] : undefined, publishedTime: p.published_at ?? undefined, modifiedTime: p.updated_at } };
}
export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const p = await find((await params).slug); if (!p) notFound();
  const s = await getSettings();
  const { html, toc } = renderMarkdown(p.content);
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: p.title, datePublished: p.published_at, dateModified: p.updated_at, author: { "@type": "Person", name: p.author || s.business.name }, publisher: { "@type": "Organization", name: s.business.name }, mainEntityOfPage: `${siteUrl()}/blog/${p.slug}` };
  return (
    <div className="container-x py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Knowledge Centre", href: "/blog" }, { name: p.title, href: `/blog/${p.slug}` }]} />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
        <article className="max-w-3xl">
          <p className="eyebrow">{p.category}</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{p.title}</h1>
          <p className="mt-3 text-sm text-slate-500">By {p.author || s.business.name} · Published {fmtDate(p.published_at)} · Updated {fmtDate(p.updated_at)}</p>
          {p.applicable_fy && <p className="mt-3 inline-block rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900">Applicable to FY {p.applicable_fy}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.featured_image && <img src={p.featured_image} alt="" className="mt-6 w-full rounded-2xl" />}
          <div className="prose-lite mt-8 text-slate-700" dangerouslySetInnerHTML={{ __html: html }} />
          <p className="mt-10 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">This article is for general information only and is not professional advice. Laws change frequently; check the applicable financial year and consult a professional for your situation.</p>
        </article>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {toc.length > 0 && <nav className="card p-5" aria-label="Table of contents"><p className="mb-3 text-sm font-semibold">On this page</p><ul className="space-y-2 text-sm">{toc.map((t) => <li key={t.id} className={t.level === 3 ? "pl-3" : ""}><a href={`#${t.id}`} className="text-slate-600 hover:text-brand-700">{t.text}</a></li>)}</ul></nav>}
          <div className="card bg-brand-50 p-5"><p className="font-semibold">Need help with this?</p><Link href="/contact" className="btn-primary mt-3 w-full">Talk to an expert</Link></div>
        </aside>
      </div>
    </div>
  );
}
