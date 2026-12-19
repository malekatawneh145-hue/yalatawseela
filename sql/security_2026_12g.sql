-- حماية — دفعة 12g (2026-12-19)
-- 1) الكابتن ما بيقدر يقبل طلبه هو، وما بيقدر يطلب وهو برحلة كابتن (بند 9)
-- 2) حد للطلبات: 12 طلب بالساعة لكل زبون + قص النصوص الطويلة
-- 3) حد لتجريب أكواد الخصم: 8 محاولات بالساعة
-- 4) سكّرنا الدوال عن الزوار اللي مش مسجلين (anon) وعن الكل لدوال التريغر
-- 5) search_path ثابت لخمس دوال
-- 6) حد لحجم ونوع الملفات المرفوعة
-- ما في حذف لأي بيانات أو جداول.

-- ===== 1 + 2: الطلب الجديد =====
create or replace function public.guard_new_order()
returns trigger language plpgsql set search_path to 'public' as $function$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if exists (select 1 from customers where id = new.customer_id and blocked) then
    raise exception 'customer_blocked';
  end if;
  -- كابتن عم يسوق رحلة ما بيطلب لنفسه بنفس الوقت
  if exists (select 1 from trips t join drivers d on d.id = t.driver_id
             where d.auth_id = auth.uid() and t.status in ('coming', 'arrived', 'started')) then
    raise exception 'driver_on_trip';
  end if;
  if exists (
    select 1 from orders o left join trips t on t.order_id = o.id
    where o.customer_id = new.customer_id
      and ((o.status = 'pending' and o.created_at > now() - interval '10 minutes')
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
  if new.dest_lat is null or new.dest_lng is null then
    new.price := null;
  else
    v_floor := fare_for_km(km_between(new.pickup_lat, new.pickup_lng, new.dest_lat, new.dest_lng));
    new.price := least(greatest(coalesce(new.price, v_floor), v_floor), round(v_floor * 2.5));
  end if;
  return new;
end $function$;

-- ===== 1: قبول الطلب =====
create or replace function public.accept_order(p_order_id uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare v_driver_id uuid; v_car_id uuid; v_trip_id uuid;
begin
  select id into v_driver_id from drivers
  where auth_id = auth.uid() and approval = 'approved';
  if v_driver_id is null then raise exception 'driver_not_approved'; end if;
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
  if exists (select 1 from orders where id = p_order_id and status = 'pending'
             and created_at < now() - interval '10 minutes') then
    raise exception 'order_expired';
  end if;
  if exists (select 1 from orders where id = p_order_id and blocked_pair(customer_id, v_driver_id)) then
    raise exception 'order_taken';
  end if;
  update orders set status = 'accepted' where id = p_order_id and status = 'pending';
  if not found then raise exception 'order_taken'; end if;
  insert into trips (order_id, driver_id, car_id)
  values (p_order_id, v_driver_id, v_car_id) returning id into v_trip_id;
  return v_trip_id;
end $function$;

-- ===== 3: حد تجريب أكواد الخصم =====
create table if not exists public.promo_attempts (
  customer_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists promo_attempts_cust_at on public.promo_attempts (customer_id, at);
alter table public.promo_attempts enable row level security;  -- بدون سياسات: ما حدا بيوصلها إلا الدوال

create or replace function public.check_promo(p_code text)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare r promo_codes; v_cust uuid := my_customer_id();
begin
  if v_cust is null then return json_build_object('ok', false, 'reason', 'promo_invalid'); end if;
  delete from promo_attempts where at < now() - interval '1 day';
  if (select count(*) from promo_attempts where customer_id = v_cust and at > now() - interval '1 hour') >= 8 then
    return json_build_object('ok', false, 'reason', 'promo_too_many');
  end if;
  insert into promo_attempts (customer_id) values (v_cust);
  begin
    r := promo_validate(p_code, v_cust);
  exception when others then
    return json_build_object('ok', false, 'reason', sqlerrm);
  end;
  return json_build_object('ok', true, 'code', r.code, 'percent', r.percent, 'amount', r.amount, 'max_discount', r.max_discount);
end $function$;

-- ===== 4: صلاحيات الدوال =====
-- دوال التريغر: ما حدا بيناديها مباشرة (التريغر بيشتغل عادي)
revoke execute on function public.add_driver_car(), public.fill_driver_name(), public.gen_invite_code(),
  public.guard_captain_row(), public.guard_customer_row(), public.guard_driver_row(), public.guard_new_order(),
  public.handle_new_user(), public.promo_on_order(), public.protect_approval(), public.trip_guard()
  from public, anon, authenticated;

-- دوال للمسجلين بس
revoke execute on function public.apply_invite_code(text), public.check_promo(text),
  public.fare_for_km(numeric), public.fare_for_km(double precision),
  public.report_wait(uuid, integer, numeric), public.set_trip_status(uuid, text, integer, numeric),
  public._meter_km(numeric, numeric, timestamptz),
  public.km_between(double precision, double precision, double precision, double precision)
  from public, anon;
grant execute on function public.apply_invite_code(text), public.check_promo(text),
  public.fare_for_km(numeric), public.fare_for_km(double precision),
  public.report_wait(uuid, integer, numeric), public.set_trip_status(uuid, text, integer, numeric),
  public._meter_km(numeric, numeric, timestamptz),
  public.km_between(double precision, double precision, double precision, double precision)
  to authenticated;
-- is_admin و is_driver بيضلوا مفتوحين لأنهم داخل سياسات الجداول (بيرجعوا false للزائر)

-- ===== 5: search_path =====
alter function public.protect_approval() set search_path = public;
alter function public.fill_driver_name() set search_path = public;
alter function public.gen_invite_code() set search_path = public;
alter function public.km_between(double precision, double precision, double precision, double precision) set search_path = public;
alter function public._meter_km(numeric, numeric, timestamptz) set search_path = public;

-- ===== 6: الملفات المرفوعة: صور بس، وأكبر حجم 15 ميغا =====
update storage.buckets
   set file_size_limit = 15728640,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif']
 where id in ('avatars', 'captain-docs', 'documents');

-- إعادة رفع وثيقة (upsert) كانت بتفشل لأنه ما في صلاحية تعديل على مجلد الكابتن نفسه
drop policy if exists "docs update own" on storage.objects;
create policy "docs update own" on storage.objects for update to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (auth.uid())::text)
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (auth.uid())::text);

-- ===== 7: الكابتن ما بيشوف طلبه هو بقائمة الطلبات، وأقرب 20 طلب (مش أي 20) =====
create or replace function public.available_orders(p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_driver uuid; v_lat float8; v_lng float8; r json;
begin
  select id, coalesce(p_lat, cur_lat), coalesce(p_lng, cur_lng) into v_driver, v_lat, v_lng
  from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_driver is null then raise exception 'driver_not_approved'; end if;
  if v_lat is null or v_lng is null then return '[]'::json; end if;

  select coalesce(json_agg(x order by x.km), '[]'::json) into r from (
    select o.id, o.pickup_name, o.pickup_lat, o.pickup_lng, o.dest_name, o.dest_lat, o.dest_lng,
           o.price, o.created_at, round(km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng)::numeric, 2) km
    from orders o
    where o.status = 'pending'
      and o.created_at > now() - interval '10 minutes'
      and o.pickup_lat is not null and o.pickup_lng is not null
      and km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng) <=
          case when o.created_at > now() - interval '2 minutes' then 2
               when o.created_at > now() - interval '5 minutes' then 5
               else 10 end
      and not blocked_pair(o.customer_id, v_driver)
      and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = auth.uid())
    order by 10
    limit 20) x;
  return r;
end $function$;
