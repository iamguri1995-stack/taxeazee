# Put the website online (free test link)

## 1. Database – Supabase
1. Go to https://supabase.com → **Start your project** → sign in with GitHub.
2. **New project** → Name `taxeazee` → set a database password (save it privately) →
   Region **South Asia (Mumbai)** → **Create**. Wait ~2 minutes.
3. Left menu **SQL Editor** → **New query**.
4. Open https://github.com/iamguri1995-stack/taxeazee/blob/main/supabase/setup/1-schema.sql →
   click the **Copy raw file** button (two squares icon) → paste in the SQL editor → **Run**.
   It should say "Success. No rows returned".
5. **New query** again, do the same with `supabase/setup/2-data.sql` → **Run**.
6. Left menu **Project Settings → API Keys** (or **Data API**). Keep this tab open – you need:
   - Project URL (looks like `https://abcd.supabase.co`)
   - the **anon / publishable** key (public)
   - the **service_role / secret** key (SECRET – paste only into Vercel, never in chat)

## 2. Website – Vercel
1. Go to https://vercel.com/signup → **Continue with GitHub**.
2. **Add New → Project** → **Import** `taxeazee`
   (if not listed: "Adjust GitHub App Permissions" → allow the repo).
3. Open **Environment Variables** and add:

| Name | Value |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Project URL from Supabase |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | anon / publishable key |
| SUPABASE_SERVICE_ROLE_KEY | service_role / secret key |
| NEXT_PUBLIC_BUSINESS_NAME | TaxEazee |
| NEXT_PUBLIC_WHATSAPP_NUMBER | 918492891894 |

4. Click **Deploy**. After ~2 minutes you get a link like `https://taxeazee.vercel.app`.
5. Vercel → project → **Settings → Environment Variables** → add
   `NEXT_PUBLIC_SITE_URL` = your link → **Deployments → ⋯ → Redeploy**.

## 3. Connect them
Supabase → **Authentication → URL Configuration**:
- Site URL = your Vercel link
- Redirect URLs → add `https://YOUR-LINK/**`

## 4. Make yourself admin
1. Open your link → **Create account** → confirm the email Supabase sends you.
2. Supabase → **SQL Editor** → run (with your email):
   `update public.profiles set role='super_admin' where email='you@example.com';`
3. Log out and log in again → the **Admin** panel appears.
