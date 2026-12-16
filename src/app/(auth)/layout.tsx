import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/ui/logo";
import { getSettings } from "@/lib/data";
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <main id="main" className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-800 to-brand-950 p-12 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-bold"><LogoMark className="h-9 w-9" /><Wordmark name={s.business.name} dark /></Link>
        <div><p className="font-display text-4xl font-bold leading-tight">Your Taxes. Your Business.<br />Your Compliance. <span className="text-accent-300">Simplified.</span></p>
          <ul className="mt-8 space-y-3 text-brand-100"><li>✓ Track every service in one dashboard</li><li>✓ Private, secure document vault</li><li>✓ Download invoices and acknowledgements anytime</li></ul></div>
        <p className="text-sm text-brand-300">We never ask for government portal passwords or OTPs.</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12"><div className="w-full max-w-md"><Link href="/" className="mb-8 flex items-center gap-2.5 font-display text-xl font-bold text-slate-900 lg:hidden"><LogoMark className="h-9 w-9" /><Wordmark name={s.business.name} /></Link>{children}</div></div>
    </main>
  );
}
