-- عداد لطلبات "بدون وجهة": الكابتن بيبعت الكيلومترات المقطوعة، والسيرفر بيحسب السعر بنفس تسعيرة الرحلات
alter table trips add column if not exists meter_km numeric not null default 0;

create or replace function fare_for_km(p_km numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select round(greatest(min_fare, opening_fee + greatest(coalesce(p_km,0) - free_km, 0) * per_km))
  from fare_settings where id = 1
$$;

-- الكيلومترات ما بتنقص، وما بتزيد عن 120 كم بالساعة من وقت بدء الرحلة (حماية من أرقام غلط)
create or replace function _meter_km(p_old numeric, p_new numeric, p_started timestamptz) returns numeric
language sql immutable as $$
  select greatest(coalesce(p_old,0), least(greatest(coalesce(p_new,0),0),
         round((extract(epoch from now() - coalesce(p_started, now())) / 3600.0 * 120)::numeric, 3)))
$$;

drop function if exists report_wait(uuid, integer);
create function report_wait(p_trip uuid, p_seconds integer, p_km numeric default null)
returns void language sql security definer set search_path = public as $$
  update trips set
    wait_seconds = least(greatest(coalesce(p_seconds, 0), 0),
                         extract(epoch from now() - coalesce(started_at, now()))::int),
    meter_km = _meter_km(meter_km, p_km, started_at)
  where id = p_trip and status = 'started'
    and driver_id in (select id from drivers where auth_id = auth.uid())
$$;

drop function if exists set_trip_status(uuid, text, integer);
create function set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer default 0, p_km numeric default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_started timestamptz; v_sec int; v_fee numeric; v_km numeric; v_price numeric;
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  update trips set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(started_at, now()) else started_at end
   where id = p_trip and status in ('coming','arrived','started')
     and driver_id in (select id from drivers where auth_id = auth.uid())
  returning order_id, started_at, meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status <> 'finished' then return null; end if;

  v_sec := coalesce(least(greatest(coalesce(p_wait_seconds,0), 0), extract(epoch from now() - v_started)::int), 0);
  select floor(v_sec / 60.0) * wait_per_minute into v_fee from fare_settings where id = 1;
  v_fee := coalesce(v_fee, 0);
  v_km := _meter_km(v_km, p_km, v_started);
  update trips set wait_seconds = v_sec, wait_fee = v_fee, meter_km = v_km where id = p_trip;
  -- بدون وجهة: السعر من العداد. مع وجهة: السعر المتفق عليه + الوقوف
  update orders set price = coalesce(price, fare_for_km(v_km)) + v_fee
   where id = v_order returning price into v_price;
  return v_price;
end $$;
grant execute on function report_wait(uuid, integer, numeric) to authenticated;
grant execute on function set_trip_status(uuid, text, integer, numeric) to authenticated;
grant execute on function fare_for_km(numeric) to authenticated;

-- الزبون بيشوف العداد وهو ماشي
create or replace function my_ride() returns json
language plpgsql security definer set search_path = public as $$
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
end $$;

-- الكابتن بيعرف إذا الرحلة بالعداد
create or replace function current_ride() returns json
language sql security definer set search_path = public as $$
  select json_build_object(
    'trip_id', t.id, 'status', t.status, 'name', c.name, 'phone', c.phone,
    'pickup_name', o.pickup_name, 'pickup_lat', o.pickup_lat, 'pickup_lng', o.pickup_lng,
    'dest_name', o.dest_name, 'dest_lat', o.dest_lat, 'dest_lng', o.dest_lng,
    'price', o.price, 'meter_km', t.meter_km)
  from trips t
  join drivers d on d.id = t.driver_id
  join orders o on o.id = t.order_id
  left join customers c on c.id = o.customer_id
  where d.auth_id = auth.uid() and t.status in ('coming','arrived','started')
  limit 1
$$;
