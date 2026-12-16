import { NextResponse, type NextRequest } from "next/server";
import crypto from "crypto";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { readGstr1Workbook } from "@/lib/filing/excel";
import { convertGstr1, summariseGstr1Json, type Issue } from "@/lib/filing/gstr1";
import { detectJsonType, summariseGstr3b, summariseItr } from "@/lib/filing/returns-json";

export const runtime = "nodejs";
const TYPES = ["GSTR1", "GSTR3B", "ITR", "TDS", "OTHER"] as const;

/** Staff upload of a GSTR-1 Excel template or a return JSON. Analyses it and stores it privately. */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user?.is_staff || !user.permissions.includes("orders.manage")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (!rateLimit(`filing:${user.id}:${clientIp(req.headers)}`, 60, 10 * 60_000)) return NextResponse.json({ error: "Too many uploads, please wait" }, { status: 429 });
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file" }, { status: 400 });
  const maxMb = 25;
  if (file.size === 0 || file.size > maxMb * 1024 * 1024) return NextResponse.json({ error: `File must be under ${maxMb} MB` }, { status: 400 });
  let returnType = String(fd.get("return_type") ?? "") as (typeof TYPES)[number];
  if (!TYPES.includes(returnType)) return NextResponse.json({ error: "Choose the return type" }, { status: 400 });
  const orderId = String(fd.get("order_id") ?? "") || null;
  let customerId = String(fd.get("customer_id") ?? "") || null;
  let gstin = String(fd.get("gstin") ?? "").trim().toUpperCase() || null;
  let period = String(fd.get("period") ?? "").trim() || null;
  const headerRow = Number(fd.get("header_row") ?? 4) || 4;
  const hsnModeRaw = String(fd.get("hsn_mode") ?? "auto"); const singleHsnAs = hsnModeRaw === "b2b" || hsnModeRaw === "b2c" ? hsnModeRaw : "auto";

  // Access check through the RLS-scoped client: staff must be able to see the order / customer.
  const scoped = await createSupabaseServer();
  if (orderId) {
    const { data: o } = await scoped.from("orders").select("id, customer_id").eq("id", orderId).maybeSingle();
    if (!o) return NextResponse.json({ error: "Order not found or not assigned to you" }, { status: 404 });
    customerId = o.customer_id;
  }
  if (!customerId) return NextResponse.json({ error: "Choose the client or order" }, { status: 400 });
  const { data: cust } = await scoped.from("profiles").select("id, gstin").eq("id", customerId).maybeSingle();
  if (!cust) return NextResponse.json({ error: "Client not found" }, { status: 404 });
  gstin ??= cust.gstin ?? null;

  const buf = Buffer.from(await file.arrayBuffer());
  const isXlsx = buf.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  let summary: Record<string, unknown> = {}; let issues: Issue[] = []; let output: string | null = null; let kind: "excel" | "json";

  try {
    if (isXlsx) {
      kind = "excel";
      if (returnType !== "GSTR1") return NextResponse.json({ error: "Excel import is available for GSTR-1 (GSTN template). For other returns upload the JSON." }, { status: 400 });
      if (!gstin || !period) return NextResponse.json({ error: "Enter the client's GSTIN and the return period (MMYYYY) for GSTR-1" }, { status: 400 });
      const { sheets, found } = await readGstr1Workbook(buf, headerRow);
      const r = convertGstr1({ gstin, fp: period, sheets, singleHsnAs });
      summary = { kind: "gstr1", ...r.summary, sheetsFound: found }; issues = r.issues;
      if (!r.issues.some((i) => i.level === "error")) output = JSON.stringify(r.json);
    } else {
      kind = "json";
      let j: Record<string, unknown>;
      try { j = JSON.parse(buf.toString("utf8").replace(/^﻿/, "")); } catch { return NextResponse.json({ error: "This is neither an Excel (.xlsx) nor a valid JSON file" }, { status: 400 }); }
      if (!j || typeof j !== "object" || Array.isArray(j)) return NextResponse.json({ error: "Unexpected JSON structure" }, { status: 400 });
      const detected = detectJsonType(j);
      if (detected !== "OTHER" && returnType !== detected && returnType !== "OTHER") issues.push({ level: "warning", sheet: "JSON", message: `You chose ${returnType} but the file looks like ${detected} – saved as ${detected}` });
      if (detected !== "OTHER") returnType = detected;
      if (detected === "GSTR1") { const r = summariseGstr1Json(j); summary = { kind: "gstr1", ...r.summary }; issues.push(...r.issues); gstin = r.summary.gstin || gstin; period = r.summary.fp || period; }
      else if (detected === "ITR") { const r = summariseItr(j); summary = { kind: "facts", facts: r.facts }; issues.push(...r.issues.map((m) => ({ level: "warning" as const, sheet: "ITR", message: m }))); period = r.ay || period; }
      else if (detected === "GSTR3B") { const r = summariseGstr3b(j); summary = { kind: "facts", facts: r.facts }; gstin = r.gstin || gstin; period = r.period || period; }
      else summary = { kind: "facts", facts: [{ label: "Top-level fields", value: Object.keys(j).slice(0, 12).join(", ") }] };
    }
  } catch (e) {
    console.error("filing analyse failed", e);
    return NextResponse.json({ error: "Could not read this file. Is it the GSTN GSTR-1 Excel template (.xlsx) or a return JSON?" }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const id = crypto.randomUUID();
  const base = `${customerId}/filings/${id}`;
  const sourcePath = `${base}/source.${isXlsx ? "xlsx" : "json"}`;
  const outName = `GSTR1_${gstin}_${period}.json`;
  const up = await admin.storage.from("filings").upload(sourcePath, buf, { contentType: isXlsx ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/json", upsert: false });
  if (up.error) return NextResponse.json({ error: "Could not store the file" }, { status: 500 });
  if (output) { const o = await admin.storage.from("filings").upload(`${base}/${outName}`, Buffer.from(output), { contentType: "application/json", upsert: false }); if (o.error) output = null; }
  const { error } = await scoped.from("return_filings").insert({
    id, customer_id: customerId, order_id: orderId, return_type: returnType, gstin, period, source_kind: kind, source_name: file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120),
    source_path: sourcePath, output_path: output ? `${base}/${outName}` : null, summary, issues, created_by: user.id,
  });
  if (error) { await admin.storage.from("filings").remove([sourcePath, `${base}/${outName}`]); return NextResponse.json({ error: "Could not save: " + error.message }, { status: 500 }); }
  return NextResponse.json({ ok: true, id });
}
