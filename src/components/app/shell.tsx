"use client";
import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/ui/logo";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOut, Menu, X, LayoutDashboard, ClipboardList, FolderLock, Receipt, LifeBuoy, Bell, UserRound, PlusCircle, Inbox, Users, IndianRupee, Layers, Tags, PanelsTopLeft, Newspaper, Calculator, BarChart3, ShieldCheck, ScrollText, FileSpreadsheet, type LucideIcon } from "lucide-react";

const ICONS = { LayoutDashboard, ClipboardList, FolderLock, Receipt, LifeBuoy, Bell, UserRound, PlusCircle, Inbox, Users, IndianRupee, Layers, Tags, PanelsTopLeft, Newspaper, Calculator, BarChart3, ShieldCheck, ScrollText, FileSpreadsheet } satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };
export function AppShell({ brand, area, nav, user, children }: { brand: string; area: string; nav: NavItem[]; user: { name: string; role: string }; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (h: string) => (h === "/dashboard" || h === "/admin" ? path === h : path.startsWith(h));
  const Nav = (
    <nav className="flex flex-col gap-0.5 p-3" aria-label={area}>
      {nav.map((n) => {
        const I = ICONS[n.icon];
        return (
          <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={active(n.href) ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active(n.href) ? "bg-brand-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
            <I className="h-[18px] w-[18px]" aria-hidden /> <span className="flex-1">{n.label}</span>
            {n.badge ? <span className={`rounded-full px-2 text-xs ${active(n.href) ? "bg-white/20" : "bg-accent-100 text-accent-800"}`}>{n.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <Link href="/" className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5"><LogoMark className="h-8 w-8 shrink-0" /><Wordmark name={brand} className="truncate font-display font-bold text-slate-900" /></Link>
        <p className="px-6 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{area}</p>
        <div className="flex-1 overflow-y-auto">{Nav}</div>
        <div className="border-t border-slate-200 p-4"><p className="truncate text-sm font-semibold text-slate-900">{user.name || "Account"}</p><p className="text-xs text-slate-500">{user.role}</p>
          <form action="/auth/signout" method="post"><button className="btn-ghost btn-sm mt-2 w-full justify-start px-0"><LogOut className="h-4 w-4" />Sign out</button></form></div>
      </aside>
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <span className="flex items-center gap-2"><LogoMark className="h-7 w-7" /><Wordmark name={brand} className="font-display font-bold" /></span>
        <button className="btn-ghost px-2" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      </header>
      {open && <div className="fixed inset-x-0 top-14 z-20 max-h-[80vh] overflow-y-auto border-b border-slate-200 bg-white shadow-lift lg:hidden">{Nav}<form action="/auth/signout" method="post" className="p-3"><button className="btn-outline w-full">Sign out</button></form></div>}
      <main id="main" className="lg:pl-64"><div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div></main>
    </div>
  );
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>{sub && <p className="mt-1 text-slate-600">{sub}</p>}</div>{actions}</div>;
}
export function Stat({ label, value, hint, tone = "brand" }: { label: string; value: string | number; hint?: string; tone?: "brand" | "accent" | "amber" | "slate" }) {
  const t = { brand: "text-brand-700", accent: "text-accent-700", amber: "text-amber-600", slate: "text-slate-900" }[tone];
  return <div className="card p-5"><p className="text-sm text-slate-500">{label}</p><p className={`mt-1 text-2xl font-bold ${t}`}>{value}</p>{hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}</div>;
}
const TONES: Record<string, string> = {
  completed: "bg-accent-100 text-accent-800", filed: "bg-accent-100 text-accent-800", paid: "bg-accent-100 text-accent-800", captured: "bg-accent-100 text-accent-800", approved: "bg-accent-100 text-accent-800", converted: "bg-accent-100 text-accent-800", published: "bg-accent-100 text-accent-800", fulfilled: "bg-accent-100 text-accent-800", answered: "bg-accent-100 text-accent-800", processed: "bg-accent-100 text-accent-800",
  payment_pending: "bg-amber-100 text-amber-800", unpaid: "bg-amber-100 text-amber-800", partial: "bg-amber-100 text-amber-800", documents_required: "bg-amber-100 text-amber-800", customer_approval: "bg-amber-100 text-amber-800", pending: "bg-amber-100 text-amber-800", quote_sent: "bg-amber-100 text-amber-800", follow_up: "bg-amber-100 text-amber-800", created: "bg-amber-100 text-amber-800", open: "bg-amber-100 text-amber-800", draft: "bg-slate-100 text-slate-700",
  sent_for_approval: "bg-amber-100 text-amber-800", changes_requested: "bg-red-100 text-red-700",
  failed: "bg-red-100 text-red-700", cancelled: "bg-red-100 text-red-700", rejected: "bg-red-100 text-red-700", refunded: "bg-red-100 text-red-700", closed: "bg-slate-100 text-slate-700",
};
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge ${TONES[status] ?? "bg-brand-50 text-brand-800"}`}>{label ?? status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</span>;
}
