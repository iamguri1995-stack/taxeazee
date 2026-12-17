import "server-only";
import { entityFromConstitution } from "@/lib/filing/gstin";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { isAdminConfigured } from "@/lib/supabase/config";

/**
 * Optional online GSTIN lookup through a provider the firm subscribes to (GSP / verification API).
 * Not active until these server-only environment variables are set in Vercel:
 *   GST_LOOKUP_URL         e.g. https://api.provider.example/gstin/{gstin}   ({gstin} is replaced;
 *                          put {key} in the URL instead if the provider takes the key as a query parameter)
 *   GST_LOOKUP_KEY         the provider's API key (secret)
 *   GST_LOOKUP_KEY_HEADER  header for the key, default "x-api-key" (use "Authorization" for Bearer keys)
 *   GST_LOOKUP_KEY_PREFIX  optional, e.g. "Bearer "
 *   GST_LOOKUP_METHOD      GET (default) or POST
 *   GST_LOOKUP_BODY        for POST, e.g. {"gstin":"{gstin}"}
 * Most providers pass through the GSTN taxpayer-search fields (lgnm, tradeNam, sts, ctb, pradr…);
 * the parser below also accepts common camelCase / snake_case variants.
 */
/** AppyFlow is the default provider; GST_LOOKUP_URL overrides it. */
export const APPYFLOW_URL = "https://appyflow.in/api/verifyGST?gstNo={gstin}&key_secret={key}";

/** The key comes from the GST_LOOKUP_KEY env var, or from the admin panel (table app_secrets, server-only). */
async function getConfig(): Promise<{ url: string; key: string } | null> {
  const url = process.env.GST_LOOKUP_URL || APPYFLOW_URL;
  let key = process.env.GST_LOOKUP_KEY || "";
  if (!key && isAdminConfigured()) {
    const { data } = await createSupabaseAdmin().from("app_secrets").select("value").eq("key", "gst_lookup_key").maybeSingle();
    key = data?.value ?? "";
  }
  return key ? { url, key } : null;
}
export const isGstLookupConfigured = async () => Boolean(await getConfig());

export interface GstLookupResult { legalName: string; tradeName: string; status: string; constitution: string; entityType: string | null; registeredOn: string; address: string; city: string; pincode: string; state: string }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const pick = (o: Obj, ...keys: string[]) => { for (const k of keys) { const v = o[k]; if (typeof v === "string" && v.trim()) return v.trim(); } return ""; };

/** Find the object that holds the taxpayer details, wherever the provider nests it. */
function findRecord(v: unknown, depth = 0): Obj | null {
  if (depth > 6) return null;
  if (isObj(v)) {
    if (["lgnm", "legalName", "legal_name", "legal_name_of_business", "legalNameOfBusiness"].some((k) => typeof v[k] === "string")) return v;
    for (const x of Object.values(v)) { const r = findRecord(x, depth + 1); if (r) return r; }
  } else if (Array.isArray(v)) for (const x of v) { const r = findRecord(x, depth + 1); if (r) return r; }
  return null;
}

export function parseGstLookup(body: unknown): GstLookupResult | null {
  const r = findRecord(body); if (!r) return null;
  const pradr = isObj(r.pradr) ? r.pradr : isObj(r.principalPlaceOfBusiness) ? r.principalPlaceOfBusiness : null;
  const addr = pradr && isObj(pradr.addr) ? pradr.addr : null;
  let address = "", city = "", pincode = "", state = "";
  if (addr) {
    address = [pick(addr, "bno"), pick(addr, "flno"), pick(addr, "bnm"), pick(addr, "st"), pick(addr, "loc")].filter(Boolean).join(", ");
    city = pick(addr, "city", "dst", "loc"); pincode = pick(addr, "pncd"); state = pick(addr, "stcd");
  } else {
    address = (pradr && pick(pradr, "adr", "address")) || pick(r, "principal_place_address", "principalPlaceAddress", "address", "adr");
    city = pick(r, "city", "district"); pincode = pick(r, "pincode", "pin_code") || (address.match(/\b\d{6}\b/)?.[0] ?? ""); state = pick(r, "state", "state_name");
  }
  const constitution = pick(r, "ctb", "constitution", "constitutionOfBusiness", "constitution_of_business");
  return {
    legalName: pick(r, "lgnm", "legalName", "legal_name", "legal_name_of_business", "legalNameOfBusiness"),
    tradeName: pick(r, "tradeNam", "tradeName", "trade_name", "trade_name_of_business"),
    status: pick(r, "sts", "status", "gstin_status", "gstinStatus"),
    constitution, entityType: entityFromConstitution(constitution),
    registeredOn: pick(r, "rgdt", "registrationDate", "date_of_registration", "dateOfRegistration"),
    address, city, pincode, state,
  };
}

export async function lookupGstin(gstin: string): Promise<{ ok: true; data: GstLookupResult } | { ok: false; error: string }> {
  const cfg = await getConfig();
  if (!cfg) return { ok: false, error: "Online GST lookup is not set up." };
  const keyInUrl = cfg.url.includes("{key}");
  const url = cfg.url.replace("{gstin}", encodeURIComponent(gstin)).replace("{key}", encodeURIComponent(cfg.key));
  const method = (process.env.GST_LOOKUP_METHOD || "GET").toUpperCase() === "POST" ? "POST" : "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (!keyInUrl) headers[process.env.GST_LOOKUP_KEY_HEADER || "x-api-key"] = `${process.env.GST_LOOKUP_KEY_PREFIX ?? ""}${cfg.key}`;
  let body: string | undefined;
  if (method === "POST") { headers["Content-Type"] = "application/json"; body = (process.env.GST_LOOKUP_BODY || '{"gstin":"{gstin}"}').replace("{gstin}", gstin); }
  try {
    const res = await fetch(url, { method, headers, body, cache: "no-store", signal: AbortSignal.timeout(12000) });
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: `The GST lookup service answered ${res.status}. Check the API key and credits.` };
    const j = (json ?? {}) as Record<string, unknown>;
    if (j.error === true || j.status === false || j.success === false) return { ok: false, error: `GST lookup service: ${String(j.message ?? j.msg ?? "request refused")}`.slice(0, 200) };
    const data = parseGstLookup(json);
    if (!data) console.warn("GST lookup: unrecognised reply shape", JSON.stringify(json).slice(0, 300).replace(/[0-9A-Z]{15}/g, "[GSTIN]"));
    return data && data.legalName ? { ok: true, data } : { ok: false, error: "No taxpayer found for this GSTIN, or the service's reply format is not recognised." };
  } catch { return { ok: false, error: "Could not reach the GST lookup service. Try again." }; }
}
