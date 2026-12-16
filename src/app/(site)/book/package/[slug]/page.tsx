import { notFound } from "next/navigation";
import { getPackages } from "@/lib/data";
import { BookingPage } from "@/components/site/booking-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Book a package", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = (await getPackages()).find((x) => x.slug === slug);
  if (!p) notFound();
  return <BookingPage kind="package" slug={p.slug} title={`${p.name} package`} summary={p.description ?? ""} type="fixed" fee={p.price} gov={0} gst={p.gst_rate} questions={[{ key: "details", label: "Briefly describe your requirement (entity type, turnover, employees)", type: "textarea", required: true }]} documents={[]} extras={[]} />;
}
