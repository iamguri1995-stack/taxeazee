"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";

type Opt = { id: string; label: string; gstin?: string | null };
export function FilingUploadForm({ orders, customers, defaultOrder }: { orders: Opt[]; customers: Opt[]; defaultOrder?: string }) {
  const router = useRouter();
  const [type, setType] = useState("GSTR1");
  const [order, setOrder] = useState(defaultOrder ?? "");
  const [customer, setCustomer] = useState("");
  const [gstin, setGstin] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const now = new Date(); const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const [period, setPeriod] = useState(`${String(prev.getMonth() + 1).padStart(2, "0")}${prev.getFullYear()}`);
  const isGst = type === "GSTR1" || type === "GSTR3B";

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    if (!file) return setMsg("Choose the Excel or JSON file");
    if (!order && !customer) return setMsg("Choose the order or the client");
    setBusy(true);
    const fd = new FormData(e.currentTarget as HTMLFormElement); fd.set("file", file);
    const res = await fetch("/api/filings", { method: "POST", body: fd });
    const d = await res.json().catch(() => ({ error: "Upload failed" }));
    setBusy(false);
    if (!res.ok) return setMsg(d.error);
    router.push(`/admin/filings/${d.id}`);
  }
  const pickCustomer = (id: string) => { setCustomer(id); setGstin(customers.find((c) => c.id === id)?.gstin ?? gstin); };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div><label className="label" htmlFor="rt">Return type</label>
        <select id="rt" name="return_type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="GSTR1">GSTR-1 (Excel template or JSON)</option><option value="GSTR3B">GSTR-3B (JSON)</option><option value="ITR">Income tax return – ITR-1 to ITR-7 (JSON)</option><option value="TDS">TDS return</option><option value="OTHER">Other return / JSON</option>
        </select></div>
      <div><label className="label" htmlFor="ord">Order (recommended)</label>
        <select id="ord" name="order_id" className="input" value={order} onChange={(e) => setOrder(e.target.value)}><option value="">— Not linked to an order —</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <p className="mt-1 text-xs text-slate-500">Linking lets the client approve the draft from their dashboard.</p></div>
      {!order && <div className="sm:col-span-2"><label className="label" htmlFor="cus">Client</label><select id="cus" name="customer_id" className="input" value={customer} onChange={(e) => pickCustomer(e.target.value)}><option value="">— Choose client —</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></div>}
      {isGst && <>
        <div><label className="label" htmlFor="gstin">Client GSTIN</label><input id="gstin" name="gstin" className="input uppercase" maxLength={15} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="01ABCDE1234F1Z5" /><p className="mt-1 text-xs text-slate-500">Leave blank to use the GSTIN saved in the client’s profile.</p></div>
        <div><label className="label" htmlFor="period">Return period (MMYYYY)</label><input id="period" name="period" className="input" inputMode="numeric" maxLength={6} value={period} onChange={(e) => setPeriod(e.target.value.replace(/\D/g, ""))} /></div>
      </>}
      {type === "GSTR1" && <div><label className="label" htmlFor="hr">Header row number (Excel)</label><input id="hr" name="header_row" type="number" min={1} max={12} defaultValue={4} className="input" /><p className="mt-1 text-xs text-slate-500">4 in the official GSTN template. Detected automatically if different.</p></div>}
      {type === "GSTR1" && <div><label className="label" htmlFor="hsnm">If the Excel has one combined HSN sheet</label><select id="hsnm" name="hsn_mode" className="input" defaultValue="auto"><option value="auto">Auto – use it only if all sales are B2B or all B2C</option><option value="b2b">Put all HSN rows in the B2B table</option><option value="b2c">Put all HSN rows in the B2C table</option></select><p className="mt-1 text-xs text-slate-500">Template v2.1 has separate “hsn(b2b)” and “hsn(b2c)” sheets – use that when you can.</p></div>}
      <div className="sm:col-span-2">
        <button type="button" onClick={() => ref.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] ?? null); }}
          className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center hover:border-brand-400 hover:bg-brand-50/40">
          <FileUp className="h-6 w-6 text-brand-700" aria-hidden />
          <span className="font-semibold text-slate-900">{file ? file.name : "Choose Excel (.xlsx) or JSON file"}</span>
          <span className="text-xs text-slate-500">{type === "GSTR1" ? "GSTN GSTR-1 Excel offline template, or GSTR-1 JSON" : "JSON exported from the government utility or your filing software"} · drag & drop or click</span>
        </button>
        <input ref={ref} type="file" accept=".xlsx,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      {msg && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{msg}</p>}
      <button className="btn-primary sm:col-span-2" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Step 1 – Analyse file</button>
    </form>
  );
}
