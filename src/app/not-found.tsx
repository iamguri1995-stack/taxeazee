import Link from "next/link";
export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center p-6 text-center">
      <div><p className="eyebrow">404</p><h1 className="mt-2 text-3xl font-bold">Page not found</h1><p className="mt-2 text-slate-600">The page you are looking for does not exist or has moved.</p>
        <div className="mt-6 flex justify-center gap-3"><Link href="/" className="btn-primary">Home</Link><Link href="/services" className="btn-outline">Services</Link></div></div>
    </main>
  );
}
