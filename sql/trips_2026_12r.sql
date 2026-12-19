-- خط طريق الرحلة + عمولة اليوم بلوحة الإدارة + إحداثيات الطلبات للإدارة (2026-12-19)
-- ما بيمسح أي بيانات: عمود جديد ودوال جديدة أو معدّلة بس

-- 1) طريق الرحلة: نقاط [lat,lng] بيبعتها تطبيق الكابتن آخر الرحلة
alter table public.trips add column if not exists path jsonb;

create or replace function public.save_trip_path(p_trip uuid, p_path jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_path is null or jsonb_typeof(p_path) <> 'array' then raise exception 'bad_path'; end if;
  if jsonb_array_length(p_path) > 3000 then raise exception 'path_too_long'; end if;
  update trips set path = p_path
   where id = p_trip
     and driver_id in (select id from drivers where auth_id = auth.uid())
     and status in ('started', 'finished')
     and coalesce(updated_at, now()) > now() - interval '2 days';
end $$;
revoke execute on function public.save_trip_path(uuid, jsonb) from public, anon;
grant execute on function public.save_trip_path(uuid, jsonb) to authenticated;

-- الزبون أو الكابتن تبع الرحلة أو الإدارة بس
create or replace function public.trip_route(p_trip uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('path', t.path,
           'pickup', json_build_array(o.pickup_lat, o.pickup_lng),
           'dest', case when o.dest_lat is null then null else json_build_array(o.dest_lat, o.dest_lng) end)
  from trips t join orders o on o.id = t.order_id
  where t.id = p_trip
    and (o.customer_id = my_customer_id()
         or t.driver_id in (select id from drivers where auth_id = auth.uid())
         or is_admin())
$$;
revoke execute on function public.trip_route(uuid) from public, anon;
grant execute on function public.trip_route(uuid) to authenticated;

-- 2) رحلات الكابتن: المسافة والوقت كمان
create or replace function public.my_driver_trips()
returns json language sql stable security definer set search_path to 'public' as $function$
  select coalesce(json_agg(x), '[]'::json) from (
    select t.id, t.status, o.created_at at, o.pickup_name, o.dest_name, o.price, c.name customer,
           t.meter_km km, round(extract(epoch from t.updated_at - t.started_at) / 60) minutes
    from trips t
    join drivers d on d.id = t.driver_id
    join orders o on o.id = t.order_id
    left join customers c on c.id = o.customer_id
    where d.auth_id = auth.uid()
    order by o.created_at desc limit 50
  ) x
$function$;

-- 3) لوحة الإدارة: عمولة اليوم، وإحداثيات الطلبات (مشان اسم المكان بدل "موقعي الحالي")
CREATE OR REPLACE FUNCTION public.admin_overview()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        'revenue', coalesce(sum(o.price) filter (where t.status = 'finished'), 0),
        'commission', round(coalesce(sum(o.price) filter (where t.status = 'finished'), 0) * v_pct / 100))
      from orders o left join trips t on t.order_id = o.id
      where (o.created_at at time zone 'Asia/Damascus')::date = (now() at time zone 'Asia/Damascus')::date),
    'online_drivers', (select count(*) from drivers where approval = 'approved' and status in ('available', 'busy')
                        and loc_updated_at > now() - interval '5 minutes'),
    'pending_drivers', (select count(*) from drivers where approval = 'pending'),
    'live', (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
        select o.id, o.created_at at, coalesce(t.status, o.status) status, o.pickup_name, o.dest_name, o.price,
               o.pickup_lat, o.pickup_lng, o.dest_lat, o.dest_lng,
               cu.name customer, cu.phone customer_phone, d.name driver, d.phone driver_phone
        from orders o left join trips t on t.order_id = o.id
        left join customers cu on cu.id = o.customer_id
        left join drivers d on d.id = t.driver_id
        where o.status = 'pending' or t.status in ('coming', 'arrived', 'started')) x),
    'recent', (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
        select o.id, o.created_at at, coalesce(t.status, o.status) status, o.pickup_name, o.dest_name, o.price,
               o.pickup_lat, o.pickup_lng, o.dest_lat, o.dest_lng, t.id trip_id,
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
end $function$;

notify pgrst, 'reload schema';
