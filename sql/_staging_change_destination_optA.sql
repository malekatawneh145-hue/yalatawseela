-- 🧪 خيار A — موافق عليه من صاحب المشروع
-- ⚠️ ملف تحضير فقط. **لا يُنفّذ على أي قاعدة** قبل:
--     1. نسخة احتياطية
--     2. موافقة صاحب المشروع المكتوبة
--     3. مراجعة خبير المقارنة
-- تذكير: staging عندنا بنفس قاعدة الإنتاج → التطبيق = تطبيق فوري على الحقيقي.
--
-- 🎯 القاعدة:
--     بعد بدء الرحلة (status='started'): الأجرة ما تنزل تحت est_price الأصلي
--     قبل bدء الرحلة (coming/arrived): الحسبة الحالية كما هي
--
-- 🔒 ليش خيار A (لا الآخرين)؟
--     - بسيط ومحسوم؛ ما يحتاج قياس srv_km/meter_km (عنا ~0 حالياً)
--     - الزبون الصادق لا يتأثر لو ما بدا المشوار بعد
--     - الاستغلال مستحيل: مهما غيّر الوجهة، الأجرة ما تنزل

-- ============================================================
-- النسخة الاحتياطية — نفّذ هذا أولاً قبل أي تغيير:
-- ============================================================
-- select pg_get_functiondef('public.change_destination'::regproc);
-- (احفظ المخرَج بملف محلي لو احتجت rollback يدوي)

create or replace function public.change_destination(p_name text, p_lat double precision, p_lng double precision, p_price numeric default null)
returns numeric language plpgsql security definer set search_path to 'public' as $$
declare
  v_order uuid; v_plat float8; v_plng float8; v_status text;
  v_cur_est numeric; v_floor numeric; v_price numeric;
begin
  select o.id, o.pickup_lat, o.pickup_lng, o.est_price, t.status
    into v_order, v_plat, v_plng, v_cur_est, v_status
    from orders o
    join trips t on t.order_id = o.id
   where o.customer_id = my_customer_id()
     and t.status in ('coming', 'arrived', 'started')
   limit 1;
  if v_order is null then raise exception 'no_active_trip'; end if;
  if p_lat is null or p_lng is null then raise exception 'bad_destination'; end if;

  -- خيار A: الحد الأدنى يختلف حسب حالة الرحلة
  if v_status = 'started' then
    -- بعد بدء الرحلة: الأجرة ما تنزل عن est_price الأصلي
    v_floor := greatest(
                 coalesce(v_cur_est, 0),
                 fare_for_km(km_between(v_plat, v_plng, p_lat, p_lng))
               );
  else
    -- قبل بدء الرحلة (coming/arrived): الحسبة الحالية
    v_floor := fare_for_km(km_between(v_plat, v_plng, p_lat, p_lng));
  end if;

  -- السقف الحالي ×2.5 محافظ عليه
  v_price := least(greatest(coalesce(p_price, v_floor), v_floor), round(v_floor * 2.5));

  update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
         dest_lat = p_lat, dest_lng = p_lng, price = v_price, est_price = v_price
   where id = v_order;
  return v_price;
end $$;

-- ============================================================
-- خطوات التأكد بعد التطبيق (نفّذ هذه بـSQL Editor للتحقق):
-- ============================================================
--
-- ١) تأكد النسخة اتحدّثت:
-- select pg_get_functiondef('public.change_destination'::regproc);
-- (يجب يحتوي "الحد الأدنى يختلف حسب حالة الرحلة")
--
-- ٢) جرّب على رحلة تجربة:
--    a) أنشئ طلباً وأرسل حتى status='coming'
--    b) غيّر الوجهة لنقطة أقرب → تنزل الأجرة (طبيعي، قبل البدء)
--    c) ابدأ الرحلة (status='started')
--    d) حاول تغيير الوجهة لنقطة أقرب → الأجرة ما تنزل عن est_price السابق
--    e) حاول تغيير الوجهة لنقطة أبعد → الأجرة ترتفع
--
-- ٣) حالات طارئة — إذا ظهر خطأ:
--    شغّل _staging_change_destination_optA_rollback.sql فوراً
