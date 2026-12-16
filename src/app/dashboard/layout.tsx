import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { createSupabaseServer } from "@/lib/supabase/server";
import { AppShell, type NavItem } from "@/components/app/shell";
export const dynamic = "force-dynamic";
export const metadata = { title: "My Dashboard", robots: { index: false } };
export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  if (u.is_staff) redirect("/admin");
  const [s, sb] = await Promise.all([getSettings(), createSupabaseServer()]);
  const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", u.id).eq("channel", "in_app").is("read_at", null);
  const nav: NavItem[] = [
    { href: "/dashboard", label: "Overview", icon: "LayoutDashboard" }, { href: "/dashboard/orders", label: "My Services", icon: "ClipboardList" },
    { href: "/dashboard/documents", label: "My Documents", icon: "FolderLock" }, { href: "/dashboard/payments", label: "Payments & Invoices", icon: "Receipt" },
    { href: "/dashboard/support", label: "Support", icon: "LifeBuoy" }, { href: "/dashboard/notifications", label: "Notifications", icon: "Bell", badge: count ?? 0 },
    { href: "/dashboard/profile", label: "My Profile", icon: "UserRound" }, { href: "/services", label: "Book a service", icon: "PlusCircle" },
  ];
  return <AppShell brand={s.business.name} area="My account" nav={nav} user={{ name: u.full_name, role: "Customer" }}>{children}</AppShell>;
}
