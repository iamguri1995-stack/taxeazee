"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff, requireUser } from "@/lib/auth";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { notify, notifyAdmin } from "@/lib/notify";
import type { FormState } from "./auth";

const LABEL: Record<string, string> = { GSTR1: "GSTR-1", GSTR3B: "GSTR-3B", ITR: "Income tax return", TDS: "TDS return", OTHER: "Return" };

export async function sendFilingForApproval(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders.manage");
  const sb = await createSupabaseServer();
  const { data: f } = await sb.from("return_filings").select("id, customer_id, order_id, return_type, period, issues").eq("id", id).maybeSingle();
  if (!f) return { error: "Not found" };
  if ((f.issues as { level: string }[]).some((i) => i.level === "error")) return { error: "Fix the errors and upload the corrected file first" };
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000);
  const { error } = await sb.from("return_filings").update({ status: "sent_for_approval", customer_note: null, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  const title = `${LABEL[f.return_type]}${f.period ? ` (${f.period})` : ""}`;
  if (f.order_id) {
    const admin = createSupabaseAdmin();
    const { data: o } = await admin.from("orders").select("order_number").eq("id", f.order_id).single();
    await sb.from("orders").update({ status: "customer_approval" }).eq("id", f.order_id);
    await sb.from("order_notes").insert({ order_id: f.order_id, author_id: u.id, body: `Draft ${title} is ready for your review. Please check the summary on this page and approve it, or tell us what to change.${note ? `\n\n${note}` : ""}`, is_internal: false });
    await notify({ userId: f.customer_id, template: "status", vars: { order: o?.order_number ?? "", status: "Draft ready for your approval", message: `Please review and approve your draft ${title}.` }, link: `/dashboard/orders/${f.order_id}`, whatsapp: true });
  }
  revalidatePath(`/admin/filings/${id}`);
  return { ok: "Sent to the client for approval" };
}

export async function markFilingFiled(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireStaff("orders.manage");
  const ack = String(fd.get("ack_number") ?? "").trim().slice(0, 60);
  const filedOn = String(fd.get("filed_on") ?? "") || new Date().toISOString().slice(0, 10);
  if (!ack) return { error: "Enter the ARN / acknowledgement number from the portal" };
  const sb = await createSupabaseServer();
  const { data: f } = await sb.from("return_filings").select("customer_id, order_id, return_type, period, status").eq("id", id).maybeSingle();
  if (!f) return { error: "Not found" };
  if (f.order_id && f.status !== "approved" && fd.get("override") !== "on") return { error: "The client has not approved this draft yet. Tick the box to record filing anyway." };
  await sb.from("return_filings").update({ status: "filed", ack_number: ack, filed_on: filedOn, updated_at: new Date().toISOString() }).eq("id", id);
  if (f.order_id) {
    await sb.from("orders").update({ status: "filed", acknowledgement_number: ack, filed_on: filedOn }).eq("id", f.order_id);
    const { data: o } = await sb.from("orders").select("order_number, title").eq("id", f.order_id).single();
    await sb.from("order_notes").insert({ order_id: f.order_id, author_id: u.id, body: `${LABEL[f.return_type]} filed on ${filedOn}. Acknowledgement / ARN: ${ack}`, is_internal: false });
    await notify({ userId: f.customer_id, template: "filed", vars: { order: o?.order_number ?? "", service: o?.title ?? "", status: "Filed Successfully", message: "", ack }, link: `/dashboard/orders/${f.order_id}`, whatsapp: true });
  }
  revalidatePath(`/admin/filings/${id}`);
  return { ok: "Recorded as filed" };
}

export async function deleteFiling(id: string) {
  await requireStaff("orders.manage");
  const sb = await createSupabaseServer();
  const { data: f } = await sb.from("return_filings").select("source_path, output_path, status").eq("id", id).maybeSingle();
  if (!f || f.status === "filed") return;
  await createSupabaseAdmin().storage.from("filings").remove([f.source_path, ...(f.output_path ? [f.output_path] : [])]);
  await sb.from("return_filings").delete().eq("id", id);
  revalidatePath("/admin/filings");
  redirect("/admin/filings");
}

/** Customer approves the draft or asks for changes. */
export async function respondToFiling(id: string, approve: boolean, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  const admin = createSupabaseAdmin();
  const { data: f } = await admin.from("return_filings").select("customer_id, order_id, return_type, period, status").eq("id", id).maybeSingle();
  if (!f || f.customer_id !== u.id) return { error: "Not found" };
  if (f.status !== "sent_for_approval") return { error: "This draft is not awaiting your approval" };
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000);
  if (!approve && !note) return { error: "Please tell us what should be changed" };
  await admin.from("return_filings").update({ status: approve ? "approved" : "changes_requested", customer_note: note || null, updated_at: new Date().toISOString() }).eq("id", id);
  if (f.order_id) {
    await admin.from("order_notes").insert({ order_id: f.order_id, author_id: u.id, body: approve ? `I approve the draft ${LABEL[f.return_type]}.${note ? ` ${note}` : ""}` : `Changes requested: ${note}`, is_internal: false });
    if (approve) await admin.from("orders").update({ status: "ready_for_filing" }).eq("id", f.order_id);
    revalidatePath(`/dashboard/orders/${f.order_id}`);
  }
  await notifyAdmin(`${approve ? "Approved" : "Changes requested"}: ${LABEL[f.return_type]} ${f.period ?? ""}`, `${u.full_name} ${approve ? "approved the draft" : "asked for changes"}.${note ? `\n\n${note}` : ""}`);
  return { ok: approve ? "Thank you – approved. We will file it and share the acknowledgement." : "Sent to our team. We will update the draft." };
}
