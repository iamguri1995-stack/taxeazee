"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { notifyAdmin } from "@/lib/notify";
import type { FormState } from "./auth";

const opt = (s: z.ZodString) => z.union([s, z.literal("")]).optional().transform((v) => v || null);

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  const p = z.object({
    full_name: z.string().trim().min(2).max(100), phone: z.string().regex(/^[6-9]\d{9}$/, "Invalid mobile number"),
    entity_type: opt(z.string()), business_name: opt(z.string().max(150)),
    gstin: opt(z.string().toUpperCase().regex(/^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]{3}$/, "Invalid GSTIN")),
    pan: opt(z.string().toUpperCase().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Invalid PAN")),
    address: opt(z.string().max(300)), city: opt(z.string().max(80)), state: opt(z.string().max(80)), pincode: opt(z.string().regex(/^\d{6}$/, "Invalid PIN code")),
    marketing_consent: z.string().optional().transform((v) => v === "on"),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const data = { ...p.data } as Record<string, unknown>;
  if (!fd.get("pan")) delete data.pan; // keep existing PAN unless a new one is entered (it is displayed masked)
  const sb = await createSupabaseServer();
  const { error } = await sb.from("profiles").update(data).eq("id", u.id);
  if (error) return { error: "Could not update profile" };
  revalidatePath("/dashboard/profile");
  return { ok: "Profile updated" };
}

export async function addOrderMessage(orderId: string, body: string) {
  const u = await requireUser();
  if (!body.trim() || body.length > 4000) return;
  const sb = await createSupabaseServer();
  await sb.from("order_notes").insert({ order_id: orderId, author_id: u.id, body: body.trim(), is_internal: false });
  revalidatePath(`/dashboard/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createTicket(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  const p = z.object({ subject: z.string().trim().min(3).max(150), body: z.string().trim().min(3).max(4000), order_id: opt(z.string().uuid()) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Please enter a subject and message" };
  const sb = await createSupabaseServer();
  const { data: t, error } = await sb.from("support_tickets").insert({ customer_id: u.id, subject: p.data.subject, order_id: p.data.order_id }).select("id").single();
  if (error || !t) return { error: "Could not create ticket" };
  await sb.from("ticket_messages").insert({ ticket_id: t.id, author_id: u.id, body: p.data.body });
  await notifyAdmin("New support ticket", `${u.full_name}: ${p.data.subject}`);
  redirect(`/dashboard/support/${t.id}`);
}

export async function replyTicket(ticketId: string, body: string) {
  const u = await requireUser();
  if (!body.trim()) return;
  const sb = await createSupabaseServer();
  await sb.from("ticket_messages").insert({ ticket_id: ticketId, author_id: u.id, body: body.trim().slice(0, 4000) });
  if (u.is_staff) await sb.from("support_tickets").update({ status: "answered" }).eq("id", ticketId);
  revalidatePath(`/dashboard/support/${ticketId}`);
  revalidatePath(`/admin/support`);
}

export async function markAllRead() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", u.id).is("read_at", null);
  revalidatePath("/dashboard", "layout");
}

export async function requestPaymentClarification(paymentId: string, text: string) {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  await sb.from("payments").update({ clarification_request: text.slice(0, 1000) }).eq("id", paymentId).eq("customer_id", u.id);
  await notifyAdmin("Payment clarification requested", `${u.full_name}: ${text.slice(0, 500)}`);
  revalidatePath("/dashboard/payments");
}

export async function requestAccountDeletion() {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  await sb.from("profiles").update({ deletion_requested_at: new Date().toISOString() }).eq("id", u.id);
  await notifyAdmin("Data deletion request (DPDP)", `${u.full_name} (${u.email}) requested account deletion.`);
  revalidatePath("/dashboard/profile");
}

export async function submitFeedback(orderId: string, rating: number, content: string) {
  const u = await requireUser();
  const sb = await createSupabaseServer();
  await sb.from("testimonials").insert({ customer_id: u.id, order_id: orderId, name: u.full_name, rating: Math.min(5, Math.max(1, Math.round(rating))), content: content.slice(0, 1000), is_published: false });
  revalidatePath(`/dashboard/orders/${orderId}`);
}
