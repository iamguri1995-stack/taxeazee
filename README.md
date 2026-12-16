# Tax & Business Compliance Platform

A production-ready web platform for an Indian tax, GST and compliance practice (Jammu & Kashmir, serving all of India):
public website, 98-service catalogue with transparent pricing, real Income Tax and GST calculators, customer accounts and dashboard,
online booking and Razorpay payments, a private document vault, and a role-based admin panel to run the business.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS · Supabase (PostgreSQL, Auth, private Storage, Row Level Security) · Razorpay · Resend (email) · WhatsApp Cloud API.

---

## 1. What is included

| Area | Highlights |
|---|---|
| Public site | Home, Services (7 categories / 98 services, each with its own SEO page), Pricing + price estimator, packages, Income Tax & GST calculators, Compliance calendar, Knowledge centre (blog), About, Contact, FAQ, Privacy, Terms, Refund policy, sitemap.xml, robots.txt, JSON-LD schema, breadcrumbs, Open Graph |
| Income Tax calculator | Versioned rule sets (FY 2024-25, 2025-26, 2026-27 provisional), old vs new regime, HRA, standard deduction, 80C/80CCD/80D/80E/80G/80TTA/TTB, house property (with set-off limits), business income, capital gains at special rates (111A/112A/112, incl. pre/post 23-Jul-2024 split), 112A exemption, basic-exemption adjustment, 87A rebate with marginal relief, surcharge with capped CG rate and marginal relief, cess, 288A/288B rounding, PDF report |
| GST calculator | Add/remove GST, CGST/SGST/UTGST/IGST, state-based intra/inter detection, admin-managed rates, PDF |
| Customer dashboard | Overview, My Services with 10-stage tracking, documents (upload/replace/download), payments & invoices, payment clarification, support tickets, notifications, profile (masked PAN), DPDP deletion request, feedback, repeat booking |
| Booking & checkout | Service questions → server-calculated quote (coupons, add-ons, GST on fees only, government fees separate) → order `TAX-2026-00001` → Razorpay (full or advance) or custom-quotation workflow |
| Payments | Razorpay orders created server-side, checkout signature verification + server-side payment fetch, webhook (`payment.captured`, `payment.failed`, `refund.processed`) with HMAC verification, idempotent capture, automatic GST invoice (`INV/2026-27/00001`), offline payments, refunds |
| Admin | Dashboard KPIs, orders (status, assignment, internal notes, customer messages, document requests/review, deliverable upload, acknowledgement & filing dates, quotations), customers, enquiries/leads (follow-up, convert to customer + order), services & categories, packages & coupons, payments, staff & role-permission matrix, website content & templates, workflow stages, blog with scheduling, tax rules (JSON, schema-validated), GST rates, reports (daily/monthly/yearly, service-wise, growth, staff performance, conversion) with Excel (CSV) exports, audit log & document access log |
| Security | Supabase Auth (email verification, password reset, optional Google + mobile OTP), RLS on every table, permission-checked server actions, private storage with 60-second signed URLs, magic-byte file validation, rate limiting, security headers, audit triggers, role-escalation guard, no secrets in the browser |

Nothing is faked: online booking, payments and email/WhatsApp only operate once their credentials are configured. Until then the site shows honest
"not enabled yet" messages and notifications are recorded as `skipped`.

---

## 2. Local setup

Prerequisites: Node.js 20+, a Supabase project (free tier is fine), optionally the Supabase CLI.

```bash
npm install
cp .env.example .env.local      # fill in values – see section 4
```

### Database

Option A – Supabase CLI:
```bash
supabase link --project-ref <your-ref>
supabase db push                       # applies all files in supabase/migrations/
psql "$SUPABASE_DB_URL" -f supabase/seed.sql
```

Option B – Dashboard: open **SQL Editor**, paste and run each file in `supabase/migrations/` in order (`0001_…`, `0002_…`), then `supabase/seed.sql`.

Option C – fully local (Docker): `npx supabase start` runs a complete local Supabase (database, auth, storage) using
`supabase/config.jsonc`, applies the migrations and seed, and prints the local URL and keys for `.env.local`.
`npx supabase db reset` rebuilds it from scratch.

The migration creates all tables, constraints, indexes, RLS policies, audit triggers, order/invoice numbering and the **private** `documents` storage bucket.
The seed loads categories, 98 services, 4 packages, tax rule sets, 3 starter articles (`src/data/starter-posts.ts`) and default settings. `supabase/seed.sql` is generated from `src/data/catalog.ts` (`npm run db:seed-sql`).

### Supabase Auth settings
- Authentication → URL Configuration: **Site URL** = your domain; add `https://yourdomain/auth/callback` (and `http://localhost:3000/auth/callback`) to Redirect URLs.
- Email confirmations: keep **enabled**.
- Optional Google login: Authentication → Providers → Google (OAuth client from Google Cloud).
- Optional mobile OTP: Authentication → Providers → Phone, with an SMS provider (e.g. Twilio / MessageBird). Without it the OTP tab shows "not enabled yet".

### Run
```bash
npm run dev        # http://localhost:3000
npm test           # tax, GST and pricing unit tests
npm run typecheck
npm run build
```

Without Supabase variables the public site and calculators still work (read-only preview from the bundled catalogue); dashboards redirect to `/setup-required`.

---

## 3. Create the first admin account

1. Register normally on `/register` with the owner's email and verify it.
2. In the Supabase SQL editor run:
   ```sql
   update public.profiles set role = 'super_admin' where email = 'owner@yourdomain.in';
   ```
3. Log in → you land on `/admin`. Add further staff from **Admin → Staff & roles** (they receive an invitation email).

Roles: Super Admin, Admin, Manager, Tax Executive, GST Executive, Accounts Executive, Support Staff.
Executives only see orders assigned to them, customers assigned to them, or services assigned to them. Permissions are editable in the role matrix.

**First things to do as admin:** Admin → Website content → fill in the real business name, address, phone, email, WhatsApp number, firm GSTIN and genuine qualifications; under "Invoice & documents" set whether the firm is GST-registered (No = no GST charged anywhere) and add your UPI ID / bank details so customers can pay directly until Razorpay is connected; replace the draft About / Privacy / Terms text; review every service price (seeded prices are **samples**); review the FY 2026-27 tax rule set and mark it verified only after checking it against the Finance Act 2026 / Income-tax Act 2025.

---

## 3a. Return filing desk (Admin → Return filing desk)

A workspace for staff to prepare returns. It works like this:
1. **Upload** a file, linked to the client's order:
   - the GSTR-1 Excel (GSTN template v2.1, HSN split B2B/B2C, header row 4), or
   - a GSTR-1 / GSTR-3B JSON, or
   - an ITR JSON from the Income Tax utility (ITR-1 to ITR-7).
2. **Analyse.** The file is checked:
   - GSTIN format and check digit, invoice and note numbers, duplicates
   - dates within the period, valid GST rates, place of supply
   - B2CL limits, and HSN totals against invoices
   Errors block the next step; warnings are for review.
3. **Generate (GSTR-1 Excel).** A portal-ready JSON is produced. On the GST portal, upload it via GSTR-1 → Prepare Offline → Upload.
4. **Client approval.** The summary is sent to the client's order page. The client approves or asks for changes, and staff are notified.
5. **Record filing.** Enter the ARN / acknowledgement after filing on the official portal. The order is set to "Filed" and the client is notified.

Notes:
- Amendment sheets (B2BA, CDNRA…) are not converted; enter those on the portal.
- The JSON layout follows the published offline-tool schema (`src/lib/filing/gstr1.ts`, `GSTR1_JSON_VERSION`). Compare the first few files with the portal / offline tool summary before relying on them.
- Files are kept in a separate private bucket (`filings`). Only server code reads or writes it, after permission checks.
- **No client portal passwords or OTPs are stored.** Direct API filing needs a licensed GSP (GST) or ERI (Income Tax) connection with the client's OTP consent. This can be added later as a connector.

## 4. Environment variables

| Variable | Where to get it | Exposed to browser? |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | your domain, e.g. `https://www.example.in` | yes |
| `NEXT_PUBLIC_BUSINESS_NAME`, `NEXT_PUBLIC_WHATSAPP_NUMBER` | fallback values before admin settings are saved | yes |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Google Analytics 4 (optional) | yes |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | yes (safe; RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API | **no – server only** |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay → Settings → API Keys | yes |
| `RAZORPAY_KEY_SECRET` | Razorpay → Settings → API Keys | **no** |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay → Settings → Webhooks (URL `https://yourdomain/api/webhooks/razorpay`, events `payment.captured`, `payment.failed`, `refund.processed`) | **no** |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL` | resend.com (verify your domain) | **no** |
| `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` | Meta WhatsApp Cloud API | **no** |
| `MAX_UPLOAD_MB` | default 10 (keep ≤ the bucket limit) | no |

Test payments first with Razorpay **test** keys, then switch to live keys. Note that WhatsApp business-initiated messages outside the 24-hour window require Meta-approved templates.

---

## 5. Deployment (Vercel recommended)

1. Push this repository to GitHub and import it in Vercel (Framework: Next.js).
2. Add all environment variables from section 4 to Production (and Preview with test keys).
3. Add your custom domain in Vercel; SSL is automatic. Update `NEXT_PUBLIC_SITE_URL` and the Supabase redirect URLs.
4. Configure the Razorpay webhook to `https://yourdomain/api/webhooks/razorpay`.
5. Submit `https://yourdomain/sitemap.xml` in Google Search Console.
6. Enable Supabase **Point-in-Time Recovery / daily backups** (Pro plan) for production data.

Any Node host works (`npm run build && npm start`). For several server instances, replace the in-memory rate limiter in `src/lib/rate-limit.ts` with Redis/Upstash.

---

## 6. Tests

```bash
npm test                          # 29 unit tests: tax engine (FY 2024-25 & 2025-26, both regimes, rebate/marginal relief,
                                  # surcharge marginal relief, HRA, capital gains), GST, quotations/coupons
PGHOST=... PGUSER=postgres ./supabase/tests/run.sh   # applies migration+seed to a throwaway DB and runs RLS checks
```

End-to-end: the whole customer and admin journey was exercised in a browser against a local Supabase stack. It covered:
- register, then book, then pay by UPI
- upload a document, approve it, record the payment and generate the invoice
- move the order to "filed" and send messages
- a contact enquiry and the GST on/off switch
- a deletion request and erasure
- access checks between customers, and admin pages blocked for customers
- 40+ pages checked at phone sizes

Each tax test uses a hand-computed, independently checkable example. When adding a new financial year, add its rule set
(Admin → Tax Rules, or `src/lib/tax/rules.ts`) **and** verified test cases in `tests/tax.test.ts`.

---

## 7. Project structure

```
src/app/(site)        public website, calculators, booking
src/app/(auth)        login, register, password reset
src/app/dashboard     customer dashboard
src/app/admin         admin & staff panel
src/app/api           enquiries, payments, Razorpay webhook, documents, report exports
src/lib/tax           versioned income-tax rules + calculation engine
src/lib/gst.ts        GST engine           src/lib/pricing.ts   quotation engine
src/lib/actions       server actions (auth, booking, customer, admin)
src/lib/orders.ts     payment capture, invoicing
supabase/             migration, seed, RLS tests
```

## 8. Compliance notes for the firm
- Publish only genuine qualifications, registrations, reviews and figures. The site ships with **no** invented testimonials, customer counts or credentials; testimonials only appear after a customer submits feedback and an admin publishes it.
- Tax audit and certain attestations can only be performed by an eligible practising Chartered Accountant.
- The Privacy Policy, Terms and Refund Policy are drafts – have them reviewed (DPDP Act 2023) before launch, and name a grievance officer.
- Calculators display estimates with disclaimers; GST calculator distinguishes arithmetic from legal rate determination.
