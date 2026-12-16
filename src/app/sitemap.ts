import type { MetadataRoute } from "next";
import { getPublishedPosts, getServices } from "@/lib/data";
import { siteUrl } from "@/lib/utils";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [services, posts] = await Promise.all([getServices(), getPublishedPosts()]);
  const statics = ["", "/services", "/pricing", "/calculators/income-tax", "/calculators/gst", "/compliance-calendar", "/blog", "/about", "/contact", "/faq", "/privacy", "/terms", "/refund-policy"];
  return [
    ...statics.map((p) => ({ url: base + p, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...services.map((s) => ({ url: `${base}/services/${s.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updated_at, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
