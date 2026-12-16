import type { BookingQuestion } from "./catalog-content";
export type { BookingQuestion };
export interface Faq { q: string; a: string }
export interface Category {
  id: string; slug: string; name: string; description: string | null; icon: string | null; sort_order: number; is_active: boolean;
}
export interface Service {
  id: string; category_id: string; slug: string; name: string; short_description: string; intro: string | null;
  who_needs: string[] | null; benefits: string[] | null; documents_required: string[] | null; eligibility: string[] | null;
  process_steps: string[] | null; faqs: Faq[] | null; inclusions: string[] | null; exclusions: string[] | null;
  turnaround: string | null; pricing_type: "fixed" | "starting" | "quote"; professional_fee: number; special_price: number | null;
  government_fee: number; government_fee_note: string | null; gst_rate: number; additional_charges: { label: string; amount: number; optional?: boolean }[];
  booking_questions: BookingQuestion[]; allow_partial_payment: boolean; min_advance_percent: number;
  whatsapp_message: string | null; image_url: string | null; seo_title: string | null; seo_description: string | null;
  is_popular: boolean; is_active: boolean; sort_order: number;
  category?: Category;
}
export interface Package { id: string; slug: string; name: string; tier: string | null; description: string | null; price: number; gst_rate: number; billing_period: string | null; features: string[]; is_active: boolean; sort_order: number }
export interface BlogPost { id: string; slug: string; title: string; excerpt: string | null; content: string; category: string; featured_image: string | null; author: string | null; applicable_fy: string | null; seo_title: string | null; seo_description: string | null; status: string; published_at: string | null; updated_at: string }
export interface Settings {
  business: { name: string; tagline: string; city: string; state: string; address: string; phone: string; email: string; whatsapp: string; gstin: string; hours: string; qualifications: string; maps_url?: string; languages?: string };
  homepage: { headline: string; subheadline: string; banner: string };
  about: { body: string }; terms: { body: string }; privacy: { body: string };
  documents: { max_upload_mb: number; retention_years: number };
  invoice: { prefix: string; sac: string; place_of_supply_state_code: string; gst_registered: string };
  payment: { upi_id: string; bank_details: string; instructions: string };
}
export const ROLE_LABELS: Record<string, string> = {
  customer: "Customer", super_admin: "Super Admin", admin: "Admin", manager: "Manager", tax_executive: "Tax Executive",
  gst_executive: "GST Executive", accounts_executive: "Accounts Executive", support: "Support Staff",
};
