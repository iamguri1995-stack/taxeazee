import Link from "next/link";
export const metadata = { title: "Setup required", robots: { index: false } };
export default function Setup() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <div className="card max-w-lg p-8">
        <h1 className="text-2xl font-bold">Backend not configured yet</h1>
        <p className="mt-3 text-slate-600">Accounts, bookings, payments and dashboards need the database. The site owner must set the Supabase and Razorpay environment variables (see <code>README.md</code> → Setup).</p>
        <p className="mt-3 text-slate-600">Public pages and calculators work in the meantime.</p>
        <Link href="/" className="btn-primary mt-6">Back to home</Link>
      </div>
    </main>
  );
}
