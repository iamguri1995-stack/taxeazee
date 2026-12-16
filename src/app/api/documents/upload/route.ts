import { NextResponse, type NextRequest } from "next/server";
import crypto from "crypto";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { notify } from "@/lib/notify";

/** Detect real file type from magic bytes – never trust the browser-supplied MIME type. */
function sniff(b: Buffer): "application/pdf" | "image/jpeg" | "image/png" | null {
  if (b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}
const EXT = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" } as const;

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  if (!rateLimit(`up:${user.id}:${clientIp(req.headers)}`, 40, 10 * 60_000)) return NextResponse.json({ error: "Too many uploads, please wait" }, { status: 429 });
  const fd = await req.formData();
  const file = fd.get("file");
  const orderId = (fd.get("orderId") as string) || null;
  const requestId = (fd.get("requestId") as string) || null;
  const deliverable = fd.get("deliverable") === "1";
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  const maxMb = Number(process.env.MAX_UPLOAD_MB || 10);
  if (file.size === 0 || file.size > maxMb * 1024 * 1024) return NextResponse.json({ error: `File must be under ${maxMb} MB` }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniff(buf);
  if (!mime) return NextResponse.json({ error: "Only PDF, JPG and PNG files are allowed" }, { status: 400 });

  // Authorization through RLS-scoped client: the user must be able to see the order.
  const scoped = await createSupabaseServer();
  let customerId = user.id;
  if (orderId) {
    const { data: order } = await scoped.from("orders").select("id, customer_id, status, order_number").eq("id", orderId).maybeSingle();
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    if (order.customer_id !== user.id && !user.permissions.includes("documents.manage")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
    customerId = order.customer_id;
  } else if (deliverable) return NextResponse.json({ error: "Deliverables must belong to an order" }, { status: 400 });

  const sb = createSupabaseAdmin();
  const path = `${customerId}/${orderId ?? "general"}/${crypto.randomUUID()}.${EXT[mime]}`;
  const { error: upErr } = await sb.storage.from("documents").upload(path, buf, { contentType: mime, upsert: false });
  if (upErr) return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  const safeName = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || `document.${EXT[mime]}`;
  const { data: doc, error } = await sb.from("documents").insert({
    customer_id: customerId, order_id: orderId, request_id: requestId, uploaded_by: user.id, name: safeName, storage_path: path, mime_type: mime,
    size_bytes: file.size, sha256: crypto.createHash("sha256").update(buf).digest("hex"), is_deliverable: deliverable && user.is_staff,
  }).select("id").single();
  if (error) { await sb.storage.from("documents").remove([path]); return NextResponse.json({ error: "Could not save document" }, { status: 500 }); }
  await sb.from("document_access_log").insert({ document_id: doc.id, user_id: user.id, action: "upload", ip: clientIp(req.headers) });
  if (requestId) await sb.from("document_requests").update({ status: "fulfilled" }).eq("id", requestId).eq("order_id", orderId!);
  if (orderId && !user.is_staff) {
    const { data: o } = await sb.from("orders").select("status").eq("id", orderId).single();
    if (o?.status === "documents_required") {
      const { count } = await sb.from("document_requests").select("id", { count: "exact", head: true }).eq("order_id", orderId).eq("status", "pending");
      if (!count) await sb.from("orders").update({ status: "documents_received" }).eq("id", orderId);
    }
  }
  if (orderId && deliverable && user.is_staff) {
    const { data: o } = await sb.from("orders").select("order_number").eq("id", orderId).single();
    await notify({ userId: customerId, template: "status", vars: { order: o?.order_number ?? "", status: "New document available", message: `${safeName} has been shared with you.` }, link: `/dashboard/orders/${orderId}` });
  }
  return NextResponse.json({ ok: true, id: doc.id });
}
