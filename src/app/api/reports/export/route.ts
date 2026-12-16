import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";

/** CSV exports (open directly in Excel). Data is read through the user's RLS-scoped client. */
const csv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => { const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; return `"${safe.replace(/"/g, '""')}"`; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
};

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user?.is_staff || !user.permissions.includes("reports.view")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const type = req.nextUrl.searchParams.get("type");
  const from = req.nextUrl.searchParams.get("from") ?? "2000-01-01";
  const to = req.nextUrl.searchParams.get("to") ?? "2100-01-01";
  const sb = await createSupabaseServer();
  let rows: Record<string, unknown>[] = [];
  if (type === "payments") {
    const { data } = await sb.from("payments").select("created_at, amount, status, mode, method, razorpay_payment_id, reference, orders(order_number, title), profiles:customer_id(full_name, email)").gte("created_at", from).lte("created_at", to + "T23:59:59").order("created_at");
    rows = (data ?? []).map((p) => { const o = p.orders as unknown as { order_number: string; title: string } | null; const c = p.profiles as unknown as { full_name: string; email: string } | null; return { date: p.created_at, order: o?.order_number, service: o?.title, customer: c?.full_name, email: c?.email, amount: p.amount, status: p.status, mode: p.mode, method: p.method, gateway_ref: p.razorpay_payment_id ?? p.reference }; });
  } else if (type === "orders") {
    const { data } = await sb.from("orders").select("order_number, created_at, title, status, payment_status, total, amount_paid, acknowledgement_number, filed_on, completed_on, profiles:customer_id(full_name)").gte("created_at", from).lte("created_at", to + "T23:59:59").order("created_at");
    rows = (data ?? []).map(({ profiles, ...o }) => ({ ...o, customer: (profiles as unknown as { full_name: string } | null)?.full_name }));
  } else if (type === "enquiries") {
    const { data } = await sb.from("enquiries").select("created_at, name, phone, email, service_slug, source, status, follow_up_on, remarks").gte("created_at", from).lte("created_at", to + "T23:59:59").order("created_at");
    rows = data ?? [];
  } else if (type === "invoices") {
    const { data } = await sb.from("invoices").select("invoice_number, issued_at, taxable_value, cgst, sgst, igst, government_fee, total, billing").gte("issued_at", from).lte("issued_at", to + "T23:59:59").order("issued_at");
    rows = (data ?? []).map(({ billing, ...i }) => ({ ...i, customer: (billing as { full_name?: string })?.full_name, gstin: (billing as { gstin?: string })?.gstin }));
  } else return NextResponse.json({ error: "Unknown report" }, { status: 400 });
  return new NextResponse("﻿" + csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}-${from}-to-${to}.csv"`, "Cache-Control": "no-store" } });
}
