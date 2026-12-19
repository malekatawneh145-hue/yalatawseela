-- النت الضعيف — دفعة 12j (2026-12-19)
-- 1) set_trip_status بياخد وقت الكبسة الحقيقي (p_at): لما الكابتن يكبس "بدء الرحلة" وهو بلا نت،
--    الكبسة بتنبعت لما يرجع النت، وبداية الرحلة بتنحسب من وقت الكبسة مش من وقت الوصول.
-- 2) my_ride بيرجّع drv_seen_s: من قديش آخر مرة وصل موقع الكابتن (مشان الزبون يعرف إذا نت الكابتن ضعيف).
-- ما في حذف بيانات. النسخة القديمة من set_trip_status (4 مدخلات) بتنشال وبتحل محلها الجديدة (5 مدخلات).

drop function if exists public.set_trip_status(uuid, text, integer, numeric);
create or replace function public.set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer DEFAULT 0, p_km numeric DEFAULT NULL::numeric, p_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_order uuid; v_started timestamptz; v_km numeric; v_price numeric;
  -- وقت الكبسة الحقيقي (لو الكابتن كان بلا نت والكبسة انبعتت بعدين)، بحدود آخر 6 ساعات
  v_at timestamptz := least(now(), greatest(coalesce(p_at, now()), now() - interval '6 hours'));
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  update trips set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(started_at, v_at) else started_at end
   where id = p_trip and status in ('coming','arrived','started')
     and driver_id in (select id from drivers where auth_id = auth.uid())
  returning order_id, started_at, meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status <> 'finished' then return null; end if;
  v_km := _meter_km(v_km, p_km, v_started);
  update trips set wait_seconds = 0, wait_fee = 0, meter_km = v_km where id = p_trip;
  update orders set price = coalesce(price, fare_for_km(v_km)) where id = v_order returning price into v_price;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  return v_price; -- المبلغ اللي بيدفعه الزبون للكابتن (بعد الخصم)
end $function$;
revoke execute on function public.set_trip_status(uuid, text, integer, numeric, timestamptz) from public, anon;
grant execute on function public.set_trip_status(uuid, text, integer, numeric, timestamptz) to authenticated;

create or replace function public.my_ride()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r json;
begin
  perform expire_old_orders();
  select json_build_object('order_id', o.id, 'status', coalesce(t.status, o.status),
      'name', d.name, 'phone', d.phone,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'drv_lat', case when t.status in ('coming', 'arrived', 'started') then d.cur_lat end,
      'drv_lng', case when t.status in ('coming', 'arrived', 'started') then d.cur_lng end,
      'drv_seen_s', case when t.status in ('coming', 'arrived', 'started') then floor(extract(epoch from now() - d.loc_updated_at)) end,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'price', o.price, 'created_at', o.created_at,
      'cancel_reason', o.cancel_reason,
      'promo_code', o.promo_code,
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
