-- Të dhëna demo (opsionale). Ekzekutojeni në SQL Editor PASI të keni krijuar
-- një llogari farmacie nga paneli web (/regjistrohu). Zëvendësoni email-in.
--
-- 1) Bëje veten admin:
--    update public.profiles set role = 'admin', is_approved = true
--    where id = (select id from auth.users where email = 'EMAILI-JUAJ@shembull.com');
--
-- 2) Shto produkte demo te farmacia e parë:
do $$
declare
  v_pharmacy uuid := (select id from public.pharmacies order by created_at limit 1);
begin
  if v_pharmacy is null then
    raise notice 'Nuk ka farmaci. Regjistroni një farmaci nga paneli web fillimisht.';
    return;
  end if;

  update public.pharmacies set status = 'approved', lat = coalesce(lat, 41.3275), lng = coalesce(lng, 19.8187)
    where id = v_pharmacy;

  insert into public.products (pharmacy_id, category_id, name, brand, price, stock) values
    (v_pharmacy, (select id from public.categories where slug = 'dhimbje-temperature'), 'Paracetamol 500 mg, 20 tableta', 'Profarma', 180, 50),
    (v_pharmacy, (select id from public.categories where slug = 'dhimbje-temperature'), 'Ibuprofen 400 mg, 20 tableta', 'Nurofen', 450, 30),
    (v_pharmacy, (select id from public.categories where slug = 'ftohje-grip'), 'Spërkatës hundor me ujë deti', 'Sterimar', 900, 15),
    (v_pharmacy, (select id from public.categories where slug = 'vitamina'), 'Vitaminë C 1000 mg, 20 tableta shkumuese', 'Redoxon', 850, 25),
    (v_pharmacy, (select id from public.categories where slug = 'vitamina'), 'Magnez + B6, 30 tableta', 'Magne B6', 1100, 20),
    (v_pharmacy, (select id from public.categories where slug = 'kujdesi-lekures'), 'Krem hidratues 50 ml', 'La Roche-Posay', 2300, 10),
    (v_pharmacy, (select id from public.categories where slug = 'higjiene'), 'Xhel antibakterial duarsh 100 ml', 'Dettol', 350, 40),
    (v_pharmacy, (select id from public.categories where slug = 'nena-femija'), 'Pelena bebe nr. 4, 44 copë', 'Pampers', 1800, 12),
    (v_pharmacy, (select id from public.categories where slug = 'ndihma-e-pare'), 'Leukoplast, 20 copë', 'Hansaplast', 300, 35),
    (v_pharmacy, (select id from public.categories where slug = 'pajisje-mjekesore'), 'Termometër dixhital', 'Microlife', 950, 8);
end $$;
