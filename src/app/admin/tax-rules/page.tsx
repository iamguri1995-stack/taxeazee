import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { saveGstRate, saveTaxRules } from "@/lib/actions/admin";
import { BUNDLED_RULE_SETS } from "@/lib/tax/rules";
import { fmtDateTime } from "@/lib/utils";
export default async function TaxRules() {
  await requireStaff("tax_rules.manage");
  const sb = await createSupabaseServer();
  const [{ data: sets }, { data: rates }] = await Promise.all([sb.from("tax_rule_sets").select("*").order("fy", { ascending: false }), sb.from("gst_rates").select("*").order("sort_order")]);
  const template = JSON.stringify({ ...BUNDLED_RULE_SETS[0], fy: "2027-28", ay: "2028-29", verified: false }, null, 2);
  return (
    <>
      <PageTitle title="Tax rules & GST rates" sub="Income-tax rules are versioned per financial year. Each save is validated against the schema and recorded in the audit log. Mark a year ‘verified’ only after checking it against the Finance Act and official guidance." />
      <div className="space-y-4">
        {(sets ?? []).map((s) => (
          <details key={s.fy} className="card p-5"><summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2"><span className="text-lg font-semibold">FY {s.fy}</span><span className="flex items-center gap-2 text-xs text-slate-500">Updated {fmtDateTime(s.updated_at)}<StatusBadge status={s.verified ? "approved" : "pending"} label={s.verified ? "Verified" : "Provisional"} />{!s.is_active && <StatusBadge status="closed" label="Hidden" />}</span></summary>
            <ActionForm action={saveTaxRules} className="mt-4 space-y-3"><Field label="Rule set (JSON)" name="rules" textarea mono rows={28} defaultValue={JSON.stringify(s.rules, null, 2)} /><div className="flex gap-6"><Check label="Verified by a professional" name="verified" defaultChecked={s.verified} /><Check label="Active (shown in calculator)" name="is_active" defaultChecked={s.is_active} /></div></ActionForm>
          </details>
        ))}
        <details className="card p-5"><summary className="cursor-pointer text-lg font-semibold text-brand-700">+ Add a new financial year</summary>
          <p className="mt-2 text-sm text-slate-600">Start from the latest year’s rules, change fy/ay and update slabs, rebate, surcharge, deductions and capital-gains rates per the new Finance Act. Then run <code>npm test</code> with new verified examples before relying on it.</p>
          <ActionForm action={saveTaxRules} className="mt-4 space-y-3"><Field label="Rule set (JSON)" name="rules" textarea mono rows={28} defaultValue={template} /><div className="flex gap-6"><Check label="Verified by a professional" name="verified" /><Check label="Active" name="is_active" defaultChecked /></div></ActionForm>
        </details>
      </div>
      <h2 className="mb-3 mt-10 text-xl font-bold">GST calculator rates</h2>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card p-5"><ul className="flex flex-wrap gap-2">{rates?.map((r) => <li key={r.rate}><StatusBadge status={r.is_active ? "approved" : "closed"} label={`${Number(r.rate)}%${r.is_active ? "" : " (hidden)"}`} /></li>)}</ul></div>
        <section className="card p-5"><ActionForm action={saveGstRate} submit="Save rate"><Field label="Rate (%)" name="rate" type="number" step="0.01" required /><Field label="Sort order" name="sort_order" type="number" defaultValue={99} /><Check label="Active" name="is_active" defaultChecked /></ActionForm><p className="mt-2 text-xs text-slate-500">Saving an existing rate updates it (e.g. untick Active to hide).</p></section>
      </div>
    </>
  );
}
