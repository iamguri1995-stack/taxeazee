import { can, requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { ActionButton } from "@/components/app/widgets";
import { deleteRow, saveComplianceDate, saveFaq, saveSetting, saveStage, saveTemplate, setTestimonialPublished } from "@/lib/actions/admin";
import { fmtDate } from "@/lib/utils";

export default async function Content() {
  const u = await requireStaff("content.manage");
  const sb = await createSupabaseServer();
  const [s, { data: faqs }, { data: tests }, { data: dates }, { data: tpls }, { data: stages }] = await Promise.all([
    getSettings(), sb.from("faqs").select("*").order("sort_order"), sb.from("testimonials").select("*").order("created_at", { ascending: false }),
    sb.from("compliance_dates").select("*").order("due_date"), sb.from("notification_templates").select("*").order("key"), sb.from("workflow_stages").select("*").order("sort_order"),
  ]);
  const b = s.business;
  const Section = ({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) => <details open={open} className="card p-5"><summary className="cursor-pointer text-lg font-semibold">{title}</summary><div className="mt-4">{children}</div></details>;
  return (
    <>
      <PageTitle title="Website content" sub="Everything here updates the live website without a developer. Publish only genuine information – never invent qualifications, reviews or customer counts." />
      <div className="space-y-4">
        <Section title="Business & contact details" open>
          <ActionForm action={saveSetting.bind(null, "business")} className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" name="name" defaultValue={b.name} required /><Field label="Tagline" name="tagline" defaultValue={b.tagline} />
            <Field label="Phone" name="phone" defaultValue={b.phone} /><Field label="Email" name="email" type="email" defaultValue={b.email} />
            <Field label="WhatsApp number (with country code, e.g. 9190XXXXXXXX)" name="whatsapp" defaultValue={b.whatsapp} /><Field label="Firm GSTIN (shown on invoices)" name="gstin" defaultValue={b.gstin} />
            <Field label="City" name="city" defaultValue={b.city} /><Field label="State" name="state" defaultValue={b.state} />
            <Field label="Full address" name="address" defaultValue={b.address} /><Field label="Business hours" name="hours" defaultValue={b.hours} />
            <Field label="Google Maps link (optional)" name="maps_url" type="url" defaultValue={b.maps_url} /><Field label="Languages spoken with clients" name="languages" defaultValue={b.languages} />
            <Field label="Genuine qualifications / registrations (e.g. membership no.)" name="qualifications" textarea rows={2} defaultValue={b.qualifications} />
          </ActionForm>
        </Section>
        <Section title="Homepage banner">
          <ActionForm action={saveSetting.bind(null, "homepage")} className="grid gap-4"><Field label="Headline" name="headline" defaultValue={s.homepage.headline} /><Field label="Supporting headline" name="subheadline" textarea rows={2} defaultValue={s.homepage.subheadline} /><Field label="Banner image URL (optional)" name="banner" defaultValue={s.homepage.banner} /></ActionForm>
        </Section>
        {(["about", "terms", "privacy"] as const).map((k) => (
          <Section key={k} title={{ about: "About Us", terms: "Terms & Conditions", privacy: "Privacy Policy" }[k]}>
            <ActionForm action={saveSetting.bind(null, k)}><Field label="Content (Markdown: ## headings, - lists, **bold**, [link](/url))" name="body" textarea rows={14} defaultValue={s[k].body} /></ActionForm>
          </Section>
        ))}
        <Section title="Invoice & document settings">
          <ActionForm action={saveSetting.bind(null, "invoice")} className="grid gap-4 sm:grid-cols-3"><div className="col-span-full"><label className="label" htmlFor="fld-gst_registered">Is the firm registered under GST?</label><select id="fld-gst_registered" name="gst_registered" defaultValue={s.invoice.gst_registered ?? "yes"} className="input max-w-md"><option value="yes">Yes – charge GST on professional fees</option><option value="no">No – do not charge GST (bill of supply)</option></select><p className="mt-1 text-xs text-slate-500">When set to No, GST is removed from all prices, quotes and new orders on the website.</p></div><Field label="Invoice prefix" name="prefix" defaultValue={s.invoice.prefix} /><Field label="SAC code" name="sac" defaultValue={s.invoice.sac} /><Field label="Firm’s GST state code" name="place_of_supply_state_code" defaultValue={s.invoice.place_of_supply_state_code} help="01 = Jammu & Kashmir" /></ActionForm>
          <div className="mt-6 rounded-xl border border-slate-200 p-4"><h3 className="mb-1 font-semibold">Offline payment details (UPI / bank transfer)</h3><p className="mb-3 text-sm text-slate-500">Shown to customers on their order page, so they can pay directly. Record the payment from the order once you receive it.</p><ActionForm action={saveSetting.bind(null, "payment")} className="grid gap-4 sm:grid-cols-2"><Field label="UPI ID" name="upi_id" defaultValue={s.payment?.upi_id} placeholder="yourname@okbank" /><Field label="Extra instructions (optional)" name="instructions" defaultValue={s.payment?.instructions} placeholder="Share the UTR / reference number in messages after paying" /><div className="col-span-full"><label className="label" htmlFor="fld-bank_details">Bank account details (optional)</label><textarea id="fld-bank_details" name="bank_details" rows={4} defaultValue={s.payment?.bank_details ?? ""} className="input" placeholder={"Account name\nAccount number\nIFSC\nBank & branch"} /></div></ActionForm></div>
          <div className="mt-6"><ActionForm action={saveSetting.bind(null, "documents")} className="grid gap-4 sm:grid-cols-2"><Field label="Max upload size (MB) – shown to users; hard limit set by MAX_UPLOAD_MB env & bucket" name="max_upload_mb" type="number" defaultValue={s.documents.max_upload_mb} /><Field label="Document retention (years)" name="retention_years" type="number" defaultValue={s.documents.retention_years} /></ActionForm></div>
        </Section>
        <Section title={`FAQs (${faqs?.length ?? 0})`}>
          <div className="space-y-3">{faqs?.map((f) => <details key={f.id} className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-medium">{f.question}</summary><ActionForm action={saveFaq.bind(null, f.id)} className="mt-3 space-y-3" submitClass="btn-primary btn-sm"><Field label="Question" name="question" defaultValue={f.question} /><Field label="Answer" name="answer" textarea defaultValue={f.answer} /><Field label="Category" name="category" defaultValue={f.category} /><Field label="Sort order" name="sort_order" type="number" defaultValue={f.sort_order} /><Check label="Published" name="is_published" defaultChecked={f.is_published} /></ActionForm><ActionButton className="btn-ghost btn-sm mt-2 text-red-600" action={deleteRow.bind(null, "faqs", f.id)}>Delete</ActionButton></details>)}</div>
          <h3 className="mb-2 mt-5 font-semibold">Add FAQ</h3><ActionForm action={saveFaq.bind(null, null)} className="space-y-3"><Field label="Question" name="question" required /><Field label="Answer" name="answer" textarea required /><Field label="Category" name="category" defaultValue="general" /><Check label="Published" name="is_published" defaultChecked /></ActionForm>
        </Section>
        <Section title={`Testimonials & customer feedback (${tests?.length ?? 0})`}>
          <p className="mb-3 text-sm text-slate-600">Only genuine feedback submitted by customers is listed. Publish only with the customer’s permission.</p>
          <ul className="divide-y divide-slate-100">{tests?.map((t) => <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 py-3"><div><p className="text-sm">“{t.content}”</p><p className="text-xs text-slate-500">{t.name} · {t.rating}★ · {fmtDate(t.created_at)}</p></div><div className="flex items-center gap-2"><StatusBadge status={t.is_published ? "published" : "draft"} /><ActionButton action={setTestimonialPublished.bind(null, t.id, !t.is_published)}>{t.is_published ? "Unpublish" : "Publish"}</ActionButton><ActionButton className="btn-ghost btn-sm text-red-600" action={deleteRow.bind(null, "testimonials", t.id)}>Delete</ActionButton></div></li>)}</ul>
          {!tests?.length && <p className="text-sm text-slate-500">No feedback yet. Customers can submit feedback after an order is completed.</p>}
        </Section>
        <Section title="Compliance calendar dates">
          <ul className="mb-4 divide-y divide-slate-100">{dates?.map((d) => <li key={d.id} className="flex justify-between py-2 text-sm"><span>{fmtDate(d.due_date)} – {d.title} <span className="text-slate-500">({d.category})</span></span><ActionButton className="btn-ghost btn-sm text-red-600" action={deleteRow.bind(null, "compliance_dates", d.id)}>Delete</ActionButton></li>)}</ul>
          <ActionForm action={saveComplianceDate} className="grid gap-3 sm:grid-cols-4" submit="Add date"><Field label="Title" name="title" required /><Field label="Due date" name="due_date" type="date" required /><Field label="Category" name="category" required /><Field label="Description" name="description" /></ActionForm>
        </Section>
        {can(u, "settings.manage") && <>
          <Section title="Workflow stages">
            <div className="grid gap-3 md:grid-cols-2">{stages?.map((st) => <ActionForm key={st.code} action={saveStage.bind(null, st.code)} className="space-y-2 rounded-xl border border-slate-200 p-3" submitClass="btn-outline btn-sm"><p className="font-mono text-xs text-slate-500">{st.code}</p><Field label="Label" name="label" defaultValue={st.label} /><Field label="Customer message" name="customer_message" defaultValue={st.customer_message} /><Field label="Order" name="sort_order" type="number" defaultValue={st.sort_order} /></ActionForm>)}</div>
          </Section>
          <Section title="Email & WhatsApp templates">
            <p className="mb-3 text-sm text-slate-600">Placeholders: {"{{name}} {{order}} {{service}} {{amount}} {{status}} {{message}} {{invoice}} {{documents}} {{ack}} {{business}}"}. WhatsApp business-initiated messages may require Meta-approved templates.</p>
            <div className="grid gap-3 md:grid-cols-2">{tpls?.map((t) => <ActionForm key={t.key} action={saveTemplate.bind(null, t.key)} className="space-y-2 rounded-xl border border-slate-200 p-3" submitClass="btn-outline btn-sm"><p className="text-sm font-semibold">{t.key} <span className="font-normal text-slate-500">({t.channel})</span></p>{t.channel === "email" && <Field label="Subject" name="subject" defaultValue={t.subject} />}<Field label="Body" name="body" textarea rows={3} defaultValue={t.body} /><Check label="Active" name="is_active" defaultChecked={t.is_active} /></ActionForm>)}</div>
          </Section>
        </>}
      </div>
    </>
  );
}
