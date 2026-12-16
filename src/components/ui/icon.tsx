import { Briefcase, Building2, ClipboardCheck, FileText, Landmark, Receipt, Users, type LucideIcon } from "lucide-react";
const MAP: Record<string, LucideIcon> = { FileText, Receipt, Landmark, Users, Building2, ClipboardCheck, Briefcase };
export function CategoryIcon({ name, className }: { name?: string | null; className?: string }) {
  const I = MAP[name ?? ""] ?? Briefcase;
  return <I className={className} aria-hidden />;
}
