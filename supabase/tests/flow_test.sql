-- Test i rrjedhës së plotë: regjistrim, aprovim, porosi, korrier, dorëzim, anulim.
-- Ekzekutohet në CI pas supabase_stub.sql dhe migrimit. Çdo dështim ndalon skriptin.
\set ON_ERROR_STOP 1

-- Ndihmës: pret që një shprehje SQL të dështojë.
create or replace function pg_temp.expect_error(sql text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'Pritej gabim, por kaloi: %', sql;
exception when others then
  if sqlerrm like 'Pritej gabim%' then raise; end if;
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@x', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@x', '{"role":"customer","full_name":"Klient"}'),
  ('00000000-0000-0000-0000-00000000000f', 'f@x', '{"role":"pharmacy","pharmacy_name":"Farmacia Test","license_number":"L1","phone":"069","address":"Rr. Test"}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@x', '{"role":"courier"}'),
  ('00000000-0000-0000-0000-00000000000e', 'e@x', '{"role":"courier"}');

-- "admin" nuk mund të zgjidhet në regjistrim
do $$ begin
  assert (select role from profiles where id = '00000000-0000-0000-0000-00000000000a') = 'customer';
  assert (select status from pharmacies where owner_id = '00000000-0000-0000-0000-00000000000f') = 'pending';
end $$;
update profiles set role = 'admin', is_approved = true where id = '00000000-0000-0000-0000-00000000000a';

grant execute on all functions in schema pg_temp to authenticated;
set role authenticated;

-- Farmacia nuk mund të aprovojë veten as të bëhet admin
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
update pharmacies set status = 'approved' where owner_id = auth.uid();
update profiles set role = 'admin' where id = auth.uid();
do $$ begin
  assert (select status from pharmacies where owner_id = auth.uid()) = 'pending';
  assert (select role from profiles where id = auth.uid()) = 'pharmacy';
end $$;
insert into products (pharmacy_id, name, price, stock) values
  (my_pharmacy_id(), 'Paracetamol 500mg', 150, 10),
  (my_pharmacy_id(), 'Vitaminë C', 500, 2);
select pg_temp.expect_error($q$insert into products (pharmacy_id, name, price, stock, requires_prescription) values (my_pharmacy_id(), 'Antibiotik', 100, 1, true)$q$);

-- Klienti nuk sheh farmacinë në pritje
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  assert (select count(*) from pharmacies) = 0;
  assert (select count(*) from products) = 0;
end $$;

-- Admini aprovon farmacinë dhe korrierin d
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update pharmacies set status = 'approved';
update profiles set is_approved = true where id = '00000000-0000-0000-0000-00000000000d';
do $$ begin assert (select approved_at is not null from pharmacies limit 1); end $$;

-- Klienti porosit: totali llogaritet në server dhe stoku zbritet
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$
declare o orders;
begin
  o := place_order((select id from pharmacies),
                   (select jsonb_agg(jsonb_build_object('product_id', id, 'quantity', 2)) from products),
                   'Rr. e Durrësit 10', '0691234567');
  assert o.subtotal = 1300 and o.delivery_fee = 200 and o.total = 1500;
  assert (select stock from products where name like 'Para%') = 8;
  assert (select stock from products where name like 'Vit%') = 0;
end $$;
select pg_temp.expect_error($q$select place_order((select id from pharmacies), (select jsonb_agg(jsonb_build_object('product_id', id, 'quantity', 1)) from products where name like 'Vit%'), 'a', 'b')$q$);
update orders set status = 'delivered';  -- RLS: klienti s'mund të ndryshojë direkt
do $$ begin assert (select status from orders limit 1) = 'pending'; end $$;

-- Korrieri i paaprovuar nuk sheh asgjë
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
do $$ begin assert (select count(*) from orders) = 0; end $$;

-- Farmacia pranon
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select update_order_status((select id from orders), 'accepted');
do $$ begin
  assert (select count(*) from order_items) = 2;
  assert (select full_name from profiles where role = 'customer') = 'Klient';
end $$;

-- Korrieri d e merr; s'mund ta shënojë "marrë" para se të jetë gati
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ begin assert (select count(*) from orders) = 1; end $$;
select claim_order((select id from orders));
select pg_temp.expect_error($q$select update_order_status((select id from orders), 'picked_up')$q$);
insert into courier_locations (courier_id, lat, lng) values (auth.uid(), 41.33, 19.82);

-- Korrieri e (i paaprovuar) nuk mund të marrë porosi
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select pg_temp.expect_error($q$select claim_order('00000000-0000-0000-0000-000000000000')$q$);

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select update_order_status((select id from orders), 'ready_for_pickup');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select update_order_status((select id from orders), 'picked_up');

-- Klienti sheh korrierin live
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin assert (select count(*) from courier_locations) = 1; end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select update_order_status((select id from orders), 'delivered');
do $$ begin
  assert (select array_agg(status::text order by id) from order_status_history)
       = array['pending', 'accepted', 'ready_for_pickup', 'picked_up', 'delivered'];
end $$;

-- Anulimi nga klienti e kthen stokun
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select place_order((select id from pharmacies),
                   (select jsonb_agg(jsonb_build_object('product_id', id, 'quantity', 1)) from products where name like 'Para%'),
                   'x', '1');
do $$ begin assert (select stock from products where name like 'Para%') = 7; end $$;
select update_order_status((select id from orders where status = 'pending'), 'cancelled');
do $$ begin assert (select stock from products where name like 'Para%') = 8; end $$;

reset role;
select 'TË GJITHA TESTET KALUAN' as rezultati;
