import { getSettings } from "@/lib/data";
import { LegalPage } from "@/components/site/legal";
export const revalidate = 300;
export const metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };
const FALLBACK = `## Draft – to be reviewed by the firm
This is a starter privacy notice aligned with the Digital Personal Data Protection Act, 2023. The firm must review and finalise it from Admin → Content before going live.

## What we collect
- Identity and contact details (name, mobile, email) to create your account.
- Information and documents needed **only** for the service you book (e.g. PAN, income details, GSTIN).
- Payment references from our payment gateway. We never receive or store card details.

## Why we use it
To deliver the services you request, issue invoices, comply with legal obligations and, only with your consent, send updates.

## How we protect it
Documents are stored in private storage, accessible only to staff assigned to your work. Access is logged. PAN and similar identifiers are masked in the interface.

## Your rights
You may access, correct or request erasure of your personal data, withdraw consent and raise a grievance. Records we are legally required to retain are kept for the required period.

## Grievance officer
Contact details of the grievance officer will be published here by the firm.`;
export default async function Page() { const s = await getSettings(); return <LegalPage title="Privacy Policy" href="/privacy" body={s.privacy.body} fallback={FALLBACK} />; }
