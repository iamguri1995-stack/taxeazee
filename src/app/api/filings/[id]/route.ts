import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

/** Staff download of the uploaded source file or the generated portal JSON (60-second signed URL). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user?.is_staff) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const { id } = await params;
  const which = req.nextUrl.searchParams.get("file") === "output" ? "output" : "source";
  const { data: f } = await (await createSupabaseServer()).from("return_filings").select("source_path, output_path, source_name").eq("id", id).maybeSingle();
  const path = which === "output" ? f?.output_path : f?.source_path;
  if (!f || !path) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const name = which === "output" ? path.split("/").pop()! : f.source_name;
  const { data } = await createSupabaseAdmin().storage.from("filings").createSignedUrl(path, 60, { download: name });
  if (!data) return NextResponse.json({ error: "Could not create link" }, { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
