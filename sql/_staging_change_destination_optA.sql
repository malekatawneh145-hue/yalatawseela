-- 🧪 خيار A (محدَّث)
-- ⚠️ ملف تحضير فقط. **لا يُنفّذ على أي قاعدة** قبل كل الشروط التالية:
--     1. نسخة احتياطية مُثبّتة
--     2. موافقة **صاحب المشروع نفسه مكتوبة** بكلمات واضحة "طبّق"
--        (موافقة أي مدير آخر لحالها لا تكفي)
--     3. مراجعة خبير المقارنة + تجربة محلية ناجحة
-- تذكير: staging عندنا بنفس قاعدة الإنتاج → التطبيق = تطبيق فوري على الحقيقي.
--
-- 🎯 القاعدة:
--     بعد بدء الرحلة: الأجرة ما تنزل تحت est_price **وقت بداية الرحلة**
--     (مش est_price الحالي الذي يتغير مع كل تعديل وجهة).
--
-- 🔄 السبب (من مراجعة خبير المقارنة):
--     لو الزبون بعد البداية: وجهة بعيدة بالغلط → est_price يصير مرتفع
--                            بعدها: وجهة قريبة (الأصلية) → الأرضية تعلق على العالي.
--     الحل: نحفظ snapshot من est_price وقت `started` في عمود جديد، ونستعمله كأرضية.
--
-- 🔒 التطبيق:
--     1. إضافة عمود trips.est_price_at_start (nullable للرحلات القديمة)
--     2. set_trip_status يحفظ القيمة عند الانتقال لـstarted
--     3. change_destination يستعمل est_price_at_start، مع fallback على o.est_price للرحلات القديمة

-- ============================================================
-- النسخة الاحتياطية — نفّذ هذه أولاً قبل أي تغيير:
-- ============================================================
-- select pg_get_functiondef('public.change_destination'::regproc);
-- select pg_get_functiondef('public.set_trip_status'::regproc);
-- select column_name from information_schema.columns where table_schema='public' and table_name='trips';
-- (احفظ المخرَجات بملف محلي لو احتجت rollback يدوي)

-- ١) عمود snapshot على trips
alter table public.trips add column if not exists est_price_at_start numeric;

-- ٢) set_trip_status: يحفظ snapshot عند الانتقال لـstarted
create or replace function public.set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer default 0, p_km numeric default null::numeric, p_at timestamp with time zone default null::timestamp with time zone)
returns numeric language plpgsql security definer set search_path to 'public' as $$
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
           srv_at  = case when d.loc_updated_at > now() - interval '2 minutes' then now() end,
           -- 🆕 snapshot: est_price وقت بداية الرحلة
           est_price_at_start = coalesce(t.est_price_at_start,
                                         (select est_price from orders where id = v_order))
    from drivers d where t.id = p_trip and d.id = t.driver_id;
  end if;
  if p_status <> 'finished' then return null; end if;
  v_cap := trip_km_cap(p_trip);
  v_km := greatest(coalesce(v_km, 0), least(_meter_km(v_km, p_km, v_started), v_cap));
  v_min := least(240, greatest(0, extract(epoch from v_at - coalesce(v_started, v_at)) / 60.0));
  select srv_km into v_srv from trips where id = p_trip;
  update trips set wait_seconds = round(v_min * 60)::int, wait_fee = wait_fee_amount(v_min), meter_km = v_km,
         km_flag = v_km > coalesce(v_srv, 0) * 1.25 + 1.5
   where id = p_trip;
  update orders set price = final_price(coalesce(est_price, price), v_km, v_min) where id = v_order returning price into v_price;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  return v_price;
end $$;

-- ٣) change_destination يستعمل est_price_at_start كأرضية، مع fallback على orders.est_price للرحلات القديمة
create or replace function public.change_destination(p_name text, p_lat double precision, p_lng double precision, p_price numeric default null)
returns numeric language plpgsql security definer set search_path to 'public' as $$
declare
  v_order uuid; v_plat float8; v_plng float8; v_status text;
  v_cur_est numeric; v_est_at_start numeric;
  v_floor numeric; v_price numeric;
begin
  select o.id, o.pickup_lat, o.pickup_lng, o.est_price, t.status, t.est_price_at_start
    into v_order, v_plat, v_plng, v_cur_est, v_status, v_est_at_start
    from orders o
    join trips t on t.order_id = o.id
   where o.customer_id = my_customer_id()
     and t.status in ('coming', 'arrived', 'started')
   limit 1;
  if v_order is null then raise exception 'no_active_trip'; end if;
  if p_lat is null or p_lng is null then raise exception 'bad_destination'; end if;

  -- ⚠️ حالة خاصة: رحلة بدون وجهة (est_price_at_start و est_price الحالي كلاهما null)
  -- السيناريو: زبون طلب بدون وجهة (سعر = العداد) → تغيير وجهته بعد المشي 15كم لجنب الانطلاق
  -- بدون هالحماية: fare_for_km(small_dist) = 192 → تحوّلها لسعر رخيص ثابت، المقطوع يضيع
  -- الحل: نحدّث dest فقط، نترك price/est_price null، فالدفع يبقى بالعداد لآخر الرحلة
  if v_status = 'started' and v_est_at_start is null and v_cur_est is null then
    update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
           dest_lat = p_lat, dest_lng = p_lng
     where id = v_order;
    return null; -- السعر بالعداد (الواجهة تعرض "السعر حسب العداد")
  end if;

  if v_status = 'started' then
    -- بعد بدء الرحلة: الأرضية = est_price_at_start (أو v_cur_est للرحلات القديمة قبل التطبيق)
    v_floor := greatest(
                 coalesce(v_est_at_start, v_cur_est, 0),
                 fare_for_km(km_between(v_plat, v_plng, p_lat, p_lng))
               );
  else
    -- قبل بدء الرحلة (coming/arrived): الحسبة الحالية
    v_floor := fare_for_km(km_between(v_plat, v_plng, p_lat, p_lng));
  end if;

  v_price := least(greatest(coalesce(p_price, v_floor), v_floor), round(v_floor * 2.5));

  update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
         dest_lat = p_lat, dest_lng = p_lng, price = v_price, est_price = v_price
   where id = v_order;
  return v_price;
end $$;

-- ============================================================
-- خطوات التأكد بعد التطبيق:
-- ============================================================
--
-- ١) تأكد العمود مُضاف:
-- select column_name, data_type from information_schema.columns
--  where table_schema='public' and table_name='trips' and column_name='est_price_at_start';
--
-- ٢) تأكد الدوال اتحدّثت:
-- select pg_get_functiondef('public.set_trip_status'::regproc); -- يحتوي "est_price_at_start = coalesce"
-- select pg_get_functiondef('public.change_destination'::regproc); -- يحتوي "est_price_at_start"
--
-- ٣) جرّب على رحلة تجربة:
--    a) أنشئ رحلة est_price=1000، ابدأها → est_price_at_start = 1000
--    b) غيّر لوجهة بعيدة est_price يصير 3000 (v_floor = max(1000, fare(3000)) = 3000) → الأجرة 3000
--    c) غيّر للأصلية (est_price من fare_for_km=1000) → v_floor = max(1000, 1000) = 1000
--       ❌ قبل التصليح: كان يعلق على 3000 (ثغرة)
--       ✅ بعد التصليح: ينزل لـ1000 (الأصلية)
--
-- ٤) للرحلات القديمة (est_price_at_start IS NULL):
--    - fallback = v_cur_est → السلوك القديم تقريباً (مع تطبيق الحد الأدنى)
--
-- ٥) 🆕 **رحلة شغّالة وقت التطبيق** (status='started' قبل الـSQL):
--    - est_price_at_start = NULL (ما مرّت بـstarted transition بعد التطبيق)
--    - تغيير الوجهة لاحقاً: v_floor = greatest(NULL, v_cur_est, ...) = v_cur_est
--    - يعني الفالباك يستعمل est_price الحالي → آمن (لا ينزل عن الأجرة الحالية)
--    - **لا يحمي 100% من الاستغلال بعد البدء لهذه الرحلات**
--      (الزبون يمكنه وجهة بعيدة ثم وجهة قريبة قبل ما يُحدَّث est_price_at_start)
--    - الحماية الكاملة تبدأ من الرحلات الجديدة فقط
--
-- ٦) حالة طارئة:
--    شغّل _staging_change_destination_optA_rollback.sql فوراً
