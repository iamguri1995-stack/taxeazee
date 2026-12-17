-- Server-only secrets that admins can set from the admin panel (e.g. the GST lookup API key).
-- Row-level security is on with NO policies: browsers (anon / logged-in users) can never read or write it.
-- Only the server, using the service-role key, can access it.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
