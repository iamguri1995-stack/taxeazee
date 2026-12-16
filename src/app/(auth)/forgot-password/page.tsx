import Link from "next/link";
import { ForgotForm } from "@/components/forms/auth-forms";
export const metadata = { title: "Forgot password", robots: { index: false } };
export default function Page() { return (<><h1 className="text-3xl font-bold">Reset your password</h1><p className="mb-8 mt-2 text-slate-600">We will email you a secure link.</p><ForgotForm /><p className="mt-6 text-center text-sm"><Link href="/login" className="text-brand-700">Back to login</Link></p></>); }
