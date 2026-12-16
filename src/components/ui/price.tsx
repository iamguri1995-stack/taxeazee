import { inr } from "@/lib/pricing";
import type { Service } from "@/lib/types";
export function priceLabel(s: Pick<Service, "pricing_type" | "professional_fee" | "special_price">) {
  if (s.pricing_type === "quote") return { main: "Custom quote", prefix: "" };
  const fee = s.special_price ?? s.professional_fee;
  return { main: inr(fee), prefix: s.pricing_type === "starting" ? "Starts at" : "" };
}
export function PriceTag({ s, size = "md" }: { s: Service; size?: "md" | "lg" }) {
  const p = priceLabel(s);
  return (
    <div>
      {p.prefix && <span className="block text-xs text-slate-500">{p.prefix}</span>}
      <span className={size === "lg" ? "text-3xl font-bold text-slate-900" : "text-lg font-bold text-slate-900"}>
        {p.main}
        {s.special_price != null && s.pricing_type !== "quote" && <s className="ml-2 text-sm font-normal text-slate-400">{inr(s.professional_fee)}</s>}
      </span>
      {s.pricing_type !== "quote" && <span className="block text-xs text-slate-500">{s.gst_rate > 0 ? `+ GST ${s.gst_rate}% on fee` : "No GST"}{s.government_fee > 0 ? ` + ${inr(s.government_fee)} govt. fee` : ""}</span>}
    </div>
  );
}
