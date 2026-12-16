/** TaxEazee logo: a document with a tick (task done, return filed) on the brand navy tile. */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <defs><linearGradient id="tx-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2643c4" /><stop offset="1" stopColor="#152259" /></linearGradient></defs>
      <rect width="40" height="40" rx="10" fill="url(#tx-g)" />
      <path d="M12.5 8.5h10.2l6.3 6.3V30a2.5 2.5 0 0 1-2.5 2.5h-14A2.5 2.5 0 0 1 10 30V11a2.5 2.5 0 0 1 2.5-2.5z" fill="#fff" />
      <path d="M22.7 8.5v4.3a2 2 0 0 0 2 2H29z" fill="#b9ccff" />
      <path d="M14.6 21.6l3.6 3.6 7.2-7.6" fill="none" stroke="#12b393" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
/** Brand name; "TaxEazee" is shown as Tax + Eazee in two colours, any other name as plain text. */
export function Wordmark({ name, className = "", dark = false }: { name: string; className?: string; dark?: boolean }) {
  const m = name.match(/^(tax)\s?(eazee)$/i);
  if (!m) return <span className={className}>{name}</span>;
  return <span className={className}><span className={dark ? "text-white" : "text-brand-800"}>Tax</span><span className={dark ? "text-accent-300" : "text-accent-600"}>Eazee</span></span>;
}
