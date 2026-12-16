"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { forgotPassword, resetPassword, sendOtp, signIn, signInWithGoogle, signUp, verifyOtp, type FormState } from "@/lib/actions/auth";

export function Submit({ children, className = "btn-primary w-full" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending}>{pending && <Loader2 className="h-4 w-4 animate-spin" />}{children}</button>;
}
export function Msg({ s }: { s: FormState }) {
  if (!s) return null;
  return s.error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{s.error}</p> : s.ok ? <p role="status" className="rounded-lg bg-accent-50 p-3 text-sm text-accent-800">{s.ok}</p> : null;
}
function Google({ next }: { next?: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next ?? ""} />
      <button className="btn-outline w-full"><svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8C3.9 20.5 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.7 14.1c-.2-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1V7.1H2.1C1.4 8.6 1 10.2 1 12s.4 3.4 1.1 4.9l3.6-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2C17.5 2.1 15 1 12 1 7.7 1 3.9 3.5 2.1 7.1l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z"/></svg>Continue with Google</button>
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<"email" | "otp">("email");
  const [s, act] = useActionState(signIn, undefined);
  const [os, sendAct] = useActionState(sendOtp, undefined);
  const [vs, verifyAct] = useActionState(verifyOtp, undefined);
  const [phone, setPhone] = useState("");
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        <button type="button" onClick={() => setMode("email")} className={`rounded-lg py-2 ${mode === "email" ? "bg-white shadow-sm" : "text-slate-600"}`}>Email</button>
        <button type="button" onClick={() => setMode("otp")} className={`rounded-lg py-2 ${mode === "otp" ? "bg-white shadow-sm" : "text-slate-600"}`}>Mobile OTP</button>
      </div>
      {mode === "email" ? (
        <form action={act} className="space-y-4">
          <input type="hidden" name="next" value={next ?? ""} />
          <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
          <div><div className="flex justify-between"><label className="label" htmlFor="password">Password</label><Link href="/forgot-password" className="text-sm text-brand-700">Forgot?</Link></div><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
          <Msg s={s} /><Submit>Log in</Submit>
        </form>
      ) : os?.ok ? (
        <form action={verifyAct} className="space-y-4">
          <input type="hidden" name="phone" value={phone} /><input type="hidden" name="next" value={next ?? "/dashboard"} />
          <div><label className="label" htmlFor="token">Enter the 6-digit OTP sent to +91 {phone}</label><input id="token" name="token" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" className="input tracking-[.5em]" /></div>
          <Msg s={vs} /><Submit>Verify & log in</Submit>
        </form>
      ) : (
        <form action={sendAct} className="space-y-4">
          <div><label className="label" htmlFor="phone">Registered mobile number</label><input id="phone" name="phone" inputMode="numeric" maxLength={10} pattern="[6-9]\d{9}" required value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} className="input" /></div>
          <Msg s={os} /><Submit>Send OTP</Submit>
        </form>
      )}
      <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />OR<span className="h-px flex-1 bg-slate-200" /></div>
      <Google next={next} />
    </div>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [s, act] = useActionState(signUp, undefined);
  if (s?.ok) return <Msg s={s} />;
  return (
    <div className="space-y-5">
      <form action={act} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <div><label className="label" htmlFor="full_name">Full name</label><input id="full_name" name="full_name" required autoComplete="name" className="input" /></div>
        <div><label className="label" htmlFor="phone">Mobile number</label><input id="phone" name="phone" inputMode="numeric" maxLength={10} pattern="[6-9]\d{9}" required autoComplete="tel-national" className="input" /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="input" /><p className="mt-1 text-xs text-slate-500">At least 8 characters with a letter and a number.</p></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="privacy" required className="mt-0.5 h-4 w-4" /><span>I agree to the <Link href="/terms" className="text-brand-700 underline">Terms</Link> and consent to processing of my data as per the <Link href="/privacy" className="text-brand-700 underline">Privacy Policy</Link>.</span></label>
        <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" name="marketing" className="mt-0.5 h-4 w-4" /><span>Send me due-date reminders and updates (optional; you can opt out anytime).</span></label>
        <Msg s={s} /><Submit>Create account</Submit>
      </form>
      <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />OR<span className="h-px flex-1 bg-slate-200" /></div>
      <Google next={next} />
    </div>
  );
}

export function ForgotForm() {
  const [s, act] = useActionState(forgotPassword, undefined);
  return <form action={act} className="space-y-4"><div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" /></div><Msg s={s} /><Submit>Send reset link</Submit></form>;
}
export function ResetForm() {
  const [s, act] = useActionState(resetPassword, undefined);
  return (
    <form action={act} className="space-y-4">
      <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
      <div><label className="label" htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
      <Msg s={s} />{s?.ok ? <Link href="/dashboard" className="btn-primary w-full">Go to dashboard</Link> : <Submit>Update password</Submit>}
    </form>
  );
}
