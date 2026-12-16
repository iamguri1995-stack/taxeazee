"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/utils";

export type FormState = { error?: string; ok?: string } | undefined;
const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");
async function limited(kind: string) { return !rateLimit(`${kind}:${clientIp(await headers())}`, 10, 10 * 60_000); }

const password = z.string().min(8, "Password must be at least 8 characters").regex(/[A-Za-z]/, "Include a letter").regex(/\d/, "Include a number");

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: "The site is not connected to the database yet." };
  if (await limited("signup")) return { error: "Too many attempts. Please try again later." };
  const p = z.object({
    full_name: z.string().trim().min(2, "Enter your full name").max(100),
    phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
    email: z.string().email("Enter a valid email"),
    password,
    privacy: z.literal("on", { message: "Please accept the Privacy Policy and Terms" }),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const sb = await createSupabaseServer();
  const { data, error } = await sb.auth.signUp({
    email: p.data.email, password: p.data.password,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(safeNext(fd.get("next") || "/dashboard"))}`, data: { full_name: p.data.full_name, phone: p.data.phone, privacy_consent: true, marketing_consent: fd.get("marketing") === "on" } },
  });
  if (error) return { error: /already registered/i.test(error.message) ? "An account with this email already exists. Please log in instead." : error.message };
  // If email confirmation is switched off in Supabase, the user is signed in straight away.
  if (data.session) redirect(safeNext(fd.get("next") || "/dashboard"));
  return { ok: "Account created. Please check your email and click the verification link to activate your account." };
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: "The site is not connected to the database yet." };
  if (await limited("login")) return { error: "Too many attempts. Please wait a few minutes." };
  const email = String(fd.get("email") ?? ""), pw = String(fd.get("password") ?? "");
  const sb = await createSupabaseServer();
  const { error } = await sb.auth.signInWithPassword({ email, password: pw });
  if (error) return { error: error.message === "Email not confirmed" ? "Please verify your email first – check your inbox." : "Invalid email or password." };
  const { data: { user } } = await sb.auth.getUser();
  const { data: prof } = await sb.from("profiles").select("is_active, roles(is_staff)").eq("id", user!.id).single();
  if (prof && !prof.is_active) { await sb.auth.signOut(); return { error: "This account is deactivated. Please contact support." }; }
  const staff = Boolean((prof as unknown as { roles: { is_staff: boolean } | null })?.roles?.is_staff);
  const next = fd.get("next");
  redirect(next ? safeNext(next) : staff ? "/admin" : "/dashboard");
}

/** Mobile OTP login – works only after an SMS provider is configured in Supabase Auth (Phone provider). */
export async function sendOtp(_: FormState, fd: FormData): Promise<FormState> {
  if (await limited("otp")) return { error: "Too many attempts. Please wait a few minutes." };
  const phone = String(fd.get("phone") ?? "");
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: "Enter a valid 10-digit mobile number" };
  const sb = await createSupabaseServer();
  const { error } = await sb.auth.signInWithOtp({ phone: `+91${phone}`, options: { shouldCreateUser: false } });
  if (error) return { error: /provider|disabled|unsupported/i.test(error.message) ? "Mobile OTP login is not enabled yet. Please use email." : error.message };
  return { ok: "OTP sent" };
}

export async function verifyOtp(_: FormState, fd: FormData): Promise<FormState> {
  if (await limited("otpv")) return { error: "Too many attempts." };
  const sb = await createSupabaseServer();
  const { error } = await sb.auth.verifyOtp({ phone: `+91${fd.get("phone")}`, token: String(fd.get("token") ?? ""), type: "sms" });
  if (error) return { error: "Invalid or expired OTP." };
  redirect(safeNext(fd.get("next")));
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: "The site is not connected to the database yet." };
  if (await limited("forgot")) return { error: "Too many attempts. Please try later." };
  const email = String(fd.get("email") ?? "");
  const sb = await createSupabaseServer();
  await sb.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/callback?next=/reset-password` });
  return { ok: "If an account exists for this email, a reset link has been sent." };
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const p = password.safeParse(fd.get("password"));
  if (!p.success) return { error: p.error.issues[0].message };
  if (fd.get("password") !== fd.get("confirm")) return { error: "Passwords do not match" };
  const sb = await createSupabaseServer();
  const { error } = await sb.auth.updateUser({ password: p.data });
  if (error) return { error: error.message };
  return { ok: "Password updated successfully." };
}

export async function signInWithGoogle(fd: FormData) {
  if (!isSupabaseConfigured()) redirect("/setup-required");
  const sb = await createSupabaseServer();
  const { data, error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(safeNext(fd.get("next")))}` } });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}
