import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import type { Service } from "@/lib/types";
import { PriceTag } from "@/components/ui/price";
export function ServiceCard({ s }: { s: Service }) {
  return (
    <Link data-reveal href={`/services/${s.slug}`} className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900 group-hover:text-brand-700">{s.name}</h3>
        {s.is_popular && <span className="badge shrink-0 bg-accent-50 text-accent-700">Popular</span>}
      </div>
      <p className="mb-4 line-clamp-2 text-sm text-slate-600">{s.short_description}</p>
      {s.turnaround && <p className="mb-4 flex items-center gap-1.5 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" aria-hidden />{s.turnaround}</p>}
      <div className="mt-auto flex items-end justify-between gap-2 border-t border-slate-100 pt-4">
        <PriceTag s={s} />
        <span className="flex items-center gap-1 text-sm font-semibold text-brand-700">Details <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden /></span>
      </div>
    </Link>
  );
}
