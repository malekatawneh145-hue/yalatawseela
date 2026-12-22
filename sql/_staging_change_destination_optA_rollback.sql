-- 🧪 rollback للملف _staging_change_destination_optA.sql
-- يرجّع change_destination و set_trip_status للنسخة الأصلية
--
-- 🔒 **ضمانة الأمان:**
--   - الدالتان الجديدتان لا تحتويان أي INSERT/UPDATE خاطئ، فالـrollback آمن
--   - العمود trips.est_price_at_start يُترك مكانه افتراضياً (مش بينمسح)
--     • الدالة الأصلية ما بتستعملو → سلوك ما بيتأثر
--     • البيانات المحفوظة بالعمود (snapshots) تبقى للتدقيق المستقبلي
--     • لو انرجعنا للنسخة الجديدة لاحقاً، البيانات المحفوظة تستمر بالشغل
--   - الرحلات اللي صار إلها est_price_at_start ما بتتعطل: الدالة الأصلية
--     لا تلمس العمود، فالقراءة/الكتابة عليها تظل تعمل كالعادة.
--
-- 🗑️ لو كنت متأكد 100% ما بتحتاج العمود (اختياري):
--   - اطلع في الأسفل على التعليق "حذف العمود"

-- ============================================================
-- 1) change_destination الأصلية
-- ============================================================
create or replace function public.change_destination(p_name text, p_lat double precision, p_lng double precision, p_price numeric default null)
returns numeric language plpgsql security definer set search_path to 'public' as $$
declare v_order uuid; v_plat float8; v_plng float8; v_floor numeric; v_price numeric;
begin
  select o.id, o.pickup_lat, o.pickup_lng into v_order, v_plat, v_plng
  from orders o join trips t on t.order_id = o.id
  where o.customer_id = my_customer_id() and t.status in ('coming', 'arrived', 'started')
  limit 1;
  if v_order is null then raise exception 'no_active_trip'; end if;
  if p_lat is null or p_lng is null then raise exception 'bad_destination'; end if;
  v_floor := fare_for_km(km_between(v_plat, v_plng, p_lat, p_lng));
  v_price := least(greatest(coalesce(p_price, v_floor), v_floor), round(v_floor * 2.5));
  update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
         dest_lat = p_lat, dest_lng = p_lng, price = v_price, est_price = v_price
  where id = v_order;
  return v_price;
end $$;

-- ============================================================
-- 2) set_trip_status الأصلية (بدون snapshot)
-- ============================================================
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
           srv_at  = case when d.loc_updated_at > now() - interval '2 minutes' then now() end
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

-- ============================================================
-- 3) حذف العمود trips.est_price_at_start (**اختياري - لا يُنصح**)
-- ============================================================
-- 💡 التوصية: اترك العمود مكانه. مش بيضر، ويفيد لو انرجعنا للنسخة الجديدة.
-- لو بدك تحذفه رغماً:
--
-- أ) تأكد أول إنه ما في مرجع له:
-- select pg_get_functiondef(oid) from pg_proc
--  where pronamespace='public'::regnamespace
--    and prosrc like '%est_price_at_start%';
-- (يجب يرجع 0 نتائج بعد الـrollback)
--
-- ب) إذا ما في مرجع، ممكن حذفه:
-- alter table public.trips drop column if exists est_price_at_start;

-- ============================================================
-- تأكد الـrollback نجح:
-- select pg_get_functiondef('public.change_destination'::regproc);
-- select pg_get_functiondef('public.set_trip_status'::regproc);
-- (كلاهما بدون est_price_at_start)
-- ============================================================
