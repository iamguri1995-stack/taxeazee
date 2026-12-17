import "server-only";
import { GST_RATES } from "@/lib/gst";
import { cache } from "react";
import { CATEGORIES, PACKAGES, SERVICES } from "@/data/catalog";
import { serviceDetail } from "./catalog-content";
import { createSupabasePublic } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/config";
import { BUNDLED_RULE_SETS } from "./tax/rules";
import { taxRuleSetSchema, type TaxRuleSet } from "./tax/types";
import type { BlogPost, Category, Package, Service, Settings } from "./types";

/* Fallback (read-only preview) used ONLY when the database is not configured. */
const fbCategories: Category[] = CATEGORIES.map((c, i) => ({ id: c.slug, slug: c.slug, name: c.name, description: c.description, icon: c.icon, sort_order: i, is_active: true }));
const fbServices: Service[] = SERVICES.map((s, i) => {
  const d = serviceDetail(s);
  return {
    id: s.slug, category_id: s.category, slug: s.slug, name: s.name, short_description: s.short, intro: d.intro, who_needs: d.who, benefits: d.benefits,
    documents_required: d.documents, eligibility: d.eligibility, process_steps: d.process, faqs: d.faqs, inclusions: d.inclusions, exclusions: d.exclusions,
    turnaround: s.turnaround, pricing_type: s.pricingType, professional_fee: s.fee, special_price: null, government_fee: s.govFee ?? 0,
    government_fee_note: s.govFeeNote ?? null, gst_rate: 18, additional_charges: [], booking_questions: d.questions, allow_partial_payment: false,
    min_advance_percent: 50, whatsapp_message: d.whatsapp, image_url: null, seo_title: d.seoTitle, seo_description: d.seoDescription,
    is_popular: !!s.popular, is_active: true, sort_order: i, category: fbCategories.find((c) => c.slug === s.category),
  };
});
export const DEFAULT_SETTINGS: Settings = {
  business: { ...{ name: "TaxEazee", tagline: "Tax, GST & Business Compliance – Across India", city: "Jammu", state: "Jammu & Kashmir", address: "Jammu, Jammu & Kashmir 180001", phone: "+91 84928 91894", email: "taxeazeeindia@gmail.com", whatsapp: "918492891894", gstin: "", hours: "Mon–Sat, 10:00 AM – 6:30 PM", qualifications: "", maps_url: "https://maps.app.goo.gl/xkRhcBaqykVXCmeL9", languages: "English, Hindi, Dogri, Urdu, Punjabi" }, name: process.env.NEXT_PUBLIC_BUSINESS_NAME || "TaxEazee", whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "918492891894" },
  homepage: { headline: "Your Taxes. Your Business. Your Compliance. Simplified.", subheadline: "Affordable, reliable and hassle-free tax filing, GST, TDS, payroll and company compliance – handled by professionals, for clients across India.", banner: "" },
  about: { body: "" }, terms: { body: "" }, privacy: { body: "" },
  documents: { max_upload_mb: Number(process.env.MAX_UPLOAD_MB || 10), retention_years: 8 },
  invoice: { prefix: "INV", sac: "998231", place_of_supply_state_code: "01", gst_registered: "no" },
  payment: { upi_id: "", bank_details: "", instructions: "" },
};

export const getSettings = cache(async (): Promise<Settings> => {
  if (!isSupabaseConfigured()) return DEFAULT_SETTINGS;
  const { data } = await createSupabasePublic().from("site_settings").select("key,value");
  const s = structuredClone(DEFAULT_SETTINGS) as unknown as Record<string, Record<string, unknown>>;
  for (const row of data ?? []) s[row.key] = { ...(s[row.key] ?? {}), ...(row.value as object) };
  const out = s as unknown as Settings;
  if ((!out.business.name || out.business.name.startsWith("[")) && process.env.NEXT_PUBLIC_BUSINESS_NAME) out.business.name = process.env.NEXT_PUBLIC_BUSINESS_NAME;
  if (!out.business.whatsapp) out.business.whatsapp = DEFAULT_SETTINGS.business.whatsapp;
  return out;
});

/** If the firm is not registered under GST, no GST may be charged on its fees. */
export const isGstRegistered = cache(async (): Promise<boolean> => (await getSettings()).invoice.gst_registered !== "no");

export const getCategories = cache(async (): Promise<Category[]> => {
  if (!isSupabaseConfigured()) return fbCategories;
  const { data, error } = await createSupabasePublic().from("service_categories").select("id,slug,name,description,icon,sort_order,is_active").eq("is_active", true).order("sort_order");
  if (error) throw error;
  return data as Category[];
});

export const getServices = cache(async (): Promise<Service[]> => {
  if (!isSupabaseConfigured()) return fbServices;
  const { data, error } = await createSupabasePublic().from("services").select("*, category:service_categories(id,slug,name,description,icon,sort_order,is_active)").eq("is_active", true).order("sort_order");
  if (error) throw error;
  const gst = await isGstRegistered();
  return (gst ? data : data.map((x) => ({ ...x, gst_rate: 0 }))) as Service[];
});

export const getService = cache(async (slug: string): Promise<Service | null> => (await getServices()).find((s) => s.slug === slug) ?? null);

export const getPackages = cache(async (): Promise<Package[]> => {
  if (!isSupabaseConfigured()) return PACKAGES.map((p, i) => ({ id: p.slug, slug: p.slug, name: p.name, tier: p.tier, description: p.description, price: p.price, gst_rate: 18, billing_period: p.period, features: p.features, is_active: true, sort_order: i }));
  const { data } = await createSupabasePublic().from("packages").select("*").eq("is_active", true).order("sort_order");
  const gst = await isGstRegistered();
  return (data ?? []).map((x) => (gst ? x : { ...x, gst_rate: 0 })) as Package[];
});

export const getTaxRuleSets = cache(async (): Promise<TaxRuleSet[]> => {
  if (!isSupabaseConfigured()) return BUNDLED_RULE_SETS;
  const { data } = await createSupabasePublic().from("tax_rule_sets").select("fy,rules,verified").eq("is_active", true);
  const parsed = (data ?? []).flatMap((r) => { const p = taxRuleSetSchema.safeParse({ ...(r.rules as object), verified: r.verified }); return p.success ? [p.data] : []; });
  const list = parsed.length ? parsed : BUNDLED_RULE_SETS;
  return list.sort((a, b) => b.fy.localeCompare(a.fy));
});

export const getGstRates = cache(async (): Promise<number[]> => {
  if (!isSupabaseConfigured()) return [...GST_RATES];
  const { data } = await createSupabasePublic().from("gst_rates").select("rate").eq("is_active", true).order("sort_order");
  return (data ?? []).map((r) => Number(r.rate));
});

export const getPublishedPosts = cache(async (): Promise<BlogPost[]> => {
  if (!isSupabaseConfigured()) return [];
  const { data } = await createSupabasePublic().from("blog_posts").select("*").in("status", ["published", "scheduled"]).lte("published_at", new Date().toISOString()).order("published_at", { ascending: false });
  return (data ?? []) as BlogPost[];
});

export const getFaqs = cache(async (): Promise<{ q: string; a: string; category: string }[]> => {
  if (!isSupabaseConfigured()) return [];
  const { data } = await createSupabasePublic().from("faqs").select("question,answer,category").eq("is_published", true).order("sort_order");
  return (data ?? []).map((f) => ({ q: f.question, a: f.answer, category: f.category }));
});

export const getTestimonials = cache(async () => {
  if (!isSupabaseConfigured()) return [];
  const { data } = await createSupabasePublic().from("testimonials").select("id,name,location,content,rating").eq("is_published", true).order("created_at", { ascending: false }).limit(6);
  return data ?? [];
});

export const getComplianceDates = cache(async () => {
  if (!isSupabaseConfigured()) return [] as { id: string; title: string; due_date: string; category: string; description: string | null }[];
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await createSupabasePublic().from("compliance_dates").select("*").gte("due_date", today).order("due_date").limit(50);
  return data ?? [];
});
