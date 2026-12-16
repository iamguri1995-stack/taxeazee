import { LegalPage } from "@/components/site/legal";
import { getSettings } from "@/lib/data";
export const metadata = { title: "Refund Policy", alternates: { canonical: "/refund-policy" } };
const body = (email: string) => `## Cancellations and refunds
- **Cancelled before we start work:** the professional fee is refunded after a **10% deduction**.
- **Cancelled after work has started:** a partial refund for the work not yet done, after a **10% deduction**. The amount depends on the work already completed.
- **After filing or submission:** no refund.
- Government fees already paid to any authority cannot be refunded by us.

## How refunds are paid
- Approved refunds are processed within **7–10 working days**, to the original payment method (or by bank transfer / UPI if you paid us directly). Your bank may take a few extra days.
- To request a refund, raise a support ticket from your dashboard${email ? ` or email ${email}` : ""}.`;
export default async function Page() { const s = await getSettings(); return <LegalPage title="Refund Policy" href="/refund-policy" body="" fallback={body(s.business.email)} />; }
