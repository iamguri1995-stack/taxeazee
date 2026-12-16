import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedPosts } from "@/lib/data";
import { Breadcrumbs, Empty, PageHero } from "@/components/ui/misc";
import { fmtDate } from "@/lib/utils";
import { BLOG_CATEGORIES } from "@/lib/constants";
export const revalidate = 300;
export const metadata: Metadata = { title: "Knowledge Centre – Tax, GST & Compliance Guides", description: "Guides and updates on income tax, ITR filing, GST, TDS, EPF/ESIC, company registration and ROC compliance.", alternates: { canonical: "/blog" } };
export default async function Blog({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const posts = (await getPublishedPosts()).filter((p) => !c || p.category === c);
  return (
    <>
      <PageHero title="Knowledge Centre" sub="Plain-language guides on tax and compliance. Informational only – always check the financial year each article applies to."><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Knowledge Centre", href: "/blog" }]} /></PageHero>
      <div className="container-x py-10">
        <nav className="mb-8 flex flex-wrap gap-2" aria-label="Categories">
          <Link href="/blog" className={`badge border px-3 py-1.5 text-sm ${!c ? "border-brand-600 bg-brand-700 text-white" : "border-slate-200"}`}>All</Link>
          {BLOG_CATEGORIES.map((x) => <Link key={x} href={`/blog?c=${encodeURIComponent(x)}`} className={`badge border px-3 py-1.5 text-sm ${c === x ? "border-brand-600 bg-brand-700 text-white" : "border-slate-200"}`}>{x}</Link>)}
        </nav>
        {posts.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Link key={p.id} href={`/blog/${p.slug}`} className="card group overflow-hidden hover:shadow-lift">
                {p.featured_image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.featured_image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />}
                <div className="p-5"><p className="text-xs text-slate-500">{p.category} · {fmtDate(p.published_at)}{p.applicable_fy && ` · FY ${p.applicable_fy}`}</p><h2 className="mt-2 text-lg font-semibold group-hover:text-brand-700">{p.title}</h2>{p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-slate-600">{p.excerpt}</p>}</div>
              </Link>
            ))}
          </div>
        ) : <Empty title="No articles yet" sub="Articles published from the admin panel will appear here." />}
      </div>
    </>
  );
}
