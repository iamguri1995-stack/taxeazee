import { Check } from "lucide-react";
import { fmtDateTime } from "@/lib/utils";
type Stage = { code: string; label: string; sort_order: number };
export function OrderTimeline({ stages, current, history }: { stages: Stage[]; current: string; history: { to_status: string; created_at: string }[] }) {
  const main = stages.filter((s) => !["cancelled", "quote_requested", "quote_sent", "enquiry_received"].includes(s.code)).sort((a, b) => a.sort_order - b.sort_order);
  const curOrder = stages.find((s) => s.code === current)?.sort_order ?? 0;
  if (current === "cancelled") return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">This order was cancelled.</p>;
  return (
    <ol className="space-y-0">
      {main.map((s, i) => {
        const done = s.sort_order < curOrder || current === "completed";
        const now = s.code === current;
        const when = history.filter((h) => h.to_status === s.code).at(-1)?.created_at;
        return (
          <li key={s.code} className="relative flex gap-3 pb-5 last:pb-0">
            {i < main.length - 1 && <span className={`absolute left-[11px] top-6 h-full w-0.5 ${done ? "bg-accent-500" : "bg-slate-200"}`} aria-hidden />}
            <span className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${done ? "border-accent-500 bg-accent-500 text-white" : now ? "border-brand-600 bg-white" : "border-slate-300 bg-white"}`}>{done ? <Check className="h-3.5 w-3.5" /> : now ? <span className="h-2 w-2 rounded-full bg-brand-600" /> : null}</span>
            <div className={now ? "font-semibold text-slate-900" : done ? "text-slate-700" : "text-slate-400"}><p className="text-sm">{s.label}{now && <span className="ml-2 badge bg-brand-50 text-brand-800">Current</span>}</p>{when && <p className="text-xs font-normal text-slate-500">{fmtDateTime(when)}</p>}</div>
          </li>
        );
      })}
    </ol>
  );
}
