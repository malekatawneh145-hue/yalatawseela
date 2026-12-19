-- يلا توصيله: تحديث كانون الأول (ج)
-- 1) قائمة طلبات الكابتن من السيرفر: المسافة بتكبر مع الوقت (2 ← 5 ← 10 كم)
-- 2) الحظر صار يشتغل: الزبون اللي حظر كابتن (أو العكس) ما بيلتقوا
-- 3) الزبون بيشوف عداد الانتظار وقت الرحلة والمبلغ النهائي بعدها
-- 4) تصليح: الدخل بلوحة الإدارة كان يحسب أجرة الانتظار مرتين
-- آمن للتشغيل أكثر من مرة. ما بيمسح أي بيانات.

-- ---------------------------------------------------------------------
-- 2) هل في حظر بين هالزبون وهالكابتن (من أي طرف)؟
-- ---------------------------------------------------------------------
create or replace function public.blocked_pair(p_customer uuid, p_driver uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from trip_ratings r
                 where r.customer_id = p_customer and r.driver_id = p_driver and r.blocked)
      or exists (select 1 from captain_ratings cr
                 join drivers d on d.auth_id = cr.captain_id
                 join customers c on c.phone = cr.customer_phone
                 where d.id = p_driver and c.id = p_customer and cr.blocked)
$$;
revoke execute on function public.blocked_pair(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1) الطلبات المتاحة للكابتن
--    أول دقيقتين: ضمن 2 كم. لحد 5 دقايق: 5 كم. بعدها: 10 كم.
-- ---------------------------------------------------------------------
create or replace function public.available_orders(p_lat float8 default null, p_lng float8 default null)
returns json language plpgsql security definer set search_path = public as $$
declare v_driver uuid; v_lat float8; v_lng float8; r json;
begin
  select id, coalesce(p_lat, cur_lat), coalesce(p_lng, cur_lng) into v_driver, v_lat, v_lng
  from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_driver is null then raise exception 'driver_not_approved'; end if;
  if v_lat is null or v_lng is null then return '[]'::json; end if;

  select coalesce(json_agg(x order by x.km), '[]'::json) into r from (
    select o.id, o.pickup_name, o.pickup_lat, o.pickup_lng, o.dest_name, o.dest_lat, o.dest_lng,
           o.price, o.created_at, round(km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng)::numeric, 2) km
    from orders o
    where o.status = 'pending'
      and o.created_at > now() - interval '10 minutes'
      and o.pickup_lat is not null and o.pickup_lng is not null
      and km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng) <=
          case when o.created_at > now() - interval '2 minutes' then 2
               when o.created_at > now() - interval '5 minutes' then 5
               else 10 end
      and not blocked_pair(o.customer_id, v_driver)
    limit 20) x;
  return r;
end $$;
revoke execute on function public.available_orders(float8, float8) from public, anon;
grant execute on function public.available_orders(float8, float8) to authenticated;

-- قبول الطلب: كمان بيرفض إذا في حظر بين الطرفين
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

  if exists (select 1 from orders where id = p_order_id and blocked_pair(customer_id, v_driver_id)) then
    raise exception 'order_taken';
  end if;

  update orders set status = 'accepted' where id = p_order_id and status = 'pending';
  if not found then raise exception 'order_taken'; end if;

  insert into trips (order_id, driver_id, car_id)
  values (p_order_id, v_driver_id, v_car_id) returning id into v_trip_id;
  return v_trip_id;
end $$;

-- ---------------------------------------------------------------------
-- 3) عداد الانتظار المباشر: الكابتن بيبعته، الزبون بيشوفه
-- ---------------------------------------------------------------------
create or replace function public.report_wait(p_trip uuid, p_seconds int)
returns void language sql security definer set search_path = public as $$
  update trips set wait_seconds = least(greatest(coalesce(p_seconds, 0), 0),
                                        extract(epoch from now() - coalesce(started_at, now()))::int)
  where id = p_trip and status = 'started'
    and driver_id in (select id from drivers where auth_id = auth.uid())
$$;
revoke execute on function public.report_wait(uuid, int) from public, anon;
grant execute on function public.report_wait(uuid, int) to authenticated;

create or replace function public.my_ride()
returns json language plpgsql security definer set search_path = public as $$
declare r json; v_rate numeric;
begin
  perform expire_old_orders();
  select wait_per_minute into v_rate from fare_settings limit 1;
  select json_build_object('order_id', o.id, 'status', coalesce(t.status, o.status),
      'name', d.name, 'phone', d.phone,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'drv_lat', case when t.status in ('coming', 'arrived', 'started') then d.cur_lat end,
      'drv_lng', case when t.status in ('coming', 'arrived', 'started') then d.cur_lng end,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'price', o.price, 'created_at', o.created_at,
      'cancel_reason', o.cancel_reason,
      'wait_seconds', case when t.status = 'started' then coalesce(t.wait_seconds, 0) end,
      'wait_fee', case when t.status = 'started' then floor(coalesce(t.wait_seconds, 0) / 60.0) * coalesce(v_rate, 0) end,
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

-- بعد الرحلة: المبلغ النهائي (السعر صار فيه أجرة الانتظار) + تفاصيله
create or replace function public.pending_rating()
returns json language sql security definer set search_path = public as $$
  select json_build_object('trip', t.id, 'name', d.name,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'min', round(extract(epoch from t.updated_at - t.started_at) / 60),
      'a', o.pickup_lng || ',' || o.pickup_lat, 'b', o.dest_lng || ',' || o.dest_lat,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'total', o.price, 'wait_fee', coalesce(t.wait_fee, 0))
  from trips t join orders o on o.id = t.order_id join drivers d on d.id = t.driver_id
  left join cars c on c.id = t.car_id
  where o.customer_id = my_customer_id() and t.status = 'finished'
    and t.updated_at > now() - interval '1 day'
    and not exists (select 1 from trip_ratings r where r.trip_id = t.id)
  order by t.updated_at desc limit 1
$$;

-- ---------------------------------------------------------------------
-- 4) تصليح الدخل بلوحة الإدارة (السعر النهائي أصلاً فيه أجرة الانتظار)
-- ---------------------------------------------------------------------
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
        'revenue', coalesce(sum(o.price) filter (where t.status = 'finished'), 0))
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
               coalesce(sum(o.price) filter (where t.status = 'finished'), 0) revenue,
               round(coalesce(sum(o.price) filter (where t.status = 'finished'), 0) * v_pct / 100) commission,
               (select round(avg(stars), 1) from trip_ratings r where r.driver_id = d.id) rating
        from drivers d
        left join trips t on t.driver_id = d.id and t.updated_at > now() - interval '30 days'
        left join orders o on o.id = t.order_id
        where d.approval = 'approved'
        group by d.id) x)
  ) into r;
  return r;
end $$;

