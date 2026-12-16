import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionButton } from "@/components/app/widgets";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { saveCategory, toggleService } from "@/lib/actions/admin";
import { inr } from "@/lib/pricing";
export default async function Services({ searchParams }: { searchParams: Promise<{ cat?: string; q?: string }> }) {
  const sp = await searchParams; await requireStaff("services.manage");
  const sb = await createSupabaseServer();
  const [{ data: cats }, { data: svcs }] = await Promise.all([sb.from("service_categories").select("*").order("sort_order"), sb.from("services").select("id, slug, name, category_id, pricing_type, professional_fee, special_price, government_fee, is_active, is_popular").order("sort_order")]);
  const list = (svcs ?? []).filter((s) => (!sp.cat || s.category_id === sp.cat) && (!sp.q || s.name.toLowerCase().includes(sp.q.toLowerCase())));
  return (
    <>
      <PageTitle title="Services" sub="Add, edit, price, deactivate or delete services. Changes appear on the website immediately; price changes are recorded in the audit log." actions={<Link href="/admin/services/new" className="btn-primary">Add service</Link>} />
      <form className="card mb-4 flex flex-wrap gap-2 p-3"><input name="q" defaultValue={sp.q} placeholder="Search" className="input max-w-xs" aria-label="Search" /><select name="cat" defaultValue={sp.cat ?? ""} className="input max-w-xs" aria-label="Category"><option value="">All categories</option>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="btn-primary">Filter</button></form>
      <div className="card mb-8 overflow-x-auto"><table className="table min-w-[760px]"><thead><tr><th>Service</th><th>Category</th><th>Pricing</th><th>Fee</th><th>Govt fee</th><th>Status</th><th /></tr></thead>
        <tbody>{list.map((s) => <tr key={s.id}><td><Link href={`/admin/services/${s.id}`} className="font-medium text-brand-700">{s.name}</Link>{s.is_popular && <span className="badge ml-2 bg-accent-50 text-accent-700">Popular</span>}<p className="text-xs text-slate-500">/{s.slug}</p></td><td className="text-sm">{cats?.find((c) => c.id === s.category_id)?.name}</td><td className="text-sm capitalize">{s.pricing_type}</td><td>{s.pricing_type === "quote" ? "—" : <>{inr(Number(s.special_price ?? s.professional_fee))}{s.special_price != null && <s className="ml-1 text-xs text-slate-400">{inr(Number(s.professional_fee))}</s>}</>}</td><td>{inr(Number(s.government_fee))}</td><td><StatusBadge status={s.is_active ? "approved" : "closed"} label={s.is_active ? "Active" : "Inactive"} /></td><td className="whitespace-nowrap"><Link href={`/admin/services/${s.id}`} className="btn-outline btn-sm">Edit</Link><ActionButton className="btn-ghost btn-sm" action={toggleService.bind(null, s.id, !s.is_active)}>{s.is_active ? "Deactivate" : "Activate"}</ActionButton></td></tr>)}</tbody></table></div>
      <h2 className="mb-3 text-xl font-bold">Categories</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cats?.map((c) => <details key={c.id} className="card p-4"><summary className="cursor-pointer font-semibold">{c.name} {!c.is_active && <span className="text-xs text-slate-500">(inactive)</span>}</summary><ActionForm action={saveCategory.bind(null, c.id)} className="mt-3 space-y-3"><Field label="Name" name="name" defaultValue={c.name} required /><Field label="Slug" name="slug" defaultValue={c.slug} /><Field label="Description" name="description" defaultValue={c.description} /><Field label="Icon (FileText, Receipt, Landmark, Users, Building2, ClipboardCheck, Briefcase)" name="icon" defaultValue={c.icon} /><Field label="Sort order" name="sort_order" type="number" defaultValue={c.sort_order} /><Check label="Active" name="is_active" defaultChecked={c.is_active} /></ActionForm></details>)}
        <details className="card p-4"><summary className="cursor-pointer font-semibold text-brand-700">+ New category</summary><ActionForm action={saveCategory.bind(null, null)} className="mt-3 space-y-3"><Field label="Name" name="name" required /><Field label="Description" name="description" /><Field label="Icon" name="icon" defaultValue="Briefcase" /><Field label="Sort order" name="sort_order" type="number" defaultValue={99} /><Check label="Active" name="is_active" defaultChecked /></ActionForm></details>
      </div>
    </>
  );
}
