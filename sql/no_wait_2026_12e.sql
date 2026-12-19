-- إلغاء أجرة الانتظار نهائياً: الرحلة بتنحسب على الكيلومترات بس
-- (الأعمدة القديمة ضلت موجودة ما انحذفت، بس صارت ما بتنحسب)
update fare_settings set wait_per_minute = 0, wait_free_minutes = 0 where id = 1;

create or replace function set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer default 0, p_km numeric default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_started timestamptz; v_km numeric; v_price numeric;
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  update trips set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(started_at, now()) else started_at end
   where id = p_trip and status in ('coming','arrived','started')
     and driver_id in (select id from drivers where auth_id = auth.uid())
  returning order_id, started_at, meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status <> 'finished' then return null; end if;
  v_km := _meter_km(v_km, p_km, v_started);
  update trips set wait_seconds = 0, wait_fee = 0, meter_km = v_km where id = p_trip;
  -- مع وجهة: السعر اللي طلع قبل الطلب. بدون وجهة: من العداد (كيلومترات بس)
  update orders set price = coalesce(price, fare_for_km(v_km)) where id = v_order returning price into v_price;
  return v_price;
end $$;

create or replace function report_wait(p_trip uuid, p_seconds integer, p_km numeric default null)
returns void language sql security definer set search_path = public as $$
  update trips set meter_km = _meter_km(meter_km, p_km, started_at)
  where id = p_trip and status = 'started'
    and driver_id in (select id from drivers where auth_id = auth.uid())
$$;
