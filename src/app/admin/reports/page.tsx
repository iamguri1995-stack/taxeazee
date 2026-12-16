import { requireStaff } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageTitle, Stat } from "@/components/app/shell";
import { PrintButton } from "@/components/app/print-button";
import { inr } from "@/lib/pricing";

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams; await requireStaff("reports.view");
  const now = new Date();
  const from = sp.from ?? `${now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear()}-04-01`; // start of current FY
  const to = sp.to ?? now.toISOString().slice(0, 10);
  const sb = await createSupabaseServer();
  const [{ data: pays }, { data: orders }, { data: enq }, { data: customers }, { data: staff }] = await Promise.all([
    sb.from("payments").select("amount, created_at, status, orders(title, service_id)").eq("status", "captured").gte("created_at", from).lte("created_at", to + "T23:59:59"),
    sb.from("orders").select("status, created_at, assigned_to, title, completed_on, total").gte("created_at", from).lte("created_at", to + "T23:59:59"),
    sb.from("enquiries").select("status, source").gte("created_at", from).lte("created_at", to + "T23:59:59"),
    sb.from("profiles").select("created_at").eq("role", "customer").gte("created_at", from).lte("created_at", to + "T23:59:59"),
    sb.from("profiles").select("id, full_name").neq("role", "customer"),
  ]);
  const group = <T,>(rows: T[], key: (r: T) => string, val: (r: T) => number) => { const m = new Map<string, number>(); rows.forEach((r) => m.set(key(r), (m.get(key(r)) ?? 0) + val(r))); return [...m.entries()]; };
  const P = pays ?? [];
  const daily = group(P, (p) => p.created_at.slice(0, 10), (p) => Number(p.amount)).sort().reverse().slice(0, 31);
  const monthly = group(P, (p) => p.created_at.slice(0, 7), (p) => Number(p.amount)).sort();
  const yearly = group(P, (p) => p.created_at.slice(0, 4), (p) => Number(p.amount)).sort();
  const bySvc = group(P, (p) => (p.orders as unknown as { title: string } | null)?.title ?? "—", (p) => Number(p.amount)).sort((a, b) => b[1] - a[1]);
  const growth = group(customers ?? [], (c) => c.created_at.slice(0, 7), () => 1).sort();
  const O = orders ?? [];
  const E = enq ?? [];
  const conv = E.length ? Math.round((E.filter((e) => e.status === "converted").length / E.length) * 100) : 0;
  const perf = (staff ?? []).map((s) => { const mine = O.filter((o) => o.assigned_to === s.id); return { name: s.full_name, assigned: mine.length, completed: mine.filter((o) => o.status === "completed").length, active: mine.filter((o) => !["completed", "cancelled"].includes(o.status)).length }; }).filter((x) => x.assigned);
  const max = Math.max(1, ...monthly.map((m) => m[1]));
  const Table = ({ title, rows, money = true }: { title: string; rows: [string, number][]; money?: boolean }) => <section className="card p-5"><h2 className="mb-3 font-semibold">{title}</h2>{rows.length ? <table className="w-full text-sm"><tbody>{rows.map(([k, v]) => <tr key={k} className="border-b border-slate-100"><td className="py-1.5">{k}</td><td className="py-1.5 text-right font-medium tabular-nums">{money ? inr(v, 2) : v}</td></tr>)}</tbody></table> : <p className="text-sm text-slate-500">No data for this period.</p>}</section>;
  const qs = `from=${from}&to=${to}`;
  return (
    <>
      <PageTitle title="Reports & analytics" sub={`${from} to ${to}`} actions={<div className="no-print flex flex-wrap gap-2">{["payments", "orders", "invoices", "enquiries"].map((t) => <a key={t} href={`/api/reports/export?type=${t}&${qs}`} className="btn-outline btn-sm">Export {t} (Excel)</a>)}<PrintButton /></div>} />
      <form className="no-print card mb-6 flex flex-wrap items-end gap-2 p-3"><div><label className="label" htmlFor="f">From</label><input id="f" type="date" name="from" defaultValue={from} className="input" /></div><div><label className="label" htmlFor="t">To</label><input id="t" type="date" name="to" defaultValue={to} className="input" /></div><button className="btn-primary">Apply</button></form>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5"><Stat label="Revenue" value={inr(P.reduce((a, p) => a + Number(p.amount), 0))} tone="accent" /><Stat label="Orders" value={O.length} /><Stat label="Pending applications" value={O.filter((o) => !["completed", "cancelled"].includes(o.status)).length} tone="amber" /><Stat label="Completed" value={O.filter((o) => o.status === "completed").length} tone="accent" /><Stat label="Lead conversion" value={`${conv}%`} hint={`${E.length} enquiries`} /></div>
      <section className="card mb-6 p-5"><h2 className="mb-4 font-semibold">Monthly revenue</h2>{monthly.length ? <div className="flex h-48 items-end gap-2" role="img" aria-label="Monthly revenue bar chart">{monthly.map(([m, v]) => <div key={m} className="flex flex-1 flex-col items-center gap-1"><span className="text-[10px] text-slate-500">{Math.round(v / 1000)}k</span><div className="w-full rounded-t-md bg-brand-600" style={{ height: `${(v / max) * 100}%` }} title={`${m}: ${inr(v)}`} /><span className="text-[10px] text-slate-500">{m.slice(2)}</span></div>)}</div> : <p className="text-sm text-slate-500">No revenue in this period.</p>}</section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Table title="Service-wise revenue" rows={bySvc} /><Table title="Daily sales (last 31 days with sales)" rows={daily} />
        <Table title="Monthly sales" rows={monthly} /><Table title="Yearly sales" rows={yearly} />
        <Table title="Customer growth (new customers / month)" rows={growth} money={false} />
        <section className="card p-5"><h2 className="mb-3 font-semibold">Employee performance</h2>{perf.length ? <table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th>Staff</th><th className="text-right">Assigned</th><th className="text-right">Active</th><th className="text-right">Completed</th></tr></thead><tbody>{perf.map((p) => <tr key={p.name} className="border-b border-slate-100"><td className="py-1.5">{p.name}</td><td className="text-right">{p.assigned}</td><td className="text-right">{p.active}</td><td className="text-right">{p.completed}</td></tr>)}</tbody></table> : <p className="text-sm text-slate-500">No assigned orders in this period.</p>}</section>
        <Table title="Enquiries by source" rows={group(E, (e) => e.source, () => 1)} money={false} />
        <Table title="Applications by status" rows={group(O, (o) => o.status, () => 1)} money={false} />
      </div>
    </>
  );
}
