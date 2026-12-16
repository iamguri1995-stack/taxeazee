\set ON_ERROR_STOP 0
insert into auth.users (id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x.in','{"full_name":"Cust A","privacy_consent":true}'),
 ('00000000-0000-0000-0000-00000000000b','b@x.in','{"full_name":"Cust B"}'),
 ('00000000-0000-0000-0000-0000000000e1','e@x.in','{"full_name":"Exec"}'),
 ('00000000-0000-0000-0000-0000000000ad','ad@x.in','{"full_name":"Admin"}');
update profiles set role='tax_executive' where id='00000000-0000-0000-0000-0000000000e1';
update profiles set role='super_admin' where id='00000000-0000-0000-0000-0000000000ad';
insert into orders (id, customer_id, service_id, title, total) select '10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a', id, name, 588.82 from services where slug='itr-1-filing';
insert into orders (id, customer_id, service_id, title, total, assigned_to) select '10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000b', id, name, 1000, '00000000-0000-0000-0000-0000000000e1' from services where slug='gstr-3b-filing';
insert into orders (id, customer_id, service_id, title, total) select '10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000b', id, name, 1000 from services where slug='llp-incorporation';
insert into coupons (code, discount_type, value) values ('SAVE10','percent',10);
insert into enquiries (name, phone, consent) values ('Lead','9876543210',true);

\echo '--- order numbers'
select order_number from orders order by created_at;
\echo '--- invoice number'
select next_invoice_number();

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
\echo '--- [A] orders visible (expect 1):'
select count(*) from orders;
\echo '--- [A] profiles visible (expect 1):'
select count(*) from profiles where role='customer';
\echo '--- [A] coupons visible (expect 0):'
select count(*) from coupons;
\echo '--- [A] enquiries visible (expect 0):'
select count(*) from enquiries;
\echo '--- [A] escalate own role (expect ERROR):'
update profiles set role='super_admin' where id='00000000-0000-0000-0000-00000000000a';
\echo '--- [A] insert order directly (expect ERROR):'
insert into orders (customer_id, title, total, service_id) select '00000000-0000-0000-0000-00000000000a','x',0,id from services limit 1;
\echo '--- [A] change service price (expect UPDATE 0):'
update services set professional_fee=1 where slug='itr-1-filing';
\echo '--- [A] internal notes insert (expect ERROR):'
insert into order_notes (order_id, author_id, body, is_internal) values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','hi',true);
\echo '--- [A] public message insert (expect INSERT 0 1):'
insert into order_notes (order_id, author_id, body, is_internal) values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','hi',false);
\echo '--- [A] message on B order (expect ERROR):'
insert into order_notes (order_id, author_id, body, is_internal) values ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','hi',false);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',false);
\echo '--- [Exec] orders visible (expect 1 = assigned only):'
select order_number from orders;
\echo '--- [Exec] customers visible (expect Cust B only):'
select full_name from profiles where role='customer';
\echo '--- [Exec] update unassigned order (expect UPDATE 0):'
update orders set status='under_processing' where id='10000000-0000-0000-0000-000000000003';
\echo '--- [Exec] update assigned order (expect UPDATE 1):'
update orders set status='under_processing' where id='10000000-0000-0000-0000-000000000002';
\echo '--- [Exec] change price (expect UPDATE 0):'
update services set professional_fee=1 where slug='itr-1-filing';
\echo '--- [Exec] promote self (expect ERROR):'
update profiles set role='super_admin' where id='00000000-0000-0000-0000-0000000000e1';
\echo '--- [Exec] payments visible (expect 0, no permission):'
select count(*) from payments;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000ad',false);
\echo '--- [Admin] orders visible (expect 3):'
select count(*) from orders;
\echo '--- [Admin] change price (expect UPDATE 1):'
update services set professional_fee=549 where slug='itr-1-filing';
\echo '--- [Admin] coupons/enquiries visible (expect 1|1):'
select (select count(*) from coupons),(select count(*) from enquiries);

reset role;
\echo '--- audit log entry for price change with actor:'
select actor_id, action, entity, before->>'professional_fee' as old, after->>'professional_fee' as new from audit_logs where entity='services' and action='update';
\echo '--- status history for order 2:'
select from_status, to_status, changed_by from order_status_history where order_id='10000000-0000-0000-0000-000000000002' order by id;

set role anon;
select set_config('request.jwt.claim.sub','',false);
\echo '--- [Anon] services visible (expect 98), orders (0), coupons (0), profiles (0):'
select (select count(*) from services),(select count(*) from orders),(select count(*) from coupons),(select count(*) from profiles);
