-- =====================================================================
-- Pharma24 – skema fillestare (MVP)
-- Role: customer (klient), pharmacy (farmaci), courier (korrier), admin
-- Pagesa: vetëm cash në dorëzim. Vetëm produkte pa recetë në MVP,
-- por skema është gati për ngarkim recete më vonë (tabela prescriptions).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Tipet (enum)
-- ---------------------------------------------------------------------
create type public.user_role as enum ('customer', 'pharmacy', 'courier', 'admin');

create type public.pharmacy_status as enum ('pending', 'approved', 'rejected', 'suspended');

create type public.order_status as enum (
  'pending',          -- klienti e dërgoi, pret farmacinë
  'accepted',         -- farmacia e pranoi
  'preparing',        -- farmacia po e përgatit
  'ready_for_pickup', -- gati për korrierin
  'picked_up',        -- korrieri e mori
  'delivered',        -- u dorëzua (dhe u pagua cash)
  'cancelled',        -- u anulua nga klienti
  'rejected'          -- u refuzua nga farmacia
);

create type public.payment_method as enum ('cash');

create type public.prescription_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------
-- Profilet (1:1 me auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text,
  phone text,
  -- Korrierët duhet të aprovohen nga admini para se të marrin porosi.
  is_approved boolean not null default false,
  -- Token-i i njoftimeve push (Expo push token, i cili përdor FCM në Android).
  push_token text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Farmacitë
-- ---------------------------------------------------------------------
create table public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  name text not null,
  license_number text not null,       -- numri i licencës nga Ministria e Shëndetësisë
  nipt text,                          -- NIPT i biznesit
  phone text not null,
  address text not null,
  city text not null default 'Tiranë',
  lat double precision,
  lng double precision,
  opening_hours text,                 -- p.sh. "08:00 - 22:00"
  is_open boolean not null default true,
  delivery_fee numeric(10, 2) not null default 200 check (delivery_fee >= 0),  -- në lekë
  min_order numeric(10, 2) not null default 0 check (min_order >= 0),
  logo_url text,
  status public.pharmacy_status not null default 'pending',
  rejection_reason text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index pharmacies_status_idx on public.pharmacies (status);

-- ---------------------------------------------------------------------
-- Kategoritë e produkteve
-- ---------------------------------------------------------------------
create table public.categories (
  id serial primary key,
  slug text not null unique,
  name text not null,                 -- emri në shqip
  sort_order int not null default 0
);

-- ---------------------------------------------------------------------
-- Produktet (çdo farmaci ka listën e vet me çmime dhe stok)
-- ---------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  category_id int references public.categories (id) on delete set null,
  name text not null,
  description text,
  brand text,
  price numeric(10, 2) not null check (price >= 0),   -- në lekë (ALL)
  stock int not null default 0 check (stock >= 0),
  image_url text,
  -- Në MVP lejohen vetëm produkte pa recetë. Kur të shtohet ngarkimi i
  -- recetës, hiqet ky kufizim (check) dhe aktivizohet rrjedha e recetave.
  requires_prescription boolean not null default false
    constraint products_no_rx_in_mvp check (requires_prescription = false),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_pharmacy_idx on public.products (pharmacy_id);
create index products_category_idx on public.products (category_id);
create index products_name_idx on public.products using gin (to_tsvector('simple', name));

-- ---------------------------------------------------------------------
-- Porositë
-- ---------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  customer_id uuid not null references public.profiles (id),
  pharmacy_id uuid not null references public.pharmacies (id),
  courier_id uuid references public.profiles (id),
  status public.order_status not null default 'pending',
  payment_method public.payment_method not null default 'cash',
  subtotal numeric(10, 2) not null,
  delivery_fee numeric(10, 2) not null,
  total numeric(10, 2) not null,
  delivery_address text not null,
  delivery_lat double precision,
  delivery_lng double precision,
  customer_phone text not null,
  notes text,
  rejection_reason text,
  -- Për të ardhmen: porosi me recetë.
  requires_prescription boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz
);

create index orders_customer_idx on public.orders (customer_id, created_at desc);
create index orders_pharmacy_idx on public.orders (pharmacy_id, created_at desc);
create index orders_courier_idx on public.orders (courier_id, created_at desc);
create index orders_status_idx on public.orders (status);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,          -- kopje e emrit në momentin e porosisë
  unit_price numeric(10, 2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10, 2) generated always as (unit_price * quantity) stored
);

create index order_items_order_idx on public.order_items (order_id);

-- Historiku i statuseve (për gjurmim dhe kontroll)
create table public.order_status_history (
  id bigserial primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  changed_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index order_status_history_order_idx on public.order_status_history (order_id);

-- ---------------------------------------------------------------------
-- Vendndodhja live e korrierit (për gjurmim në hartë, me Realtime)
-- ---------------------------------------------------------------------
create table public.courier_locations (
  courier_id uuid primary key references public.profiles (id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  heading double precision,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Recetat (E ARDHMJA – nuk përdoret në MVP)
-- Klienti ngarkon foton e recetës në bucket-in privat "prescriptions",
-- farmacisti e verifikon para se të pranojë porosinë.
-- ---------------------------------------------------------------------
create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  storage_path text not null,
  status public.prescription_status not null default 'pending',
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Funksione ndihmëse
-- =====================================================================

create or replace function public.current_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.is_approved_courier()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'courier' and is_approved
  )
$$;

-- ID e farmacisë së përdoruesit aktual (nëse është farmaci)
create or replace function public.my_pharmacy_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select id from public.pharmacies where owner_id = auth.uid()
$$;

-- updated_at automatik
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger pharmacies_updated_at before update on public.pharmacies
  for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Krijo profilin automatikisht kur regjistrohet një përdorues.
-- Roli merret nga metadata (customer/pharmacy/courier). Roli "admin"
-- NUK mund të zgjidhet gjatë regjistrimit; vendoset vetëm manualisht.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  requested text := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
  final_role public.user_role;
begin
  if requested not in ('customer', 'pharmacy', 'courier') then
    requested := 'customer';
  end if;
  final_role := requested::public.user_role;

  insert into public.profiles (id, role, full_name, phone, is_approved)
  values (
    new.id,
    final_role,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    final_role = 'customer'
  );

  -- Farmacia: të dhënat e farmacisë vijnë nga formulari i regjistrimit
  -- (metadata) dhe krijohet me status "pending" derisa ta aprovojë admini.
  -- Kështu funksionon edhe kur kërkohet konfirmimi i email-it.
  if final_role = 'pharmacy' and new.raw_user_meta_data ? 'pharmacy_name' then
    insert into public.pharmacies (owner_id, name, license_number, nipt, phone, address, lat, lng)
    values (
      new.id,
      new.raw_user_meta_data ->> 'pharmacy_name',
      coalesce(new.raw_user_meta_data ->> 'license_number', ''),
      new.raw_user_meta_data ->> 'nipt',
      coalesce(new.raw_user_meta_data ->> 'phone', ''),
      coalesce(new.raw_user_meta_data ->> 'address', ''),
      nullif(new.raw_user_meta_data ->> 'lat', '')::double precision,
      nullif(new.raw_user_meta_data ->> 'lng', '')::double precision
    );
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mbro fushat e ndjeshme të profilit: përdoruesi nuk mund të ndryshojë
-- vetë rolin apo aprovimin e tij (vetëm admini).
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.is_approved := old.is_approved;
  end if;
  return new;
end;
$$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Farmacia nuk mund të aprovojë veten.
create or replace function public.protect_pharmacy_fields()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.approved_at := null;
      new.rejection_reason := null;
    else
      new.status := old.status;
      new.approved_at := old.approved_at;
      new.rejection_reason := old.rejection_reason;
      new.owner_id := old.owner_id;
    end if;
  elsif tg_op = 'UPDATE' and new.status = 'approved' and old.status <> 'approved' then
    new.approved_at := now();
  end if;
  return new;
end;
$$;

create trigger pharmacies_protect before insert or update on public.pharmacies
  for each row execute function public.protect_pharmacy_fields();

-- Regjistro çdo ndryshim statusi në historik.
create or replace function public.log_order_status()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_history (order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create trigger orders_status_log after insert or update of status on public.orders
  for each row execute function public.log_order_status();

-- =====================================================================
-- RPC: krijimi i porosisë (atomik: kontrollon stokun dhe e zbret)
-- items: [{"product_id": "...", "quantity": 2}, ...]
-- =====================================================================
create or replace function public.place_order(
  p_pharmacy_id uuid,
  p_items jsonb,
  p_delivery_address text,
  p_customer_phone text,
  p_delivery_lat double precision default null,
  p_delivery_lng double precision default null,
  p_notes text default null
)
returns public.orders
language plpgsql security definer set search_path = public
as $$
declare
  v_pharmacy public.pharmacies;
  v_order public.orders;
  v_item jsonb;
  v_product public.products;
  v_qty int;
  v_subtotal numeric(10, 2) := 0;
begin
  if auth.uid() is null then
    raise exception 'Duhet të jeni të identifikuar.';
  end if;
  if public.current_role() <> 'customer' then
    raise exception 'Vetëm klientët mund të bëjnë porosi.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Shporta është bosh.';
  end if;
  if coalesce(trim(p_delivery_address), '') = '' then
    raise exception 'Adresa e dorëzimit mungon.';
  end if;
  if coalesce(trim(p_customer_phone), '') = '' then
    raise exception 'Numri i telefonit mungon.';
  end if;

  select * into v_pharmacy from public.pharmacies where id = p_pharmacy_id;
  if not found or v_pharmacy.status <> 'approved' then
    raise exception 'Farmacia nuk është e disponueshme.';
  end if;
  if not v_pharmacy.is_open then
    raise exception 'Farmacia është e mbyllur për momentin.';
  end if;

  insert into public.orders (
    customer_id, pharmacy_id, subtotal, delivery_fee, total,
    delivery_address, delivery_lat, delivery_lng, customer_phone, notes
  ) values (
    auth.uid(), p_pharmacy_id, 0, v_pharmacy.delivery_fee, 0,
    trim(p_delivery_address), p_delivery_lat, p_delivery_lng, trim(p_customer_phone), nullif(trim(p_notes), '')
  ) returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Sasi e pavlefshme.';
    end if;

    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid
        and pharmacy_id = p_pharmacy_id
      for update;

    if not found or not v_product.is_active then
      raise exception 'Një produkt nuk është më i disponueshëm.';
    end if;
    if v_product.requires_prescription then
      raise exception 'Produkti "%" kërkon recetë dhe nuk mund të porositet ende.', v_product.name;
    end if;
    if v_product.stock < v_qty then
      raise exception 'Stok i pamjaftueshëm për "%" (gjenden %).', v_product.name, v_product.stock;
    end if;

    update public.products set stock = stock - v_qty where id = v_product.id;

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
    values (v_order.id, v_product.id, v_product.name, v_product.price, v_qty);

    v_subtotal := v_subtotal + v_product.price * v_qty;
  end loop;

  if v_subtotal < v_pharmacy.min_order then
    raise exception 'Porosia minimale për këtë farmaci është % lekë.', v_pharmacy.min_order;
  end if;

  update public.orders
    set subtotal = v_subtotal, total = v_subtotal + v_pharmacy.delivery_fee
    where id = v_order.id
    returning * into v_order;

  return v_order;
end;
$$;

-- Kthe stokun kur porosia anulohet/refuzohet.
create or replace function public.restock_order(p_order_id uuid)
returns void
language sql security definer set search_path = public
as $$
  update public.products p
    set stock = p.stock + oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id = p.id;
$$;

-- =====================================================================
-- RPC: ndryshimi i statusit të porosisë sipas rolit
--   farmacia:  pending -> accepted | rejected
--              accepted -> preparing -> ready_for_pickup
--   korrieri:  ready_for_pickup/accepted/preparing (i caktuar) -> picked_up -> delivered
--   klienti:   pending -> cancelled
--   admini:    çdo ndryshim
-- =====================================================================
create or replace function public.update_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_reason text default null
)
returns public.orders
language plpgsql security definer set search_path = public
as $$
declare
  v_order public.orders;
  v_role public.user_role := public.current_role();
  v_ok boolean := false;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Porosia nuk u gjet.';
  end if;

  if v_role = 'admin' then
    v_ok := true;
  elsif v_role = 'pharmacy' and v_order.pharmacy_id = public.my_pharmacy_id() then
    v_ok := (v_order.status = 'pending' and p_status in ('accepted', 'rejected'))
         or (v_order.status = 'accepted' and p_status in ('preparing', 'ready_for_pickup'))
         or (v_order.status = 'preparing' and p_status = 'ready_for_pickup');
  elsif v_role = 'courier' and v_order.courier_id = auth.uid() then
    v_ok := (v_order.status = 'ready_for_pickup' and p_status = 'picked_up')
         or (v_order.status = 'picked_up' and p_status = 'delivered');
  elsif v_role = 'customer' and v_order.customer_id = auth.uid() then
    v_ok := v_order.status = 'pending' and p_status = 'cancelled';
  end if;

  if not v_ok then
    raise exception 'Ky ndryshim statusi nuk lejohet.';
  end if;

  if p_status in ('cancelled', 'rejected') and v_order.status not in ('cancelled', 'rejected', 'delivered') then
    perform public.restock_order(p_order_id);
  end if;

  update public.orders set
    status = p_status,
    rejection_reason = case when p_status = 'rejected' then p_reason else rejection_reason end,
    accepted_at  = case when p_status = 'accepted' then now() else accepted_at end,
    ready_at     = case when p_status = 'ready_for_pickup' then now() else ready_at end,
    picked_up_at = case when p_status = 'picked_up' then now() else picked_up_at end,
    delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
    cancelled_at = case when p_status in ('cancelled', 'rejected') then now() else cancelled_at end
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

-- Korrieri merr (pranon) një porosi të lirë. Atomike: vetëm një korrier e fiton.
create or replace function public.claim_order(p_order_id uuid)
returns public.orders
language plpgsql security definer set search_path = public
as $$
declare
  v_order public.orders;
begin
  if not public.is_approved_courier() then
    raise exception 'Llogaria juaj e korrierit nuk është aprovuar ende.';
  end if;

  if exists (
    select 1 from public.orders
    where courier_id = auth.uid() and status in ('accepted', 'preparing', 'ready_for_pickup', 'picked_up')
  ) then
    raise exception 'Keni tashmë një dërgesë aktive.';
  end if;

  update public.orders
    set courier_id = auth.uid()
    where id = p_order_id
      and courier_id is null
      and status in ('accepted', 'preparing', 'ready_for_pickup')
    returning * into v_order;

  if not found then
    raise exception 'Porosia është marrë nga një korrier tjetër ose nuk është më e disponueshme.';
  end if;
  return v_order;
end;
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.pharmacies enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.courier_locations enable row level security;
alter table public.prescriptions enable row level security;

-- profiles
create policy "profili im - lexim" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
-- Farmacia dhe korrieri shohin profilin e klientit të porosive të tyre (emër/telefon);
-- klienti dhe farmacia shohin profilin e korrierit të porosisë.
create policy "profilet e porosive - lexim" on public.profiles for select
  using (exists (
    select 1 from public.orders o
    where (o.customer_id = profiles.id or o.courier_id = profiles.id)
      and (o.customer_id = auth.uid() or o.courier_id = auth.uid() or o.pharmacy_id = public.my_pharmacy_id())
  ));
create policy "profili im - ndryshim" on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- pharmacies
create policy "farmacitë e aprovuara janë publike" on public.pharmacies for select
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy "farmacitë e porosive - lexim" on public.pharmacies for select
  using (exists (
    select 1 from public.orders o
    where o.pharmacy_id = pharmacies.id and (o.customer_id = auth.uid() or o.courier_id = auth.uid())
  ));
create policy "regjistro farmacinë time" on public.pharmacies for insert
  with check (owner_id = auth.uid() and public.current_role() = 'pharmacy');
create policy "ndrysho farmacinë time" on public.pharmacies for update
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- categories
create policy "kategoritë janë publike" on public.categories for select using (true);
create policy "admini menaxhon kategoritë" on public.categories for all
  using (public.is_admin()) with check (public.is_admin());

-- products
create policy "produktet e farmacive të aprovuara" on public.products for select
  using (
    (is_active and exists (select 1 from public.pharmacies ph where ph.id = pharmacy_id and ph.status = 'approved'))
    or pharmacy_id = public.my_pharmacy_id()
    or public.is_admin()
  );
create policy "farmacia menaxhon produktet" on public.products for insert
  with check (pharmacy_id = public.my_pharmacy_id());
create policy "farmacia ndryshon produktet" on public.products for update
  using (pharmacy_id = public.my_pharmacy_id() or public.is_admin())
  with check (pharmacy_id = public.my_pharmacy_id() or public.is_admin());
create policy "farmacia fshin produktet" on public.products for delete
  using (pharmacy_id = public.my_pharmacy_id() or public.is_admin());

-- orders (krijimi dhe ndryshimi bëhen vetëm me RPC: place_order, update_order_status, claim_order)
create policy "porositë - lexim" on public.orders for select
  using (
    customer_id = auth.uid()
    or courier_id = auth.uid()
    or pharmacy_id = public.my_pharmacy_id()
    or public.is_admin()
    -- korrierët e aprovuar shohin porositë e lira për t'i marrë
    or (public.is_approved_courier() and courier_id is null
        and status in ('accepted', 'preparing', 'ready_for_pickup'))
  );

-- order_items
create policy "artikujt e porosisë - lexim" on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id));  -- RLS e orders filtron

-- order_status_history
create policy "historiku - lexim" on public.order_status_history for select
  using (exists (select 1 from public.orders o where o.id = order_id));

-- courier_locations
create policy "korrieri shkruan vendndodhjen e vet" on public.courier_locations for insert
  with check (courier_id = auth.uid() and public.current_role() = 'courier');
create policy "korrieri përditëson vendndodhjen e vet" on public.courier_locations for update
  using (courier_id = auth.uid()) with check (courier_id = auth.uid());
create policy "vendndodhja e korrierit - lexim" on public.courier_locations for select
  using (
    courier_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.courier_id = courier_locations.courier_id
        and o.status in ('ready_for_pickup', 'picked_up', 'accepted', 'preparing')
        and (o.customer_id = auth.uid() or o.pharmacy_id = public.my_pharmacy_id())
    )
  );

-- prescriptions (e ardhmja)
create policy "recetat - lexim" on public.prescriptions for select
  using (
    customer_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.pharmacy_id = public.my_pharmacy_id())
  );
create policy "recetat - ngarkim" on public.prescriptions for insert
  with check (customer_id = auth.uid());

-- Të drejtat e RPC-ve
revoke execute on function public.restock_order(uuid) from public;
grant execute on function public.place_order(uuid, jsonb, text, text, double precision, double precision, text) to authenticated;
grant execute on function public.update_order_status(uuid, public.order_status, text) to authenticated;
grant execute on function public.claim_order(uuid) to authenticated;

-- =====================================================================
-- Realtime: porositë dhe vendndodhja e korrierit
-- =====================================================================
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.courier_locations;

-- =====================================================================
-- Storage
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true),
       ('prescriptions', 'prescriptions', false)
on conflict (id) do nothing;

-- Fotot e produkteve: kushdo i lexon; farmacia ngarkon në dosjen me ID-në e saj.
create policy "fotot e produkteve - lexim" on storage.objects for select
  using (bucket_id = 'product-images');
create policy "fotot e produkteve - ngarkim" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = public.my_pharmacy_id()::text);
create policy "fotot e produkteve - ndryshim" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = public.my_pharmacy_id()::text);
create policy "fotot e produkteve - fshirje" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = public.my_pharmacy_id()::text);

-- Recetat (e ardhmja): klienti ngarkon në dosjen me ID-në e tij.
create policy "recetat - ngarkim skedari" on storage.objects for insert to authenticated
  with check (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "recetat - lexim skedari" on storage.objects for select to authenticated
  using (bucket_id = 'prescriptions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- =====================================================================
-- Kategoritë fillestare
-- =====================================================================
insert into public.categories (slug, name, sort_order) values
  ('dhimbje-temperature', 'Dhimbje & temperaturë', 1),
  ('ftohje-grip', 'Ftohje & grip', 2),
  ('vitamina', 'Vitamina & suplemente', 3),
  ('kujdesi-lekures', 'Kujdesi i lëkurës', 4),
  ('higjiene', 'Higjienë personale', 5),
  ('nena-femija', 'Nëna & fëmija', 6),
  ('ndihma-e-pare', 'Ndihma e parë', 7),
  ('tretja', 'Tretja & stomaku', 8),
  ('pajisje-mjekesore', 'Pajisje mjekësore', 9),
  ('te-tjera', 'Të tjera', 10);
