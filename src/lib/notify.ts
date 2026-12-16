import "server-only";
import { createSupabaseAdmin } from "./supabase/server";

/**
 * Notification dispatcher. In-app notifications are always stored. Email (Resend) and
 * WhatsApp (Meta Cloud API) are sent only when credentials are configured; otherwise the
 * notification is recorded with status "skipped" – never reported as sent.
 */
const fill = (t: string, vars: Record<string, string>) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");

export async function notify(opts: { userId: string; template: string; vars: Record<string, string>; link?: string; whatsapp?: boolean }) {
  const sb = createSupabaseAdmin();
  const { data: user } = await sb.from("profiles").select("email, phone, full_name").eq("id", opts.userId).single();
  const vars = { name: user?.full_name || "Customer", business: process.env.NEXT_PUBLIC_BUSINESS_NAME || "", ...opts.vars };
  const { data: tpl } = await sb.from("notification_templates").select("*").eq("key", opts.template).eq("is_active", true).maybeSingle();
  const title = tpl?.subject ? fill(tpl.subject, vars) : opts.template;
  const body = tpl ? fill(tpl.body, vars) : "";
  await sb.from("notifications").insert({ user_id: opts.userId, channel: "in_app", template: opts.template, title, body, link: opts.link ?? null });

  if (tpl && user?.email) {
    const r = await sendEmail(user.email, title, body);
    await sb.from("notifications").insert({ user_id: opts.userId, channel: "email", template: opts.template, title, body, status: r.status, error: r.error ?? null });
  }
  if (opts.whatsapp && user?.phone) {
    const { data: wt } = await sb.from("notification_templates").select("*").eq("key", "status_whatsapp").eq("is_active", true).maybeSingle();
    if (wt) {
      const r = await sendWhatsApp(user.phone, fill(wt.body, vars));
      await sb.from("notifications").insert({ user_id: opts.userId, channel: "whatsapp", template: "status_whatsapp", title, body: fill(wt.body, vars), status: r.status, error: r.error ?? null });
    }
  }
}

type Result = { status: "sent" | "failed" | "skipped"; error?: string };

export async function sendEmail(to: string, subject: string, text: string): Promise<Result> {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.EMAIL_FROM) return { status: "skipped", error: "Email provider not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
    });
    return res.ok ? { status: "sent" } : { status: "failed", error: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` };
  } catch (e) { return { status: "failed", error: String(e) }; }
}

/** Sends a WhatsApp text message via Meta Cloud API. Note: business-initiated messages outside a 24h window require approved templates. */
export async function sendWhatsApp(phone: string, text: string): Promise<Result> {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID, token = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!id || !token) return { status: "skipped", error: "WhatsApp provider not configured" };
  const to = phone.replace(/\D/g, "").replace(/^0+/, "");
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${id}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: to.length === 10 ? `91${to}` : to, type: "text", text: { body: text } }),
    });
    return res.ok ? { status: "sent" } : { status: "failed", error: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` };
  } catch (e) { return { status: "failed", error: String(e) }; }
}

export async function notifyAdmin(subject: string, text: string) {
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (to) await sendEmail(to, subject, text);
}
