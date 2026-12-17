"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { notify } from "@/lib/notify";
import { applyPaymentToOrder } from "@/lib/orders";
import { isRazorpayConfigured, rzpRefund } from "@/lib/razorpay";
import { taxRuleSetSchema } from "@/lib/tax/types";
import { inr } from "@/lib/pricing";
import { siteUrl, slugify } from "@/lib/utils";
import { isGstRegistered } from "@/lib/data";
import { validateGstin } from "@/lib/filing/gstin";
import type { FormState } from "./auth";

const s = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" ? v.trim() : ""; };
const n = (fd: FormData, k: string) => { const v = Number(s(fd, k)); return Number.isFinite(v) ? v : 0; };
const nullable = (v: string) => (v === "" ? null : v);
const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
const faqLines = (v: string) => lines(v).map((l) => { const [q, ...a] = l.split("|"); return { q: q.trim(), a: a.join("|").trim() }; }).filter((f) => f.q && f.a);
const fail = (e: { message: string } | null): FormState => (e ? { error: e.message.includes("row-level security") ? "You do not have permission for this action." : e.message } : undefined);

// ---------------------------------------------------------------- Orders
export async function updateOrder(orderId: string, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders.manage");
  const sb = await createSupabaseServer();
  const { data: before } = await sb.from("orders").select("status, customer_id, order_number, title").eq("id", orderId).single();
  if (!before) return { error: "Order not found" };
  const patch: Record<string, unknown> = {
    status: s(fd, "status"), acknowledgement_number: nullable(s(fd, "acknowledgement_number")),
    filed_on: nullable(s(fd, "filed_on")), completed_on: nullable(s(fd, "completed_on")), due_date: nullable(s(fd, "due_date")),
  };
  if (u.permissions.includes("orders.assign")) patch.assigned_to = nullable(s(fd, "assigned_to"));
  if (patch.status === "completed" && !patch.completed_on) patch.completed_on = new Date().toISOString().slice(0, 10);
  const { error } = await sb.from("orders").update(patch).eq("id", orderId);
  if (error) return fail(error);
  const note = s(fd, "customer_message");
  if (note) await sb.from("order_notes").insert({ order_id: orderId, author_id: u.id, body: note, is_internal: false });
  if (patch.status !== before.status) {
    const { data: st } = await sb.from("workflow_stages").select("label, customer_message").eq("code", patch.status as string).single();
    const filed = patch.status === "filed";
    await notify({ userId: before.customer_id, template: filed ? "filed" : "status", vars: { order: before.order_number, service: before.title, status: st?.label ?? String(patch.status), message: note || st?.customer_message || "", ack: String(patch.acknowledgement_number ?? "") }, link: `/dashboard/orders/${orderId}`, whatsapp: true });
  }
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: "Order updated" };
}

export async function addInternalNote(orderId: string, body: string) {
  const u = await requireStaff("orders.manage");
  const sb = await createSupabaseServer();
  await sb.from("order_notes").insert({ order_id: orderId, author_id: u.id, body: body.slice(0, 4000), is_internal: true });
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function replyToCustomer(orderId: string, body: string) {
  const u = await requireStaff("orders.manage");
  const sb = await createSupabaseServer();
  const { data: o } = await sb.from("orders").select("customer_id, order_number").eq("id", orderId).single();
  await sb.from("order_notes").insert({ order_id: orderId, author_id: u.id, body: body.slice(0, 4000), is_internal: false });
  if (o) await notify({ userId: o.customer_id, template: "status", vars: { order: o.order_number, status: "New message from our team", message: body.slice(0, 300) }, link: `/dashboard/orders/${orderId}` });
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function requestDocument(orderId: string, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders.manage");
  const name = s(fd, "name");
  if (!name) return { error: "Document name required" };
  const sb = await createSupabaseServer();
  const { error } = await sb.from("document_requests").insert({ order_id: orderId, name, note: nullable(s(fd, "note")), requested_by: u.id });
  if (error) return fail(error);
  const { data: o } = await sb.from("orders").select("customer_id, order_number, status").eq("id", orderId).single();
  if (o) {
    if (!["filed", "completed", "cancelled"].includes(o.status)) await sb.from("orders").update({ status: "documents_required" }).eq("id", orderId);
    await notify({ userId: o.customer_id, template: "document_request", vars: { order: o.order_number, documents: name }, link: `/dashboard/orders/${orderId}`, whatsapp: true });
  }
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: "Request sent to customer" };
}

export async function reviewDocument(docId: string, orderId: string, status: "approved" | "rejected", note: string) {
  const u = await requireStaff("documents.manage");
  const sb = await createSupabaseServer();
  await sb.from("documents").update({ status, review_note: note || null }).eq("id", docId);
  await createSupabaseAdmin().from("document_access_log").insert({ document_id: docId, user_id: u.id, action: "review" });
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function sendQuote(orderId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("orders.manage");
  const rawRate = s(fd, "gst_rate");
  const fee = n(fd, "professional_fee"), gov = n(fd, "government_fee"), gstRate = !(await isGstRegistered()) ? 0 : rawRate === "" ? 18 : n(fd, "gst_rate");
  if (fee <= 0) return { error: "Enter the professional fee" };
  const gst = Math.round(fee * gstRate) / 100;
  const total = Math.round((fee + gst + gov) * 100) / 100;
  const sb = await createSupabaseServer();
  const { data: o, error } = await sb.from("orders").update({ professional_fee: fee, government_fee: gov, gst_amount: gst, total, quote_note: nullable(s(fd, "quote_note")), quote_status: "sent", status: "quote_sent" }).eq("id", orderId).select("customer_id, order_number").single();
  if (error || !o) return fail(error) ?? { error: "Failed" };
  const admin = createSupabaseAdmin();
  await admin.from("order_items").delete().eq("order_id", orderId);
  await admin.from("order_items").insert([
    { order_id: orderId, description: "Professional fee", kind: "professional", amount: fee },
    ...(gst ? [{ order_id: orderId, description: `GST @ ${gstRate}% on professional fee`, kind: "gst", amount: gst }] : []),
    ...(gov ? [{ order_id: orderId, description: "Government fee (at actuals, no GST)", kind: "government", amount: gov }] : []),
  ]);
  await notify({ userId: o.customer_id, template: "status", vars: { order: o.order_number, status: "Quotation ready", message: `Quotation of ${inr(total, 2)} is ready for your review.` }, link: `/dashboard/orders/${orderId}`, whatsapp: true });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: "Quotation sent" };
}

export async function recordOfflinePayment(orderId: string, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("payments.manage");
  const amount = n(fd, "amount"); const reference = s(fd, "reference");
  if (amount <= 0 || !reference) return { error: "Amount and reference are required" };
  const sb = createSupabaseAdmin();
  const { data: o } = await sb.from("orders").select("customer_id, total, amount_paid").eq("id", orderId).single();
  if (!o) return { error: "Order not found" };
  if (amount > Number(o.total) - Number(o.amount_paid) + 0.01) return { error: "Amount exceeds the outstanding balance" };
  const { data: pay, error } = await sb.from("payments").insert({ order_id: orderId, customer_id: o.customer_id, amount, mode: "offline", status: "captured", method: s(fd, "method") || "bank transfer", reference, recorded_by: u.id }).select("id").single();
  if (error || !pay) return { error: error?.message ?? "Failed" };
  await sb.from("audit_logs").insert({ actor_id: u.id, action: "offline_payment", entity: "payments", entity_id: pay.id, after: { amount, reference } });
  await applyPaymentToOrder(sb, orderId, amount, pay.id);
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: "Payment recorded and invoice generated" };
}

export async function refundPayment(paymentId: string, orderId: string, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("payments.manage");
  const amount = n(fd, "amount"); const reason = s(fd, "reason");
  const sb = createSupabaseAdmin();
  const { data: p } = await sb.from("payments").select("*").eq("id", paymentId).single();
  if (!p || p.status !== "captured") return { error: "Only captured payments can be refunded" };
  const { data: prior } = await sb.from("refunds").select("amount").eq("payment_id", paymentId).neq("status", "failed");
  const refunded = (prior ?? []).reduce((a, r) => a + Number(r.amount), 0);
  if (amount <= 0 || amount > Number(p.amount) - refunded + 0.001) return { error: "Invalid refund amount" };
  let rzpId: string | null = null, status = "processed";
  if (p.mode === "online") {
    if (!isRazorpayConfigured()) return { error: "Razorpay is not configured" };
    try { const r = await rzpRefund(p.razorpay_payment_id, Math.round(amount * 100), { order_id: orderId, reason }); rzpId = r.id; status = r.status === "processed" ? "processed" : "initiated"; }
    catch (e) { return { error: String(e) }; }
  }
  await sb.from("refunds").insert({ payment_id: paymentId, amount, reason, razorpay_refund_id: rzpId, status, created_by: u.id });
  const full = refunded + amount >= Number(p.amount) - 0.001;
  await sb.from("payments").update({ status: full ? "refunded" : "partially_refunded" }).eq("id", paymentId);
  const { data: o } = await sb.from("orders").select("amount_paid").eq("id", orderId).single();
  const paid = Math.max(0, Number(o?.amount_paid ?? 0) - amount);
  await sb.from("orders").update({ amount_paid: paid, payment_status: paid === 0 ? "refunded" : "partially_refunded" }).eq("id", orderId);
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: p.mode === "online" ? "Refund initiated with Razorpay" : "Offline refund recorded" };
}

// ---------------------------------------------------------------- Customers
export async function saveCustomer(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("customers.manage");
  const patch = {
    full_name: s(fd, "full_name"), phone: nullable(s(fd, "phone")), entity_type: nullable(s(fd, "entity_type")), business_name: nullable(s(fd, "business_name")),
    gstin: nullable(s(fd, "gstin").toUpperCase()), pan: nullable(s(fd, "pan").toUpperCase()), address: nullable(s(fd, "address")), city: nullable(s(fd, "city")), state: nullable(s(fd, "state")), pincode: nullable(s(fd, "pincode")),
    is_active: fd.get("is_active") === "on",
  };
  if (patch.gstin) { const e = validateGstin(patch.gstin); if (e) return { error: `GSTIN: ${e}` }; }
  if (patch.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(patch.pan)) return { error: "PAN must look like ABCDE1234F" };
  if (id) {
    const sb = await createSupabaseServer();
    const { error } = await sb.from("profiles").update(patch).eq("id", id);
    if (error) return fail(error);
    revalidatePath(`/admin/customers/${id}`);
    return { ok: "Customer updated" };
  }
  // Manual creation: create auth user and send an invite / password setup email
  const email = s(fd, "email");
  if (!z.string().email().safeParse(email).success) return { error: "Valid email required" };
  const admin = createSupabaseAdmin();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: patch.full_name, phone: patch.phone, privacy_consent: false }, redirectTo: `${siteUrl()}/auth/callback?next=/reset-password` });
  if (error || !data.user) return { error: error?.message ?? "Could not create user" };
  await admin.from("profiles").update(patch).eq("id", data.user.id);
  await admin.from("audit_logs").insert({ actor_id: u.id, action: "create_customer", entity: "profiles", entity_id: data.user.id, after: { email } });
  redirect(`/admin/customers/${data.user.id}`);
}

/** Staff add a client themselves (e.g. from a GSTIN). Email is optional; a login invite is sent only if asked. */
export async function addClient(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("customers.manage");
  const full_name = s(fd, "full_name"), email = s(fd, "email").toLowerCase(), phone = s(fd, "phone").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const gstin = s(fd, "gstin").toUpperCase(), pan = s(fd, "pan").toUpperCase();
  if (full_name.length < 2) return { error: "Enter the client's name (or the business name)" };
  if (email && !z.string().email().safeParse(email).success) return { error: "Email address is not valid" };
  if (phone && !/^[6-9]\d{9}$/.test(phone)) return { error: "Mobile number must be 10 digits" };
  if (gstin) { const e = validateGstin(gstin); if (e) return { error: `GSTIN: ${e}` }; }
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) return { error: "PAN must look like ABCDE1234F" };
  if (!email && !phone && !gstin) return { error: "Enter at least one of GSTIN, mobile or email" };
  const admin = createSupabaseAdmin();
  if (gstin) { const { data: dup } = await admin.from("profiles").select("id, full_name").eq("gstin", gstin).limit(1).maybeSingle(); if (dup) return { error: `A client with GSTIN ${gstin} already exists (${dup.full_name || "unnamed"}). Open Customers and search for it.` }; }
  if (email) { const { data: dup } = await admin.from("profiles").select("id").ilike("email", email).limit(1).maybeSingle(); if (dup) return { error: `A client with email ${email} already exists` }; }
  const invite = fd.get("invite") === "on" && !!email;
  const meta = { full_name, phone: phone || null, privacy_consent: false };
  const placeholder = !email;
  const { data, error } = invite
    ? await admin.auth.admin.inviteUserByEmail(email, { data: meta, redirectTo: `${siteUrl()}/auth/callback?next=/reset-password` })
    : await admin.auth.admin.createUser({ email: email || `client-${crypto.randomUUID().slice(0, 12)}@no-email.invalid`, email_confirm: true, user_metadata: meta });
  if (error || !data.user) return { error: error?.message ?? "Could not create the client" };
  const patch = {
    full_name, phone: phone || null, email: placeholder ? null : email, gstin: gstin || null, pan: pan || null,
    entity_type: nullable(s(fd, "entity_type")), business_name: nullable(s(fd, "business_name")),
    address: nullable(s(fd, "address")), city: nullable(s(fd, "city")), state: nullable(s(fd, "state")), pincode: nullable(s(fd, "pincode")), is_active: true,
  };
  const { error: pe } = await admin.from("profiles").update(patch).eq("id", data.user.id);
  if (pe) { await admin.auth.admin.deleteUser(data.user.id); return { error: `Could not save the client: ${pe.message}` }; }
  await admin.from("audit_logs").insert({ actor_id: u.id, action: "create_customer", entity: "profiles", entity_id: data.user.id, after: { gstin: gstin || null, email: email || null, invited: invite, source: s(fd, "source") || "manual" } });
  revalidatePath("/admin/customers");
  redirect(`/admin/customers/${data.user.id}?created=1`);
}

/** Save or remove the GST lookup (AppyFlow) API key. Stored server-only; never sent back to the browser. */
export async function saveGstLookupKey(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("settings.manage");
  const admin = createSupabaseAdmin();
  if (fd.get("remove") === "1") {
    await admin.from("app_secrets").delete().eq("key", "gst_lookup_key");
    await admin.from("audit_logs").insert({ actor_id: u.id, action: "remove_gst_lookup_key", entity: "app_secrets", entity_id: null, after: null });
    revalidatePath("/admin/customers");
    return { ok: "GST lookup key removed" };
  }
  const key = s(fd, "gst_lookup_key").replace(/\s+/g, "");
  if (key.length < 8 || key.length > 300) return { error: "Paste the full key secret from your AppyFlow dashboard" };
  const { error } = await admin.from("app_secrets").upsert({ key: "gst_lookup_key", value: key, updated_by: u.id, updated_at: new Date().toISOString() });
  if (error) return { error: "Could not save the key. Please try again." };
  await admin.from("audit_logs").insert({ actor_id: u.id, action: "set_gst_lookup_key", entity: "app_secrets", entity_id: null, after: { set: true } });
  revalidatePath("/admin/customers");
  return { ok: "Key saved. Now type a GSTIN in Add client, click Check, then “Fetch name & address from GST”." };
}

// ---------------------------------------------------------------- Enquiries
export async function updateEnquiry(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("enquiries.manage");
  const sb = await createSupabaseServer();
  const { error } = await sb.from("enquiries").update({ status: s(fd, "status"), assigned_to: nullable(s(fd, "assigned_to")), follow_up_on: nullable(s(fd, "follow_up_on")), remarks: nullable(s(fd, "remarks")) }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/admin/enquiries");
  return { ok: "Saved" };
}

export async function addManualLead(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("enquiries.manage");
  const sb = await createSupabaseServer();
  const { error } = await sb.from("enquiries").insert({ name: s(fd, "name"), phone: s(fd, "phone"), email: nullable(s(fd, "email")), service_slug: nullable(s(fd, "service_slug")), message: nullable(s(fd, "message")), source: s(fd, "source") || "phone", consent: fd.get("consent") === "on" });
  if (error) return fail(error);
  revalidatePath("/admin/enquiries");
  return { ok: "Lead added" };
}

/** Converts an enquiry into a customer account (invite email) and a draft order for the chosen service. */
export async function convertEnquiry(id: string) {
  const u = await requireStaff("customers.manage");
  const admin = createSupabaseAdmin();
  const { data: e } = await admin.from("enquiries").select("*").eq("id", id).single();
  if (!e?.email) redirect(`/admin/enquiries?error=${encodeURIComponent("An email address is needed to create the customer account")}`);
  let customerId: string | undefined = (await admin.from("profiles").select("id").eq("email", e.email).maybeSingle()).data?.id;
  if (!customerId) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(e.email, { data: { full_name: e.name, phone: e.phone, privacy_consent: e.consent }, redirectTo: `${siteUrl()}/auth/callback?next=/reset-password` });
    if (error || !data.user) redirect(`/admin/enquiries?error=${encodeURIComponent(error?.message ?? "Invite failed")}`);
    customerId = data.user.id;
  }
  let orderId: string | null = null;
  if (e.service_slug) {
    const { data: svc } = await admin.from("services").select("*").eq("slug", e.service_slug).single();
    if (svc) {
      const rate = (await isGstRegistered()) ? Number(svc.gst_rate) : 0;
      const fee = Number(svc.special_price ?? svc.professional_fee), gst = Math.round(fee * rate) / 100, gov = Number(svc.government_fee);
      const quote = svc.pricing_type === "quote";
      const { data: o } = await admin.from("orders").insert({ customer_id: customerId, service_id: svc.id, title: svc.name, status: quote ? "quote_requested" : "payment_pending", is_quote: quote, quote_status: quote ? "requested" : null, payment_status: quote ? "not_applicable" : "unpaid", professional_fee: quote ? 0 : fee, gst_amount: quote ? 0 : gst, government_fee: quote ? 0 : gov, total: quote ? 0 : fee + gst + gov, answers: { enquiry: e.message ?? "" } }).select("id").single();
      orderId = o?.id ?? null;
      if (o && !quote) await admin.from("order_items").insert([{ order_id: o.id, description: "Professional fee", kind: "professional", amount: fee }, ...(gst > 0 ? [{ order_id: o.id, description: `GST @ ${rate}% on professional fee`, kind: "gst", amount: gst }] : []), ...(gov > 0 ? [{ order_id: o.id, description: "Government fee (at actuals, no GST)", kind: "government", amount: gov }] : [])]);
    }
  }
  await admin.from("enquiries").update({ status: "converted", converted_order_id: orderId }).eq("id", id);
  await admin.from("audit_logs").insert({ actor_id: u.id, action: "convert_enquiry", entity: "enquiries", entity_id: id, after: { customerId, orderId } });
  redirect(orderId ? `/admin/orders/${orderId}` : `/admin/customers/${customerId}`);
}

// ---------------------------------------------------------------- Services & pricing
export async function saveService(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff();
  if (!u.permissions.includes("services.manage") && !u.permissions.includes("pricing.manage")) return { error: "Not permitted" };
  const name = s(fd, "name");
  if (!name) return { error: "Name is required" };
  let questions: unknown = [], extras: unknown = [];
  try { questions = JSON.parse(s(fd, "booking_questions") || "[]"); extras = JSON.parse(s(fd, "additional_charges") || "[]"); } catch { return { error: "Booking questions / additional charges must be valid JSON" }; }
  const row = {
    category_id: s(fd, "category_id"), name, slug: slugify(s(fd, "slug") || name), short_description: s(fd, "short_description"), intro: nullable(s(fd, "intro")),
    who_needs: lines(s(fd, "who_needs")), benefits: lines(s(fd, "benefits")), documents_required: lines(s(fd, "documents_required")), eligibility: lines(s(fd, "eligibility")),
    process_steps: lines(s(fd, "process_steps")), inclusions: lines(s(fd, "inclusions")), exclusions: lines(s(fd, "exclusions")), faqs: faqLines(s(fd, "faqs")),
    turnaround: nullable(s(fd, "turnaround")), pricing_type: s(fd, "pricing_type") || "fixed", professional_fee: n(fd, "professional_fee"),
    special_price: s(fd, "special_price") ? n(fd, "special_price") : null, government_fee: n(fd, "government_fee"), government_fee_note: nullable(s(fd, "government_fee_note")),
    gst_rate: n(fd, "gst_rate"), booking_questions: questions, additional_charges: extras, allow_partial_payment: fd.get("allow_partial_payment") === "on",
    min_advance_percent: n(fd, "min_advance_percent") || 50, whatsapp_message: nullable(s(fd, "whatsapp_message")), image_url: nullable(s(fd, "image_url")),
    seo_title: nullable(s(fd, "seo_title")), seo_description: nullable(s(fd, "seo_description")), is_popular: fd.get("is_popular") === "on", is_active: fd.get("is_active") === "on", sort_order: n(fd, "sort_order"),
  };
  const sb = await createSupabaseServer();
  const { data, error } = id ? await sb.from("services").update(row).eq("id", id).select("id").single() : await sb.from("services").insert(row).select("id").single();
  if (error) return fail(error);
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/services/${data!.id}`);
  return { ok: "Service saved. Changes are live on the website." };
}

export async function toggleService(id: string, active: boolean) {
  await requireStaff("services.manage");
  const sb = await createSupabaseServer();
  await sb.from("services").update({ is_active: active }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function deleteService(id: string) {
  await requireStaff("services.manage");
  const sb = await createSupabaseServer();
  const { error } = await sb.from("services").delete().eq("id", id);
  if (error) await sb.from("services").update({ is_active: false }).eq("id", id); // has orders → deactivate instead
  revalidatePath("/", "layout");
  redirect("/admin/services");
}

export async function saveCategory(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("services.manage");
  const sb = await createSupabaseServer();
  const row = { name: s(fd, "name"), slug: slugify(s(fd, "slug") || s(fd, "name")), description: s(fd, "description"), icon: s(fd, "icon") || "Briefcase", sort_order: n(fd, "sort_order"), is_active: fd.get("is_active") === "on" };
  const { error } = id ? await sb.from("service_categories").update(row).eq("id", id) : await sb.from("service_categories").insert(row);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: "Category saved" };
}

export async function savePackage(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("pricing.manage");
  const sb = await createSupabaseServer();
  const row = { name: s(fd, "name"), slug: slugify(s(fd, "slug") || s(fd, "name")), tier: s(fd, "tier"), description: s(fd, "description"), price: n(fd, "price"), gst_rate: n(fd, "gst_rate") || 18, billing_period: s(fd, "billing_period"), features: lines(s(fd, "features")), sort_order: n(fd, "sort_order"), is_active: fd.get("is_active") === "on" };
  const { error } = id ? await sb.from("packages").update(row).eq("id", id) : await sb.from("packages").insert(row);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: "Package saved" };
}

export async function saveCoupon(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("pricing.manage");
  const sb = await createSupabaseServer();
  const row = {
    code: s(fd, "code").toUpperCase().replace(/[^A-Z0-9_-]/g, ""), description: nullable(s(fd, "description")), discount_type: s(fd, "discount_type"), value: n(fd, "value"),
    max_discount: s(fd, "max_discount") ? n(fd, "max_discount") : null, min_order: s(fd, "min_order") ? n(fd, "min_order") : null,
    valid_from: nullable(s(fd, "valid_from")), valid_to: nullable(s(fd, "valid_to")), usage_limit: s(fd, "usage_limit") ? n(fd, "usage_limit") : null, is_active: fd.get("is_active") === "on",
  };
  if (!row.code || row.value <= 0) return { error: "Code and a positive value are required" };
  const { error } = id ? await sb.from("coupons").update(row).eq("id", id) : await sb.from("coupons").insert(row);
  if (error) return fail(error);
  revalidatePath("/admin/pricing");
  return { ok: "Coupon saved" };
}

// ---------------------------------------------------------------- Staff
export async function createStaff(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("staff.manage");
  const email = s(fd, "email"), role = s(fd, "role"), full_name = s(fd, "full_name");
  if (!z.string().email().safeParse(email).success || !role || role === "customer") return { error: "Valid email and staff role required" };
  if (role === "super_admin" && u.role !== "super_admin") return { error: "Only a Super Admin can create another Super Admin" };
  const admin = createSupabaseAdmin();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name }, redirectTo: `${siteUrl()}/auth/callback?next=/reset-password` });
  if (error || !data.user) return { error: error?.message ?? "Invite failed" };
  await admin.from("profiles").update({ role, full_name, phone: nullable(s(fd, "phone")) }).eq("id", data.user.id);
  await admin.from("audit_logs").insert({ actor_id: u.id, action: "create_staff", entity: "profiles", entity_id: data.user.id, after: { email, role } });
  revalidatePath("/admin/staff");
  return { ok: `Invitation sent to ${email}` };
}

export async function updateStaff(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("staff.manage");
  if (id === u.id && s(fd, "role") !== u.role) return { error: "You cannot change your own role" };
  if (s(fd, "role") === "super_admin" && u.role !== "super_admin") return { error: "Only a Super Admin can grant Super Admin" };
  const sb = await createSupabaseServer();
  const { error } = await sb.from("profiles").update({ role: s(fd, "role"), is_active: fd.get("is_active") === "on" }).eq("id", id);
  if (error) return fail(error);
  const services = fd.getAll("service_ids").map(String);
  await sb.from("staff_service_assignments").delete().eq("staff_id", id);
  if (services.length) await sb.from("staff_service_assignments").insert(services.map((service_id) => ({ staff_id: id, service_id })));
  revalidatePath("/admin/staff");
  return { ok: "Staff updated" };
}

export async function assignCustomerToStaff(customerId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("staff.manage");
  const sb = await createSupabaseServer();
  await sb.from("staff_customer_assignments").delete().eq("customer_id", customerId);
  const ids = fd.getAll("staff_ids").map(String).filter(Boolean);
  if (ids.length) { const { error } = await sb.from("staff_customer_assignments").insert(ids.map((staff_id) => ({ staff_id, customer_id: customerId }))); if (error) return fail(error); }
  revalidatePath(`/admin/customers/${customerId}`);
  return { ok: "Assignments saved" };
}

export async function toggleRolePermission(role: string, permission: string, on: boolean) {
  await requireStaff("staff.manage");
  if (role === "super_admin") return;
  const sb = await createSupabaseServer();
  if (on) await sb.from("role_permissions").insert({ role, permission });
  else await sb.from("role_permissions").delete().eq("role", role).eq("permission", permission);
  revalidatePath("/admin/staff");
}

// ---------------------------------------------------------------- Content
export async function saveSetting(key: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("content.manage");
  const value: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) if (!k.startsWith("$")) value[k] = typeof v === "string" ? (/^\d+(\.\d+)?$/.test(v) && ["max_upload_mb", "retention_years"].includes(k) ? Number(v) : v) : v;
  const sb = await createSupabaseServer();
  const { error } = await sb.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: "Saved – changes are live" };
}

export async function saveFaq(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("content.manage");
  const sb = await createSupabaseServer();
  const row = { question: s(fd, "question"), answer: s(fd, "answer"), category: s(fd, "category") || "general", sort_order: n(fd, "sort_order"), is_published: fd.get("is_published") === "on" };
  const { error } = id ? await sb.from("faqs").update(row).eq("id", id) : await sb.from("faqs").insert(row);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: "FAQ saved" };
}

export async function deleteRow(table: "faqs" | "testimonials" | "compliance_dates" | "blog_posts" | "coupons" | "packages", id: string) {
  const perm = table === "coupons" || table === "packages" ? "pricing.manage" : "content.manage";
  await requireStaff(perm);
  const sb = await createSupabaseServer();
  await sb.from(table).delete().eq("id", id);
  revalidatePath("/", "layout");
}

export async function setTestimonialPublished(id: string, published: boolean) {
  await requireStaff("content.manage");
  const sb = await createSupabaseServer();
  await sb.from("testimonials").update({ is_published: published }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function saveComplianceDate(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("content.manage");
  const sb = await createSupabaseServer();
  const { error } = await sb.from("compliance_dates").insert({ title: s(fd, "title"), due_date: s(fd, "due_date"), category: s(fd, "category"), description: nullable(s(fd, "description")) });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: "Date added" };
}

export async function saveTemplate(key: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("settings.manage");
  const sb = await createSupabaseServer();
  const { error } = await sb.from("notification_templates").update({ subject: nullable(s(fd, "subject")), body: s(fd, "body"), is_active: fd.get("is_active") === "on", updated_at: new Date().toISOString() }).eq("key", key);
  if (error) return fail(error);
  revalidatePath("/admin/content");
  return { ok: "Template saved" };
}

export async function saveStage(code: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("settings.manage");
  const sb = await createSupabaseServer();
  const { error } = await sb.from("workflow_stages").update({ label: s(fd, "label"), customer_message: nullable(s(fd, "customer_message")), sort_order: n(fd, "sort_order") }).eq("code", code);
  if (error) return fail(error);
  revalidatePath("/admin/content");
  return { ok: "Stage saved" };
}

export async function savePost(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("content.manage");
  const status = s(fd, "status");
  const row = {
    title: s(fd, "title"), slug: slugify(s(fd, "slug") || s(fd, "title")), excerpt: nullable(s(fd, "excerpt")), content: s(fd, "content"), category: s(fd, "category"),
    featured_image: nullable(s(fd, "featured_image")), author: nullable(s(fd, "author")), applicable_fy: nullable(s(fd, "applicable_fy")), seo_title: nullable(s(fd, "seo_title")),
    seo_description: nullable(s(fd, "seo_description")), status, published_at: s(fd, "published_at") ? new Date(s(fd, "published_at")).toISOString() : status === "published" ? new Date().toISOString() : null,
  };
  if (!row.title || !row.category) return { error: "Title and category are required" };
  const sb = await createSupabaseServer();
  const { data, error } = id ? await sb.from("blog_posts").update(row).eq("id", id).select("id").single() : await sb.from("blog_posts").insert(row).select("id").single();
  if (error) return fail(error);
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/blog/${data!.id}`);
  return { ok: "Article saved" };
}

// ---------------------------------------------------------------- Tax rules
export async function saveTaxRules(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("tax_rules.manage");
  let parsed;
  try { parsed = taxRuleSetSchema.safeParse(JSON.parse(s(fd, "rules"))); } catch { return { error: "Invalid JSON" }; }
  if (!parsed.success) return { error: `Validation failed: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
  const verified = fd.get("verified") === "on";
  const rules = { ...parsed.data, verified, lastUpdated: new Date().toISOString().slice(0, 10) };
  const sb = await createSupabaseServer();
  const { error } = await sb.from("tax_rule_sets").upsert({ fy: rules.fy, rules, verified, is_active: fd.get("is_active") === "on", updated_by: u.id, updated_at: new Date().toISOString() });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: `Rules for FY ${rules.fy} saved${verified ? " and marked verified" : " (provisional)"}` };
}

export async function saveGstRate(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("tax_rules.manage");
  const rate = n(fd, "rate");
  if (rate < 0 || rate > 100) return { error: "Invalid rate" };
  const sb = await createSupabaseServer();
  const { error } = await sb.from("gst_rates").upsert({ rate, label: `${rate}%`, is_active: fd.get("is_active") === "on", sort_order: n(fd, "sort_order") });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: "GST rate saved" };
}

// ---------------------------------------------------------------- Support
export async function setTicketStatus(id: string, status: "open" | "answered" | "closed") {
  await requireStaff("support.manage");
  const sb = await createSupabaseServer();
  await sb.from("support_tickets").update({ status }).eq("id", id);
  revalidatePath("/admin/support");
}

export async function processDeletionRequest(customerId: string) {
  const u = await requireStaff("customers.manage");
  const admin = createSupabaseAdmin();
  // Anonymise personal data while retaining financial records required by law.
  const anonEmail = `deleted-${customerId.slice(0, 8)}@invalid.local`;
  await admin.from("profiles").update({ full_name: "Deleted user", email: anonEmail, phone: null, pan: null, gstin: null, address: null, city: null, pincode: null, business_name: null, is_active: false, marketing_consent: false }).eq("id", customerId);
  const { data: docs } = await admin.from("documents").select("id, storage_path").eq("customer_id", customerId).is("deleted_at", null).eq("is_deliverable", false);
  if (docs?.length) { await admin.storage.from("documents").remove(docs.map((d) => d.storage_path)); await admin.from("documents").update({ deleted_at: new Date().toISOString() }).in("id", docs.map((d) => d.id)); }
  await admin.auth.admin.updateUserById(customerId, { email: anonEmail, phone: "", user_metadata: {}, ban_duration: "876000h" });
  await admin.from("audit_logs").insert({ actor_id: u.id, action: "dpdp_erasure", entity: "profiles", entity_id: customerId });
  revalidatePath(`/admin/customers/${customerId}`);
}
