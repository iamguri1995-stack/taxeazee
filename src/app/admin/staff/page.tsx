import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/app/shell";
import { ActionForm, Check, Field } from "@/components/app/action-form";
import { PermToggle } from "@/components/app/perm-toggle";
import { createStaff, updateStaff } from "@/lib/actions/admin";
import { ROLE_LABELS } from "@/lib/types";
export default async function Staff() {
  const u = await requireStaff("staff.manage");
  const sb = await createSupabaseServer();
  const [{ data: staff }, { data: roles }, { data: perms }, { data: rp }, { data: services }, { data: ssa }, { data: workload }] = await Promise.all([
    sb.from("profiles").select("id, full_name, email, phone, role, is_active").neq("role", "customer").order("full_name"),
    sb.from("roles").select("*").eq("is_staff", true), sb.from("permissions").select("*").order("key"), sb.from("role_permissions").select("*"),
    sb.from("services").select("id, name").order("name"), sb.from("staff_service_assignments").select("*"),
    sb.from("orders").select("assigned_to, status").not("assigned_to", "is", null),
  ]);
  const load = (id: string) => { const w = (workload ?? []).filter((o) => o.assigned_to === id); return { active: w.filter((o) => !["completed", "cancelled"].includes(o.status)).length, done: w.filter((o) => o.status === "completed").length }; };
  return (
    <>
      <PageTitle title="Staff & roles" sub="Least-privilege access: staff see only orders assigned to them, their assigned customers or their assigned services unless their role grants wider access." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">{(staff ?? []).map((s) => { const l = load(s.id); return (
          <details key={s.id} className="card p-4"><summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2"><span><span className="font-semibold">{s.full_name}</span> <span className="text-sm text-slate-500">· {s.email}</span><span className="block text-xs text-slate-500">{l.active} active · {l.done} completed</span></span><span className="flex gap-2"><StatusBadge status="x" label={ROLE_LABELS[s.role]} />{!s.is_active && <StatusBadge status="closed" label="Inactive" />}</span></summary>
            <ActionForm action={updateStaff.bind(null, s.id)} className="mt-4 space-y-3" submitClass="btn-primary btn-sm">
              <div><label className="label" htmlFor={`r-${s.id}`}>Role</label><select id={`r-${s.id}`} name="role" defaultValue={s.role} className="input" disabled={s.id === u.id && false}>{roles?.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></div>
              <Check label="Active" name="is_active" defaultChecked={s.is_active} />
              <fieldset><legend className="label">Assigned services (grants access to all orders of these services)</legend><div className="grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-2">{services?.map((sv) => <label key={sv.id} className="flex items-center gap-2 text-xs"><input type="checkbox" name="service_ids" value={sv.id} defaultChecked={ssa?.some((a) => a.staff_id === s.id && a.service_id === sv.id)} />{sv.name}</label>)}</div></fieldset>
            </ActionForm>
          </details>
        ); })}</div>
        <section className="card h-fit p-5"><h2 className="mb-4 font-semibold">Invite staff member</h2>
          <ActionForm action={createStaff} submit="Send invitation"><Field label="Full name" name="full_name" required /><Field label="Email" name="email" type="email" required /><Field label="Mobile" name="phone" /><div><label className="label" htmlFor="nr">Role</label><select id="nr" name="role" className="input">{roles?.filter((r) => r.key !== "super_admin" || u.role === "super_admin").map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></div></ActionForm></section>
      </div>
      <h2 className="mb-3 mt-10 text-xl font-bold">Role permissions</h2>
      <div className="card overflow-x-auto"><table className="table min-w-[900px]"><thead><tr><th>Permission</th>{roles?.map((r) => <th key={r.key} className="text-center">{r.label}</th>)}</tr></thead>
        <tbody>{perms?.map((p) => <tr key={p.key}><td><span className="font-mono text-xs">{p.key}</span><p className="text-xs text-slate-500">{p.description}</p></td>{roles?.map((r) => <td key={r.key} className="text-center"><PermToggle role={r.key} perm={p.key} on={Boolean(rp?.some((x) => x.role === r.key && x.permission === p.key))} locked={r.key === "super_admin"} /></td>)}</tr>)}</tbody></table></div>
    </>
  );
}
