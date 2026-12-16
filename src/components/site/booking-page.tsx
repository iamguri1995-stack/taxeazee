import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { isAdminConfigured } from "@/lib/supabase/config";
import { buildQuote } from "@/lib/pricing";
import { Breadcrumbs } from "@/components/ui/misc";
import { BookingWizard } from "@/components/forms/booking-wizard";
import type { BookingQuestion } from "@/lib/types";

export async function BookingPage(p: { kind: "service" | "package"; slug: string; title: string; summary: string; type: string; fee: number; gov: number; gst: number; questions: BookingQuestion[]; documents: string[]; extras: { label: string; amount: number; optional?: boolean }[]; turnaround?: string | null }) {
  const user = await getSessionUser();
  const next = p.kind === "service" ? `/book/${p.slug}` : `/book/package/${p.slug}`;
  const q = p.type === "quote" ? null : buildQuote({ professionalFee: p.fee, governmentFee: p.gov, gstRate: p.gst, additionalCharges: p.extras.filter((e) => !e.optional) });
  return (
    <div className="container-x max-w-3xl py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Book", href: next }, { name: p.title, href: next }]} />
      <h1 className="text-3xl font-bold">Book: {p.title}</h1>
      <p className="mb-8 mt-2 text-slate-600">{p.summary}{p.turnaround && ` · ${p.turnaround}`}</p>
      {!isAdminConfigured() ? (
        <div className="card p-6"><p className="font-semibold">Online booking is not enabled yet.</p><p className="mt-1 text-sm text-slate-600">Please contact us to book this service.</p><Link href="/contact" className="btn-primary mt-4">Contact us</Link></div>
      ) : !user ? (
        <div className="card p-6 text-center">
          <p className="text-lg font-semibold">Log in or create a free account to continue</p>
          <p className="mt-1 text-sm text-slate-600">Your account lets you upload documents securely, pay online and track progress.</p>
          <div className="mt-5 flex justify-center gap-3"><Link href={`/login?next=${encodeURIComponent(next)}`} className="btn-outline">Log in</Link><Link href={`/register?next=${encodeURIComponent(next)}`} className="btn-primary">Create account</Link></div>
        </div>
      ) : (
        <BookingWizard kind={p.kind} slug={p.slug} title={p.title} isQuote={p.type === "quote"} questions={p.questions} initialQuote={q} documents={p.documents} extras={p.extras} />
      )}
    </div>
  );
}
