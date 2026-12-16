import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { clientIp } from "@/lib/rate-limit";

/** Download: RLS decides visibility; a 60-second signed URL is issued and the access is logged. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  const scoped = await createSupabaseServer();
  const { data: doc } = await scoped.from("documents").select("id, storage_path, name").eq("id", id).maybeSingle();
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const sb = createSupabaseAdmin();
  const { data, error } = await sb.storage.from("documents").createSignedUrl(doc.storage_path, 60, { download: doc.name });
  if (error || !data) return NextResponse.json({ error: "Could not generate link" }, { status: 500 });
  await sb.from("document_access_log").insert({ document_id: doc.id, user_id: user.id, action: "download", ip: clientIp(req.headers) });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}

/** Secure deletion: customers may delete their own non-deliverable uploads; staff need documents.manage. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  const scoped = await createSupabaseServer();
  const { data: doc } = await scoped.from("documents").select("id, storage_path, customer_id, is_deliverable, uploaded_by").eq("id", id).maybeSingle();
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const allowed = (doc.customer_id === user.id && !doc.is_deliverable && doc.uploaded_by === user.id) || user.permissions.includes("documents.manage");
  if (!allowed) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const sb = createSupabaseAdmin();
  await sb.storage.from("documents").remove([doc.storage_path]);
  await sb.from("documents").update({ deleted_at: new Date().toISOString(), status: "replaced" }).eq("id", id);
  await sb.from("document_access_log").insert({ document_id: id, user_id: user.id, action: "delete", ip: clientIp(req.headers) });
  return NextResponse.json({ ok: true });
}
