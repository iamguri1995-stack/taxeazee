import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle } from "@/components/app/shell";
import { fmtDateTime } from "@/lib/utils";
export default async function Audit({ searchParams }: { searchParams: Promise<{ entity?: string }> }) {
  const sp = await searchParams; await requireStaff("audit.view");
  const sb = await createSupabaseServer();
  let q = sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200);
  if (sp.entity) q = q.eq("entity", sp.entity);
  const [{ data }, { data: docLog }, { data: people }] = await Promise.all([q, sb.from("document_access_log").select("*, documents(name)").order("created_at", { ascending: false }).limit(100), sb.from("profiles").select("id, full_name").neq("role", "customer")]);
  const who = (id: string | null) => people?.find((p) => p.id === id)?.full_name ?? (id ? id.slice(0, 8) : "system");
  const diff = (b: Record<string, unknown> | null, a: Record<string, unknown> | null) => { if (!b || !a) return ""; return Object.keys(a).filter((k) => !["updated_at"].includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => `${k}: ${JSON.stringify(b[k])?.slice(0, 40)} → ${JSON.stringify(a[k])?.slice(0, 40)}`).join("; "); };
  return (
    <>
      <PageTitle title="Audit log" sub="Every change to prices, services, coupons, tax rules, settings, roles and refunds is recorded automatically by the database." />
      <form className="card mb-4 flex gap-2 p-3"><select name="entity" defaultValue={sp.entity ?? ""} className="input max-w-xs" aria-label="Entity"><option value="">All</option>{["services", "packages", "coupons", "tax_rule_sets", "site_settings", "role_permissions", "profiles", "payments", "refunds", "enquiries"].map((e) => <option key={e}>{e}</option>)}</select><button className="btn-primary">Filter</button></form>
      <div className="card mb-8 overflow-x-auto"><table className="table min-w-[800px]"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Entity</th><th>Changes</th></tr></thead><tbody>{(data ?? []).map((l) => <tr key={l.id}><td className="whitespace-nowrap text-xs">{fmtDateTime(l.created_at)}</td><td className="text-sm">{who(l.actor_id)}</td><td className="text-sm">{l.action}</td><td className="text-sm">{l.entity}<p className="font-mono text-[10px] text-slate-400">{l.entity_id}</p></td><td className="max-w-md break-words text-xs text-slate-600">{diff(l.before, l.after) || (l.after ? JSON.stringify(l.after).slice(0, 160) : "")}</td></tr>)}</tbody></table></div>
      <h2 className="mb-3 text-xl font-bold">Document access log</h2>
      <div className="card overflow-x-auto"><table className="table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Document</th><th>IP</th></tr></thead><tbody>{(docLog ?? []).map((l) => <tr key={l.id}><td className="text-xs">{fmtDateTime(l.created_at)}</td><td className="text-sm">{who(l.user_id)}</td><td className="text-sm">{l.action}</td><td className="text-sm">{(l.documents as { name: string } | null)?.name ?? "(deleted)"}</td><td className="font-mono text-xs">{l.ip}</td></tr>)}</tbody></table></div>
    </>
  );
}
