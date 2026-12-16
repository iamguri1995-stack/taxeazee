import Link from "next/link";
import { LoginForm } from "@/components/forms/auth-forms";
export const metadata = { title: "Log in", robots: { index: false } };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (<><h1 className="text-3xl font-bold">Welcome back</h1><p className="mb-8 mt-2 text-slate-600">Log in to track your services and documents.</p>
    {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Sign-in failed. Please try again.</p>}
    <LoginForm next={next} /><p className="mt-6 text-center text-sm text-slate-600">New here? <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-brand-700">Create an account</Link></p></>);
}
