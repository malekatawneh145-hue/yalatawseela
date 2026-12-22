-- 🧪 قفل الطلبات المتوازية لـguard_new_order
-- ⚠️ ملف تحضير فقط. **لا يُنفّذ على أي قاعدة** قبل:
--     1. نسخة احتياطية
--     2. موافقة صاحب المشروع المكتوبة
--     3. مراجعة خبير المقارنة
-- تذكير: staging عندنا بنفس قاعدة الإنتاج → التطبيق = تطبيق فوري على الحقيقي.
--
-- 🎯 الهدف:
--     زبون يرسل 4 طلبات متوازية (race condition) → الفحوصات الحالية تمر لكلهم
--     لأنها تحدث قبل أي commit. الكابتن يرى 4 طلبات لنفس الزبون.
--
-- 🔒 الحل:
--     pg_advisory_xact_lock(hashtext(new.customer_id::text)) **بأول الفحوصات**
--     من 4 طلبات متوازية بـnew.customer_id نفسه، ينجح واحد فقط.
--     الـlock مفيد بـtransaction فقط (xact)، فما يترك آثار جانبية.

-- ============================================================
-- النسخة الاحتياطية — نفّذ هذا أولاً قبل أي تغيير:
-- ============================================================
-- select pg_get_functiondef('public.guard_new_order'::regproc);
-- (احفظ المخرَج بملف محلي لو احتجت rollback يدوي)

create or replace function public.guard_new_order()
returns trigger language plpgsql set search_path to 'public' as $$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;

  -- 🔒 القفل بـper-customer، فوق أي فحص. من 4 طلبات متوازية ينجح واحد فقط.
  perform pg_advisory_xact_lock(hashtext(new.customer_id::text));

  new.created_at := now();
  if exists (select 1 from customers where id = new.customer_id and blocked) then
    raise exception 'customer_blocked';
  end if;
  if exists (select 1 from trips t join drivers d on d.id = t.driver_id
             where d.auth_id = auth.uid() and t.status in ('coming', 'arrived', 'started')) then
    raise exception 'driver_on_trip';
  end if;
  if exists (
    select 1 from orders o left join trips t on t.order_id = o.id
    where o.customer_id = new.customer_id
      and ((o.status = 'pending' and o.created_at > now() - interval '3 minutes')
           or t.status in ('coming', 'arrived', 'started'))) then
    raise exception 'active_order';
  end if;
  if (select count(*) from orders where customer_id = new.customer_id
        and created_at > now() - interval '1 hour') >= 12 then
    raise exception 'too_many_orders';
  end if;
  new.pickup_name := left(new.pickup_name, 150);
  new.dest_name := left(new.dest_name, 150);
  new.promo_code := left(new.promo_code, 30);
  new.note := left(nullif(trim(new.note), ''), 200);
  new.rider_name := left(nullif(trim(new.rider_name), ''), 60);
  new.rider_phone := left(nullif(regexp_replace(coalesce(new.rider_phone, ''), '[^0-9+]', '', 'g'), ''), 20);
  new.passengers := least(greatest(coalesce(new.passengers, 1), 1), 7);
  new.bags := least(greatest(coalesce(new.bags, 0), 0), 6);
  if new.dest_lat is null or new.dest_lng is null then
    new.price := null;
  else
    v_floor := fare_for_km(km_between(new.pickup_lat, new.pickup_lng, new.dest_lat, new.dest_lng));
    new.price := least(greatest(coalesce(new.price, v_floor), v_floor), round(v_floor * 2.5));
  end if;
  new.est_price := new.price;
  return new;
end $$;

-- ============================================================
-- خطوات التأكد بعد التطبيق:
-- ============================================================
--
-- ١) تأكد النسخة اتحدّثت:
-- select pg_get_functiondef('public.guard_new_order'::regproc);
-- (يجب يحتوي "pg_advisory_xact_lock")
--
-- ٢) تجربة متوازية — نفّذ هاد بـclient scripting:
--    فتح 4 اتصالات متوازية يحاولوا insert order لنفس الـcustomer_id
--    المتوقّع: ينجح طلب واحد، الـ3 الباقيين يفشلوا بـactive_order
--    مثال بـpsql بـ4 terminals:
--      BEGIN; INSERT INTO orders (customer_id, ...) VALUES (?, ...); COMMIT;
--
-- ٣) اختبار regression — تأكد الطلبات العادية بتشتغل:
--    - عميل جديد: ينشئ طلب → ينجح
--    - عميل عنده طلب pending: محاولة ثانية → يفشل بـactive_order (طبيعي)
--
-- ٤) حالة طارئة — إذا ظهر خطأ:
--    شغّل _staging_guard_new_order_lock_rollback.sql فوراً
