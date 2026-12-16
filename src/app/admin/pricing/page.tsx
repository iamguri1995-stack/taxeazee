import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { ActionButton } from "@/components/app/widgets";
import { deleteRow, saveCoupon, savePackage } from "@/lib/actions/admin";
import { inr } from "@/lib/pricing";
import { fmtDate } from "@/lib/utils";
type Pkg = { id: string; name: string; slug: string; tier: string | null; description: string | null; price: number; gst_rate: number; billing_period: string | null; features: string[]; sort_order: number; is_active: boolean };
function PackageForm({ p }: { p?: Pkg }) {
  return <ActionForm action={savePackage.bind(null, p?.id ?? null)} className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Name" name="name" defaultValue={p?.name} required /><Field label="Slug" name="slug" defaultValue={p?.slug} /><Field label="Tier" name="tier" defaultValue={p?.tier} /><Field label="Price (₹)" name="price" type="number" step="0.01" defaultValue={p?.price} required /><Field label="GST %" name="gst_rate" type="number" defaultValue={p?.gst_rate ?? 18} /><Field label="Billing period" name="billing_period" defaultValue={p?.billing_period ?? "per year"} /><Field label="Description" name="description" defaultValue={p?.description} /><Field label="Sort order" name="sort_order" type="number" defaultValue={p?.sort_order ?? 0} /><Field label="Included services & limits (one per line)" name="features" textarea rows={5} defaultValue={p?.features.join("\n")} /><Check label="Active" name="is_active" defaultChecked={p ? p.is_active : true} /></ActionForm>;
}
export default async function Pricing() {
  await requireStaff("pricing.manage");
  const sb = await createSupabaseServer();
  const [{ data: pkgs }, { data: coupons }] = await Promise.all([sb.from("packages").select("*").order("sort_order"), sb.from("coupons").select("*").order("created_at", { ascending: false })]);
  return (
    <>
      <PageTitle title="Packages & coupons" sub="Service prices are edited on each service. All changes are audit-logged." />
      <h2 className="mb-3 text-xl font-bold">Packages</h2>
      <div className="mb-10 grid gap-4 lg:grid-cols-2">
        {(pkgs as Pkg[] | null)?.map((p) => <details key={p.id} className="card p-4"><summary className="flex cursor-pointer items-center justify-between"><span className="font-semibold">{p.name} · {inr(Number(p.price))}</span><StatusBadge status={p.is_active ? "approved" : "closed"} label={p.is_active ? "Active" : "Inactive"} /></summary><PackageForm p={p} /><div className="mt-2"><ActionButton className="btn-ghost btn-sm text-red-600" confirmText="Delete package?" action={deleteRow.bind(null, "packages", p.id)}>Delete</ActionButton></div></details>)}
        <details className="card p-4"><summary className="cursor-pointer font-semibold text-brand-700">+ New package</summary><PackageForm /></details>
      </div>
      <h2 className="mb-3 text-xl font-bold">Coupon codes</h2>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="card overflow-x-auto"><table className="table min-w-[640px]"><thead><tr><th>Code</th><th>Discount</th><th>Validity</th><th>Usage</th><th>Status</th><th /></tr></thead>
          <tbody>{!(coupons ?? []).length && <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-500">No coupons yet. Create one with the form on the right, e.g. WELCOME10.</td></tr>}{(coupons ?? []).map((c) => <tr key={c.id}><td className="font-mono font-semibold">{c.code}<p className="font-sans text-xs text-slate-500">{c.description}</p></td><td>{c.discount_type === "percent" ? `${c.value}%` : inr(Number(c.value))}{c.max_discount && <p className="text-xs text-slate-500">max {inr(Number(c.max_discount))}</p>}</td><td className="text-xs">{fmtDate(c.valid_from)} – {fmtDate(c.valid_to)}</td><td>{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</td><td><StatusBadge status={c.is_active ? "approved" : "closed"} label={c.is_active ? "Active" : "Inactive"} /></td><td><ActionButton className="btn-ghost btn-sm text-red-600" confirmText="Delete coupon?" action={deleteRow.bind(null, "coupons", c.id)}>Delete</ActionButton></td></tr>)}</tbody></table></div>
        <section className="card h-fit p-5"><h3 className="mb-4 font-semibold">Create coupon</h3>
          <ActionForm action={saveCoupon.bind(null, null)}><Field label="Code" name="code" required /><Field label="Description" name="description" /><div><label className="label" htmlFor="dt">Type</label><select id="dt" name="discount_type" className="input"><option value="percent">Percent</option><option value="flat">Flat ₹</option></select></div><Field label="Value" name="value" type="number" step="0.01" required /><Field label="Max discount (₹)" name="max_discount" type="number" /><Field label="Minimum order (₹)" name="min_order" type="number" /><Field label="Valid from" name="valid_from" type="date" /><Field label="Valid to" name="valid_to" type="date" /><Field label="Usage limit" name="usage_limit" type="number" /><Check label="Active" name="is_active" defaultChecked /></ActionForm>
          <p className="mt-3 text-xs text-slate-500">Discounts apply to professional fees only, never to government fees.</p></section>
      </div>
    </>
  );
}
