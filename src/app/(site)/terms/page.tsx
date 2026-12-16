import { getSettings } from "@/lib/data";
import { LegalPage } from "@/components/site/legal";
export const revalidate = 300;
export const metadata = { title: "Terms & Conditions", alternates: { canonical: "/terms" } };
const FALLBACK = `## Draft – to be reviewed by the firm
- We provide professional assistance services. We are not a government body and do not guarantee outcomes decided by authorities (refunds, registrations, approvals).
- Prices are shown before payment. Government fees, taxes, interest and penalties payable to authorities are separate.
- You are responsible for the accuracy and completeness of information and documents you provide.
- Timelines begin after receipt of complete documents and depend on government portal processing.
- We never ask for passwords or OTPs of government portals.`;
export default async function Page() { const s = await getSettings(); return <LegalPage title="Terms & Conditions" href="/terms" body={s.terms.body} fallback={FALLBACK} />; }
