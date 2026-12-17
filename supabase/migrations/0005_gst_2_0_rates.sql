-- GST 2.0 (56th GST Council, effective 22 Sep 2025): main slabs 5% and 18%, plus 40%.
-- 12% and 28% stay available, labelled "old", for earlier invoices and tobacco items.
insert into public.gst_rates(rate,label,sort_order,is_active) values (40,'40%',7,true)
  on conflict (rate) do update set label=excluded.label, sort_order=excluded.sort_order, is_active=true;
update public.gst_rates set sort_order=5 where rate=18;
update public.gst_rates set label='12% (old)', sort_order=8 where rate=12;
update public.gst_rates set label='28% (old)', sort_order=9 where rate=28;
