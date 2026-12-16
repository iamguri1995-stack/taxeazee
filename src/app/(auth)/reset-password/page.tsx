import { ResetForm } from "@/components/forms/auth-forms";
export const metadata = { title: "Set new password", robots: { index: false } };
export default function Page() { return (<><h1 className="text-3xl font-bold">Set a new password</h1><p className="mb-8 mt-2 text-slate-600">Choose a strong password you don’t use elsewhere.</p><ResetForm /></>); }
