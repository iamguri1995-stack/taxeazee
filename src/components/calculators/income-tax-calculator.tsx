"use client";
import { relabel, sec, usesNewAct, yearLabel } from "@/lib/tax/labels";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Download, Info, Trophy } from "lucide-react";
import { compareRegimes, emptyTaxInput } from "@/lib/tax/engine";
import type { RegimeResult, TaxInput, TaxRuleSet } from "@/lib/tax/types";
import { inr } from "@/lib/pricing";
import { makePdf, rs } from "./pdf";

type Path = string;
function setDeep<T>(obj: T, path: Path, value: unknown): T {
  const c = structuredClone(obj) as Record<string, unknown>;
  const keys = path.split(".");
  let cur = c;
  keys.slice(0, -1).forEach((k) => { cur = cur[k] as Record<string, unknown>; });
  cur[keys[keys.length - 1]] = value;
  return c as T;
}
function getDeep(obj: unknown, path: Path): unknown { return path.split(".").reduce((a: unknown, k) => (a as Record<string, unknown>)?.[k], obj); }

function Num({ label, path, input, set, help }: { label: string; path: string; input: TaxInput; set: (p: string, v: unknown) => void; help?: string }) {
  const id = "f-" + path.replace(/\./g, "-");
  const v = getDeep(input, path) as number;
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>
        <input id={id} type="number" inputMode="numeric" min={0} step={1} className="input pl-7" value={v || ""} placeholder="0" onChange={(e) => set(path, Math.max(0, Number(e.target.value) || 0))} aria-describedby={help ? id + "-h" : undefined} />
      </div>
      {help && <p id={id + "-h"} className="mt-1 text-xs text-slate-500">{help}</p>}
    </div>
  );
}

function Fieldset({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <fieldset className="card p-5">
      <legend className="sr-only">{title}</legend>
      <p className="mb-4 font-semibold text-slate-900">{title}</p>
      {note && <p className="-mt-2 mb-4 text-xs text-slate-500">{note}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Row({ label, value, strong, neg }: { label: string; value: number; strong?: boolean; neg?: boolean }) {
  return <div className={`flex justify-between gap-3 py-1.5 text-sm ${strong ? "font-semibold text-slate-900" : "text-slate-600"}`}><span>{label}</span><span className="tabular-nums">{neg && value ? "− " : ""}{inr(value)}</span></div>;
}

function ResultCard({ r, best, fy }: { r: RegimeResult; best: boolean; fy: string }) {
  return (
    <div className={`card p-5 ${best ? "border-accent-400 ring-2 ring-accent-500/20" : ""}`}>
      <div className="mb-3 flex items-center justify-between"><p className="font-semibold text-slate-900">{relabel(fy, r.label)}</p>{best && <span className="badge bg-accent-100 text-accent-800"><Trophy className="h-3 w-3" />Lower tax</span>}</div>
      <p className="text-3xl font-bold text-slate-900">{inr(r.totalTax)}</p>
      <p className="text-xs text-slate-500">Total tax liability · effective rate {r.effectiveRate}%</p>
      <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-2">
        <Row label="Gross total income" value={r.grossTotalIncome} />
        <Row label="Exemptions" value={r.totalExemptions} neg />
        <Row label="Deductions" value={r.totalDeductions} neg />
        <Row label="Taxable income" value={r.taxableIncome} strong />
        <Row label="Tax at slab rates" value={r.slabTax} />
        {r.specialTax > 0 && <Row label="Tax at special rates (capital gains)" value={r.specialTax} />}
        <Row label={`Rebate u/s ${sec(fy, "87A")}`} value={r.rebate87A + r.marginalRelief87A} neg />
        {r.surcharge > 0 && <Row label={`Surcharge @ ${r.surchargeRate * 100}%`} value={r.surcharge} />}
        {r.marginalReliefSurcharge > 0 && <Row label="Marginal relief on surcharge" value={r.marginalReliefSurcharge} neg />}
        <Row label="Health & Education Cess (4%)" value={r.cess} />
        <Row label="Total tax liability" value={r.totalTax} strong />
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium text-brand-700">See breakdown</summary>
        <div className="mt-2 space-y-1 text-xs text-slate-600">
          {[...r.exemptions, ...r.deductions].map((d) => <div key={d.label} className="flex justify-between gap-2"><span>{d.label}</span><span>{inr(d.amount)}</span></div>)}
          {r.specialIncome.map((s) => <div key={s.key} className="flex justify-between gap-2"><span>{relabel(fy, s.label)} – taxable {inr(s.taxable)} @ {s.rate * 100}%</span><span>{inr(s.tax)}</span></div>)}
          {r.marginalRelief87A > 0 && <p>Includes marginal relief of {inr(r.marginalRelief87A)} under the {sec(fy, "87A")} proviso.</p>}
        </div>
      </details>
    </div>
  );
}

export function IncomeTaxCalculator({ ruleSets, business }: { ruleSets: TaxRuleSet[]; business: string }) {
  const [fy, setFy] = useState((ruleSets.find((r) => r.verified) ?? ruleSets[0]).fy);
  const [input, setInput] = useState<TaxInput>(emptyTaxInput());
  const [tds, setTds] = useState(0);
  const rules = ruleSets.find((r) => r.fy === fy)!;
  const set = (p: string, v: unknown) => setInput((i) => setDeep(i, p, v));
  const result = useMemo(() => compareRegimes(rules, input), [rules, input]);
  const hasIncome = result.old.grossTotalIncome > 0;
  const svc = input.businessIncome > 0 ? "itr-3-filing" : Object.values(input.specialIncome).some((v) => v > 0) || input.houseProperty.letOutRent > 0 ? "itr-2-filing" : "itr-1-filing";

  function downloadPdf() {
    const rowsFor = (pick: (r: RegimeResult) => number) => [rs(pick(result.old)), rs(pick(result.new))];
    makePdf({
      business, title: "Income Tax Calculation – Old vs New Regime", filename: `tax-calculation-${usesNewAct(rules.fy) ? "TY" : "FY"}${rules.fy}.pdf`,
      subtitle: `${usesNewAct(rules.fy) ? `Tax Year ${rules.fy} (Income-tax Act, 2025)` : `Financial Year ${rules.fy} (Assessment Year ${rules.ay})`} · Age: ${input.ageCategory === "below60" ? "Below 60" : input.ageCategory === "senior" ? "60–79" : "80+"} · ${input.resident ? "Resident" : "Non-resident"}`,
      tables: [{
        head: ["Particulars", "Old regime", "New regime"],
        body: [
          ["Gross total income", ...rowsFor((r) => r.grossTotalIncome)], ["Exemptions", ...rowsFor((r) => r.totalExemptions)],
          ["Deductions", ...rowsFor((r) => r.totalDeductions)], ["Taxable income", ...rowsFor((r) => r.taxableIncome)],
          ["Tax at slab rates", ...rowsFor((r) => r.slabTax)], ["Tax at special rates", ...rowsFor((r) => r.specialTax)],
          [`Rebate u/s ${sec(rules.fy, "87A")} (incl. marginal relief)`, ...rowsFor((r) => r.rebate87A + r.marginalRelief87A)], ["Surcharge", ...rowsFor((r) => r.surcharge - r.marginalReliefSurcharge)],
          ["Health & Education Cess", ...rowsFor((r) => r.cess)], ["Total tax liability", ...rowsFor((r) => r.totalTax)],
          ["Less: TDS / advance tax paid", rs(tds), rs(tds)], ["Estimated tax payable / (refund)", rs(result.old.totalTax - tds), rs(result.new.totalTax - tds)],
        ],
      }],
      notes: [
        `Recommendation based on entered data: ${result.recommended === "either" ? "both regimes result in the same tax" : `${result.recommended === "new" ? "New" : "Old"} regime saves ${rs(result.savings)}`}.`,
        `Rule set ${yearLabel(rules)} last updated ${rules.lastUpdated}${rules.verified ? "" : " (PROVISIONAL – pending verification)"}.`,
        "Disclaimer: This is an estimate based on the information entered and the rule set shown. Final tax liability depends on complete facts and applicable law. This is not professional advice.",
      ],
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-5">
        {!rules.verified && <div className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="alert"><AlertTriangle className="h-5 w-5 shrink-0" aria-hidden /><span>The {yearLabel(rules)} rule set is provisional and pending professional verification. Results may change.</span></div>}
        <Fieldset title="Basic details">
          <div><label className="label" htmlFor="fy">Year</label><select id="fy" className="input" value={fy} onChange={(e) => setFy(e.target.value)}>{ruleSets.map((r) => <option key={r.fy} value={r.fy}>{yearLabel(r)}{r.verified ? "" : " – provisional"}</option>)}</select></div>
          <div><label className="label" htmlFor="age">Age category</label><select id="age" className="input" value={input.ageCategory} onChange={(e) => set("ageCategory", e.target.value)}><option value="below60">Below 60 years</option><option value="senior">Senior citizen (60–79)</option><option value="superSenior">Super senior citizen (80+)</option></select></div>
          <div><label className="label" htmlFor="res">Residential status</label><select id="res" className="input" value={input.resident ? "r" : "nr"} onChange={(e) => set("resident", e.target.value === "r")}><option value="r">Resident</option><option value="nr">Non-resident</option></select></div>
        </Fieldset>
        <Fieldset title="Salary & pension" note="Enter annual amounts. HRA and allowance exemptions apply only in the old regime.">
          <Num label="Gross salary (excl. pension)" path="salary.gross" input={input} set={set} />
          <Num label="Pension" path="pension" input={input} set={set} />
          <Num label="Basic + DA" path="salary.basicDA" input={input} set={set} help="Used for HRA and employer NPS limits" />
          <Num label="HRA received" path="salary.hraReceived" input={input} set={set} />
          <Num label="Rent paid (annual)" path="salary.rentPaid" input={input} set={set} />
          <div className="flex items-end"><label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" className="h-4 w-4" checked={input.salary.metroCity} onChange={(e) => set("salary.metroCity", e.target.checked)} />Rented home in Delhi, Mumbai, Kolkata or Chennai</label></div>
          <Num label="Other exempt allowances (e.g. LTA)" path="salary.otherExemptAllowances" input={input} set={set} />
          <Num label="Professional tax paid" path="salary.professionalTax" input={input} set={set} />
          <Num label="Employer NPS contribution – 80CCD(2)" path="salary.employerNps" input={input} set={set} />
        </Fieldset>
        <Fieldset title="House property">
          <Num label="Home loan interest – self-occupied" path="houseProperty.selfOccupiedInterest" input={input} set={set} help="Deductible up to ₹2 lakh in old regime only" />
          <Num label="Annual rent received – let out" path="houseProperty.letOutRent" input={input} set={set} />
          <Num label="Municipal taxes paid – let out" path="houseProperty.municipalTaxPaid" input={input} set={set} />
          <Num label="Home loan interest – let out" path="houseProperty.letOutInterest" input={input} set={set} />
        </Fieldset>
        <Fieldset title="Business, professional & other income">
          <Num label="Business / professional income (net profit)" path="businessIncome" input={input} set={set} help="For 44AD/44ADA enter the presumptive income" />
          <Num label="Interest income (savings, FD, etc.)" path="interestIncome" input={input} set={set} />
          <Num label="Other income taxed at slab rates" path="otherIncome" input={input} set={set} help="Dividends, other STCG, debt MF gains, etc." />
        </Fieldset>
        <Fieldset title="Capital gains at special rates" note="Category-specific rates as per the selected year’s rules.">
          {rules.specialIncome.map((s) => (
            <div key={s.key}>
              <label className="label" htmlFor={`sp-${s.key}`}>{relabel(fy, s.label)} <span className="font-normal text-slate-500">(s.{sec(fy, s.section)} @ {s.rate * 100}%)</span></label>
              <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>
                <input id={`sp-${s.key}`} type="number" min={0} className="input pl-7" placeholder="0" value={input.specialIncome[s.key] || ""} onChange={(e) => set("specialIncome", { ...input.specialIncome, [s.key]: Math.max(0, Number(e.target.value) || 0) })} />
              </div>
            </div>
          ))}
        </Fieldset>
        <Fieldset title="Deductions (old regime)" note="Enter the eligible amounts; statutory limits are applied automatically.">
          <Num label={usesNewAct(fy) ? "Sec 123 (old 80C / 80CCC / 80CCD(1))" : "80C / 80CCC / 80CCD(1)"} path="deductions.sec80C" input={input} set={set} help="Limit ₹1.5 lakh" />
          <Num label="80CCD(1B) – additional NPS" path="deductions.sec80CCD1B" input={input} set={set} help="Limit ₹50,000" />
          <Num label="80D – health insurance (self & family)" path="deductions.sec80DSelf" input={input} set={set} />
          <Num label="80D – parents" path="deductions.sec80DParents" input={input} set={set} />
          <div className="flex items-end"><label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" className="h-4 w-4" checked={input.deductions.parentsSenior} onChange={(e) => set("deductions.parentsSenior", e.target.checked)} />Parents are senior citizens</label></div>
          <Num label="80E – education loan interest" path="deductions.sec80E" input={input} set={set} />
          <Num label="80G – eligible donation amount" path="deductions.sec80G" input={input} set={set} />
          <Num label="Other eligible deductions" path="deductions.otherDeductions" input={input} set={set} help="e.g. 80DD, 80U, 80GG" />
          {usesNewAct(fy) && <p className="text-xs text-slate-500 sm:col-span-2">From Tax Year 2026-27 the Income-tax Act, 2025 renumbers these deductions. The familiar 1961-Act names are shown here; limits are unchanged.</p>}
        </Fieldset>
        <Fieldset title="Taxes already paid">
          <div><label className="label" htmlFor="tds">TDS / TCS / advance tax paid</label><input id="tds" type="number" min={0} className="input" value={tds || ""} placeholder="0" onChange={(e) => setTds(Math.max(0, Number(e.target.value) || 0))} /></div>
        </Fieldset>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start" aria-live="polite">
        <div className="card bg-gradient-to-br from-brand-800 to-brand-950 p-5 text-white">
          <p className="text-sm text-brand-200">{usesNewAct(rules.fy) ? `Tax Year ${rules.fy} · Income-tax Act, 2025` : `FY ${rules.fy} · AY ${rules.ay}`}</p>
          {hasIncome ? (
            <>
              <p className="mt-1 text-lg font-semibold">{result.recommended === "either" ? "Both regimes give the same tax" : `${result.recommended === "new" ? "New" : "Old"} regime is better for you`}</p>
              {result.savings > 0 && <p className="text-3xl font-bold text-accent-300">You save {inr(result.savings)}</p>}
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg bg-white/10 p-2"><p className="text-brand-200">Payable (old)</p><p className="font-semibold">{inr(result.old.totalTax - tds)}</p></div>
                <div className="rounded-lg bg-white/10 p-2"><p className="text-brand-200">Payable (new)</p><p className="font-semibold">{inr(result.new.totalTax - tds)}</p></div>
              </div>
              <p className="mt-2 text-xs text-brand-200">Negative payable indicates an estimated refund.</p>
            </>
          ) : <p className="mt-2 text-brand-100">Enter your income to see a side-by-side comparison.</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <ResultCard fy={fy} r={result.old} best={hasIncome && result.recommended === "old"} />
          <ResultCard fy={fy} r={result.new} best={hasIncome && result.recommended === "new"} />
        </div>
        <button onClick={downloadPdf} className="btn-outline w-full" disabled={!hasIncome}><Download className="h-4 w-4" />Download PDF report</button>
        <div className="card border-accent-200 bg-accent-50 p-5">
          <p className="font-semibold text-slate-900">Want an Expert to Review Your Tax?</p>
          <p className="mt-1 text-sm text-slate-600">Get Your ITR Filed Professionally – we’ll verify every figure before filing.</p>
          <Link href={`/book/${svc}`} className="btn-accent mt-3 w-full">Book ITR filing</Link>
        </div>
        <div className="flex gap-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-600"><Info className="h-4 w-4 shrink-0" aria-hidden />
          <div><p>Calculator results are estimates. Final liability depends on complete facts and applicable law. Rules: {yearLabel(rules)}, last updated {rules.lastUpdated}.</p>
            <ul className="mt-2 list-disc space-y-1 pl-4">{rules.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
