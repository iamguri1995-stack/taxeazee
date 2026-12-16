import { renderMarkdown } from "@/lib/markdown";
import { Breadcrumbs, PageHero } from "@/components/ui/misc";
export function LegalPage({ title, href, body, fallback }: { title: string; href: string; body: string; fallback: string }) {
  const { html } = renderMarkdown(body || fallback);
  return (
    <>
      <PageHero title={title}><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: title, href }]} /></PageHero>
      <article className="container-x prose-lite max-w-3xl py-12 text-slate-700" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
