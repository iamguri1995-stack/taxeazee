-- STEP 1 of 2: run this whole file once in Supabase > SQL Editor
-- =====================================================================
-- Tax & Compliance Platform – core schema
-- Run with: supabase db push   (or paste into Supabase SQL editor)
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- Roles & permissions ----------
create table public.roles (
  key text primary key,
  label text not null,
  is_staff boolean not null default true
);
insert into public.roles (key,label,is_staff) values
 ('customer','Customer',false),('super_admin','Super Admin',true),('admin','Admin',true),('manager','Manager',true),
 ('tax_executive','Tax Executive',true),('gst_executive','GST Executive',true),('accounts_executive','Accounts Executive',true),('support','Support Staff',true);

create table public.permissions (key text primary key, description text not null);
insert into public.permissions values
 ('orders.view_all','View all orders (otherwise only assigned)'),('orders.manage','Update orders, status, notes'),('orders.assign','Assign orders to staff'),
 ('customers.view_all','View all customers'),('customers.manage','Create/edit/deactivate customers'),
 ('documents.view','View documents of accessible orders'),('documents.manage','Upload final documents / review'),
 ('services.manage','Manage services, categories, packages'),('pricing.manage','Manage prices and coupons'),
 ('payments.view','View payments and invoices'),('payments.manage','Record offline payments, refunds'),
 ('enquiries.manage','Manage enquiries and leads'),('content.manage','Manage website content, blog, FAQs'),
 ('staff.manage','Manage staff accounts and roles'),('reports.view','View reports and exports'),
 ('tax_rules.manage','Manage tax rules and GST rates'),('settings.manage','Manage website settings and templates'),('audit.view','View audit log'),
 ('support.manage','Respond to support tickets');

create table public.role_permissions (
  role text references public.roles(key) on delete cascade,
  permission text references public.permissions(key) on delete cascade,
  primary key (role, permission)
);
insert into public.role_permissions select 'super_admin', key from public.permissions;
insert into public.role_permissions select 'admin', key from public.permissions where key <> 'staff.manage';
insert into public.role_permissions (role,permission) values
 ('manager','orders.view_all'),('manager','orders.manage'),('manager','orders.assign'),('manager','customers.view_all'),('manager','customers.manage'),
 ('manager','documents.view'),('manager','documents.manage'),('manager','payments.view'),('manager','enquiries.manage'),('manager','reports.view'),('manager','support.manage'),
 ('tax_executive','orders.manage'),('tax_executive','documents.view'),('tax_executive','documents.manage'),
 ('gst_executive','orders.manage'),('gst_executive','documents.view'),('gst_executive','documents.manage'),
 ('accounts_executive','orders.manage'),('accounts_executive','documents.view'),('accounts_executive','documents.manage'),('accounts_executive','payments.view'),('accounts_executive','payments.manage'),
 ('support','enquiries.manage'),('support','support.manage');

-- ---------- Profiles (users) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  role text not null default 'customer' references public.roles(key),
  entity_type text check (entity_type in ('individual','proprietorship','partnership','llp','private_limited','opc','huf','trust','other')),
  business_name text,
  gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]{3}$'),
  pan text check (pan is null or pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  address text, city text, state text, pincode text,
  is_active boolean not null default true,
  marketing_consent boolean not null default false,
  privacy_consent_at timestamptz,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.profiles(role);
create index on public.profiles(phone);

-- Staff scoping
create table public.staff_customer_assignments (staff_id uuid references public.profiles(id) on delete cascade, customer_id uuid references public.profiles(id) on delete cascade, primary key(staff_id, customer_id));
create table public.staff_service_assignments (staff_id uuid references public.profiles(id) on delete cascade, service_id uuid, primary key(staff_id, service_id));

-- ---------- Helper functions (security definer, stable) ----------
create or replace function public.current_role_key() returns text language sql stable security definer set search_path=public as
$$ select role from public.profiles where id = auth.uid() and is_active $$;

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from public.profiles p join public.roles r on r.key=p.role where p.id=auth.uid() and p.is_active and r.is_staff) $$;

create or replace function public.has_perm(perm text) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from public.profiles p join public.role_permissions rp on rp.role=p.role where p.id=auth.uid() and p.is_active and rp.permission=perm) $$;

-- ---------- Catalogue ----------
create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null, name text not null, description text, icon text,
  who jsonb not null default '[]', benefits jsonb not null default '[]', documents jsonb not null default '[]', eligibility jsonb not null default '[]',
  process jsonb not null default '[]', inclusions jsonb not null default '[]', exclusions jsonb not null default '[]', faqs jsonb not null default '[]',
  sort_order int not null default 0, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.service_categories(id) on delete restrict,
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  short_description text not null default '',
  intro text,
  who_needs jsonb, benefits jsonb, documents_required jsonb, eligibility jsonb, process_steps jsonb, faqs jsonb,
  inclusions jsonb, exclusions jsonb,
  turnaround text,
  pricing_type text not null default 'fixed' check (pricing_type in ('fixed','starting','quote')),
  professional_fee numeric(12,2) not null default 0 check (professional_fee >= 0),
  special_price numeric(12,2) check (special_price is null or special_price >= 0),
  government_fee numeric(12,2) not null default 0 check (government_fee >= 0),
  government_fee_note text,
  gst_rate numeric(5,2) not null default 18,
  additional_charges jsonb not null default '[]', -- [{label, amount, optional}]
  booking_questions jsonb not null default '[]',  -- [{key,label,type,options?,required}]
  allow_partial_payment boolean not null default false,
  min_advance_percent int not null default 50 check (min_advance_percent between 1 and 100),
  whatsapp_message text,
  image_url text,
  seo_title text, seo_description text,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.services(category_id);
create index on public.services(is_active);
alter table public.staff_service_assignments add constraint ssa_service_fk foreign key (service_id) references public.services(id) on delete cascade;

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null, name text not null, tier text, description text,
  price numeric(12,2) not null check (price >= 0), gst_rate numeric(5,2) not null default 18, billing_period text default 'per year',
  features jsonb not null default '[]', is_active boolean not null default true, sort_order int default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.package_services (
  package_id uuid references public.packages(id) on delete cascade,
  service_id uuid references public.services(id) on delete cascade,
  limit_text text, primary key (package_id, service_id)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code = upper(code)),
  description text,
  discount_type text not null check (discount_type in ('percent','flat')),
  value numeric(12,2) not null check (value > 0),
  max_discount numeric(12,2), min_order numeric(12,2),
  valid_from timestamptz, valid_to timestamptz,
  usage_limit int, used_count int not null default 0,
  service_ids uuid[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- ---------- Workflow ----------
create table public.workflow_stages (
  code text primary key, label text not null, sort_order int not null, customer_message text, is_terminal boolean default false
);
insert into public.workflow_stages values
 ('enquiry_received','Enquiry Received',10,'We have received your request.',false),
 ('payment_pending','Payment Pending',20,'Please complete the payment to proceed.',false),
 ('payment_confirmed','Payment Confirmed',30,'Payment received. Thank you!',false),
 ('documents_required','Documents Required',40,'Please upload the requested documents.',false),
 ('documents_received','Documents Received',50,'Documents received and under review.',false),
 ('under_processing','Under Processing',60,'Our team is working on your application.',false),
 ('customer_approval','Sent for Customer Approval',70,'Please review and approve the draft.',false),
 ('ready_for_filing','Ready for Filing',80,'Approved and ready for filing.',false),
 ('filed','Filed Successfully',90,'Filed successfully. Acknowledgement available.',false),
 ('completed','Completed',100,'Your service is complete.',true),
 ('cancelled','Cancelled',110,'This order was cancelled.',true),
 ('quote_requested','Quotation Requested',15,'We will share a quotation shortly.',false),
 ('quote_sent','Quotation Sent',16,'Please review the quotation.',false);

-- ---------- Orders ----------
create table public.order_counters (year int primary key, last_value int not null default 0);
create or replace function public.next_order_number() returns text language plpgsql security definer set search_path=public as $$
declare y int := extract(year from now() at time zone 'Asia/Kolkata'); v int;
begin
  insert into order_counters(year,last_value) values (y,1) on conflict (year) do update set last_value = order_counters.last_value + 1 returning last_value into v;
  return 'TAX-' || y || '-' || lpad(v::text, 5, '0');
end $$;
revoke all on function public.next_order_number() from public, anon, authenticated;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null default public.next_order_number(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  service_id uuid references public.services(id) on delete restrict,
  package_id uuid references public.packages(id) on delete restrict,
  title text not null,
  status text not null default 'payment_pending' references public.workflow_stages(code),
  assigned_to uuid references public.profiles(id) on delete set null,
  answers jsonb not null default '{}',
  coupon_code text,
  professional_fee numeric(12,2) not null default 0,
  additional_charges numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  gst_amount numeric(12,2) not null default 0,
  government_fee numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','partial','paid','refunded','partially_refunded','not_applicable')),
  is_quote boolean not null default false,
  quote_status text check (quote_status in ('requested','sent','accepted','rejected')),
  quote_note text,
  acknowledgement_number text,
  filed_on date,
  completed_on date,
  due_date date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (service_id is not null or package_id is not null)
);
create index on public.orders(customer_id);
create index on public.orders(assigned_to);
create index on public.orders(status);
create index on public.orders(created_at);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  description text not null,
  kind text not null check (kind in ('professional','additional','discount','gst','government')),
  amount numeric(12,2) not null
);
create index on public.order_items(order_id);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text, to_status text not null, note text,
  changed_by uuid references public.profiles(id), created_at timestamptz not null default now()
);
create index on public.order_status_history(order_id);

create table public.order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  author_id uuid references public.profiles(id), body text not null, is_internal boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.order_notes(order_id);

create or replace function public.can_access_order(oid uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from orders o where o.id = oid and (
      o.customer_id = auth.uid()
      or has_perm('orders.view_all')
      or (is_staff() and (o.assigned_to = auth.uid()
          or exists(select 1 from staff_customer_assignments a where a.staff_id=auth.uid() and a.customer_id=o.customer_id)
          or exists(select 1 from staff_service_assignments s where s.staff_id=auth.uid() and s.service_id=o.service_id)))
    ))
$$;

create or replace function public.can_view_customer(cid uuid) returns boolean language sql stable security definer set search_path=public as $$
  select cid = auth.uid() or has_perm('customers.view_all')
    or exists(select 1 from staff_customer_assignments a where a.staff_id=auth.uid() and a.customer_id=cid)
    or exists(select 1 from orders o where o.customer_id=cid and o.assigned_to=auth.uid())
$$;

-- ---------- Documents ----------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  request_id uuid,
  uploaded_by uuid references public.profiles(id),
  name text not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  size_bytes int not null check (size_bytes > 0),
  sha256 text,
  is_deliverable boolean not null default false,
  status text not null default 'uploaded' check (status in ('uploaded','approved','rejected','replaced')),
  review_note text,
  retain_until date,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.documents(customer_id);
create index on public.documents(order_id);

create table public.document_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  name text not null, note text,
  status text not null default 'pending' check (status in ('pending','fulfilled','cancelled')),
  requested_by uuid references public.profiles(id), created_at timestamptz not null default now()
);
alter table public.documents add constraint documents_request_fk foreign key (request_id) references public.document_requests(id) on delete set null;

create table public.document_access_log (
  id bigint generated always as identity primary key,
  document_id uuid references public.documents(id) on delete set null,
  user_id uuid references public.profiles(id), action text not null check (action in ('upload','download','delete','review')),
  ip text, created_at timestamptz not null default now()
);

-- ---------- Payments ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  customer_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'INR',
  mode text not null default 'online' check (mode in ('online','offline')),
  status text not null default 'created' check (status in ('created','captured','failed','refunded','partially_refunded')),
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  method text, reference text, failure_reason text,
  recorded_by uuid references public.profiles(id),
  raw jsonb,
  clarification_request text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.payments(order_id);
create index on public.payments(customer_id);

create table public.invoice_counters (fy text primary key, last_value int not null default 0);
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique not null,
  order_id uuid not null references public.orders(id),
  payment_id uuid references public.payments(id),
  customer_id uuid not null references public.profiles(id),
  billing jsonb not null,       -- snapshot of customer name/address/GSTIN
  items jsonb not null,
  taxable_value numeric(12,2) not null, cgst numeric(12,2) not null default 0, sgst numeric(12,2) not null default 0, igst numeric(12,2) not null default 0,
  government_fee numeric(12,2) not null default 0, total numeric(12,2) not null,
  issued_at timestamptz not null default now()
);
create or replace function public.next_invoice_number() returns text language plpgsql security definer set search_path=public as $$
declare d date := (now() at time zone 'Asia/Kolkata')::date; y int := extract(year from d); f text; v int;
begin
  if extract(month from d) < 4 then y := y - 1; end if;
  f := y || '-' || lpad(((y+1) % 100)::text, 2, '0');
  insert into invoice_counters(fy,last_value) values (f,1) on conflict (fy) do update set last_value = invoice_counters.last_value + 1 returning last_value into v;
  return 'INV/' || f || '/' || lpad(v::text, 5, '0');
end $$;
revoke all on function public.next_invoice_number() from public, anon, authenticated;

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id),
  amount numeric(12,2) not null check (amount > 0),
  razorpay_refund_id text unique, status text not null default 'initiated' check (status in ('initiated','processed','failed')),
  reason text, created_by uuid references public.profiles(id), created_at timestamptz not null default now()
);

-- ---------- Leads, support, notifications ----------
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text not null, email text, city text,
  service_slug text, message text, source text not null default 'website' check (source in ('website','consultation','whatsapp','phone','walk_in','referral','calculator')),
  status text not null default 'new' check (status in ('new','contacted','follow_up','converted','closed')),
  assigned_to uuid references public.profiles(id), follow_up_on date, remarks text,
  consent boolean not null default false,
  converted_order_id uuid references public.orders(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.enquiries(status);
create index on public.enquiries(created_at);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  subject text not null, status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid references public.profiles(id), body text not null, created_at timestamptz not null default now()
);

create table public.notification_templates (
  key text primary key, channel text not null check (channel in ('email','whatsapp','sms')),
  subject text, body text not null, is_active boolean not null default true, updated_at timestamptz default now()
);
insert into public.notification_templates (key,channel,subject,body) values
 ('registration','email','Welcome to {{business}}','Hi {{name}}, your account has been created. You can now book services and track them from your dashboard.'),
 ('booking','email','Order {{order}} received','Hi {{name}}, we have received your order {{order}} for {{service}}. Amount payable: {{amount}}.'),
 ('payment','email','Payment received for {{order}}','Hi {{name}}, we have received {{amount}} for order {{order}}. Invoice {{invoice}} is available in your dashboard.'),
 ('document_request','email','Documents required for {{order}}','Hi {{name}}, please upload: {{documents}} for order {{order}}.'),
 ('status','email','Update on {{order}}','Hi {{name}}, your order {{order}} is now: {{status}}. {{message}}'),
 ('filed','email','Filed successfully – {{order}}','Hi {{name}}, your {{service}} has been filed. Acknowledgement: {{ack}}.'),
 ('invoice','email','Invoice {{invoice}}','Hi {{name}}, invoice {{invoice}} for {{amount}} is available in your dashboard.'),
 ('status_whatsapp','whatsapp',null,'Hi {{name}}, order {{order}} status: {{status}}.');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('in_app','email','whatsapp','sms')),
  template text, title text not null, body text,
  link text,
  status text not null default 'sent' check (status in ('queued','sent','failed','skipped')),
  error text, read_at timestamptz, created_at timestamptz not null default now()
);
create index on public.notifications(user_id, read_at);

-- ---------- Content ----------
create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null, excerpt text, content text not null default '',
  category text not null, featured_image text, author text,
  applicable_fy text,
  seo_title text, seo_description text,
  status text not null default 'draft' check (status in ('draft','published','scheduled')),
  published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.testimonials (
  id uuid primary key default gen_random_uuid(), name text not null, location text, content text not null,
  rating int check (rating between 1 and 5), customer_id uuid references public.profiles(id), order_id uuid references public.orders(id),
  is_published boolean not null default false, created_at timestamptz not null default now()
);
create table public.faqs (
  id uuid primary key default gen_random_uuid(), question text not null, answer text not null, category text default 'general',
  sort_order int default 0, is_published boolean not null default true, created_at timestamptz default now()
);
create table public.site_settings (key text primary key, value jsonb not null, updated_at timestamptz default now());
create table public.compliance_dates (
  id uuid primary key default gen_random_uuid(), title text not null, due_date date not null, category text not null, description text,
  created_at timestamptz default now()
);
create index on public.compliance_dates(due_date);

-- ---------- Tax rules ----------
create table public.tax_rule_sets (
  fy text primary key check (fy ~ '^\d{4}-\d{2}$'),
  rules jsonb not null, verified boolean not null default false, is_active boolean not null default true,
  updated_by uuid references public.profiles(id), updated_at timestamptz not null default now()
);
create table public.gst_rates (rate numeric(5,2) primary key, label text, is_active boolean not null default true, sort_order int default 0);
insert into public.gst_rates(rate,label,sort_order) values (0,'Nil',0),(0.1,'0.1%',1),(0.25,'0.25%',2),(3,'3%',3),(5,'5%',4),(12,'12%',5),(18,'18%',6),(28,'28%',7);

-- ---------- Audit ----------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid, action text not null, entity text not null, entity_id text,
  before jsonb, after jsonb, created_at timestamptz not null default now()
);
create index on public.audit_logs(entity, entity_id);
create index on public.audit_logs(created_at);

create or replace function public.audit_trigger() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into audit_logs(actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), lower(tg_op), tg_table_name,
          coalesce((case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id', (case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'key', (case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'fy', (case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'code'),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['services','service_categories','packages','coupons','tax_rule_sets','gst_rates','site_settings','role_permissions','notification_templates','refunds','workflow_stages'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_trigger()', t);
  end loop;
end $$;
create trigger audit_profiles_role after update of role, is_active on public.profiles for each row execute function public.audit_trigger();

-- updated_at
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','services','service_categories','packages','coupons','orders','payments','enquiries','support_tickets','blog_posts'] loop
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Order status history automatically
create or replace function public.log_order_status() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op = 'INSERT' then
    insert into order_status_history(order_id, from_status, to_status, changed_by) values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into order_status_history(order_id, from_status, to_status, changed_by) values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger order_status_log after insert or update of status on public.orders for each row execute function public.log_order_status();

-- New auth user → profile
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id, email, full_name, phone, privacy_consent_at, marketing_consent)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone',
          case when (new.raw_user_meta_data->>'privacy_consent')::boolean then now() end,
          coalesce((new.raw_user_meta_data->>'marketing_consent')::boolean, false));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Prevent customers from escalating their own role / activation
create or replace function public.guard_profile_update() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active) and not has_perm('staff.manage') and not has_perm('customers.manage') then
    raise exception 'not allowed';
  end if;
  if new.role is distinct from old.role and new.role <> 'customer' and not has_perm('staff.manage') then
    raise exception 'only staff managers can assign staff roles';
  end if;
  return new;
end $$;
create trigger guard_profile before update on public.profiles for each row when (auth.uid() is not null) execute function public.guard_profile_update();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.profiles enable row level security;
alter table public.staff_customer_assignments enable row level security;
alter table public.staff_service_assignments enable row level security;
alter table public.service_categories enable row level security;
alter table public.services enable row level security;
alter table public.packages enable row level security;
alter table public.package_services enable row level security;
alter table public.coupons enable row level security;
alter table public.workflow_stages enable row level security;
alter table public.order_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.order_notes enable row level security;
alter table public.documents enable row level security;
alter table public.document_requests enable row level security;
alter table public.document_access_log enable row level security;
alter table public.payments enable row level security;
alter table public.invoice_counters enable row level security;
alter table public.invoices enable row level security;
alter table public.refunds enable row level security;
alter table public.enquiries enable row level security;
alter table public.support_tickets enable row level security;
alter table public.ticket_messages enable row level security;
alter table public.notification_templates enable row level security;
alter table public.notifications enable row level security;
alter table public.blog_posts enable row level security;
alter table public.testimonials enable row level security;
alter table public.faqs enable row level security;
alter table public.site_settings enable row level security;
alter table public.compliance_dates enable row level security;
alter table public.tax_rule_sets enable row level security;
alter table public.gst_rates enable row level security;
alter table public.audit_logs enable row level security;

-- Public read
create policy "public read roles" on public.roles for select using (true);
create policy "staff read perms" on public.permissions for select using (is_staff());
create policy "staff read role perms" on public.role_permissions for select using (is_staff());
create policy "admin manage role perms" on public.role_permissions for all using (has_perm('staff.manage')) with check (has_perm('staff.manage'));
create policy "public read categories" on public.service_categories for select using (is_active or has_perm('services.manage'));
create policy "manage categories" on public.service_categories for all using (has_perm('services.manage')) with check (has_perm('services.manage'));
create policy "public read services" on public.services for select using (is_active or is_staff());
create policy "manage services" on public.services for all using (has_perm('services.manage') or has_perm('pricing.manage')) with check (has_perm('services.manage') or has_perm('pricing.manage'));
create policy "public read packages" on public.packages for select using (is_active or is_staff());
create policy "manage packages" on public.packages for all using (has_perm('pricing.manage')) with check (has_perm('pricing.manage'));
create policy "public read package services" on public.package_services for select using (true);
create policy "manage package services" on public.package_services for all using (has_perm('pricing.manage')) with check (has_perm('pricing.manage'));
create policy "manage coupons" on public.coupons for all using (has_perm('pricing.manage')) with check (has_perm('pricing.manage'));
create policy "read stages" on public.workflow_stages for select using (true);
create policy "manage stages" on public.workflow_stages for all using (has_perm('settings.manage')) with check (has_perm('settings.manage'));
create policy "public read published blog" on public.blog_posts for select using ((status='published' and published_at <= now()) or (status='scheduled' and published_at <= now()) or has_perm('content.manage'));
create policy "manage blog" on public.blog_posts for all using (has_perm('content.manage')) with check (has_perm('content.manage'));
create policy "public read testimonials" on public.testimonials for select using (is_published or has_perm('content.manage') or customer_id = auth.uid());
create policy "customer submit testimonial" on public.testimonials for insert with check (customer_id = auth.uid() and is_published = false);
create policy "manage testimonials" on public.testimonials for all using (has_perm('content.manage')) with check (has_perm('content.manage'));
create policy "public read faqs" on public.faqs for select using (is_published or has_perm('content.manage'));
create policy "manage faqs" on public.faqs for all using (has_perm('content.manage')) with check (has_perm('content.manage'));
create policy "public read settings" on public.site_settings for select using (true);
create policy "manage settings" on public.site_settings for all using (has_perm('settings.manage') or has_perm('content.manage')) with check (has_perm('settings.manage') or has_perm('content.manage'));
create policy "public read dates" on public.compliance_dates for select using (true);
create policy "manage dates" on public.compliance_dates for all using (has_perm('content.manage')) with check (has_perm('content.manage'));
create policy "public read tax rules" on public.tax_rule_sets for select using (is_active or has_perm('tax_rules.manage'));
create policy "manage tax rules" on public.tax_rule_sets for all using (has_perm('tax_rules.manage')) with check (has_perm('tax_rules.manage'));
create policy "public read gst rates" on public.gst_rates for select using (is_active or has_perm('tax_rules.manage'));
create policy "manage gst rates" on public.gst_rates for all using (has_perm('tax_rules.manage')) with check (has_perm('tax_rules.manage'));
create policy "manage templates" on public.notification_templates for all using (has_perm('settings.manage')) with check (has_perm('settings.manage'));
create policy "read audit" on public.audit_logs for select using (has_perm('audit.view'));

-- Profiles
create policy "read own or permitted profiles" on public.profiles for select using (id = auth.uid() or can_view_customer(id) or (is_staff() and role <> 'customer'));
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "manage customers" on public.profiles for update using (has_perm('customers.manage') or has_perm('staff.manage')) with check (has_perm('customers.manage') or has_perm('staff.manage'));
create policy "staff assignments" on public.staff_customer_assignments for all using (has_perm('staff.manage')) with check (has_perm('staff.manage'));
create policy "read own assignments" on public.staff_customer_assignments for select using (staff_id = auth.uid());
create policy "staff service assignments" on public.staff_service_assignments for all using (has_perm('staff.manage')) with check (has_perm('staff.manage'));
create policy "read own service assignments" on public.staff_service_assignments for select using (staff_id = auth.uid());

-- Orders (customers cannot insert/update orders directly – done by server with validated pricing)
create policy "read accessible orders" on public.orders for select using (can_access_order(id));
create policy "staff update orders" on public.orders for update using (has_perm('orders.manage') and can_access_order(id)) with check (has_perm('orders.manage'));
create policy "read order items" on public.order_items for select using (can_access_order(order_id));
create policy "read order history" on public.order_status_history for select using (can_access_order(order_id));
create policy "read notes" on public.order_notes for select using (can_access_order(order_id) and (not is_internal or is_staff()));
create policy "add notes" on public.order_notes for insert with check (can_access_order(order_id) and author_id = auth.uid() and (is_staff() or not is_internal));

-- Documents: metadata only; files live in a PRIVATE bucket accessed via server with signed URLs.
create policy "read docs" on public.documents for select using (deleted_at is null and (customer_id = auth.uid() or (has_perm('documents.view') and (order_id is null and can_view_customer(customer_id) or can_access_order(order_id)))));
create policy "staff review docs" on public.documents for update using (has_perm('documents.manage') and can_access_order(order_id));
create policy "read doc requests" on public.document_requests for select using (can_access_order(order_id));
create policy "staff create doc requests" on public.document_requests for all using (has_perm('orders.manage') and can_access_order(order_id)) with check (has_perm('orders.manage') and can_access_order(order_id));
create policy "admin read doc log" on public.document_access_log for select using (has_perm('audit.view'));

-- Payments / invoices
create policy "read payments" on public.payments for select using (customer_id = auth.uid() or has_perm('payments.view'));
create policy "customer payment clarification" on public.payments for update using (customer_id = auth.uid()) with check (customer_id = auth.uid());
create policy "read invoices" on public.invoices for select using (customer_id = auth.uid() or has_perm('payments.view'));
create policy "read refunds" on public.refunds for select using (has_perm('payments.view') or exists(select 1 from payments p where p.id=payment_id and p.customer_id=auth.uid()));

-- Enquiries (inserted by server API with rate limiting)
create policy "manage enquiries" on public.enquiries for all using (has_perm('enquiries.manage')) with check (has_perm('enquiries.manage'));

-- Support
create policy "read tickets" on public.support_tickets for select using (customer_id = auth.uid() or has_perm('support.manage'));
create policy "create own tickets" on public.support_tickets for insert with check (customer_id = auth.uid());
create policy "staff update tickets" on public.support_tickets for update using (has_perm('support.manage'));
create policy "read ticket messages" on public.ticket_messages for select using (exists(select 1 from support_tickets t where t.id=ticket_id and (t.customer_id=auth.uid() or has_perm('support.manage'))));
create policy "write ticket messages" on public.ticket_messages for insert with check (author_id = auth.uid() and exists(select 1 from support_tickets t where t.id=ticket_id and (t.customer_id=auth.uid() or has_perm('support.manage'))));

-- Notifications
create policy "read own notifications" on public.notifications for select using (user_id = auth.uid());
create policy "mark own notifications" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- coupons: customers never read coupon table directly; validation happens server-side.

-- ---------- Storage: private bucket ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents','documents', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public = false;
-- No storage policies are created for anon/authenticated: only the server (service role) can read/write,
-- after checking permissions, and it hands out 60-second signed URLs.

-- Let a staff/user account be removed without breaking history: "who did it" columns become NULL.
-- Customer ownership columns (orders, payments, invoices) intentionally keep RESTRICT – financial
-- records must be retained; customer erasure is done by anonymisation (Admin → Customers).
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass and c.confdeltype = 'a'
      and a.attname in ('changed_by','author_id','uploaded_by','requested_by','user_id','recorded_by','created_by','assigned_to','updated_by')
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I foreign key (%I) references public.profiles(id) on delete set null', r.tbl, r.conname, r.col);
  end loop;
end $$;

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

-- GST 2.0 (56th GST Council, effective 22 Sep 2025): main slabs 5% and 18%, plus 40%.
-- 12% and 28% stay available, labelled "old", for earlier invoices and tobacco items.
insert into public.gst_rates(rate,label,sort_order,is_active) values (40,'40%',7,true)
  on conflict (rate) do update set label=excluded.label, sort_order=excluded.sort_order, is_active=true;
update public.gst_rates set sort_order=5 where rate=18;
update public.gst_rates set label='12% (old)', sort_order=8 where rate=12;
update public.gst_rates set label='28% (old)', sort_order=9 where rate=28;

