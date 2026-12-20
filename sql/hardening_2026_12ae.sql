-- 2026-12-20: تقوية (قائمة المراقب المجانية): رقم الكابتن، سجل الأخطاء، TRUNCATE، وتسكير رحلة علقانة من الزبون
-- ما في مسح بيانات. ملف الرجوع: sql/hardening_2026_12ae_rollback.sql

-- ============ 12. رقم الكابتن بس وقت الرحلة ============
CREATE OR REPLACE FUNCTION public.my_ride()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r json;
begin
  perform expire_old_orders();
  select json_build_object('order_id', o.id, 'trip_id', t.id, 'status', coalesce(t.status, o.status),
      'name', d.name,
      -- رقم الكابتن بس وقت الرحلة (مش بعد ما تخلص أو تنلغي)
      'phone', case when t.status in ('coming', 'arrived', 'started') then d.phone end,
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

-- ============ 8. سجل الأخطاء: الرابط بلا ? و#، وحد أقل للمجهول ============
CREATE OR REPLACE FUNCTION public.log_client_error(p_app text, p_msg text, p_src text DEFAULT NULL::text, p_line integer DEFAULT NULL::integer, p_stack text DEFAULT NULL::text, p_url text DEFAULT NULL::text, p_ua text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_uid uuid := auth.uid(); v_msg text := left(coalesce(nullif(trim(p_msg), ''), '?'), 500);
begin
  if p_app not in ('passenger', 'captain', 'admin') then return; end if;
  if v_uid is null then
    -- بلا تسجيل دخول: حد أقل (كان 300 بالساعة)
    if (select count(*) from client_errors where user_id is null and at > now() - interval '1 hour') >= 60 then return; end if;
  else
    if (select count(*) from client_errors where user_id = v_uid and at > now() - interval '1 hour') >= 30 then return; end if;
  end if;
  if exists (select 1 from client_errors where user_id is not distinct from v_uid and msg = v_msg
             and at > now() - interval '10 minutes') then return; end if;
  insert into client_errors (user_id, app, msg, src, line, stack, url, ua)
  -- الرابط: بس المسار (بلا ? أو #، ممكن يكون فيهم رموز دخول)
  values (v_uid, p_app, v_msg, left(p_src, 300), p_line, left(p_stack, 2000), left(split_part(split_part(p_url, '?', 1), '#', 1), 300), left(p_ua, 300));
end $function$;

-- ============ 10. ما حدا من المستخدمين بيقدر يفضّي جدول (TRUNCATE) ============
revoke truncate on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate on tables from anon, authenticated;

-- ============ 4. رحلة علقانة: الكابتن اختفى (ما في موقع منه 20 دقيقة)، الزبون بيقدر يسكّرها ============
-- بتنسكّر بالسعر المقدّر (أو العداد لآخر قراءة)، وبتنعلّم للإدارة تراجعها (km_flag)
create or replace function public.customer_close_stale_trip()
 returns numeric
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_trip uuid; v_order uuid; v_km numeric; v_price numeric; v_est numeric; v_started timestamptz; v_cap uuid;
begin
  -- الكابتن ما بيبعت موقع لما يكون بالخرايط (TRIPS.updated_at ما بيتحدّث مع update_my_location).
  -- فمنعتبر الرحلة علقانة إذا الكابتن ما بعت موقع وt.updated_at قدامى أكتر من 45 دقيقة.
  select t.id, t.order_id, t.meter_km, o.est_price, t.started_at, d.auth_id into v_trip, v_order, v_km, v_est, v_started, v_cap
  from trips t join orders o on o.id = t.order_id join drivers d on d.id = t.driver_id
  where o.customer_id = my_customer_id() and t.status = 'started'
    and coalesce(d.loc_updated_at, t.started_at, t.updated_at) < now() - interval '45 minutes'
    and t.updated_at < now() - interval '45 minutes'
  order by t.updated_at desc limit 1
  for update of t;
  if v_trip is null then raise exception 'trip_not_stale'; end if;
  update trips set status = 'finished', updated_at = now(), wait_seconds = 0, wait_fee = 0, km_flag = true where id = v_trip;
  -- السعر: إذا رحلة عداد (est_price null) الأكبر بين العداد وتقدير على 25 كم/س من البداية؛ غير هيك متل العادة
  if v_est is null then
    update orders set price = final_price(null, greatest(coalesce(v_km, 0),
           extract(epoch from now() - coalesce(v_started, now())) / 3600.0 * 25)) where id = v_order returning price into v_price;
  else
    update orders set price = final_price(coalesce(est_price, price), coalesce(v_km, 0)) where id = v_order returning price into v_price;
  end if;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  -- تنبيه للكابتن (إذا realtime شغّال)
  begin perform realtime.send(jsonb_build_object('reason', 'customer_closed'), 'ride', 'u:' || v_cap, true); exception when others then null; end;
  return v_price;
end $function$;
revoke all on function public.customer_close_stale_trip() from public, anon;
grant execute on function public.customer_close_stale_trip() to authenticated;

notify pgrst, 'reload schema';
