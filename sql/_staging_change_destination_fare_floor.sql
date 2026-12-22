-- 🧪 مُجهّز على staging فقط — لا يُنفّذ على القاعدة الحقيقية إلا بموافقة صاحب المشروع
--
-- 🔴 ثغرة: الزبون بيقدر يخفّض الأجرة بتغيير الوجهة لنقطة قريبة من الانطلاق.
--     الكود الحالي: v_floor = fare_for_km(km_between(pickup, new_dest))
--     الزبون يختار وجهة جديدة بجانب نقطة الانطلاق → v_floor صغير → الأجرة تنخفض.
--     المسافة اللي انمشت فعلاً بتضيع.
--
-- الحل: الحد الأدنى = fare_for_km(المسافة المقطوعة + من موقع الكابتن للوجهة الجديدة)
--     - إذا الرحلة ما بلّشت (coming/arrived): نرجع للمنطق القديم (pickup → new_dest)
--     - إذا بلّشت: نحسب meter_km (أو قياس من pickup لموقع الكابتن) + remaining للوجهة
--     - إذا موقع الكابتن قديم (أكثر من 2 دقيقة): نستعمل pickup للحساب (فالباك آمن)

create or replace function public.change_destination(p_name text, p_lat double precision, p_lng double precision, p_price numeric default null)
returns numeric language plpgsql security definer set search_path to 'public' as $$
declare
  v_order uuid; v_plat float8; v_plng float8; v_trip uuid; v_status text;
  v_meter numeric; v_cap_lat float8; v_cap_lng float8; v_cap_fresh boolean;
  v_driven_km numeric := 0; v_remaining_km numeric; v_total_km numeric;
  v_floor numeric; v_price numeric;
begin
  select o.id, o.pickup_lat, o.pickup_lng, t.id, t.status, coalesce(t.meter_km, 0),
         d.cur_lat, d.cur_lng, (d.loc_updated_at > now() - interval '2 minutes')
    into v_order, v_plat, v_plng, v_trip, v_status, v_meter,
         v_cap_lat, v_cap_lng, v_cap_fresh
    from orders o
    join trips t on t.order_id = o.id
    join drivers d on d.id = t.driver_id
   where o.customer_id = my_customer_id()
     and t.status in ('coming', 'arrived', 'started')
   limit 1;
  if v_order is null then raise exception 'no_active_trip'; end if;
  if p_lat is null or p_lng is null then raise exception 'bad_destination'; end if;

  if v_status = 'started' and v_cap_lat is not null and v_cap_lng is not null and v_cap_fresh then
    -- الرحلة بلّشت وموقع الكابتن طازج: الحد الأدنى = المقطوع + من الكابتن للوجهة
    v_driven_km   := greatest(v_meter, km_between(v_plat, v_plng, v_cap_lat, v_cap_lng));
    v_remaining_km := km_between(v_cap_lat, v_cap_lng, p_lat, p_lng);
    v_total_km := v_driven_km + v_remaining_km;
  elsif v_status = 'started' and v_meter > 0 then
    -- الرحلة بلّشت بس موقع الكابتن قديم: استعمل meter_km للمقطوع
    -- للـremaining نستعمل pickup (فالباك محافظ)، لأن موقع الكابتن مش موثوق
    v_driven_km := v_meter;
    v_remaining_km := km_between(v_plat, v_plng, p_lat, p_lng);
    v_total_km := v_driven_km + v_remaining_km;
  else
    -- الرحلة ما بلّشت (coming/arrived): المنطق القديم
    v_total_km := km_between(v_plat, v_plng, p_lat, p_lng);
  end if;

  v_floor := fare_for_km(v_total_km);
  -- نفس السقف القديم (×2.5 من الحد الأدنى) وما ننزل تحت v_floor
  v_price := least(greatest(coalesce(p_price, v_floor), v_floor), round(v_floor * 2.5));

  update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
         dest_lat = p_lat, dest_lng = p_lng, price = v_price, est_price = v_price
   where id = v_order;
  return v_price;
end $$;
