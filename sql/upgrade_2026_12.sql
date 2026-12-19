-- =====================================================================
-- يلا توصيله: تحديث قاعدة البيانات (ديسمبر 2026)
-- شغّله مرة وحدة من Supabase -> SQL Editor. آمن تعيد تشغيله.
-- =====================================================================

-- ملاحظة: دوال الحماية (guard_*) لازم تضل بدون security definer، لأنها بتعتمد على
-- current_user لتعرف إذا التعديل جاي من التطبيق مباشرة أو من دالة بالسيرفر.

-- ---------------------------------------------------------------------
-- 1) حماية: الكابتن ما بقدر يفعّل حسابه بنفسه
--    قبل: سياسة "driver updates own" بتسمح للكابتن يغيّر approval لـ approved
-- ---------------------------------------------------------------------
create or replace function public.guard_driver_row()
returns trigger language plpgsql set search_path = public as $$
begin
  -- التعديل جاي مباشرة من التطبيق (مش من دالة بالسيرفر) ومن غير أدمن
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval := 'pending';
      new.auth_id := auth.uid();
      new.id := auth.uid();
    else
      new.approval := old.approval;
      new.auth_id := old.auth_id;
      new.id := old.id;
      -- كابتن مرفوض رفع أوراق جديدة -> يرجع للمراجعة
      if old.approval = 'rejected' and (
           new.id_url is distinct from old.id_url or
           new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
      end if;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_driver_row on public.drivers;
create trigger guard_driver_row before insert or update on public.drivers
for each row execute function public.guard_driver_row();

create or replace function public.guard_captain_row()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() and tg_op = 'UPDATE' then
    new.status := old.status;
    new.invite_code := old.invite_code;
    new.invited_by := old.invited_by;
  end if;
  return new;
end $$;

drop trigger if exists guard_captain_row on public.captains;
create trigger guard_captain_row before update on public.captains
for each row execute function public.guard_captain_row();

-- ---------------------------------------------------------------------
-- 2) بس الكباتن المقبولين بيشوفوا الطلبات (قبل: أي حدا سجّل ككابتن
--    بيشوف مواقع الزبائن حتى لو لسا ما انقبل)
-- ---------------------------------------------------------------------
create or replace function public.is_driver()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.drivers
                 where auth_id = auth.uid() and approval = 'approved')
$$;

drop policy if exists "drivers see orders" on public.orders;
create policy "drivers see orders" on public.orders for select to authenticated
using ((status = 'pending' and public.is_driver())
       or id in (select public.my_driver_order_ids()));

-- ---------------------------------------------------------------------
-- 3) السعر ينحسب ويتأكد منه بالسيرفر
--    السعر لازم يكون بين أجرة الخط المستقيم و 2.5 ضعفها (الطريق دايماً أطول
--    من الخط المستقيم). وكمان: طلب واحد فعّال لكل زبون.
-- ---------------------------------------------------------------------
create or replace function public.km_between(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns float8 language sql immutable as $$
  select 2 * 6371 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))
$$;

create or replace function public.fare_for_km(km float8)
returns numeric language sql stable security definer set search_path = public as $$
  select round(greatest(f.min_fare, f.opening_fee + greatest(0, km - f.free_km) * f.per_km))::numeric
  from fare_settings f where f.id = 1
$$;

create or replace function public.guard_new_order()
returns trigger language plpgsql set search_path = public as $$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;

  if exists (
    select 1 from orders o left join trips t on t.order_id = o.id
    where o.customer_id = new.customer_id
      and ((o.status = 'pending' and o.created_at > now() - interval '30 minutes')
           or t.status in ('coming', 'arrived', 'started'))) then
    raise exception 'active_order';
  end if;

  if new.dest_lat is null or new.dest_lng is null then
    new.price := null;
  else
    v_floor := fare_for_km(km_between(new.pickup_lat, new.pickup_lng, new.dest_lat, new.dest_lng));
    new.price := least(greatest(coalesce(new.price, v_floor), v_floor), round(v_floor * 2.5));
  end if;
  return new;
end $$;

drop trigger if exists guard_new_order on public.orders;
create trigger guard_new_order before insert on public.orders
for each row execute function public.guard_new_order();

-- ---------------------------------------------------------------------
-- 4) الزبون بيقدر يلغي طلبه (قبل ما تبلش الرحلة)
-- ---------------------------------------------------------------------
create or replace function public.cancel_my_order()
returns void language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_trip uuid;
begin
  select o.id, t.id into v_order, v_trip
  from orders o left join trips t on t.order_id = o.id
  where o.customer_id = my_customer_id()
    and ((o.status = 'pending' and t.id is null) or t.status in ('coming', 'arrived'))
  order by o.created_at desc limit 1;

  if v_order is null then raise exception 'nothing_to_cancel'; end if;

  update orders set status = 'cancelled' where id = v_order;
  if v_trip is not null then
    update trips set status = 'cancelled', updated_at = now() where id = v_trip;
  end if;
end $$;

revoke execute on function public.cancel_my_order() from public, anon;
grant execute on function public.cancel_my_order() to authenticated;

-- ---------------------------------------------------------------------
-- 5) موقع الكابتن المباشر: الزبون بيشوف الكابتن جاي، وبيشوف سيارات حقيقية قريبة
-- ---------------------------------------------------------------------
alter table public.drivers add column if not exists cur_lat float8;
alter table public.drivers add column if not exists cur_lng float8;
alter table public.drivers add column if not exists loc_updated_at timestamptz;

create or replace function public.update_my_location(p_lat float8, p_lng float8)
returns void language sql security definer set search_path = public as $$
  update drivers set cur_lat = p_lat, cur_lng = p_lng, loc_updated_at = now()
  where auth_id = auth.uid() and approval = 'approved'
$$;

revoke execute on function public.update_my_location(float8, float8) from public, anon;
grant execute on function public.update_my_location(float8, float8) to authenticated;

-- سيارات فاضية ضمن 3 كم (الموقع مقرّب لـ ~100 متر لخصوصية الكابتن)
create or replace function public.nearby_cars(p_lat float8, p_lng float8)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('lat', x.lat, 'lng', x.lng)), '[]'::json)
  from (
    select round(d.cur_lat::numeric, 3) lat, round(d.cur_lng::numeric, 3) lng
    from drivers d
    where d.approval = 'approved'
      and d.loc_updated_at > now() - interval '3 minutes'
      and km_between(p_lat, p_lng, d.cur_lat, d.cur_lng) <= 3
      and not exists (select 1 from trips t where t.driver_id = d.id
                      and t.status in ('coming', 'arrived', 'started'))
    limit 15
  ) x
$$;

revoke execute on function public.nearby_cars(float8, float8) from public, anon;
grant execute on function public.nearby_cars(float8, float8) to authenticated;

-- نفس my_ride القديمة + موقع الكابتن
create or replace function public.my_ride()
returns json language sql security definer set search_path = public as $$
  select json_build_object('order_id', o.id, 'status', coalesce(t.status, o.status),
      'name', d.name, 'phone', d.phone,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'drv_lat', case when t.status in ('coming', 'arrived', 'started') then d.cur_lat end,
      'drv_lng', case when t.status in ('coming', 'arrived', 'started') then d.cur_lng end)
  from orders o
  left join trips t on t.order_id = o.id
  left join drivers d on d.id = t.driver_id
  left join cars c on c.id = t.car_id
  where o.customer_id = my_customer_id()
    and (t.id is not null or o.created_at > now() - interval '30 minutes')
  order by o.created_at desc
  limit 1
$$;

-- ---------------------------------------------------------------------
-- 6) الكابتن ما بقدر يقبل طلب ثاني وهو برحلة
-- ---------------------------------------------------------------------
create or replace function public.accept_order(p_order_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_driver_id uuid; v_car_id uuid; v_trip_id uuid;
begin
  select id into v_driver_id from drivers
  where auth_id = auth.uid() and approval = 'approved';
  if v_driver_id is null then raise exception 'driver_not_approved'; end if;

  if exists (select 1 from trips where driver_id = v_driver_id
             and status in ('coming', 'arrived', 'started')) then
    raise exception 'driver_busy';
  end if;

  select id into v_car_id from cars where driver_id = v_driver_id limit 1;
  if v_car_id is null then raise exception 'no_car'; end if;

  update orders set status = 'accepted' where id = p_order_id and status = 'pending';
  if not found then raise exception 'order_taken'; end if;

  insert into trips (order_id, driver_id, car_id)
  values (p_order_id, v_driver_id, v_car_id) returning id into v_trip_id;
  return v_trip_id;
end $$;

-- ---------------------------------------------------------------------
-- 7) الكابتن متصل / غير متصل: بس المتصلين بيطلعوا للزبون كسيارات قريبة
-- ---------------------------------------------------------------------
create or replace function public.set_my_online(p_online boolean)
returns void language sql security definer set search_path = public as $$
  update drivers set status = case when p_online then 'available' else 'offline' end
  where auth_id = auth.uid() and approval = 'approved'
$$;
revoke execute on function public.set_my_online(boolean) from public, anon;
grant execute on function public.set_my_online(boolean) to authenticated;

create or replace function public.nearby_cars(p_lat float8, p_lng float8)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('lat', x.lat, 'lng', x.lng)), '[]'::json)
  from (
    select round(d.cur_lat::numeric, 3) lat, round(d.cur_lng::numeric, 3) lng
    from drivers d
    where d.approval = 'approved'
      and d.status = 'available'
      and d.loc_updated_at > now() - interval '3 minutes'
      and km_between(p_lat, p_lng, d.cur_lat, d.cur_lng) <= 3
      and not exists (select 1 from trips t where t.driver_id = d.id
                      and t.status in ('coming', 'arrived', 'started'))
    limit 15
  ) x
$$;

-- ---------------------------------------------------------------------
-- 8) سجل الرحلات والأرباح (الأوقات بتوقيت دمشق)
-- ---------------------------------------------------------------------
create or replace function public.my_driver_trips()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]'::json) from (
    select t.id, t.status, o.created_at at, o.pickup_name, o.dest_name, o.price, c.name customer
    from trips t
    join drivers d on d.id = t.driver_id
    join orders o on o.id = t.order_id
    left join customers c on c.id = o.customer_id
    where d.auth_id = auth.uid()
    order by o.created_at desc limit 50
  ) x
$$;

create or replace function public.my_earnings()
returns json language sql stable security definer set search_path = public as $$
  with f as (
    select o.price, (t.updated_at at time zone 'Asia/Damascus') at
    from trips t join drivers d on d.id = t.driver_id join orders o on o.id = t.order_id
    where d.auth_id = auth.uid() and t.status = 'finished'
  ), n as (select now() at time zone 'Asia/Damascus' n)
  select json_build_object(
    'today_sum',  coalesce(sum(price) filter (where at >= date_trunc('day', n)), 0),
    'today_cnt',  count(*) filter (where at >= date_trunc('day', n)),
    'week_sum',   coalesce(sum(price) filter (where at >= date_trunc('day', n) - interval '6 days'), 0),
    'week_cnt',   count(*) filter (where at >= date_trunc('day', n) - interval '6 days'),
    'month_sum',  coalesce(sum(price) filter (where at >= date_trunc('month', n)), 0),
    'month_cnt',  count(*) filter (where at >= date_trunc('month', n)),
    'all_sum',    coalesce(sum(price), 0),
    'all_cnt',    count(*))
  from f, n
$$;

create or replace function public.my_customer_trips()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]'::json) from (
    select o.id, coalesce(t.status, o.status) status, o.created_at at,
           o.pickup_name, o.dest_name, o.price, d.name captain
    from orders o
    left join trips t on t.order_id = o.id
    left join drivers d on d.id = t.driver_id
    where o.customer_id = my_customer_id()
    order by o.created_at desc limit 50
  ) x
$$;

revoke execute on function public.my_driver_trips() from public, anon;
revoke execute on function public.my_earnings() from public, anon;
revoke execute on function public.my_customer_trips() from public, anon;
grant execute on function public.my_driver_trips() to authenticated;
grant execute on function public.my_earnings() to authenticated;
grant execute on function public.my_customer_trips() to authenticated;
