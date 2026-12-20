-- رجوع عن sql/hardening_2026_12ae.sql (ما بيمسح بيانات؛ سحب TRUNCATE بيضل لأنه ما كان في صلاحيات أصلاً)
drop function if exists public.customer_close_stale_trip();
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
    if (select count(*) from client_errors where user_id is null and at > now() - interval '1 hour') >= 300 then return; end if;
  else
    if (select count(*) from client_errors where user_id = v_uid and at > now() - interval '1 hour') >= 30 then return; end if;
  end if;
  if exists (select 1 from client_errors where user_id is not distinct from v_uid and msg = v_msg
             and at > now() - interval '10 minutes') then return; end if;
  insert into client_errors (user_id, app, msg, src, line, stack, url, ua)
  values (v_uid, p_app, v_msg, left(p_src, 300), p_line, left(p_stack, 2000), left(p_url, 300), left(p_ua, 300));
end $function$;

notify pgrst, 'reload schema';
