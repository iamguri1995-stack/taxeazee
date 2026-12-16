/**
 * Default service catalogue. Used to generate supabase/seed.sql and as a read-only
 * fallback when the database is not yet configured. Once the database is live,
 * ALL content and prices are managed from Admin → Services.
 * Prices are SAMPLE prices – the firm must review and set its own.
 */
export type PricingType = "fixed" | "starting" | "quote";
export interface Faq { q: string; a: string }
export interface ServiceSeed {
  slug: string; name: string; category: string; short: string;
  pricingType: PricingType; fee: number; govFee?: number; govFeeNote?: string;
  turnaround: string; documents?: string[]; popular?: boolean; whatsapp?: string;
  who?: string[]; extraFaqs?: Faq[];
}
export interface CategorySeed {
  slug: string; name: string; icon: string; description: string;
  who: string[]; benefits: string[]; documents: string[]; eligibility: string[];
  process: string[]; inclusions: string[]; exclusions: string[]; faqs: Faq[];
}

export const CATEGORIES: CategorySeed[] = [
  {
    slug: "income-tax", name: "Income Tax", icon: "FileText",
    description: "ITR filing, tax planning, notices and refunds for individuals, professionals and businesses.",
    who: ["Salaried employees and pensioners", "Freelancers and professionals", "Business owners and traders", "Investors with capital gains", "NRIs with Indian income"],
    benefits: ["Return prepared and reviewed by our tax team before filing", "Correct ITR form and regime selection", "All eligible deductions identified", "Draft shared for your approval before filing", "Acknowledgement (ITR-V) shared after filing"],
    documents: ["PAN card", "Aadhaar (for e-verification linkage)", "Form 16 / salary slips (if salaried)", "Form 26AS / AIS / TIS", "Bank statements and interest certificates", "Investment and deduction proofs (old regime)", "Capital gains statements (if any)"],
    eligibility: ["Any individual, HUF or entity with Indian income liable to file a return", "Applicable ITR form depends on income sources and residential status – we confirm this before filing"],
    process: ["Book the service and pay the professional fee", "Upload documents securely in your dashboard", "Our expert prepares your computation and draft return", "You review and approve the draft", "We file the return and help you e-verify", "Acknowledgement uploaded to your dashboard"],
    inclusions: ["Tax computation", "Preparation and filing of return", "Regime comparison (where applicable)", "One round of query resolution"],
    exclusions: ["Tax payable to the government", "Representation before tax authorities (separate service)", "Books of accounts / audit (separate services)"],
    faqs: [
      { q: "Do you need my income tax portal password?", a: "No. We never ask for portal passwords or OTPs. Where e-verification is required, you complete it yourself or we guide you step by step." },
      { q: "Can you guarantee a refund?", a: "No. Refunds are determined and issued by the Income Tax Department. We ensure your return is accurately prepared so that any legitimate refund is claimed." },
      { q: "What is the due date for filing?", a: "Due dates depend on the category of taxpayer and are notified by the government; extensions are sometimes announced. Check our Compliance Calendar or ask us." },
    ],
  },
  {
    slug: "gst", name: "GST", icon: "Receipt",
    description: "GST registration, monthly and annual returns, reconciliation, refunds and notice replies.",
    who: ["Businesses crossing the GST threshold", "E-commerce sellers", "Inter-state suppliers", "Exporters", "Service providers"],
    benefits: ["Timely filing to avoid late fees and interest", "ITC reconciliation with GSTR-2B", "Expert review of data before filing", "Reminders for due dates"],
    documents: ["GSTIN and login access (shared by you on the portal via authorised mechanism; we never ask for OTPs)", "Sales and purchase invoices / registers", "GSTR-2B / purchase data", "Bank statement (if required)"],
    eligibility: ["Registered taxpayers under GST, or persons liable to register"],
    process: ["Book the service", "Share invoices and data through your dashboard", "We reconcile and prepare the return", "You approve the summary", "Return filed and ARN shared"],
    inclusions: ["Preparation of return", "Reconciliation for the period", "Filing and acknowledgement"],
    exclusions: ["GST payable, interest and late fees", "Departmental audits / litigation (separate quote)"],
    faqs: [
      { q: "Do I need GST registration?", a: "Registration depends on turnover thresholds, nature of supply (goods/services), inter-state supplies, e-commerce and other conditions. Book a consultation and we will assess your case." },
      { q: "Will you file NIL returns?", a: "Yes. NIL return filing is available at reduced fees – see the Pricing page." },
    ],
  },
  {
    slug: "tds-tcs", name: "TDS & TCS", icon: "Landmark",
    description: "Quarterly TDS/TCS returns, corrections, Form 16/16A, TRACES and notice support.",
    who: ["Employers deducting TDS on salary", "Businesses paying contractors, rent or professionals", "Persons making payments to non-residents", "Sellers collecting TCS"],
    benefits: ["Accurate quarterly returns", "Reduced default notices", "Timely Form 16 / 16A", "Challan and PAN validation before filing"],
    documents: ["TAN", "Challan details (BSR code, date, serial no.)", "Deductee details with PAN", "Payment and deduction details for the quarter"],
    eligibility: ["Persons holding a TAN and liable to deduct or collect tax at source"],
    process: ["Book the service", "Upload deduction and challan data", "We validate data and prepare the return (FVU)", "Return filed and token number shared", "Certificates generated where applicable"],
    inclusions: ["Return preparation and filing", "Basic validation of PAN and challans"],
    exclusions: ["TDS payable, interest and late fees", "Data entry beyond agreed volume (charged per entry)"],
    faqs: [{ q: "What if a return has errors?", a: "We can file a correction return. See 'TDS Correction Return'." }],
  },
  {
    slug: "epf-esic", name: "EPF & ESIC", icon: "Users",
    description: "PF and ESIC registration, monthly ECR and contribution filing, employee KYC and labour compliance.",
    who: ["Employers with eligible employee strength", "Startups hiring their first employees", "Employees needing PF KYC, transfer or withdrawal help"],
    benefits: ["Monthly compliance handled on time", "Employee onboarding support", "Fewer penalties and damages"],
    documents: ["Establishment registration / incorporation documents", "PAN of entity", "Employee list with Aadhaar, bank and salary details", "Address proof of establishment"],
    eligibility: ["Establishments covered or voluntarily opting under the EPF & MP Act / ESI Act"],
    process: ["Book the service", "Share establishment and employee data", "We prepare and file the registration / return", "Challan shared for payment", "Acknowledgement uploaded"],
    inclusions: ["Preparation and filing", "Challan generation"],
    exclusions: ["Contributions, damages and interest payable", "Inspections and litigation"],
    faqs: [{ q: "Can you help employees with PF withdrawal?", a: "Yes, we guide employees through the online process. Claims are settled by EPFO; we cannot guarantee timelines." }],
  },
  {
    slug: "company-llp-incorporation", name: "Company & LLP Incorporation", icon: "Building2",
    description: "Private Limited, OPC, LLP, partnership and proprietorship set-up with DSC, DIN, PAN and TAN.",
    who: ["Founders starting a new business", "Partners formalising a partnership", "Sole proprietors upgrading to a company or LLP"],
    benefits: ["Right entity structure advice", "End-to-end filing with MCA", "Drafting of MOA/AOA or LLP agreement", "Transparent government fees"],
    documents: ["PAN and Aadhaar of all directors / partners", "Photographs", "Address proof of directors (bank statement / utility bill)", "Registered office proof and NOC from owner", "Proposed names"],
    eligibility: ["Minimum directors/partners and other conditions as prescribed under the Companies Act, 2013 / LLP Act, 2008"],
    process: ["Book and consult on structure", "Digital signatures obtained", "Name reservation filed", "Incorporation forms filed", "Certificate of incorporation, PAN and TAN shared"],
    inclusions: ["Professional services for filings", "Drafting of standard documents"],
    exclusions: ["Government fees and stamp duty (vary by state and capital)", "Name rejection re-filing beyond one attempt", "Trademark registration"],
    faqs: [{ q: "How long does incorporation take?", a: "Typically 10–20 working days after complete documents, depending on name approval and MCA processing. Government processing times are outside our control." }],
  },
  {
    slug: "mca-roc-compliance", name: "MCA & ROC Compliance", icon: "ClipboardCheck",
    description: "Annual filings, director KYC, event-based forms, changes and closures for companies and LLPs.",
    who: ["Private limited companies and OPCs", "LLPs", "Directors and designated partners"],
    benefits: ["Avoid heavy additional fees for late filing", "Director KYC kept active", "Event-based changes handled correctly"],
    documents: ["CIN / LLPIN", "Financial statements (for annual filings)", "Board / partner resolutions", "DSC of authorised signatory", "Details relevant to the change"],
    eligibility: ["Companies and LLPs registered with the MCA"],
    process: ["Book the service", "Share required documents", "We draft resolutions and forms", "Forms signed using DSC", "Filed with MCA and SRN shared"],
    inclusions: ["Form preparation and filing", "Drafting of standard resolutions"],
    exclusions: ["Government / additional fees", "Audit of financial statements (separate)", "Stamp duty"],
    faqs: [{ q: "What happens if annual returns are filed late?", a: "MCA levies additional fees per day of delay and directors may face disqualification for continued default. File on time or speak with us to regularise." }],
  },
  {
    slug: "business-services", name: "Other Business Services", icon: "Briefcase",
    description: "MSME/Udyam, startup and IEC registration, DSC, bookkeeping, payroll and advisory.",
    who: ["Small businesses and startups", "Importers and exporters", "Businesses wanting outsourced accounting"],
    benefits: ["One partner for all routine compliance", "Clean books for loans and tenders", "Transparent monthly pricing"],
    documents: ["PAN and Aadhaar of proprietor / authorised person", "Business details", "Bank statements and invoices (for accounting services)"],
    eligibility: ["Varies by service – we confirm eligibility before you pay"],
    process: ["Book the service", "Share documents", "We complete the work", "Deliverables uploaded to your dashboard"],
    inclusions: ["Professional services as described"],
    exclusions: ["Government fees", "Services not specifically listed"],
    faqs: [{ q: "Do you offer monthly plans?", a: "Yes. See Annual Compliance packages on the Pricing page, or request a custom quotation." }],
  },
];

const S = (category: string, rows: [string, string, PricingType, number, string, Partial<ServiceSeed>?][]): ServiceSeed[] =>
  rows.map(([name, short, pricingType, fee, turnaround, extra]) => ({
    slug: (extra?.slug ?? name).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    name, short, pricingType, fee, turnaround, category, ...extra,
  }));

const TAT = "working days after complete documents";
export const SERVICES: ServiceSeed[] = [
  ...S("income-tax", [
    ["ITR-1 Filing", "For resident individuals with salary/pension, one house property and other sources up to ₹50 lakh.", "fixed", 499, `1–2 ${TAT}`, { popular: true, whatsapp: "Hello, I want to file my Income Tax Return (ITR-1)." }],
    ["ITR-2 Filing", "For individuals/HUFs with capital gains, more than one house property, foreign income or income above ₹50 lakh.", "starting", 1499, `2–4 ${TAT}`, { popular: true }],
    ["ITR-3 Filing", "For individuals/HUFs with business or professional income (non-presumptive).", "starting", 2499, `3–5 ${TAT}`, { popular: true }],
    ["ITR-4 Filing", "For presumptive income under sections 44AD, 44ADA or 44AE (Sugam).", "starting", 999, `2–3 ${TAT}`],
    ["ITR-5 Filing", "For firms, LLPs, AOPs and BOIs.", "starting", 3999, `5–7 ${TAT}`],
    ["ITR-6 Filing", "For companies other than those claiming exemption under section 11.", "starting", 5999, `5–7 ${TAT}`],
    ["ITR-7 Filing", "For trusts, political parties, institutions and others filing under sections 139(4A)–(4D).", "quote", 0, "Quoted after review"],
    ["Revised Return", "Correct an error or omission in a return already filed, within the permitted time.", "starting", 799, `2–3 ${TAT}`],
    ["Belated Return", "File a return after the original due date but within the permitted time (late fee may apply).", "starting", 799, `2–3 ${TAT}`],
    ["Updated Return", "ITR-U to report additional income within the permitted period (additional tax applies).", "starting", 1999, `3–5 ${TAT}`],
    ["Tax Planning", "Personalised tax planning consultation and regime analysis for the year.", "fixed", 1499, "Consultation within 2 working days"],
    ["Capital Gains Tax Return", "ITR with computation of gains from shares, mutual funds, property or crypto/VDA.", "starting", 2499, `3–5 ${TAT}`],
    ["Salary Income Tax Return", "Return filing for salaried individuals including multiple Form 16s.", "starting", 699, `1–2 ${TAT}`],
    ["Business and Professional Income Tax Return", "Computation and filing for business owners and professionals.", "starting", 2499, `3–5 ${TAT}`],
    ["Income Tax Notice Assistance", "Analysis of notices (143(1), 139(9), 148, 142(1) etc.) and drafting of replies.", "starting", 1999, "Initial review within 2 working days"],
    ["Tax Refund Assistance", "Track a pending refund, raise a reissue request or rectification.", "fixed", 699, `2–3 ${TAT}`],
    ["Advance Tax Calculation", "Estimate and plan quarterly advance tax instalments.", "fixed", 999, `1–2 ${TAT}`],
    ["Tax Audit Assistance", "Assistance with books and Form 3CA/3CB-3CD documentation; audit is performed only by an eligible practising Chartered Accountant.", "quote", 0, "Quoted after review"],
  ]),
  ...S("gst", [
    ["New GST Registration", "Obtain GSTIN for your business – proprietorship, firm, LLP or company.", "fixed", 1499, `3–7 ${TAT} (subject to department approval)`, { popular: true, whatsapp: "Hello, I need GST Registration." }],
    ["GST Amendment", "Change core or non-core fields in your GST registration.", "fixed", 999, `2–5 ${TAT}`],
    ["GST Cancellation", "Apply for cancellation of GST registration and file final return guidance.", "fixed", 1499, `3–5 ${TAT}`],
    ["GST Revocation", "Apply for revocation of cancelled GST registration.", "starting", 2499, `3–5 ${TAT}`],
    ["GSTR-1 Filing", "Monthly/quarterly statement of outward supplies.", "starting", 699, "Before due date when data is received 5 days prior"],
    ["GSTR-3B Filing", "Monthly/quarterly summary return with tax payment.", "starting", 699, "Before due date when data is received 5 days prior", { popular: true }],
    ["GSTR-9 Filing", "Annual return for regular taxpayers.", "starting", 4999, `7–10 ${TAT}`],
    ["GSTR-9C Assistance", "Reconciliation statement assistance for applicable taxpayers.", "quote", 0, "Quoted after review"],
    ["GSTR-10 Filing", "Final return after cancellation of registration.", "fixed", 1999, `3–5 ${TAT}`],
    ["LUT Filing", "Letter of Undertaking for exports without payment of IGST.", "fixed", 999, `1–2 ${TAT}`],
    ["GST Annual Return", "Annual compliance package covering GSTR-9 preparation and review.", "starting", 4999, `7–10 ${TAT}`],
    ["GST Reconciliation", "Reconcile books with GSTR-1, GSTR-3B and e-invoices.", "starting", 1999, `3–5 ${TAT}`],
    ["Input Tax Credit Reconciliation", "Match purchase register with GSTR-2B and identify mismatches.", "starting", 1999, `3–5 ${TAT}`],
    ["GST Notice Reply", "Review and reply to GST notices (ASMT-10, DRC-01 etc.).", "starting", 2999, "Initial review within 2 working days"],
    ["GST Refund Assistance", "Refund applications for exports, inverted duty or excess cash.", "quote", 0, "Quoted after review"],
    ["E-Way Bill Assistance", "Registration and generation support for e-way bills.", "fixed", 499, `1–2 ${TAT}`],
    ["GST Advisory", "Consultation on classification, place of supply, ITC and rate applicability.", "fixed", 1499, "Consultation within 2 working days"],
  ]),
  ...S("tds-tcs", [
    ["TDS Return Filing", "Quarterly TDS return for your TAN.", "starting", 1499, "Within 5 working days of complete data", { popular: true }],
    ["Form 24Q", "Quarterly TDS return for salary payments.", "starting", 1499, `3–5 ${TAT}`],
    ["Form 26Q", "Quarterly TDS return for payments other than salary to residents.", "starting", 1499, `3–5 ${TAT}`],
    ["Form 27Q", "Quarterly TDS return for payments to non-residents.", "starting", 2499, `3–5 ${TAT}`],
    ["Form 27EQ", "Quarterly TCS return.", "starting", 1499, `3–5 ${TAT}`],
    ["TDS Correction Return", "Rectify errors in PAN, challan or amounts in filed returns.", "starting", 1499, `3–5 ${TAT}`],
    ["Form 16 Generation Assistance", "Download and issue Form 16 Part A/B to employees.", "starting", 999, `2–3 ${TAT}`],
    ["Form 16A Assistance", "Issue Form 16A for non-salary deductions.", "starting", 699, `2–3 ${TAT}`],
    ["TRACES Assistance", "Registration, justification reports and defaults on TRACES.", "fixed", 999, `2–3 ${TAT}`],
    ["TDS Challan Assistance", "Challan 281 computation and payment guidance.", "fixed", 399, "1 working day"],
    ["TDS Reconciliation", "Reconcile books with 26AS/TRACES and resolve mismatches.", "starting", 1999, `3–5 ${TAT}`],
    ["TCS Compliance", "Collection, deposit and reporting of TCS.", "starting", 1499, `3–5 ${TAT}`],
    ["TDS Notice Assistance", "Review and resolve TDS default notices and intimations.", "starting", 1999, "Initial review within 2 working days"],
  ]),
  ...S("epf-esic", [
    ["EPF Registration", "PF code registration for your establishment.", "fixed", 2999, `5–7 ${TAT}`, { popular: true }],
    ["ESIC Registration", "ESIC employer code registration.", "fixed", 2999, `5–7 ${TAT}`],
    ["Monthly ECR Filing", "Electronic challan-cum-return for PF every month.", "starting", 999, "Monthly, before due date"],
    ["PF Returns and Compliance", "Ongoing PF compliance including annual reconciliation.", "starting", 1499, "Monthly"],
    ["ESIC Monthly Contributions", "Monthly contribution filing for ESIC.", "starting", 999, "Monthly, before due date"],
    ["Employee Registration", "UAN generation / ESIC IP registration for new joiners.", "starting", 199, "1–2 working days", { who: ["Employers onboarding new employees"] }],
    ["Employer Registration", "Establishment registration on Shram Suvidha / EPFO / ESIC portals.", "fixed", 2499, `5–7 ${TAT}`],
    ["PF KYC Assistance", "Aadhaar, PAN and bank KYC seeding on UAN.", "fixed", 499, "2–3 working days"],
    ["PF Transfer Assistance", "Transfer PF balance from previous employer.", "fixed", 499, "Filed within 2 working days"],
    ["PF Withdrawal Assistance", "Guidance on final settlement or advance withdrawal claims.", "fixed", 699, "Filed within 2 working days"],
    ["PF and ESIC Consultancy", "Advisory on coverage, wages, contributions and inspections.", "fixed", 1499, "Consultation within 2 working days"],
    ["Labour Law Compliance Assistance", "Registers, returns and compliance under applicable labour laws.", "quote", 0, "Quoted after review"],
  ]),
  ...S("company-llp-incorporation", [
    ["Private Limited Company Incorporation", "Register a private limited company with 2 DSCs, DIN, name approval, MOA/AOA, PAN and TAN.", "starting", 6999, "10–20 working days (subject to MCA processing)", { popular: true, govFeeNote: "Government fees & stamp duty vary by state and authorised capital", whatsapp: "Hello, I want to incorporate a Private Limited Company." }],
    ["One Person Company Incorporation", "Incorporate an OPC with a single member and nominee.", "starting", 6499, "10–20 working days (subject to MCA processing)", { govFeeNote: "Government fees & stamp duty vary by state" }],
    ["LLP Incorporation", "Register an LLP with DSCs, name approval and incorporation.", "starting", 5999, "10–20 working days (subject to MCA processing)", { popular: true, govFeeNote: "Government fees vary by capital contribution", whatsapp: "Hello, I want to incorporate an LLP." }],
    ["Partnership Firm Registration", "Partnership deed drafting and registration with the Registrar of Firms (where applicable).", "starting", 2999, "7–15 working days", { govFeeNote: "Stamp duty and registration fee vary by state" }],
    ["Proprietorship Registration Assistance", "Set up a proprietorship using GST/Udyam/Shop Act registrations.", "starting", 1499, `3–7 ${TAT}`],
    ["DIN Application", "Director Identification Number application.", "fixed", 999, `3–5 ${TAT}`],
    ["DSC Assistance", "Class 3 Digital Signature Certificate for MCA/GST/ITR filings.", "fixed", 1299, "1–2 working days after video verification"],
    ["Company Name Approval", "RUN / SPICe+ Part A name reservation.", "fixed", 999, "2–5 working days (subject to MCA)", { govFee: 1000 }],
    ["LLP Agreement", "Drafting and filing of LLP agreement (Form 3).", "starting", 2499, `3–5 ${TAT}`],
    ["MOA and AOA Assistance", "Drafting / alteration of Memorandum and Articles.", "starting", 2499, `3–5 ${TAT}`],
    ["PAN and TAN Assistance", "PAN and TAN applications for entities.", "fixed", 599, "Application within 2 working days", { govFee: 0, govFeeNote: "Government fee as applicable" }],
    ["GST Registration with Incorporation", "Add GST registration to your incorporation package.", "fixed", 999, `3–7 ${TAT}`],
  ]),
  ...S("mca-roc-compliance", [
    ["AOC-4 Filing", "Filing of financial statements with ROC.", "starting", 2499, `3–5 ${TAT}`, { govFeeNote: "MCA fees as per authorised capital" }],
    ["MGT-7 Filing", "Annual return for companies.", "starting", 2499, `3–5 ${TAT}`],
    ["MGT-7A Filing", "Abridged annual return for OPCs and small companies.", "starting", 1999, `3–5 ${TAT}`],
    ["DIR-3 KYC", "Annual KYC of directors.", "fixed", 499, "1–2 working days", { popular: true }],
    ["ADT-1 Filing", "Intimation of auditor appointment.", "fixed", 1499, "2–3 working days"],
    ["INC-20A Filing", "Declaration of commencement of business.", "fixed", 1499, "2–3 working days"],
    ["PAS-3 Filing", "Return of allotment of shares.", "starting", 2999, `3–5 ${TAT}`],
    ["DIR-12 Filing", "Appointment or resignation of directors.", "fixed", 1499, "2–3 working days"],
    ["Registered Office Change", "Change of registered office within/outside city or state.", "starting", 2999, "5–15 working days"],
    ["Director Appointment and Resignation", "Board resolutions, consents and DIR-12 filing.", "fixed", 1999, "2–3 working days"],
    ["Annual Company Compliance", "AOC-4, MGT-7/7A, DIR-3 KYC, ADT-1 and minutes for a private company.", "starting", 14999, "Through the year", { popular: true }],
    ["Annual LLP Compliance", "Form 8, Form 11 and DIR-3 KYC for LLPs.", "starting", 6999, "Through the year"],
    ["LLP Form 8", "Statement of account and solvency.", "starting", 1999, `3–5 ${TAT}`],
    ["LLP Form 11", "Annual return of LLP.", "starting", 1499, `3–5 ${TAT}`],
    ["Company Closure Assistance", "Voluntary closure via STK-2 including pre-requisites.", "quote", 0, "Quoted after review"],
    ["Strike Off Assistance", "Assistance with striking off the name of a defunct company or LLP.", "quote", 0, "Quoted after review"],
  ]),
  ...S("business-services", [
    ["MSME / UDYAM Registration", "Udyam registration for micro, small and medium enterprises.", "fixed", 499, "1–2 working days", { slug: "msme-udyam-registration", popular: true, govFee: 0, govFeeNote: "No government fee for Udyam registration" }],
    ["Startup Registration Assistance", "DPIIT Startup India recognition application.", "starting", 4999, "Application within 5 working days"],
    ["IEC Registration", "Importer Exporter Code from DGFT.", "fixed", 999, "1–3 working days", { govFee: 500 }],
    ["Digital Signature Certificate", "Class 3 DSC for individuals and organisations.", "fixed", 1299, "1–2 working days after verification"],
    ["Business Accounting", "Monthly accounting and MIS for small businesses.", "starting", 2999, "Monthly"],
    ["Bookkeeping", "Recording of transactions and bank reconciliation.", "starting", 1999, "Monthly"],
    ["Payroll Services", "Salary computation, payslips, TDS and statutory deductions.", "starting", 1999, "Monthly"],
    ["Professional Tax Assistance", "Professional tax registration and returns where applicable in your state.", "starting", 999, `2–5 ${TAT}`],
    ["Business Registration Consultancy", "Advice on the right registrations and structure for your business.", "fixed", 999, "Consultation within 2 working days"],
    ["Tax and Financial Consultancy", "One-on-one consultation on tax and financial matters.", "fixed", 1499, "Consultation within 2 working days"],
  ]),
];

export const PACKAGES = [
  { slug: "basic", name: "Basic", tier: "basic", price: 1499, period: "per year", description: "Individuals with salary and simple investments.", features: ["ITR-1 / ITR-2 filing (salary + interest)", "Old vs new regime comparison", "Tax notice first-level review", "Email & WhatsApp support"] },
  { slug: "standard", name: "Standard", tier: "standard", price: 4999, period: "per year", description: "Freelancers, professionals and proprietors.", features: ["ITR-3 / ITR-4 filing", "Advance tax computation (4 quarters)", "GST registration (if required)", "Quarterly tax review call"] },
  { slug: "premium", name: "Premium", tier: "premium", price: 14999, period: "per year", description: "GST-registered small businesses.", features: ["Monthly GSTR-1 & GSTR-3B (up to 50 invoices/month)", "GSTR-9 annual return", "ITR filing of proprietor", "ITC reconciliation each quarter"] },
  { slug: "annual-compliance", name: "Annual Compliance – Pvt Ltd", tier: "annual", price: 24999, period: "per year", description: "Private limited companies with up to 5 employees.", features: ["AOC-4, MGT-7/7A, DIR-3 KYC", "ITR-6 filing", "Quarterly TDS returns (24Q/26Q)", "Board meeting minutes templates"] },
];

export const COMPLIANCE_DATES = [
  { title: "TDS/TCS deposit for previous month", day: 7, recurring: "monthly", category: "TDS" },
  { title: "GSTR-1 (monthly filers)", day: 11, recurring: "monthly", category: "GST" },
  { title: "PF & ESIC contribution / ECR", day: 15, recurring: "monthly", category: "EPF/ESIC" },
  { title: "GSTR-3B (monthly filers)", day: 20, recurring: "monthly", category: "GST" },
];
