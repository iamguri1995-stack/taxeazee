"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { CategoryIcon } from "@/components/ui/icon";

type Cat = { slug: string; name: string; icon: string | null; description: string | null };
const LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/calculators/income-tax", label: "Tax Calculator" },
  { href: "/calculators/gst", label: "GST Calculator" },
  { href: "/compliance-calendar", label: "Calendar" },
  { href: "/blog", label: "Guides" },
];

export function HeaderClient({ name, categories, user }: { name: string; categories: Cat[]; user: { name: string; staff: boolean } | null }) {
  const [open, setOpen] = useState(false);
  const [svc, setSvc] = useState(false);
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-lg">
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-700 to-brand-900 font-display text-sm font-bold text-white shadow-sm">₹</span>
          <span className="whitespace-nowrap font-display text-lg font-bold text-slate-900">{name}</span>
        </Link>
        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main">
          <div className="relative" onMouseLeave={() => setSvc(false)}>
            <button className="btn-ghost whitespace-nowrap px-3" aria-expanded={svc} onClick={() => setSvc((v) => !v)} onMouseEnter={() => setSvc(true)}>
              Services <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
            {svc && (
              <div className="absolute left-0 top-full w-[640px] pt-2">
                <div className="card grid grid-cols-2 gap-1 p-3">
                  {categories.map((c) => (
                    <Link key={c.slug} href={`/services#${c.slug}`} onClick={() => setSvc(false)} className="flex gap-3 rounded-xl p-3 hover:bg-slate-50">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>
                      <span><span className="block text-sm font-semibold text-slate-900">{c.name}</span><span className="line-clamp-1 text-xs text-slate-500">{c.description}</span></span>
                    </Link>
                  ))}
                  <Link href="/services" onClick={() => setSvc(false)} className="col-span-2 mt-1 rounded-xl bg-slate-50 p-3 text-center text-sm font-semibold text-brand-700 hover:bg-brand-50">View all services →</Link>
                </div>
              </div>
            )}
          </div>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`btn-ghost whitespace-nowrap px-3 ${path.startsWith(l.href) ? "text-brand-700" : ""}`}>{l.label}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 whitespace-nowrap xl:flex">
          {user ? (
            <Link href={user.staff ? "/admin" : "/dashboard"} className="btn-primary">{user.staff ? "Admin panel" : "My dashboard"}</Link>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/contact" className="btn-primary">Free consultation</Link>
            </>
          )}
        </div>
        <button className="btn-ghost -mr-2 px-2 xl:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-200 bg-white xl:hidden">
          <nav className="container-x flex flex-col gap-1 py-4" aria-label="Mobile">
            <Link href="/services" className="rounded-lg px-3 py-2.5 font-semibold" onClick={() => setOpen(false)}>All services</Link>
            {categories.map((c) => (
              <Link key={c.slug} href={`/services#${c.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 pl-6 text-sm text-slate-600">
                <CategoryIcon name={c.icon} className="h-4 w-4" /> {c.name}
              </Link>
            ))}
            {LINKS.map((l) => <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2.5 font-medium" onClick={() => setOpen(false)}>{l.label}</Link>)}
            <Link href="/contact" className="rounded-lg px-3 py-2.5 font-medium" onClick={() => setOpen(false)}>Contact</Link>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {user ? <Link href={user.staff ? "/admin" : "/dashboard"} className="btn-primary col-span-2" onClick={() => setOpen(false)}>Open dashboard</Link> : <>
                <Link href="/login" className="btn-outline" onClick={() => setOpen(false)}>Log in</Link>
                <Link href="/register" className="btn-primary" onClick={() => setOpen(false)}>Sign up</Link>
              </>}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
