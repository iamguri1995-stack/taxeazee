import Link from "next/link";
import { RegisterForm } from "@/components/forms/auth-forms";
export const metadata = { title: "Create account", robots: { index: false } };
export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (<><h1 className="text-3xl font-bold">Create your account</h1><p className="mb-8 mt-2 text-slate-600">Book services, upload documents and track everything in one place.</p><RegisterForm next={next} /><p className="mt-6 text-center text-sm text-slate-600">Already registered? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-brand-700">Log in</Link></p></>);
}
