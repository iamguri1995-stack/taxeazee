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
