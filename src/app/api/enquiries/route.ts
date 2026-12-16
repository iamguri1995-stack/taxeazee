import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { isAdminConfigured } from "@/lib/supabase/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { notifyAdmin } from "@/lib/notify";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  email: z.union([z.string().email(), z.literal("")]).optional(),
  service_slug: z.string().max(120).optional(),
  message: z.string().max(2000).optional(),
  source: z.enum(["website", "consultation", "calculator"]).default("website"),
  consent: z.literal(true, { message: "Please give consent so we can contact you" }),
  website: z.string().max(0).optional(), // honeypot
});

export async function POST(req: NextRequest) {
  if (!rateLimit(`enq:${clientIp(req.headers)}`, 5, 60 * 60_000)) return NextResponse.json({ error: "Too many requests. Please try again later or WhatsApp us." }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  if (!isAdminConfigured()) return NextResponse.json({ error: "Online enquiries are not connected yet. Please contact us by phone or WhatsApp." }, { status: 503 });
  const { website: _hp, ...d } = parsed.data;
  const sb = createSupabaseAdmin();
  const { error } = await sb.from("enquiries").insert({ ...d, email: d.email || null, service_slug: d.service_slug || null });
  if (error) return NextResponse.json({ error: "Could not save your request." }, { status: 500 });
  await notifyAdmin("New enquiry", `${d.name} (${d.phone}) – ${d.service_slug || "general"}\n${d.message ?? ""}`);
  return NextResponse.json({ ok: true });
}
