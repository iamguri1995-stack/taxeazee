import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { ActionButton } from "@/components/app/widgets";
import { deleteService, saveService } from "@/lib/actions/admin";
import type { Faq } from "@/lib/types";
const L = (v: unknown) => (Array.isArray(v) ? (v as string[]).join("\n") : "");
export default async function EditService({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; await requireStaff("services.manage");
  const sb = await createSupabaseServer();
  const { data: cats } = await sb.from("service_categories").select("id, name").order("sort_order");
  const isNew = id === "new";
  const { data: s } = isNew ? { data: null } : await sb.from("services").select("*").eq("id", id).maybeSingle();
  if (!isNew && !s) notFound();
  const v = (s ?? {}) as Record<string, unknown>;
  return (
    <>
      <PageTitle title={isNew ? "Add service" : `Edit: ${v.name}`} actions={!isNew && <div className="flex gap-2"><Link href={`/services/${v.slug}`} target="_blank" className="btn-outline btn-sm">View on site</Link><ActionButton className="btn-ghost btn-sm text-red-600" confirmText="Delete this service? If it has orders it will be deactivated instead." action={deleteService.bind(null, id)}>Delete</ActionButton></div>} />
      <ActionForm action={saveService.bind(null, isNew ? null : id)} className="grid gap-6 lg:grid-cols-2" submit="Save service">
        <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-2"><h2 className="col-span-full font-semibold">Basics</h2>
          <Field label="Service name" name="name" defaultValue={v.name as string} required />
          <Field label="URL slug" name="slug" defaultValue={v.slug as string} help="Leave blank to generate from the name" />
          <div><label className="label" htmlFor="cat">Category</label><select id="cat" name="category_id" defaultValue={(v.category_id as string) ?? ""} className="input" required>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <Field label="Sort order" name="sort_order" type="number" defaultValue={(v.sort_order as number) ?? 0} />
          <Field label="Short description (cards, listings)" name="short_description" textarea rows={2} defaultValue={v.short_description as string} />
          <Field label="Introduction (service page)" name="intro" textarea rows={3} defaultValue={v.intro as string} />
          <Field label="Image URL (optional)" name="image_url" defaultValue={v.image_url as string} />
          <Field label="WhatsApp pre-filled message" name="whatsapp_message" defaultValue={v.whatsapp_message as string} />
          <div className="col-span-full flex gap-6"><Check label="Active (visible on site)" name="is_active" defaultChecked={isNew || Boolean(v.is_active)} /><Check label="Show as popular" name="is_popular" defaultChecked={Boolean(v.is_popular)} /></div>
        </section>
        <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-2"><h2 className="col-span-full font-semibold">Pricing</h2>
          <div><label className="label" htmlFor="pt">Pricing type</label><select id="pt" name="pricing_type" defaultValue={(v.pricing_type as string) ?? "fixed"} className="input"><option value="fixed">Fixed price</option><option value="starting">Starting price</option><option value="quote">Custom quotation</option></select></div>
          <Field label="Professional fee (₹)" name="professional_fee" type="number" step="0.01" min={0} defaultValue={(v.professional_fee as number) ?? 0} />
          <Field label="Special price (₹, optional)" name="special_price" type="number" step="0.01" min={0} defaultValue={v.special_price as number} help="Must be a genuine reduction from the regular fee" />
          <Field label="GST rate on professional fee (%)" name="gst_rate" type="number" step="0.01" defaultValue={(v.gst_rate as number) ?? 18} />
          <Field label="Government fee (₹)" name="government_fee" type="number" step="0.01" min={0} defaultValue={(v.government_fee as number) ?? 0} />
          <Field label="Government fee note" name="government_fee_note" defaultValue={v.government_fee_note as string} help="e.g. Varies by state and authorised capital" />
          <Field label="Additional charges (JSON)" name="additional_charges" textarea mono rows={3} defaultValue={JSON.stringify(v.additional_charges ?? [], null, 1)} help='e.g. [{"label":"Additional 50 invoices","amount":500,"optional":true}]' />
          <div className="flex flex-col gap-2"><Check label="Allow partial / advance payment" name="allow_partial_payment" defaultChecked={Boolean(v.allow_partial_payment)} /><Field label="Minimum advance (%)" name="min_advance_percent" type="number" min={1} max={100} defaultValue={(v.min_advance_percent as number) ?? 50} /></div>
          <Field label="Expected turnaround" name="turnaround" defaultValue={v.turnaround as string} />
        </section>
        <section className="card grid gap-4 p-5 lg:col-span-2"><h2 className="font-semibold">Service page content <span className="font-normal text-slate-500">(one item per line)</span></h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Who needs this service?" name="who_needs" textarea defaultValue={L(v.who_needs)} />
            <Field label="Benefits" name="benefits" textarea defaultValue={L(v.benefits)} />
            <Field label="Documents required (also used as checklist)" name="documents_required" textarea defaultValue={L(v.documents_required)} />
            <Field label="Eligibility" name="eligibility" textarea defaultValue={L(v.eligibility)} />
            <Field label="Step-by-step process" name="process_steps" textarea defaultValue={L(v.process_steps)} />
            <Field label="What’s included" name="inclusions" textarea defaultValue={L(v.inclusions)} />
            <Field label="What’s excluded" name="exclusions" textarea defaultValue={L(v.exclusions)} />
            <Field label="FAQs (Question | Answer, one per line)" name="faqs" textarea rows={5} defaultValue={((v.faqs as Faq[]) ?? []).map((f) => `${f.q} | ${f.a}`).join("\n")} />
          </div>
          <Field label="Booking questions (JSON)" name="booking_questions" textarea mono rows={5} defaultValue={JSON.stringify(v.booking_questions ?? [], null, 1)} help='[{"key":"pan_type","label":"…","type":"text|select|number|textarea","options":["A","B"],"required":true}]' />
        </section>
        <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-2"><h2 className="col-span-full font-semibold">SEO</h2>
          <Field label="Meta title" name="seo_title" defaultValue={v.seo_title as string} maxLength={70} /><Field label="Meta description" name="seo_description" defaultValue={v.seo_description as string} maxLength={160} />
        </section>
      </ActionForm>
    </>
  );
}
