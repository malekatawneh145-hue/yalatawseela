-- الرحلة — دفعة 12k (2026-12-19)
-- ما في حذف لأي بيانات. أعمدة وجداول ودوال جديدة، وتعديل دوال موجودة.
--
-- 1) تصليح: trip_guard كان يرجّع started_at لـ "هلأ" مع كل تحديث للرحلة وهي شغّالة،
--    فعداد الكيلومترات (لطلبات بدون وجهة) كان يعلق تحت الكيلو. هلأ بيتسجّل وقت البداية مرة وحدة بس.
-- 2) الطلب: ملاحظة للكابتن، عدد الركاب والشنط، طلب لغيري (اسم ورقم الراكب)، السعر التقريبي (est_price)
-- 3) السعر النهائي حسب الكيلومترات الحقيقية، بحد أعلى +20% عن التقريبي (ولو الـ GPS ما اشتغل منرجع للتقريبي)
-- 4) الطلب بيروح لأقرب كابتن أول 15 ثانية، وبعدين بيتوسع. مهلة البحث 3 دقايق.
-- 5) الكابتن بيشوف تقييم الزبون وعدد رحلاته قبل ما يقبل
-- 6) صيانة كل 5 دقايق: الطلبات المنتهية، الكباتن اللي موقعهم وقف (غير متصلين)، والرحلات العالقة
-- 7) "الزبون ما طلع": الكابتن بيلغي بعد 5 دقايق من الوصول
-- 8) تغيير الوجهة بنص الرحلة
-- 9) مشاركة الرحلة برابط، وزر الطوارئ
-- 10) شات بين الكابتن والزبون
-- 11) الإدارة بتسكّر رحلة عالقة

-- ===== أعمدة وجداول =====
alter table public.orders add column if not exists note text;
alter table public.orders add column if not exists passengers smallint not null default 1;
alter table public.orders add column if not exists bags smallint not null default 0;
alter table public.orders add column if not exists rider_name text;
alter table public.orders add column if not exists rider_phone text;
alter table public.orders add column if not exists est_price numeric;
alter table public.trips add column if not exists arrived_at timestamptz;
alter table public.trips add column if not exists share_token uuid default gen_random_uuid();
update public.trips set share_token = gen_random_uuid() where share_token is null;

create index if not exists orders_customer_created on public.orders (customer_id, created_at desc);
create index if not exists orders_status_created on public.orders (status, created_at);
create index if not exists trips_driver_status on public.trips (driver_id, status);
create unique index if not exists trips_share_token on public.trips (share_token);

create table if not exists public.messages (
  id bigserial primary key,
  trip_id uuid not null references public.trips(id),
  from_driver boolean not null,
  body text not null,
  at timestamptz not null default now()
);
create index if not exists messages_trip on public.messages (trip_id, id);
alter table public.messages enable row level security;  -- بدون سياسات: بس عن طريق الدوال

create table if not exists public.sos_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  trip_id uuid,
  customer_id uuid,
  lat double precision,
  lng double precision
);
alter table public.sos_events enable row level security;
grant select on public.sos_events to authenticated;
drop policy if exists "admin reads sos" on public.sos_events;
create policy "admin reads sos" on public.sos_events for select to authenticated using (is_admin());

-- ===== 1: تصليح وقت بداية الرحلة + وقت الوصول =====
create or replace function public.trip_guard()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from trip_ratings r join orders o on o.customer_id = r.customer_id
               where o.id = new.order_id and r.driver_id = new.driver_id and r.blocked) then
      raise exception 'driver_blocked';
    end if;
  elsif new.status is distinct from old.status then
    -- بس لحظة تغيير الحالة (مش مع كل تحديث للعداد)
    if new.status = 'started' then new.started_at := coalesce(new.started_at, now()); end if;
    if new.status = 'arrived' then new.arrived_at := coalesce(new.arrived_at, now()); end if;
  end if;
  return new;
end $function$;

-- ===== 2: الطلب الجديد =====
create or replace function public.guard_new_order()
returns trigger language plpgsql set search_path to 'public' as $function$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if exists (select 1 from customers where id = new.customer_id and blocked) then
    raise exception 'customer_blocked';
  end if;
  if exists (select 1 from trips t join drivers d on d.id = t.driver_id
             where d.auth_id = auth.uid() and t.status in ('coming', 'arrived', 'started')) then
    raise exception 'driver_on_trip';
  end if;
  if exists (
    select 1 from orders o left join trips t on t.order_id = o.id
    where o.customer_id = new.customer_id
      and ((o.status = 'pending' and o.created_at > now() - interval '3 minutes')
           or t.status in ('coming', 'arrived', 'started'))) then
    raise exception 'active_order';
  end if;
  if (select count(*) from orders where customer_id = new.customer_id
        and created_at > now() - interval '1 hour') >= 12 then
    raise exception 'too_many_orders';
  end if;
  new.pickup_name := left(new.pickup_name, 150);
  new.dest_name := left(new.dest_name, 150);
  new.promo_code := left(new.promo_code, 30);
  new.note := left(nullif(trim(new.note), ''), 200);
  new.rider_name := left(nullif(trim(new.rider_name), ''), 60);
  new.rider_phone := left(nullif(regexp_replace(coalesce(new.rider_phone, ''), '[^0-9+]', '', 'g'), ''), 20);
  new.passengers := least(greatest(coalesce(new.passengers, 1), 1), 7);
  new.bags := least(greatest(coalesce(new.bags, 0), 0), 6);
  if new.dest_lat is null or new.dest_lng is null then
    new.price := null;
  else
    v_floor := fare_for_km(km_between(new.pickup_lat, new.pickup_lng, new.dest_lat, new.dest_lng));
    new.price := least(greatest(coalesce(new.price, v_floor), v_floor), round(v_floor * 2.5));
  end if;
  new.est_price := new.price;
  return new;
end $function$;

-- ===== 3: السعر النهائي =====
create or replace function public.final_price(p_est numeric, p_km numeric)
returns numeric language sql stable set search_path to 'public' as $$
  select case
    when p_est is null then fare_for_km(coalesce(p_km, 0))                       -- بدون وجهة: العداد
    when p_km is null or p_km <= 0 or fare_for_km(p_km) < p_est * 0.5 then p_est  -- الـ GPS ما اشتغل منيح: التقريبي
    else least(fare_for_km(p_km), round(p_est * 1.2))                            -- الحقيقي، بحد أعلى +20%
  end
$$;
revoke execute on function public.final_price(numeric, numeric) from public, anon;
grant execute on function public.final_price(numeric, numeric) to authenticated;

create or replace function public.set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer default 0,
  p_km numeric default null, p_at timestamptz default null)
returns numeric language plpgsql security definer set search_path to 'public' as $function$
declare v_order uuid; v_started timestamptz; v_km numeric; v_price numeric;
  v_at timestamptz := least(now(), greatest(coalesce(p_at, now()), now() - interval '6 hours'));
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  update trips set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(started_at, v_at) else started_at end,
         arrived_at = case when p_status = 'arrived' then coalesce(arrived_at, v_at) else arrived_at end
   where id = p_trip and status in ('coming','arrived','started')
     and driver_id in (select id from drivers where auth_id = auth.uid())
  returning order_id, started_at, meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status <> 'finished' then return null; end if;
  v_km := _meter_km(v_km, p_km, v_started);
  update trips set wait_seconds = 0, wait_fee = 0, meter_km = v_km where id = p_trip;
  update orders set price = final_price(coalesce(est_price, price), v_km) where id = v_order returning price into v_price;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  return v_price; -- المبلغ اللي بيدفعه الزبون للكابتن (بعد الخصم)
end $function$;

-- ===== 5: تقييم الزبون =====
create or replace function public.customer_stats(p_customer uuid)
returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object(
    'rating', (select round(avg(r.stars), 1) from captain_ratings r join customers c on c.phone = r.customer_phone where c.id = p_customer),
    'trips', (select count(*) from orders o join trips t on t.order_id = o.id where o.customer_id = p_customer and t.status = 'finished'))
$$;
revoke execute on function public.customer_stats(uuid) from public, anon, authenticated;

-- ===== 4 + 5: الطلبات للكابتن =====
create or replace function public.available_orders(p_lat double precision default null, p_lng double precision default null)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare v_driver uuid; v_lat float8; v_lng float8; r json;
begin
  select id, coalesce(p_lat, cur_lat), coalesce(p_lng, cur_lng) into v_driver, v_lat, v_lng
  from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_driver is null then raise exception 'driver_not_approved'; end if;
  if v_lat is null or v_lng is null then return '[]'::json; end if;
  select coalesce(json_agg(x order by x.km), '[]'::json) into r from (
    select o.id, o.pickup_name, o.pickup_lat, o.pickup_lng, o.dest_name, o.dest_lat, o.dest_lng,
           o.price, o.created_at, round(km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng)::numeric, 2) km,
           o.note, o.passengers, o.bags, (o.rider_name is not null) for_other,
           customer_stats(o.customer_id) cust
    from orders o
    where o.status = 'pending'
      and o.created_at > now() - interval '3 minutes'
      and o.pickup_lat is not null and o.pickup_lng is not null
      and km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng) <=
          case when o.created_at > now() - interval '60 seconds' then 3
               when o.created_at > now() - interval '120 seconds' then 6
               else 10 end
      and not blocked_pair(o.customer_id, v_driver)
      and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = auth.uid())
      -- أول 15 ثانية: بس لأقرب كابتن متاح
      and (o.created_at < now() - interval '15 seconds' or v_driver = (
            select d.id from drivers d
            where d.approval = 'approved' and d.status = 'available'
              and d.loc_updated_at > now() - interval '2 minutes'
              and d.cur_lat is not null
              and not exists (select 1 from trips t where t.driver_id = d.id and t.status in ('coming','arrived','started'))
              and not blocked_pair(o.customer_id, d.id)
              and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = d.auth_id)
            order by km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) limit 1)
          or not exists (
            select 1 from drivers d
            where d.approval = 'approved' and d.status = 'available'
              and d.loc_updated_at > now() - interval '2 minutes' and d.cur_lat is not null))
    order by 10
    limit 20) x;
  return r;
end $function$;

-- ===== 6: صيانة =====
create or replace function public.expire_old_orders()
returns void language sql security definer set search_path to 'public' as $$
  update orders set status = 'cancelled', cancel_reason = 'انتهت المهلة: ما لقينا كابتن'
  where status = 'pending' and created_at < now() - interval '3 minutes'
$$;
revoke execute on function public.expire_old_orders() from public, anon, authenticated;

create or replace function public.auto_maintenance()
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform expire_old_orders();
  -- كابتن موقعه ما تحدث من 10 دقايق: بيصير غير متصل (منع السيارات الوهمية)
  update drivers set status = 'offline'
  where status = 'available' and (loc_updated_at is null or loc_updated_at < now() - interval '10 minutes')
    and not exists (select 1 from trips t where t.driver_id = drivers.id and t.status in ('coming','arrived','started'));
  -- رحلات عالقة: الكابتن ما وصل/ما بلّش من ساعتين
  with s as (
    update trips set status = 'cancelled', updated_at = now()
    where status in ('coming', 'arrived') and updated_at < now() - interval '2 hours'
    returning order_id)
  update orders set status = 'cancelled', cancel_reason = 'انلغت تلقائياً: الرحلة علقت'
  where id in (select order_id from s);
  -- رحلات شغّالة من أكتر من 8 ساعات: بتنتهي بالسعر المحسوب
  with s as (
    update trips set status = 'finished', updated_at = now()
    where status = 'started' and coalesce(started_at, updated_at) < now() - interval '8 hours'
    returning order_id, meter_km)
  update orders o set price = final_price(coalesce(o.est_price, o.price), s.meter_km)
  from s where o.id = s.order_id;
end $$;
revoke execute on function public.auto_maintenance() from public, anon, authenticated;

create or replace function public.admin_close_trip(p_trip uuid, p_finish boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_order uuid; v_km numeric;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  update trips set status = case when p_finish then 'finished' else 'cancelled' end, updated_at = now()
  where id = p_trip and status in ('coming', 'arrived', 'started') returning order_id, meter_km into v_order, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_finish then update orders set price = final_price(coalesce(est_price, price), v_km) where id = v_order;
  else update orders set status = 'cancelled', cancel_reason = 'الإدارة لغت الرحلة' where id = v_order; end if;
end $$;
revoke execute on function public.admin_close_trip(uuid, boolean) from public, anon;
grant execute on function public.admin_close_trip(uuid, boolean) to authenticated;

-- ===== 7: الزبون ما طلع =====
create or replace function public.driver_cancel_trip(p_reason text default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_trip uuid; v_order uuid; v_status text; v_arrived timestamptz;
begin
  select t.id, t.order_id, t.status, t.arrived_at into v_trip, v_order, v_status, v_arrived
  from trips t join drivers d on d.id = t.driver_id
  where d.auth_id = auth.uid() and t.status in ('coming', 'arrived')
  limit 1;
  if v_trip is null then raise exception 'nothing_to_cancel'; end if;
  if p_reason = 'no_show' and (v_status <> 'arrived' or coalesce(v_arrived, now()) > now() - interval '5 minutes') then
    raise exception 'wait_5_minutes';
  end if;
  update trips set status = 'cancelled', updated_at = now() where id = v_trip;
  update orders set status = 'cancelled',
         cancel_reason = left('الكابتن: ' || case when p_reason = 'no_show' then 'الزبون ما طلع (استنى 5 دقايق)'
                                                  else coalesce(nullif(trim(p_reason), ''), 'بدون سبب') end, 200)
  where id = v_order;
end $function$;

-- ===== 8: تغيير الوجهة =====
create or replace function public.change_destination(p_name text, p_lat double precision, p_lng double precision, p_price numeric default null)
returns numeric language plpgsql security definer set search_path to 'public' as $$
declare v_order uuid; v_plat float8; v_plng float8; v_floor numeric; v_price numeric;
begin
  select o.id, o.pickup_lat, o.pickup_lng into v_order, v_plat, v_plng
  from orders o join trips t on t.order_id = o.id
  where o.customer_id = my_customer_id() and t.status in ('coming', 'arrived', 'started')
  limit 1;
  if v_order is null then raise exception 'no_active_trip'; end if;
  if p_lat is null or p_lng is null then raise exception 'bad_destination'; end if;
  v_floor := fare_for_km(km_between(v_plat, v_plng, p_lat, p_lng));
  v_price := least(greatest(coalesce(p_price, v_floor), v_floor), round(v_floor * 2.5));
  update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
         dest_lat = p_lat, dest_lng = p_lng, price = v_price, est_price = v_price
  where id = v_order;
  return v_price;
end $$;
revoke execute on function public.change_destination(text, double precision, double precision, numeric) from public, anon;
grant execute on function public.change_destination(text, double precision, double precision, numeric) to authenticated;

-- ===== 9: مشاركة الرحلة والطوارئ =====
create or replace function public.trip_public(p_token uuid)
returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object('status', t.status,
    'captain', split_part(coalesce(d.first_name, d.name, ''), ' ', 1),
    'car', concat_ws(' ', c.type, c.color), 'plate', c.plate,
    'drv_lat', d.cur_lat, 'drv_lng', d.cur_lng, 'seen_s', floor(extract(epoch from now() - d.loc_updated_at)),
    'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
    'pickup_lat', o.pickup_lat, 'pickup_lng', o.pickup_lng, 'dest_lat', o.dest_lat, 'dest_lng', o.dest_lng)
  from trips t join orders o on o.id = t.order_id join drivers d on d.id = t.driver_id
  left join cars c on c.id = t.car_id
  where t.share_token = p_token and t.status in ('coming', 'arrived', 'started')
    and coalesce(t.started_at, t.updated_at) > now() - interval '8 hours'
$$;
revoke execute on function public.trip_public(uuid) from public;
grant execute on function public.trip_public(uuid) to anon, authenticated;

create or replace function public.report_sos(p_lat double precision default null, p_lng double precision default null)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_trip uuid; v_token uuid; v_cust uuid := my_customer_id();
begin
  select t.id, t.share_token into v_trip, v_token
  from orders o join trips t on t.order_id = o.id
  where o.customer_id = v_cust and t.status in ('coming', 'arrived', 'started') limit 1;
  if (select count(*) from sos_events where customer_id = v_cust and at > now() - interval '10 minutes') < 5 then
    insert into sos_events (trip_id, customer_id, lat, lng) values (v_trip, v_cust, p_lat, p_lng);
  end if;
  return v_token;
end $$;
revoke execute on function public.report_sos(double precision, double precision) from public, anon;
grant execute on function public.report_sos(double precision, double precision) to authenticated;

-- ===== 10: الشات =====
create or replace function public.chat_side(p_trip uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  -- true = الكابتن، false = الزبون، null = مش طرف بالرحلة
  select case when d.auth_id = auth.uid() then true when c.auth_id = auth.uid() then false end
  from trips t join drivers d on d.id = t.driver_id join orders o on o.id = t.order_id
  left join customers c on c.id = o.customer_id
  where t.id = p_trip
$$;
revoke execute on function public.chat_side(uuid) from public, anon, authenticated;

create or replace function public.send_chat(p_trip uuid, p_body text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_side boolean := chat_side(p_trip); v_body text := left(nullif(trim(p_body), ''), 500);
begin
  if v_side is null then raise exception 'not_your_trip'; end if;
  if v_body is null then return; end if;
  if not exists (select 1 from trips where id = p_trip and (status in ('coming','arrived','started') or updated_at > now() - interval '30 minutes')) then
    raise exception 'trip_closed';
  end if;
  if (select count(*) from messages where trip_id = p_trip and from_driver = v_side and at > now() - interval '10 minutes') >= 40 then
    raise exception 'too_many_messages';
  end if;
  insert into messages (trip_id, from_driver, body) values (p_trip, v_side, v_body);
end $$;
revoke execute on function public.send_chat(uuid, text) from public, anon;
grant execute on function public.send_chat(uuid, text) to authenticated;

create or replace function public.get_chat(p_trip uuid, p_after bigint default 0)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare v_side boolean := chat_side(p_trip);
begin
  if v_side is null then raise exception 'not_your_trip'; end if;
  return (select coalesce(json_agg(json_build_object('id', id, 'mine', from_driver = v_side, 'body', body, 'at', at) order by id), '[]'::json)
          from (select * from messages where trip_id = p_trip and id > coalesce(p_after, 0) order by id desc limit 100) m);
end $$;
revoke execute on function public.get_chat(uuid, bigint) from public, anon;
grant execute on function public.get_chat(uuid, bigint) to authenticated;

-- ===== تفاصيل الرحلة للزبون =====
create or replace function public.my_ride()
returns json language plpgsql security definer set search_path to 'public' as $function$
declare r json;
begin
  perform expire_old_orders();
  select json_build_object('order_id', o.id, 'trip_id', t.id, 'status', coalesce(t.status, o.status),
      'name', d.name, 'phone', d.phone,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'car_type', c.type, 'car_color', c.color, 'plate', c.plate,
      'avatar', (select cp.avatar_url from captains cp where cp.id = d.auth_id),
      'drv_lat', case when t.status in ('coming', 'arrived', 'started') then d.cur_lat end,
      'drv_lng', case when t.status in ('coming', 'arrived', 'started') then d.cur_lng end,
      'drv_seen_s', case when t.status in ('coming', 'arrived', 'started') then floor(extract(epoch from now() - d.loc_updated_at)) end,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'pickup_lat', o.pickup_lat, 'pickup_lng', o.pickup_lng, 'dest_lat', o.dest_lat, 'dest_lng', o.dest_lng,
      'price', o.price, 'est_price', o.est_price, 'created_at', o.created_at,
      'cancel_reason', o.cancel_reason,
      'promo_code', o.promo_code,
      'note', o.note, 'passengers', o.passengers, 'bags', o.bags, 'rider_name', o.rider_name,
      'share_token', case when t.status in ('coming', 'arrived', 'started') then t.share_token end,
      'discount', case when o.price is null and o.promo_code is not null and t.status = 'started'
                       then promo_calc(o.promo_code, fare_for_km(t.meter_km)) else o.discount end,
      'meter_km', case when t.status = 'started' then t.meter_km end,
      'meter_fare', case when t.status = 'started' and o.price is null then fare_for_km(t.meter_km) end,
      'rating', (select round(avg(stars), 1) from trip_ratings where driver_id = d.id),
      'rating_count', (select count(*) from trip_ratings where driver_id = d.id))
  into r
  from orders o
  left join trips t on t.order_id = o.id
  left join drivers d on d.id = t.driver_id
  left join cars c on c.id = t.car_id
  where o.customer_id = my_customer_id()
    and (t.id is not null or o.created_at > now() - interval '30 minutes')
  order by o.created_at desc
  limit 1;
  return r;
end $function$;

-- ===== تفاصيل الرحلة للكابتن =====
create or replace function public.current_ride()
returns json language sql security definer set search_path to 'public' as $function$
  select json_build_object(
    'trip_id', t.id, 'status', t.status, 'name', coalesce(o.rider_name, c.name), 'phone', coalesce(o.rider_phone, c.phone),
    'booked_by', case when o.rider_name is not null then c.name end,
    'pickup_name', o.pickup_name, 'pickup_lat', o.pickup_lat, 'pickup_lng', o.pickup_lng,
    'dest_name', o.dest_name, 'dest_lat', o.dest_lat, 'dest_lng', o.dest_lng,
    'price', o.price, 'est_price', o.est_price, 'meter_km', t.meter_km, 'discount', o.discount, 'promo_code', o.promo_code,
    'note', o.note, 'passengers', o.passengers, 'bags', o.bags, 'arrived_at', t.arrived_at, 'started_at', t.started_at,
    'cust', customer_stats(o.customer_id))
  from trips t
  join drivers d on d.id = t.driver_id
  join orders o on o.id = t.order_id
  left join customers c on c.id = o.customer_id
  where d.auth_id = auth.uid() and t.status in ('coming','arrived','started')
  limit 1
$function$;

-- ===== الفاتورة: رحلات الزبون بتفاصيلها =====
create or replace function public.my_customer_trips()
returns json language sql security definer set search_path to 'public' as $function$
  select coalesce(json_agg(x), '[]'::json) from (
    select o.id, t.id trip_id, coalesce(t.status, o.status) status, o.created_at at,
           o.pickup_name, o.dest_name, o.price, o.discount, o.promo_code, d.name captain,
           concat_ws(' ', c.type, c.color) car, c.plate, t.meter_km km,
           round(extract(epoch from t.updated_at - t.started_at) / 60) minutes
    from orders o
    left join trips t on t.order_id = o.id
    left join drivers d on d.id = t.driver_id
    left join cars c on c.id = t.car_id
    where o.customer_id = my_customer_id()
    order by o.created_at desc limit 50
  ) x
$function$;

-- ===== جدولة الصيانة كل 5 دقايق =====
select cron.unschedule(jobid) from cron.job where jobname = 'yl-maintenance';
select cron.schedule('yl-maintenance', '*/5 * * * *', 'select public.auto_maintenance()');
