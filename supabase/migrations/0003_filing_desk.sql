-- Return Filing Desk: staff upload GSTR-1 Excel (govt template) or return JSON (GSTR-1 / ITR / other),
-- the system analyses it, generates portal-upload JSON where supported, the customer approves the
-- summary, and staff record the ARN / acknowledgement after filing on the official portal.
-- No government-portal passwords or OTPs are stored anywhere.

create table public.return_filings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  order_id uuid references public.orders(id) on delete set null,
  return_type text not null check (return_type in ('GSTR1','GSTR3B','ITR','TDS','OTHER')),
  gstin text,
  period text,                        -- GST: MMYYYY · ITR: assessment year, e.g. 2026-27
  source_kind text not null check (source_kind in ('excel','json')),
  source_name text not null,
  source_path text not null,          -- private storage (bucket: filings)
  output_path text,                   -- generated portal JSON (GSTR-1 from Excel)
  summary jsonb not null default '{}'::jsonb,
  issues jsonb not null default '[]'::jsonb,
  status text not null default 'analysed' check (status in ('analysed','sent_for_approval','approved','changes_requested','filed')),
  customer_note text,
  ack_number text,
  filed_on date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.return_filings(customer_id);
create index on public.return_filings(order_id);
create index on public.return_filings(status);

alter table public.return_filings enable row level security;

-- Staff: anyone who can manage orders; limited to orders they can access when linked to an order.
create policy "staff read filings" on public.return_filings for select
  using (is_staff() and has_perm('orders.manage') and (order_id is null or can_access_order(order_id) or has_perm('orders.view_all')));
create policy "staff write filings" on public.return_filings for all
  using (is_staff() and has_perm('orders.manage') and (order_id is null or can_access_order(order_id) or has_perm('orders.view_all')))
  with check (is_staff() and has_perm('orders.manage'));
-- Customers: only their own filings once they have been shared for approval.
create policy "customer read own shared filings" on public.return_filings for select
  using (customer_id = auth.uid() and status in ('sent_for_approval','approved','changes_requested','filed'));

create trigger audit_return_filings after insert or update or delete on public.return_filings
  for each row execute function public.audit_trigger();

-- Separate private bucket for return files (Excel / JSON). Customer document bucket stays PDF/JPG/PNG only.
-- No storage policies: only the server (service role) reads/writes, after permission checks.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('filings', 'filings', false, 26214400, array['application/json', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = false;
