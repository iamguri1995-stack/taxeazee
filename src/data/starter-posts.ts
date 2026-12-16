/**
 * Starter articles seeded into the Knowledge Centre (blog). Plain, general information only.
 * Review each article before going live and update it whenever the law changes.
 */
export interface StarterPost { slug: string; title: string; excerpt: string; category: string; applicable_fy: string | null; content: string }

export const STARTER_POSTS: StarterPost[] = [
  {
    slug: "old-vs-new-tax-regime-fy-2025-26",
    title: "Old vs New Tax Regime for FY 2025-26: Which One Should You Choose?",
    excerpt: "Slab rates, the ₹12 lakh rebate, deductions you give up, and a simple way to decide which regime saves you more tax.",
    category: "Income Tax Updates",
    applicable_fy: "2025-26",
    content: `The new tax regime is the **default** regime from FY 2023-24 onwards. You pay tax under it unless you choose the old regime. For FY 2025-26 (AY 2026-27), the Finance Act 2025 revised the new-regime slabs and increased the rebate.

## New regime slab rates – FY 2025-26

| Total income | Rate |
|---|---|
| Up to ₹4,00,000 | Nil |
| ₹4,00,001 – ₹8,00,000 | 5% |
| ₹8,00,001 – ₹12,00,000 | 10% |
| ₹12,00,001 – ₹16,00,000 | 15% |
| ₹16,00,001 – ₹20,00,000 | 20% |
| ₹20,00,001 – ₹24,00,000 | 25% |
| Above ₹24,00,000 | 30% |

Health and education cess of 4% is added to the tax. Surcharge applies above ₹50 lakh.

## The ₹12 lakh rebate (Section 87A)

Under the new regime, a resident individual with total income up to **₹12,00,000** gets a rebate of up to ₹60,000, so the tax payable is nil. Marginal relief applies just above ₹12 lakh. Salaried employees also get a standard deduction of ₹75,000, so salary up to ₹12.75 lakh can be tax-free.

The rebate does **not** apply to tax on special-rate income such as capital gains taxed under Sections 111A or 112A.

## What you give up in the new regime

Most deductions and exemptions are not available. Examples include Section 80C (PPF, ELSS, life insurance, tuition fees), 80D (health insurance), HRA exemption and interest on a self-occupied home loan. The employer's contribution to NPS under Section 80CCD(2) is still allowed.

## When the old regime may still be better

The old regime can work out cheaper if you claim large deductions together. For example: HRA, the full ₹1.5 lakh under 80C, health insurance under 80D, and home-loan interest. It depends entirely on your numbers.

## Can you switch?

- **Salaried individuals and pensioners** (no business income) can choose the regime every year when filing the return.
- **Individuals with business or professional income** can opt out of the new regime by filing Form 10-IEA before the due date. They can switch back only once in their lifetime.

## How to decide

Put your actual figures into our [Income Tax Calculator](/calculators/income-tax). It compares both regimes side by side. If the difference is small, or you have capital gains or business income, [book a tax planning consultation](/services/tax-planning).

*This article is general information for FY 2025-26 and not tax advice. Rules can change through Finance Acts and notifications.*`,
  },
  {
    slug: "documents-required-for-itr-filing",
    title: "Documents Required for ITR Filing: A Simple Checklist",
    excerpt: "Keep these ready before filing your income tax return – for salaried people, investors, freelancers and small businesses.",
    category: "ITR Filing Guides",
    applicable_fy: null,
    content: `Having the right documents ready makes filing faster and helps avoid mismatch notices. Here is a practical checklist.

## For everyone

- PAN, and Aadhaar linked with PAN
- Bank account details (account number and IFSC) for any refund. The account must be pre-validated on the income tax portal.
- **Form 26AS, AIS and TIS** from the income tax portal. These show tax deducted and the income reported to the department.
- Bank statements and interest certificates (savings, FDs, recurring deposits)

## If you are salaried

- Form 16 from your employer (Part A and Part B)
- Salary slips, if Form 16 is not available
- Rent receipts and landlord PAN (if rent exceeds ₹1 lakh a year), for HRA under the old regime

## If you claim deductions (old regime)

- Section 80C proofs: PPF, ELSS, LIC premium, tuition fees, home-loan principal
- Section 80D: health insurance premium receipts
- Home-loan interest certificate
- Donation receipts for Section 80G

## If you have capital gains

- Capital gains statement from your broker or mutual fund registrar (CAS)
- Sale and purchase deeds for property, with cost of improvement details

## If you are a freelancer or run a business

- Sales and purchase details or invoices, bank statements, expense records
- GST returns, if registered
- Books of accounts, where you are required to maintain them

## What we will never ask for

We never ask for your income tax portal password or OTP. Where e-verification is needed, you complete it yourself with Aadhaar OTP or net banking, and we guide you step by step.

Ready to file? [Book ITR filing](/services) and upload documents securely in your dashboard.`,
  },
  {
    slug: "do-you-need-gst-registration",
    title: "Do You Need GST Registration? A Plain-Language Guide",
    excerpt: "Turnover limits, situations where registration is compulsory, and what you need to apply.",
    category: "GST Updates",
    applicable_fy: null,
    content: `Whether you need GST registration depends on your turnover, what you supply (goods or services), where you supply it and how you sell.

## Registration based on turnover

Registration is generally required when your **aggregate turnover** in a financial year crosses the threshold limit:

- **Suppliers of services:** ₹20 lakh (₹10 lakh in certain special category states).
- **Suppliers of only goods:** ₹40 lakh in states that have adopted the higher limit (lower limits apply in some states).

Aggregate turnover is counted on an all-India basis for the same PAN. It includes taxable, exempt and export supplies and inter-state supplies.

## When registration is compulsory regardless of turnover

Some persons must register even below the threshold. Common cases:

- Making **inter-state taxable supplies of goods**
- Selling goods through an **e-commerce operator**, subject to specific exemptions
- Persons liable to pay tax under **reverse charge**
- **Casual taxable persons** and non-resident taxable persons
- Persons required to deduct TDS or collect TCS under GST
- Input service distributors

These rules have exceptions and conditions. Check your specific case before deciding.

## Voluntary registration

You may register voluntarily below the threshold. For example, your B2B customers may want to claim input tax credit. Once registered, you must file returns regularly, even NIL returns.

## Documents usually needed

- PAN of the business or proprietor
- Aadhaar of the proprietor, partners or directors
- Proof of business address (electricity bill, rent agreement or NOC)
- Bank account details
- Constitution documents (partnership deed, incorporation certificate and so on)
- Photographs of promoters

## Next steps

Not sure if you need GST registration? [Book GST registration](/services/new-gst-registration), or contact us and we will review your situation.

*This is general information and not legal advice. GST thresholds and rules are notified by the government and may change.*`,
  },
];
