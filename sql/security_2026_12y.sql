-- 2026-12-20: تصليحات الثغرات (الخطير والمتوسط) من قائمة "مراقب الموقع والثغرات"
-- ما في مسح بيانات. بس: قيود جديدة، دوال معدّلة، أعمدة جديدة، وحذف سياستين قراءة.

-- ============ 3. المحفظة: أنواع الحركات الناقصة (كانت توقف إنهاء رحلة فيها كود خصم) ============
alter table public.wallet_transactions drop constraint if exists wallet_transactions_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_type_check
  check (type in ('topup', 'trip_fee', 'referral_bonus', 'promo_refund', 'adjust'));

-- ============ 1. الأجرة: الكيلومترات بتنقاس من السيرفر ============
-- السيرفر بيجمع المسافة من مواقع الكابتن اللي بتوصله وقت الرحلة، والعداد ما بيقدر يتجاوزها كتير
alter table public.trips add column if not exists srv_km numeric not null default 0;
alter table public.trips add column if not exists srv_lat double precision;
alter table public.trips add column if not exists srv_lng double precision;
alter table public.trips add column if not exists srv_at timestamptz;
alter table public.trips add column if not exists srv_gap_s integer not null default 0;
alter table public.trips add column if not exists km_flag boolean not null default false;

create or replace function public.update_my_location(p_lat double precision, p_lng double precision)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_driver uuid;
begin
  if p_lat is null or p_lng is null or abs(p_lat) > 90 or abs(p_lng) > 180 then return; end if;
  update drivers set cur_lat = p_lat, cur_lng = p_lng, loc_updated_at = now()
  where auth_id = auth.uid() and approval = 'approved'
  returning id into v_driver;
  if v_driver is null then return; end if;
  -- رحلة شغّالة: منزيد المسافة (ونتجاهل القفزات المستحيلة فوق 150 كم/س)، والانقطاع فوق دقيقتين بينحسب "فجوة"
  update trips t set
    srv_km = t.srv_km + case
      when t.srv_at is null or t.srv_lat is null then 0
      when km_between(t.srv_lat, t.srv_lng, p_lat, p_lng)
           / greatest(extract(epoch from now() - t.srv_at) / 3600.0, 1 / 3600.0) <= 150
        then km_between(t.srv_lat, t.srv_lng, p_lat, p_lng)
      else 0 end,
    srv_gap_s = t.srv_gap_s + case
      when t.srv_at is not null and extract(epoch from now() - t.srv_at) > 120
        then floor(extract(epoch from now() - t.srv_at) - 120)::int
      else 0 end,
    srv_lat = p_lat, srv_lng = p_lng, srv_at = now()
  where t.driver_id = v_driver and t.status = 'started';
end $function$;

-- سقف الكيلومترات المسموح لرحلة: مسافة السيرفر +25% +1 كم، وأوقات الانقطاع بتنحسب على 70 كم/س
-- (وإذا ما وصل ولا موقع طول الرحلة: 30 كم/س)، وبالحد الأقصى 400 كم
create or replace function public.trip_km_cap(p_trip uuid)
 returns numeric
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select least(400, round((t.srv_km * 1.25 + 1
    + case when t.srv_at is null
           then extract(epoch from now() - coalesce(t.started_at, now())) / 3600.0 * 30
           else (t.srv_gap_s + greatest(0, extract(epoch from now() - t.srv_at) - 120)) / 3600.0 * 70 end)::numeric, 3))
  from trips t where t.id = p_trip
$function$;
revoke all on function public.trip_km_cap(uuid) from public, anon, authenticated;

create or replace function public.report_wait(p_trip uuid, p_seconds integer, p_km numeric default null::numeric)
 returns void
 language sql
 security definer
 set search_path to 'public'
as $function$
  update trips set meter_km = greatest(coalesce(meter_km, 0), least(_meter_km(meter_km, p_km, started_at), trip_km_cap(id)))
  where id = p_trip and status = 'started'
    and driver_id in (select id from drivers where auth_id = auth.uid())
$function$;

create or replace function public.set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer default 0, p_km numeric default null::numeric, p_at timestamp with time zone default null::timestamp with time zone)
 returns numeric
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_order uuid; v_started timestamptz; v_km numeric; v_price numeric; v_cap numeric; v_srv numeric;
  -- وقت الحدث من الموبايل (لما النت مقطوع بينبعت بعدين): مش أقدم من ربع ساعة ("وصلت": 10 دقايق) ومش بالمستقبل
  v_at timestamptz := least(now(), greatest(coalesce(p_at, now()),
                        now() - case when p_status = 'arrived' then interval '10 minutes' else interval '15 minutes' end));
  v_from text[];
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  -- "وصلت": لازم موقع جديد (آخر دقيقتين) وضمن 500 متر من الزبون
  if p_status = 'arrived' then
    if not arrival_fresh(p_trip) then raise exception 'location_stale'; end if;
    if not arrival_ok(p_trip) then raise exception 'too_far_from_customer'; end if;
  end if;
  -- الترتيب: جاي ← وصل ← بلّش ← خلص (ما في إنهاء قبل البداية)
  v_from := case p_status when 'arrived' then array['coming']
                          when 'started' then array['coming','arrived']
                          else array['started'] end;
  update trips t set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(t.started_at, greatest(v_at, coalesce(t.arrived_at, v_at),
                        (select o.created_at from orders o where o.id = t.order_id))) else t.started_at end,
         -- (البداية مش قبل وقت الطلب)
         arrived_at = case when p_status = 'arrived' then coalesce(t.arrived_at, v_at) else t.arrived_at end
   where t.id = p_trip and t.status = any(v_from)
     and t.driver_id in (select id from drivers where auth_id = auth.uid())
  returning t.order_id, t.started_at, t.meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status = 'started' then
    -- نقطة البداية للقياس من السيرفر: آخر موقع للكابتن إذا جديد
    update trips t set srv_km = 0, srv_gap_s = 0,
           srv_lat = case when d.loc_updated_at > now() - interval '2 minutes' then d.cur_lat end,
           srv_lng = case when d.loc_updated_at > now() - interval '2 minutes' then d.cur_lng end,
           srv_at  = case when d.loc_updated_at > now() - interval '2 minutes' then now() end
    from drivers d where t.id = p_trip and d.id = t.driver_id;
  end if;
  if p_status <> 'finished' then return null; end if;
  v_cap := trip_km_cap(p_trip);
  v_km := greatest(coalesce(v_km, 0), least(_meter_km(v_km, p_km, v_started), v_cap));
  select srv_km into v_srv from trips where id = p_trip;
  -- إذا المسافة أكبر من اللي شافه السيرفر (اعتمدت على وقت الانقطاع): علامة للإدارة تراجعها
  update trips set wait_seconds = 0, wait_fee = 0, meter_km = v_km,
         km_flag = v_km > coalesce(v_srv, 0) * 1.25 + 1.5
   where id = p_trip;
  update orders set price = final_price(coalesce(est_price, price), v_km) where id = v_order returning price into v_price;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  return v_price; -- المبلغ اللي بيدفعه الزبون للكابتن (بعد الخصم)
end $function$;

-- ============ 2. تقييم الكابتن للزبون: بس عن طريق رحلة خلصت معه، مرة وحدة، ونجوم 1-5 ============
alter table public.captain_ratings add column if not exists trip_id uuid;
alter table public.captain_ratings add column if not exists customer_id uuid;
create unique index if not exists captain_ratings_trip_uniq on public.captain_ratings (trip_id) where trip_id is not null;
alter table public.captain_ratings drop constraint if exists captain_ratings_stars_check;
alter table public.captain_ratings add constraint captain_ratings_stars_check check (stars between 1 and 5) not valid;
drop policy if exists "captain insert" on public.captain_ratings;

create or replace function public.rate_customer(p_trip uuid, p_stars integer, p_note text default null, p_block boolean default false)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_cust uuid; v_phone text;
begin
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'bad_stars'; end if;
  select o.customer_id, c.phone into v_cust, v_phone
  from trips t join orders o on o.id = t.order_id join customers c on c.id = o.customer_id
  join drivers d on d.id = t.driver_id
  where t.id = p_trip and t.status = 'finished' and d.auth_id = auth.uid()
    and t.updated_at > now() - interval '24 hours';
  if v_cust is null then raise exception 'trip_not_found'; end if;
  if exists (select 1 from captain_ratings where trip_id = p_trip) then raise exception 'already_rated'; end if;
  insert into captain_ratings (captain_id, customer_phone, customer_id, trip_id, stars, note, blocked)
  values (auth.uid(), v_phone, v_cust, p_trip, p_stars, left(nullif(trim(p_note), ''), 300), coalesce(p_block, false));
end $function$;
revoke all on function public.rate_customer(uuid, integer, text, boolean) from public, anon;
grant execute on function public.rate_customer(uuid, integer, text, boolean) to authenticated;

-- الحظر والتقييم مربوطين بحساب الزبون (والقديم بس بالرقم)
create or replace function public.blocked_pair(p_customer uuid, p_driver uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (select 1 from trip_ratings r
                 where r.customer_id = p_customer and r.driver_id = p_driver and r.blocked)
      or exists (select 1 from captain_ratings cr
                 join drivers d on d.auth_id = cr.captain_id
                 where d.id = p_driver and cr.blocked
                   and (cr.customer_id = p_customer
                        or (cr.customer_id is null and cr.customer_phone = (select phone from customers where id = p_customer))))
$function$;

create or replace function public.customer_stats(p_customer uuid)
 returns json
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select json_build_object(
    'rating', (select round(avg(r.stars), 1) from captain_ratings r
               where r.customer_id = p_customer
                  or (r.customer_id is null and r.customer_phone = (select phone from customers where id = p_customer))),
    'trips', (select count(*) from orders o join trips t on t.order_id = o.id where o.customer_id = p_customer and t.status = 'finished'))
$function$;

-- ============ 4. الكباتن ما بيقروا جدول الطلبات مباشرة (بس عن طريق available_orders) ============
drop policy if exists "driver sees pending orders" on public.orders;
drop policy if exists "drivers see orders" on public.orders;
-- بتضل: "driver sees assigned orders" (طلباته هو بس)

-- ============ 5. وقت الطلب من السيرفر (ما في طلب بتاريخ مستقبلي) ============
create or replace function public.guard_new_order()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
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
end $function$;

-- ============ 6. الكابتن المقبول إذا غيّر سيارته أو اسمه أو رقمه: بيرجع للمراجعة ============
create or replace function public.guard_driver_row()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval := 'pending';
      new.auth_id := auth.uid();
      new.id := auth.uid();
      new.license_expires := null;
      new.papers_expires := null;
      new.reject_reason := null;
      new.status := 'offline';
      new.cur_lat := null; new.cur_lng := null; new.loc_updated_at := null;
      new.home_lat := null; new.home_lng := null; new.home_until := null;
    else
      new.approval := old.approval;
      new.auth_id := old.auth_id;
      new.id := old.id;
      new.license_expires := old.license_expires;
      new.papers_expires := old.papers_expires;
      new.reject_reason := old.reject_reason;
      -- الموقع والحالة و"رايح عالبيت": بس عن طريق update_my_location / set_my_online / set_going_home
      new.status := old.status;
      new.cur_lat := old.cur_lat; new.cur_lng := old.cur_lng; new.loc_updated_at := old.loc_updated_at;
      new.home_lat := old.home_lat; new.home_lng := old.home_lng; new.home_until := old.home_until;
      if old.approval = 'rejected' and (
           new.id_url is distinct from old.id_url or
           new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
      end if;
      if old.approval = 'approved' and (
           new.plate is distinct from old.plate or new.car_type is distinct from old.car_type or
           new.name is distinct from old.name or new.first_name is distinct from old.first_name or
           new.last_name is distinct from old.last_name or new.phone is distinct from old.phone or
           new.id_url is distinct from old.id_url or new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
        new.status := 'offline';
        new.reject_reason := 'عدّلت بياناتك، ورجعت للمراجعة. الإدارة بتوافق بأقرب وقت';
      end if;
    end if;
  end if;
  return new;
end $function$;

create or replace function public.update_my_car(p_type text, p_color text, p_plate text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_driver uuid; v_appr text; v_type text; v_plate text;
begin
  select id, approval, car_type, plate into v_driver, v_appr, v_type, v_plate from drivers where auth_id = auth.uid();
  if v_driver is null then raise exception 'not_driver'; end if;
  p_type := left(nullif(trim(p_type), ''), 40); p_color := left(nullif(trim(p_color), ''), 30); p_plate := left(nullif(trim(p_plate), ''), 20);
  if p_type is null or p_plate is null then raise exception 'missing_fields'; end if;
  update cars set type = p_type, color = coalesce(p_color, color), plate = p_plate where driver_id = v_driver;
  if not found then insert into cars (driver_id, type, color, plate) values (v_driver, p_type, coalesce(p_color, '-'), p_plate); end if;
  update drivers set car_type = p_type, plate = p_plate where id = v_driver;
  -- سيارة أو نمرة جديدة لكابتن مقبول: بترجع للمراجعة
  if v_appr = 'approved' and (p_type is distinct from v_type or p_plate is distinct from v_plate) then
    update drivers set approval = 'pending', status = 'offline',
           reject_reason = 'غيّرت السيارة أو النمرة، ورجعت للمراجعة. الإدارة بتوافق بأقرب وقت'
    where id = v_driver;
  end if;
end $function$;

-- ============ 7. رقم الزبون ما بيتغيّر بعد أول رحلة (إلا من الإدارة) ============
create or replace function public.guard_customer_row()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if current_user in ('authenticated', 'anon') and not is_admin() then
    if tg_op = 'INSERT' then new.blocked := false; new.invite_code := null;
    else
      new.blocked := old.blocked; new.invite_code := old.invite_code;
      if new.phone is distinct from old.phone and exists (
           select 1 from orders o join trips t on t.order_id = o.id
           where o.customer_id = old.id and t.status = 'finished') then
        new.phone := old.phone;
      end if;
    end if;
  end if;
  return new;
end $function$;

create or replace function public.my_phone_locked()
 returns boolean
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select exists (select 1 from orders o join trips t on t.order_id = o.id
                 where o.customer_id = my_customer_id() and t.status = 'finished')
$function$;
revoke all on function public.my_phone_locked() from public, anon;
grant execute on function public.my_phone_locked() to authenticated;

-- ============ 8. كود دعوة الكباتن: بس لكابتن مقبول، وحد 5 دعوات باليوم للداعي ============
create or replace function public.apply_invite_code(code text)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare inviter uuid; bonus numeric;
begin
  if not exists (select 1 from drivers where auth_id = auth.uid() and approval = 'approved') then
    return 'not_captain';
  end if;
  select id into inviter from captains where invite_code = upper(code);
  if inviter is null then return 'invalid_code'; end if;
  if inviter = auth.uid() then return 'own_code'; end if;
  if exists (select 1 from referrals where invited_id = auth.uid()) then return 'already_used'; end if;
  if (select count(*) from referrals where inviter_id = inviter and created_at > now() - interval '1 day') >= 5 then
    return 'limit';
  end if;
  select value::numeric into bonus from app_config where key = 'referral_bonus';
  insert into referrals (inviter_id, invited_id) values (inviter, auth.uid());
  update captains set invited_by = inviter where id = auth.uid();
  if coalesce(bonus, 0) > 0 then
    insert into wallet_transactions (captain_id, amount, type, note) values
      (inviter,    bonus, 'referral_bonus', 'مكافأة دعوة'),
      (auth.uid(), bonus, 'referral_bonus', 'مكافأة التسجيل برمز دعوة');
  end if;
  return 'ok';
end $function$;


-- ============ الإدارة بتشوف علامة "راجع الكيلومترات" على الرحلات (km_flag) ============
CREATE OR REPLACE FUNCTION public.admin_overview()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_pct numeric; r json;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  perform expire_old_orders();
  select coalesce(nullif(value, '')::numeric, 0) into v_pct from app_config where key = 'commission_percent';
  v_pct := coalesce(v_pct, 0);

  select json_build_object(
    'commission_percent', v_pct,
    'today', (select json_build_object(
        'orders', count(*),
        'finished', count(*) filter (where t.status = 'finished'),
        'cancelled', count(*) filter (where o.status = 'cancelled'),
        'revenue', coalesce(sum(o.price) filter (where t.status = 'finished'), 0),
        'commission', round(coalesce(sum(o.price) filter (where t.status = 'finished'), 0) * v_pct / 100))
      from orders o left join trips t on t.order_id = o.id
      where (o.created_at at time zone 'Asia/Damascus')::date = (now() at time zone 'Asia/Damascus')::date),
    'online_drivers', (select count(*) from drivers where approval = 'approved' and status in ('available', 'busy')
                        and loc_updated_at > now() - interval '5 minutes'),
    'pending_drivers', (select count(*) from drivers where approval = 'pending'),
    'live', (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
        select o.id, o.created_at at, coalesce(t.status, o.status) status, o.pickup_name, o.dest_name, o.price,
               o.pickup_lat, o.pickup_lng, o.dest_lat, o.dest_lng,
               cu.name customer, cu.phone customer_phone, d.name driver, d.phone driver_phone
        from orders o left join trips t on t.order_id = o.id
        left join customers cu on cu.id = o.customer_id
        left join drivers d on d.id = t.driver_id
        where o.status = 'pending' or t.status in ('coming', 'arrived', 'started')) x),
    'recent', (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
        select o.id, o.created_at at, coalesce(t.status, o.status) status, o.pickup_name, o.dest_name, o.price,
               o.pickup_lat, o.pickup_lng, o.dest_lat, o.dest_lng, t.id trip_id, t.km_flag,
               o.cancel_reason, cu.name customer, d.name driver
        from orders o left join trips t on t.order_id = o.id
        left join customers cu on cu.id = o.customer_id
        left join drivers d on d.id = t.driver_id
        order by o.created_at desc limit 40) x),
    'cancel_reasons', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
        select coalesce(cancel_reason, 'بدون سبب (قديم)') reason, count(*) n
        from orders where status = 'cancelled' and created_at > now() - interval '30 days'
        group by 1) x),
    'drivers', (select coalesce(json_agg(x order by x.revenue desc), '[]'::json) from (
        select d.id, d.name, d.phone, d.status, d.approval,
               count(t.id) filter (where t.status = 'finished') trips,
               coalesce(sum(o.price) filter (where t.status = 'finished'), 0) revenue,
               round(coalesce(sum(o.price) filter (where t.status = 'finished'), 0) * v_pct / 100) commission,
               (select round(avg(stars), 1) from trip_ratings r where r.driver_id = d.id) rating
        from drivers d
        left join trips t on t.driver_id = d.id and t.updated_at > now() - interval '30 days'
        left join orders o on o.id = t.order_id
        where d.approval = 'approved'
        group by d.id) x)
  ) into r;
  return r;
end $function$;

-- ============ 20. قبول الطلب: الكابتن لازم يكون متصل، وموقعه (من السيرفر) جديد وقريب من الزبون ============
create or replace function public.accept_order(p_order_id uuid)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_driver_id uuid; v_car_id uuid; v_trip_id uuid; v_d drivers%rowtype; v_o orders%rowtype;
begin
  select * into v_d from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_d.id is null then raise exception 'driver_not_approved'; end if;
  v_driver_id := v_d.id;
  if exists (select 1 from trips where driver_id = v_driver_id
             and status in ('coming', 'arrived', 'started')) then
    raise exception 'driver_busy';
  end if;
  -- طلبه هو (لما الكابتن يطلب كزبون)
  if exists (select 1 from orders o join customers c on c.id = o.customer_id
             where o.id = p_order_id and c.auth_id = auth.uid()) then
    raise exception 'own_order';
  end if;
  select id into v_car_id from cars where driver_id = v_driver_id limit 1;
  if v_car_id is null then raise exception 'no_car'; end if;
  select * into v_o from orders where id = p_order_id;
  if v_o.id is null or v_o.status <> 'pending' then raise exception 'order_taken'; end if;
  if v_o.created_at < now() - interval '4 minutes' then raise exception 'order_expired'; end if;
  if blocked_pair(v_o.customer_id, v_driver_id) then raise exception 'order_taken'; end if;
  -- متصل، وآخر موقع وصل للسيرفر من أقل من دقيقتين
  if v_d.status is distinct from 'available' then raise exception 'driver_offline'; end if;
  if v_d.cur_lat is null or v_d.loc_updated_at is null or v_d.loc_updated_at < now() - interval '2 minutes' then
    raise exception 'location_stale';
  end if;
  -- نفس مسافات قائمة الطلبات (3/6/10 كم حسب عمر الطلب) + 1 كم سماحية
  if v_o.pickup_lat is not null and km_between(v_d.cur_lat, v_d.cur_lng, v_o.pickup_lat, v_o.pickup_lng) >
     (case when v_o.created_at > now() - interval '60 seconds' then 3
          when v_o.created_at > now() - interval '120 seconds' then 6
          else 10 end) + 1 then
    raise exception 'too_far';
  end if;
  update orders set status = 'accepted' where id = p_order_id and status = 'pending';
  if not found then raise exception 'order_taken'; end if;
  insert into trips (order_id, driver_id, car_id)
  values (p_order_id, v_driver_id, v_car_id) returning id into v_trip_id;
  return v_trip_id;
end $function$;

-- "وصلت للزبون": إذا موقع الكابتن جديد وأبعد من 500 متر عن الزبون، منرفض
create or replace function public.arrival_ok(p_trip uuid)
 returns boolean
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select coalesce((
    select case when o.pickup_lat is null then true
                when d.cur_lat is null then false
                else km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) <= 0.5 end
    from trips t join drivers d on d.id = t.driver_id join orders o on o.id = t.order_id
    where t.id = p_trip), true)
$function$;
revoke all on function public.arrival_ok(uuid) from public, anon, authenticated;

create or replace function public.arrival_fresh(p_trip uuid)
 returns boolean
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select coalesce((select d.loc_updated_at > now() - interval '2 minutes'
                   from trips t join drivers d on d.id = t.driver_id where t.id = p_trip), false)
$function$;
revoke all on function public.arrival_fresh(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
