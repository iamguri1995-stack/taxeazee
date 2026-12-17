import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { ActionButton } from "@/components/app/widgets";
import { assignCustomerToStaff, processDeletionRequest, saveCustomer } from "@/lib/actions/admin";
import { ENTITY_TYPES } from "@/lib/constants";
import { inr } from "@/lib/pricing";
import { fmtDate, maskPan } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/types";
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await requireStaff("customers.view_all");
  const sb = await createSupabaseServer();
  const { data: c } = await sb.from("profiles").select("*").eq("id", id).eq("role", "customer").maybeSingle();
  if (!c) notFound();
  const [{ data: orders }, { data: pays }, { data: docs }, { data: staff }, { data: assigned }] = await Promise.all([
    sb.from("orders").select("id, order_number, title, status, total, amount_paid, created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    sb.from("payments").select("id, amount, status, mode, created_at").eq("customer_id", id).eq("status", "captured"),
    sb.from("documents").select("id, name, created_at, order_id").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false }).limit(50),
    can(u, "staff.manage") ? sb.from("profiles").select("id, full_name, role").neq("role", "customer").eq("is_active", true) : Promise.resolve({ data: [] as { id: string; full_name: string; role: string }[] }),
    sb.from("staff_customer_assignments").select("staff_id").eq("customer_id", id),
  ]);
  return (
    <>
      <PageTitle title={c.full_name || c.email} sub={`Customer since ${fmtDate(c.created_at)} · PAN ${maskPan(c.pan)}`} actions={<StatusBadge status={c.is_active ? "approved" : "closed"} label={c.is_active ? "Active" : "Inactive"} />} />
      {c.deletion_requested_at && <div className="card mb-6 flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-amber-50 p-4 text-sm"><span>Customer requested data deletion on {fmtDate(c.deletion_requested_at)}. Erasure anonymises personal data and deletes uploaded documents; invoices and payment records are retained as required by law.</span>{can(u, "customers.manage") && <ActionButton className="btn-danger btn-sm" confirmText="Anonymise this customer and delete their uploaded documents? This cannot be undone." action={processDeletionRequest.bind(null, id)}>Process erasure</ActionButton>}</div>}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="card overflow-x-auto"><h2 className="p-5 pb-0 font-semibold">Service history</h2><table className="table mt-3"><thead><tr><th>Order</th><th>Service</th><th>Status</th><th>Total</th><th>Paid</th><th>Date</th></tr></thead><tbody>{(orders ?? []).map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`} className="font-mono text-xs text-brand-700">{o.order_number}</Link></td><td>{o.title}</td><td><StatusBadge status={o.status} /></td><td>{inr(Number(o.total))}</td><td>{inr(Number(o.amount_paid))}</td><td>{fmtDate(o.created_at)}</td></tr>)}</tbody></table></section>
          {can(u, "payments.view") && <section className="card p-5"><h2 className="font-semibold">Payments</h2><p className="mt-1 text-sm text-slate-600">{pays?.length ?? 0} payments · total {inr((pays ?? []).reduce((a, p) => a + Number(p.amount), 0), 2)}</p></section>}
          {can(u, "documents.view") && <section className="card p-5"><h2 className="mb-3 font-semibold">Documents</h2><ul className="space-y-1 text-sm">{(docs ?? []).map((d) => <li key={d.id} className="flex justify-between"><a className="text-brand-700 underline" href={`/api/documents/${d.id}`}>{d.name}</a><span className="text-xs text-slate-500">{fmtDate(d.created_at)}</span></li>)}</ul>{!docs?.length && <p className="text-sm text-slate-500">None visible to you.</p>}</section>}
        </div>
        <div className="space-y-6">
          {can(u, "customers.manage") && <section className="card p-5"><h2 className="mb-4 font-semibold">Edit customer</h2>
            <ActionForm action={saveCustomer.bind(null, id)}>
              <Field label="Full name" name="full_name" defaultValue={c.full_name} required /><Field label="Mobile" name="phone" defaultValue={c.phone} />
              <div><label className="label" htmlFor="ent">Entity type</label><select id="ent" name="entity_type" defaultValue={c.entity_type ?? ""} className="input"><option value="">—</option>{ENTITY_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
              <Field label="Business name" name="business_name" defaultValue={c.business_name} /><Field label="GSTIN" name="gstin" defaultValue={c.gstin} /><Field label="PAN" name="pan" defaultValue={c.pan} />
              <Field label="Address" name="address" defaultValue={c.address} /><Field label="City" name="city" defaultValue={c.city} /><Field label="State" name="state" defaultValue={c.state} /><Field label="PIN" name="pincode" defaultValue={c.pincode} />
              <Check label="Account active" name="is_active" defaultChecked={c.is_active} />
            </ActionForm></section>}
          {can(u, "staff.manage") && <section className="card p-5"><h2 className="mb-1 font-semibold">Assigned staff</h2><p className="mb-3 text-xs text-slate-500">Assigned staff can see this customer’s orders and documents.</p>
            <ActionForm action={assignCustomerToStaff.bind(null, id)} submit="Save assignments" className="space-y-2">{(staff ?? []).map((s) => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="staff_ids" value={s.id} defaultChecked={assigned?.some((a) => a.staff_id === s.id)} />{s.full_name} <span className="text-xs text-slate-500">({ROLE_LABELS[s.role]})</span></label>)}</ActionForm></section>}
        </div>
      </div>
    </>
  );
}
