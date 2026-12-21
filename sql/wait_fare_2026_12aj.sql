-- 2026-12-21: أجرة الوقت (الكابتن يستلم مقابل لما يعلق بالزحمة)
-- الأعمدة wait_free_minutes و wait_per_minute موجودة بـ fare_settings من قبل. هلأ بنستعملها بالحساب.
-- إذا wait_per_minute = 0 (الحالة الحالية)، كل شي يضل متل ما هو.
-- ما في مسح بيانات. ملف الرجوع: sql/wait_fare_2026_12aj_rollback.sql

-- ============ دالة الأجرة الكاملة (كيلومتر + دقايق) ============
create or replace function public.fare_full(p_km numeric, p_minutes numeric)
 returns numeric
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select round(greatest(f.min_fare,
    f.opening_fee
    + greatest(0, coalesce(p_km, 0) - f.free_km) * f.per_km
    + greatest(0, coalesce(p_minutes, 0) - f.wait_free_minutes) * f.wait_per_minute
  ))::numeric
  from fare_settings f where f.id = 1
$function$;
revoke all on function public.fare_full(numeric, numeric) from public, anon;
grant execute on function public.fare_full(numeric, numeric) to authenticated;

-- دالة مساعدة: أجرة الوقت لحالها (بلا opening/km)
create or replace function public.wait_fee_amount(p_minutes numeric)
 returns numeric
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select round(greatest(0, coalesce(p_minutes, 0) - f.wait_free_minutes) * f.wait_per_minute)::numeric
  from fare_settings f where f.id = 1
$function$;
revoke all on function public.wait_fee_amount(numeric) from public, anon;
grant execute on function public.wait_fee_amount(numeric) to authenticated;


-- ============ final_price يستقبل p_minutes (باراميتر اختياري) ============
create or replace function public.final_price(p_est numeric, p_km numeric, p_minutes numeric default 0)
 returns numeric
 language sql
 stable
 set search_path to 'public'
as $function$
  select case
    when p_est is null then fare_full(coalesce(p_km, 0), coalesce(p_minutes, 0))                  -- بدون وجهة: العداد + أجرة الوقت
    when p_km is null or p_km <= 0 or fare_for_km(p_km) < p_est * 0.5
      then p_est + coalesce(public.wait_fee_amount(p_minutes), 0)                                  -- الـ GPS ما اشتغل منيح: التقريبي + أجرة الوقت
    else least(fare_full(p_km, coalesce(p_minutes, 0)), round(p_est * 1.2) + coalesce(public.wait_fee_amount(p_minutes), 0))
  end
$function$;

-- ============ set_trip_status: احسب دقايق الرحلة وطبّقها ============
create or replace function public.set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer default 0, p_km numeric default null::numeric, p_at timestamp with time zone default null::timestamp with time zone)
 returns numeric
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_order uuid; v_started timestamptz; v_km numeric; v_price numeric; v_cap numeric; v_srv numeric; v_min numeric;
  v_at timestamptz := least(now(), greatest(coalesce(p_at, now()),
                        now() - case when p_status = 'arrived' then interval '10 minutes' else interval '15 minutes' end));
  v_from text[];
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  if p_status = 'arrived' then
    if not arrival_fresh(p_trip) then raise exception 'location_stale'; end if;
    if not arrival_ok(p_trip) then raise exception 'too_far_from_customer'; end if;
  end if;
  v_from := case p_status when 'arrived' then array['coming']
                          when 'started' then array['coming','arrived']
                          else array['started'] end;
  update trips t set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(t.started_at, greatest(v_at, coalesce(t.arrived_at, v_at),
                        (select o.created_at from orders o where o.id = t.order_id))) else t.started_at end,
         arrived_at = case when p_status = 'arrived' then coalesce(t.arrived_at, v_at) else t.arrived_at end
   where t.id = p_trip and t.status = any(v_from)
     and t.driver_id in (select id from drivers where auth_id = auth.uid())
  returning t.order_id, t.started_at, t.meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status = 'started' then
    update trips t set srv_km = 0, srv_gap_s = 0,
           srv_lat = case when d.loc_updated_at > now() - interval '2 minutes' then d.cur_lat end,
           srv_lng = case when d.loc_updated_at > now() - interval '2 minutes' then d.cur_lng end,
           srv_at  = case when d.loc_updated_at > now() - interval '2 minutes' then now() end
    from drivers d where t.id = p_trip and d.id = t.driver_id;
  end if;
  if p_status <> 'finished' then return null; end if;
  v_cap := trip_km_cap(p_trip);
  v_km := greatest(coalesce(v_km, 0), least(_meter_km(v_km, p_km, v_started), v_cap));
  -- دقايق الرحلة من started_at لـ v_at (الكابتن يبعت p_at = الآن العادة، أو وقت الإنهاء اللي حفظه)
  -- محدودة بحد أقصى 4 ساعات لمنع التلاعب (كلفة لو أحد غيّر وقت الموبايل)
  v_min := least(240, greatest(0, extract(epoch from v_at - coalesce(v_started, v_at)) / 60.0));
  select srv_km into v_srv from trips where id = p_trip;
  update trips set wait_seconds = round(v_min * 60)::int, wait_fee = wait_fee_amount(v_min), meter_km = v_km,
         km_flag = v_km > coalesce(v_srv, 0) * 1.25 + 1.5
   where id = p_trip;
  update orders set price = final_price(coalesce(est_price, price), v_km, v_min) where id = v_order returning price into v_price;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  return v_price;
end $function$;

-- ============ customer_close_stale_trip: احتسب أجرة الوقت كمان ============
create or replace function public.customer_close_stale_trip()
 returns numeric
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_trip uuid; v_order uuid; v_km numeric; v_price numeric; v_est numeric; v_started timestamptz; v_cap uuid; v_min numeric;
begin
  select t.id, t.order_id, t.meter_km, o.est_price, t.started_at, d.auth_id into v_trip, v_order, v_km, v_est, v_started, v_cap
  from trips t join orders o on o.id = t.order_id join drivers d on d.id = t.driver_id
  where o.customer_id = my_customer_id() and t.status = 'started'
    and coalesce(d.loc_updated_at, t.started_at, t.updated_at) < now() - interval '45 minutes'
    and t.updated_at < now() - interval '45 minutes'
  order by t.updated_at desc limit 1
  for update of t;
  if v_trip is null then raise exception 'trip_not_stale'; end if;
  v_min := least(240, greatest(0, extract(epoch from now() - coalesce(v_started, now())) / 60.0));
  update trips set status = 'finished', updated_at = now(), wait_seconds = round(v_min * 60)::int, wait_fee = wait_fee_amount(v_min), km_flag = true where id = v_trip;
  if v_est is null then
    update orders set price = final_price(null, greatest(coalesce(v_km, 0),
           extract(epoch from now() - coalesce(v_started, now())) / 3600.0 * 25), v_min) where id = v_order returning price into v_price;
  else
    update orders set price = final_price(coalesce(est_price, price), coalesce(v_km, 0), v_min) where id = v_order returning price into v_price;
  end if;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  begin perform realtime.send(jsonb_build_object('reason', 'customer_closed'), 'ride', 'u:' || v_cap, true); exception when others then null; end;
  return v_price;
end $function$;

notify pgrst, 'reload schema';

-- ============ تصليح طارئ (16:20): حذف النسخة القديمة من final_price ============
-- `create or replace` ما استبدلها لأن عدد الباراميترات مختلف (2 vs 3)
-- فصار `function final_price(numeric, numeric) is not unique` لما auto_maintenance ينادي
drop function if exists public.final_price(numeric, numeric);
