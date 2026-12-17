import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { decodeGstin } from "@/lib/filing/gstin";
import { isGstLookupConfigured, lookupGstin } from "@/lib/gst/lookup";

export const runtime = "nodejs";

/** Staff only: check a GSTIN, read what the number itself says, find an existing client, and (if set up) fetch GST registration details. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user?.is_staff || !user.permissions.includes("customers.manage")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (!rateLimit(`gstin:${user.id}:${clientIp(req.headers)}`, 60, 10 * 60_000)) return NextResponse.json({ error: "Too many checks, please wait a few minutes" }, { status: 429 });
  const facts = decodeGstin(req.nextUrl.searchParams.get("gstin") ?? "");
  if (!facts.valid) return NextResponse.json({ facts, existing: null, online: null, onlineAvailable: await isGstLookupConfigured() });
  const sb = await createSupabaseServer();
  const { data: existing } = await sb.from("profiles").select("id, full_name, business_name").eq("gstin", facts.gstin).limit(1).maybeSingle();
  const available = await isGstLookupConfigured();
  const online = req.nextUrl.searchParams.get("online") === "1" && available ? await lookupGstin(facts.gstin) : null;
  return NextResponse.json({ facts, existing, online, onlineAvailable: available });
}
