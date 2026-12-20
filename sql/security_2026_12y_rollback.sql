-- رجوع عن sql/security_2026_12y.sql (بس إذا صار مشكلة بعد التطبيق). ما بيمسح بيانات:
-- الأعمدة الجديدة (trips.srv_*, km_flag, captain_ratings.trip_id/customer_id) بتضل، ما بتضر.
alter table public.captain_ratings drop constraint if exists captain_ratings_stars_check;
drop policy if exists "captain insert" on public.captain_ratings;
create policy "captain insert" on public.captain_ratings for insert to authenticated with check (captain_id = auth.uid());
drop policy if exists "driver sees pending orders" on public.orders;
create policy "driver sees pending orders" on public.orders for select using ((status = 'pending') and (created_at > now() - interval '10 minutes') and is_driver());
drop policy if exists "drivers see orders" on public.orders;
create policy "drivers see orders" on public.orders for select using (((status = 'pending') and (created_at > now() - interval '10 minutes') and is_driver()) or (id in (select my_driver_order_ids())));
-- قيد المحفظة الموسّع بيضل (القديم كان غلط وبيوقف رحلات الخصم)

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
               o.pickup_lat, o.pickup_lng, o.dest_lat, o.dest_lng, t.id trip_id,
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
end $function$
;

CREATE OR REPLACE FUNCTION public.apply_invite_code(code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
                                                                                    declare
                                                                                      inviter uuid;
                                                                                        bonus numeric;
                                                                                        begin
                                                                                          select id into inviter from captains where invite_code = upper(code);
                                                                                            if inviter is null then return 'invalid_code'; end if;
                                                                                              if inviter = auth.uid() then return 'own_code'; end if;
                                                                                                if exists (select 1 from referrals where invited_id = auth.uid()) then
                                                                                                    return 'already_used';
                                                                                                      end if;

                                                                                                        select value::numeric into bonus from app_config where key = 'referral_bonus';

                                                                                                          insert into referrals (inviter_id, invited_id) values (inviter, auth.uid());
                                                                                                            update captains set invited_by = inviter where id = auth.uid();
                                                                                                              insert into wallet_transactions (captain_id, amount, type, note) values
                                                                                                                  (inviter,    bonus, 'referral_bonus', 'مكافأة دعوة'),
                                                                                                                      (auth.uid(), bonus, 'referral_bonus', 'مكافأة التسجيل برمز دعوة');
                                                                                                                        return 'ok';
                                                                                                                        end $function$
;

CREATE OR REPLACE FUNCTION public.blocked_pair(p_customer uuid, p_driver uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from trip_ratings r
                 where r.customer_id = p_customer and r.driver_id = p_driver and r.blocked)
      or exists (select 1 from captain_ratings cr
                 join drivers d on d.auth_id = cr.captain_id
                 join customers c on c.phone = cr.customer_phone
                 where d.id = p_driver and c.id = p_customer and cr.blocked)
$function$
;

CREATE OR REPLACE FUNCTION public.customer_stats(p_customer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select json_build_object(
    'rating', (select round(avg(r.stars), 1) from captain_ratings r join customers c on c.phone = r.customer_phone where c.id = p_customer),
    'trips', (select count(*) from orders o join trips t on t.order_id = o.id where o.customer_id = p_customer and t.status = 'finished'))
$function$
;

CREATE OR REPLACE FUNCTION public.guard_customer_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user in ('authenticated', 'anon') and not is_admin() then
    if tg_op = 'INSERT' then new.blocked := false; new.invite_code := null;
    else new.blocked := old.blocked; new.invite_code := old.invite_code; end if;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.guard_driver_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval := 'pending';
      new.auth_id := auth.uid();
      new.id := auth.uid();
      new.license_expires := null;
      new.papers_expires := null;
      new.reject_reason := null;
    else
      new.approval := old.approval;
      new.auth_id := old.auth_id;
      new.id := old.id;
      new.license_expires := old.license_expires;
      new.papers_expires := old.papers_expires;
      new.reject_reason := old.reject_reason;
      if old.approval = 'rejected' and (
           new.id_url is distinct from old.id_url or
           new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
      end if;
    end if;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.guard_new_order()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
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
end $function$
;

CREATE OR REPLACE FUNCTION public.report_wait(p_trip uuid, p_seconds integer, p_km numeric DEFAULT NULL::numeric)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update trips set meter_km = _meter_km(meter_km, p_km, started_at)
  where id = p_trip and status = 'started'
    and driver_id in (select id from drivers where auth_id = auth.uid())
$function$
;

CREATE OR REPLACE FUNCTION public.set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer DEFAULT 0, p_km numeric DEFAULT NULL::numeric, p_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_order uuid; v_started timestamptz; v_km numeric; v_price numeric;
  v_at timestamptz := least(now(), greatest(coalesce(p_at, now()), now() - interval '6 hours'));
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  update trips set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(started_at, v_at) else started_at end,
         arrived_at = case when p_status = 'arrived' then coalesce(arrived_at, v_at) else arrived_at end
   where id = p_trip and status in ('coming','arrived','started')
     and driver_id in (select id from drivers where auth_id = auth.uid())
  returning order_id, started_at, meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status <> 'finished' then return null; end if;
  v_km := _meter_km(v_km, p_km, v_started);
  update trips set wait_seconds = 0, wait_fee = 0, meter_km = v_km where id = p_trip;
  update orders set price = final_price(coalesce(est_price, price), v_km) where id = v_order returning price into v_price;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  return v_price; -- المبلغ اللي بيدفعه الزبون للكابتن (بعد الخصم)
end $function$
;

CREATE OR REPLACE FUNCTION public.update_my_car(p_type text, p_color text, p_plate text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_driver uuid;
begin
  select id into v_driver from drivers where auth_id = auth.uid();
  if v_driver is null then raise exception 'not_driver'; end if;
  p_type := left(nullif(trim(p_type), ''), 40); p_color := left(nullif(trim(p_color), ''), 30); p_plate := left(nullif(trim(p_plate), ''), 20);
  if p_type is null or p_plate is null then raise exception 'missing_fields'; end if;
  update cars set type = p_type, color = coalesce(p_color, color), plate = p_plate where driver_id = v_driver;
  if not found then insert into cars (driver_id, type, color, plate) values (v_driver, p_type, coalesce(p_color, '-'), p_plate); end if;
  update drivers set car_type = p_type, plate = p_plate where id = v_driver;
end $function$
;

CREATE OR REPLACE FUNCTION public.update_my_location(p_lat double precision, p_lng double precision)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update drivers set cur_lat = p_lat, cur_lng = p_lng, loc_updated_at = now()
  where auth_id = auth.uid() and approval = 'approved'
$function$
;

CREATE OR REPLACE FUNCTION public.accept_order(p_order_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

drop function if exists public.arrival_ok(uuid);
drop function if exists public.arrival_fresh(uuid);

notify pgrst, 'reload schema';
