import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { AppShell, type NavItem } from "@/components/app/shell";
import { ROLE_LABELS } from "@/lib/types";
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  const s = await getSettings();
  const has = (p?: string) => !p || u.permissions.includes(p);
  const all: (NavItem & { perm?: string })[] = [
    { href: "/admin", label: "Dashboard", icon: "LayoutDashboard" },
    { href: "/admin/orders", label: "Orders & Applications", icon: "ClipboardList" },
    { href: "/admin/filings", label: "Return filing desk", icon: "FileSpreadsheet", perm: "orders.manage" },
    { href: "/admin/enquiries", label: "Enquiries & Leads", icon: "Inbox", perm: "enquiries.manage" },
    { href: "/admin/customers", label: "Customers", icon: "Users", perm: "customers.view_all" },
    { href: "/admin/payments", label: "Payments", icon: "IndianRupee", perm: "payments.view" },
    { href: "/admin/support", label: "Support tickets", icon: "LifeBuoy", perm: "support.manage" },
    { href: "/admin/services", label: "Services", icon: "Layers", perm: "services.manage" },
    { href: "/admin/pricing", label: "Packages & Coupons", icon: "Tags", perm: "pricing.manage" },
    { href: "/admin/content", label: "Website content", icon: "PanelsTopLeft", perm: "content.manage" },
    { href: "/admin/blog", label: "Knowledge centre", icon: "Newspaper", perm: "content.manage" },
    { href: "/admin/tax-rules", label: "Tax rules & GST rates", icon: "Calculator", perm: "tax_rules.manage" },
    { href: "/admin/reports", label: "Reports", icon: "BarChart3", perm: "reports.view" },
    { href: "/admin/staff", label: "Staff & roles", icon: "ShieldCheck", perm: "staff.manage" },
    { href: "/admin/audit", label: "Audit log", icon: "ScrollText", perm: "audit.view" },
  ];
  return <AppShell brand={s.business.name} area="Admin" nav={all.filter((n) => has(n.perm))} user={{ name: u.full_name, role: ROLE_LABELS[u.role] ?? u.role }}>{children}</AppShell>;
}
