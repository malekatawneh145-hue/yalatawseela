-- يلا توصيله: تحديث كانون الأول (ب)
-- 1) الطلب اللي ما حدا قبله خلال 10 دقايق بينلغى لحاله
-- 2) الكابتن بيقدر يلغي الرحلة مع سبب
-- 3) الزبون بيشوف تقييم الكابتن وسبب الإلغاء
-- 4) حظر زبون من لوحة الأدمن
-- 5) دوال لوحة الأدمن: الطلبات الشغّالة، التقارير، الزبائن، الأسعار، العمولة
-- آمن للتشغيل أكثر من مرة. ما بيمسح أي بيانات.

-- ---------------------------------------------------------------------
-- 1) انتهاء مهلة الطلب
-- ---------------------------------------------------------------------
create or replace function public.expire_old_orders()
returns void language sql security definer set search_path = public as $$
  update orders set status = 'cancelled', cancel_reason = 'انتهت المهلة: ما لقينا كابتن'
  where status = 'pending' and created_at < now() - interval '10 minutes'
$$;
revoke execute on function public.expire_old_orders() from public, anon, authenticated;

-- الكباتن بيشوفوا بس الطلبات اللي عمرها أقل من 10 دقايق
drop policy if exists "drivers see orders" on public.orders;
create policy "drivers see orders" on public.orders for select
  using ((status = 'pending' and created_at > now() - interval '10 minutes' and is_driver())
         or id in (select my_driver_order_ids()));
drop policy if exists "driver sees pending orders" on public.orders;
create policy "driver sees pending orders" on public.orders for select
  using (status = 'pending' and created_at > now() - interval '10 minutes' and is_driver());

-- طلب جديد: الطلب المعلّق بيحسب شغّال لـ 10 دقايق بس (كان 30)
create or replace function public.guard_new_order()
returns trigger language plpgsql set search_path = public as $$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;

  if exists (select 1 from customers where id = new.customer_id and blocked) then
    raise exception 'customer_blocked';
  end if;

  if exists (
    select 1 from orders o left join trips t on t.order_id = o.id
    where o.customer_id = new.customer_id
      and ((o.status = 'pending' and o.created_at > now() - interval '10 minutes')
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

-- قبول الطلب: ما بينقبل طلب انتهت مهلته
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

  if exists (select 1 from orders where id = p_order_id and status = 'pending'
             and created_at < now() - interval '10 minutes') then
    raise exception 'order_expired';
  end if;

  update orders set status = 'accepted' where id = p_order_id and status = 'pending';
  if not found then raise exception 'order_taken'; end if;

  insert into trips (order_id, driver_id, car_id)
  values (p_order_id, v_driver_id, v_car_id) returning id into v_trip_id;
  return v_trip_id;
end $$;

-- ---------------------------------------------------------------------
-- 2) الكابتن بيلغي الرحلة (قبل ما تبلش) مع السبب
-- ---------------------------------------------------------------------
create or replace function public.driver_cancel_trip(p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_trip uuid; v_order uuid;
begin
  select t.id, t.order_id into v_trip, v_order
  from trips t join drivers d on d.id = t.driver_id
  where d.auth_id = auth.uid() and t.status in ('coming', 'arrived')
  limit 1;
  if v_trip is null then raise exception 'nothing_to_cancel'; end if;

  update trips set status = 'cancelled', updated_at = now() where id = v_trip;
  update orders set status = 'cancelled',
         cancel_reason = left('الكابتن: ' || coalesce(nullif(trim(p_reason), ''), 'بدون سبب'), 200)
  where id = v_order;
end $$;
revoke execute on function public.driver_cancel_trip(text) from public, anon;
grant execute on function public.driver_cancel_trip(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3) my_ride: سبب الإلغاء + تقييم الكابتن
-- ---------------------------------------------------------------------
create or replace function public.my_ride()
returns json language plpgsql security definer set search_path = public as $$
declare r json;
begin
  perform expire_old_orders();
  select json_build_object('order_id', o.id, 'status', coalesce(t.status, o.status),
      'name', d.name, 'phone', d.phone,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'drv_lat', case when t.status in ('coming', 'arrived', 'started') then d.cur_lat end,
      'drv_lng', case when t.status in ('coming', 'arrived', 'started') then d.cur_lng end,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'price', o.price, 'created_at', o.created_at,
      'cancel_reason', o.cancel_reason,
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
end $$;

-- ---------------------------------------------------------------------
-- 4) حظر زبون
-- ---------------------------------------------------------------------
alter table public.customers add column if not exists blocked boolean not null default false;

-- الزبون ما بيقدر يفك الحظر عن حاله
create or replace function public.guard_customer_row()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not is_admin() then
    if tg_op = 'INSERT' then new.blocked := false;
    else new.blocked := old.blocked; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_customer_row on public.customers;
create trigger guard_customer_row before insert or update on public.customers
for each row execute function public.guard_customer_row();

-- ---------------------------------------------------------------------
-- 5) لوحة الأدمن (كل دالة بتتأكد إنه المستخدم أدمن)
-- ---------------------------------------------------------------------
insert into app_config (key, value) values ('commission_percent', '0')
on conflict (key) do nothing;

create or replace function public.admin_overview()
returns json language plpgsql security definer set search_path = public as $$
declare v_pct numeric; r json;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  perform expire_old_orders();
  select coalesce(nullif(value, '')::numeric, 0) into v_pct from app_config where key = 'commission_percent';
  v_pct := coalesce(v_pct, 0);

  select json_build_object(
    'commission_percent', v_pct,
    'today', (select json_build_object(
        'orders', count(*),
        'finished', count(*) filter (where t.status = 'finished'),
        'cancelled', count(*) filter (where o.status = 'cancelled'),
        'revenue', coalesce(sum(o.price + coalesce(t.wait_fee, 0)) filter (where t.status = 'finished'), 0))
      from orders o left join trips t on t.order_id = o.id
      where (o.created_at at time zone 'Asia/Damascus')::date = (now() at time zone 'Asia/Damascus')::date),
    'online_drivers', (select count(*) from drivers where approval = 'approved' and status in ('available', 'busy')
                        and loc_updated_at > now() - interval '5 minutes'),
    'pending_drivers', (select count(*) from drivers where approval = 'pending'),
    'live', (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
        select o.id, o.created_at at, coalesce(t.status, o.status) status, o.pickup_name, o.dest_name, o.price,
               cu.name customer, cu.phone customer_phone, d.name driver, d.phone driver_phone
        from orders o left join trips t on t.order_id = o.id
        left join customers cu on cu.id = o.customer_id
        left join drivers d on d.id = t.driver_id
        where o.status = 'pending' or t.status in ('coming', 'arrived', 'started')) x),
    'recent', (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
        select o.id, o.created_at at, coalesce(t.status, o.status) status, o.pickup_name, o.dest_name, o.price,
               o.cancel_reason, cu.name customer, d.name driver
        from orders o left join trips t on t.order_id = o.id
        left join customers cu on cu.id = o.customer_id
        left join drivers d on d.id = t.driver_id
        order by o.created_at desc limit 40) x),
    'cancel_reasons', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
        select coalesce(cancel_reason, 'بدون سبب (قديم)') reason, count(*) n
        from orders where status = 'cancelled' and created_at > now() - interval '30 days'
        group by 1) x),
    'drivers', (select coalesce(json_agg(x order by x.revenue desc), '[]'::json) from (
        select d.id, d.name, d.phone, d.status, d.approval,
               count(t.id) filter (where t.status = 'finished') trips,
               coalesce(sum(o.price + coalesce(t.wait_fee, 0)) filter (where t.status = 'finished'), 0) revenue,
               round(coalesce(sum(o.price + coalesce(t.wait_fee, 0)) filter (where t.status = 'finished'), 0) * v_pct / 100) commission,
               (select round(avg(stars), 1) from trip_ratings r where r.driver_id = d.id) rating
        from drivers d
        left join trips t on t.driver_id = d.id and t.updated_at > now() - interval '30 days'
        left join orders o on o.id = t.order_id
        where d.approval = 'approved'
        group by d.id) x)
  ) into r;
  return r;
end $$;

create or replace function public.admin_customers(p_q text default null)
returns json language plpgsql security definer set search_path = public as $$
declare r json;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select c.id, c.name, c.phone, c.blocked, c.created_at,
           (select count(*) from orders o where o.customer_id = c.id) orders,
           (select count(*) from orders o join trips t on t.order_id = o.id
              where o.customer_id = c.id and t.status = 'finished') finished,
           (select count(*) from orders o where o.customer_id = c.id and o.status = 'cancelled') cancelled
    from customers c
    where p_q is null or p_q = '' or c.name ilike '%' || p_q || '%' or c.phone ilike '%' || p_q || '%'
    order by c.created_at desc limit 200) x;
  return r;
end $$;

create or replace function public.admin_set_customer_blocked(p_id uuid, p_blocked boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  update customers set blocked = p_blocked where id = p_id;
end $$;

create or replace function public.admin_set_settings(
  p_opening_fee int, p_min_fare int, p_free_km numeric, p_per_km int,
  p_wait_free_minutes numeric, p_wait_per_minute int,
  p_commission_percent numeric, p_support_phone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if p_opening_fee < 0 or p_min_fare < 0 or p_free_km < 0 or p_per_km < 0
     or p_wait_free_minutes < 0 or p_wait_per_minute < 0
     or p_commission_percent < 0 or p_commission_percent > 50 then
    raise exception 'bad_value';
  end if;
  update fare_settings set opening_fee = p_opening_fee, min_fare = p_min_fare, free_km = p_free_km,
         per_km = p_per_km, wait_free_minutes = p_wait_free_minutes, wait_per_minute = p_wait_per_minute;
  insert into app_config (key, value) values ('commission_percent', p_commission_percent::text)
    on conflict (key) do update set value = excluded.value;
  if coalesce(trim(p_support_phone), '') <> '' then
    insert into app_config (key, value) values ('support_phone', trim(p_support_phone))
      on conflict (key) do update set value = excluded.value;
  end if;
end $$;

revoke execute on function public.admin_overview() from public, anon;
revoke execute on function public.admin_customers(text) from public, anon;
revoke execute on function public.admin_set_customer_blocked(uuid, boolean) from public, anon;
revoke execute on function public.admin_set_settings(int, int, numeric, int, numeric, int, numeric, text) from public, anon;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_customers(text) to authenticated;
grant execute on function public.admin_set_customer_blocked(uuid, boolean) to authenticated;
grant execute on function public.admin_set_settings(int, int, numeric, int, numeric, int, numeric, text) to authenticated;
