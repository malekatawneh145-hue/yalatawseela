-- 🧪 ملف تحضير فقط — **لا يُنفّذ على أي قاعدة** قبل:
--     1. تجربة محلية من خبير المقارنة
--     2. موافقة صاحب المشروع
-- تذكير: staging عندنا بنفس قاعدة الإنتاج، فالتطبيق = تطبيق فوري على الحقيقي.
--
-- 🔴 ثغرة: الزبون يبدّل الوجهة لنقطة قريبة من الانطلاق خلال الرحلة → الأجرة تنخفض
--     بالكود الحالي لتعكس المسار الجديد (القصير)، والمقطوع يضيع.
--
-- 🎯 القواعد التقنية (من مراجع المقارنة):
--     • الكيلومترات الممشية = max(srv_km, meter_km)
--     • مكان الكابتن من آخر موقع وصل (drivers.cur_lat/cur_lng مع loc_updated_at طازج <2د)
--     • لو الموقع قديم/فاضي → ما تنزل الأجرة عن est_price الحالي (فالباك آمن)
--     • قبل started → الحسبة الحالية (pickup → new_dest)
--     • تقصير الوجهة بصدق → الأجرة تنقص بشكل منطقي (مش فوق المطلوب)

create or replace function public.change_destination(p_name text, p_lat double precision, p_lng double precision, p_price numeric default null)
returns numeric language plpgsql security definer set search_path to 'public' as $$
declare
  v_order uuid; v_plat float8; v_plng float8; v_trip uuid; v_status text;
  v_meter numeric; v_srv numeric; v_driven_km numeric;
  v_cap_lat float8; v_cap_lng float8; v_cap_fresh boolean;
  v_remaining_km numeric; v_total_km numeric;
  v_floor numeric; v_price numeric; v_cur_est numeric;
begin
  select o.id, o.pickup_lat, o.pickup_lng, o.est_price, t.id, t.status,
         coalesce(t.meter_km, 0), coalesce(t.srv_km, 0),
         d.cur_lat, d.cur_lng, (d.loc_updated_at > now() - interval '2 minutes')
    into v_order, v_plat, v_plng, v_cur_est, v_trip, v_status,
         v_meter, v_srv,
         v_cap_lat, v_cap_lng, v_cap_fresh
    from orders o
    join trips t on t.order_id = o.id
    join drivers d on d.id = t.driver_id
   where o.customer_id = my_customer_id()
     and t.status in ('coming', 'arrived', 'started')
   limit 1;
  if v_order is null then raise exception 'no_active_trip'; end if;
  if p_lat is null or p_lng is null then raise exception 'bad_destination'; end if;

  if v_status = 'started' then
    -- الممشية = max(srv_km, meter_km)
    v_driven_km := greatest(v_srv, v_meter);
    if v_cap_lat is not null and v_cap_lng is not null and v_cap_fresh then
      -- GPS طازج: المتبقي = من الكابتن للوجهة الجديدة
      v_remaining_km := km_between(v_cap_lat, v_cap_lng, p_lat, p_lng);
      v_total_km := v_driven_km + v_remaining_km;
      v_floor := fare_for_km(v_total_km);
    else
      -- GPS قديم/فاضي: ما ننزّل الأجرة عن est_price الحالي (فالباك آمن)
      v_floor := greatest(coalesce(v_cur_est, 0),
                           fare_for_km(v_driven_km + km_between(v_plat, v_plng, p_lat, p_lng)));
    end if;
  else
    -- قبل started: الحسبة الحالية
    v_total_km := km_between(v_plat, v_plng, p_lat, p_lng);
    v_floor := fare_for_km(v_total_km);
  end if;

  -- السقف الحالي ×2.5 محافظ عليه
  v_price := least(greatest(coalesce(p_price, v_floor), v_floor), round(v_floor * 2.5));

  update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
         dest_lat = p_lat, dest_lng = p_lng, price = v_price, est_price = v_price
   where id = v_order;
  return v_price;
end $$;
