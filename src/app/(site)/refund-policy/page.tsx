import { LegalPage } from "@/components/site/legal";
export const metadata = { title: "Refund Policy", alternates: { canonical: "/refund-policy" } };
const BODY = `## Draft – to be reviewed by the firm
- If you cancel before we start work, the professional fee is refundable in full.
- Once work has started, refunds are proportionate to the work not yet performed.
- Government fees already paid to any authority cannot be refunded by us.
- Approved refunds are processed to the original payment method through Razorpay; bank timelines apply.
- To request a refund, raise a support ticket from your dashboard.`;
export default function Page() { return <LegalPage title="Refund Policy" href="/refund-policy" body="" fallback={BODY} />; }
