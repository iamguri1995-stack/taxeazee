import { notFound } from "next/navigation";
import { getService } from "@/lib/data";
import { BookingPage } from "@/components/site/booking-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Book a service", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const s = await getService((await params).slug);
  if (!s) notFound();
  return <BookingPage kind="service" slug={s.slug} title={s.name} summary={s.short_description} type={s.pricing_type} fee={s.special_price ?? s.professional_fee} gov={s.government_fee} gst={s.gst_rate} questions={s.booking_questions ?? []} documents={s.documents_required ?? []} extras={s.additional_charges ?? []} turnaround={s.turnaround} />;
}
