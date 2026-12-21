-- نطاق الاستقبال للكابتن: حد أقصى 10 كم، حد أدنى 1 كم
-- الكابتن يقدر يصغّر الدائرة بس، ما يكبّرها فوق المسموح

-- ١) العمود
alter table public.drivers add column if not exists max_radius_km numeric;
update public.drivers set max_radius_km = 10 where max_radius_km is null;
alter table public.drivers alter column max_radius_km set not null;
alter table public.drivers alter column max_radius_km set default 10;
alter table public.drivers drop constraint if exists drivers_max_radius_km_chk;
alter table public.drivers add constraint drivers_max_radius_km_chk check (max_radius_km >= 1 and max_radius_km <= 10);

-- ٢) guard_driver_row: ما يسمح للكابتن يعدّل العمود مباشرة (بس عبر set_my_radius)
create or replace function public.guard_driver_row() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' and current_user in ('authenticated', 'anon') and public.is_admin() and not public.is_owner()
     and (new.approval is distinct from old.approval or new.reject_reason is distinct from old.reject_reason) then
    raise exception 'owner_only';
  end if;
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval := 'pending';
      new.auth_id := auth.uid();
      new.id := auth.uid();
      new.license_expires := null;
      new.papers_expires := null;
      new.reject_reason := null;
      if new.id_url not like auth.uid()::text || '/%' or position('..' in new.id_url) > 0 then new.id_url := null; end if;
      if new.license_url not like auth.uid()::text || '/%' or position('..' in new.license_url) > 0 then new.license_url := null; end if;
      if new.vehicle_url not like auth.uid()::text || '/%' or position('..' in new.vehicle_url) > 0 then new.vehicle_url := null; end if;
      new.status := 'offline';
      new.cur_lat := null; new.cur_lng := null; new.loc_updated_at := null;
      new.home_lat := null; new.home_lng := null; new.home_until := null;
      new.max_radius_km := 10;
    else
      new.approval := old.approval;
      new.auth_id := old.auth_id;
      new.id := old.id;
      new.license_expires := old.license_expires;
      new.papers_expires := old.papers_expires;
      new.reject_reason := old.reject_reason;
      if new.id_url is distinct from old.id_url and new.id_url is not null and (new.id_url not like old.auth_id::text || '/%' or position('..' in new.id_url) > 0) then new.id_url := old.id_url; end if;
      if new.license_url is distinct from old.license_url and new.license_url is not null and (new.license_url not like old.auth_id::text || '/%' or position('..' in new.license_url) > 0) then new.license_url := old.license_url; end if;
      if new.vehicle_url is distinct from old.vehicle_url and new.vehicle_url is not null and (new.vehicle_url not like old.auth_id::text || '/%' or position('..' in new.vehicle_url) > 0) then new.vehicle_url := old.vehicle_url; end if;
      new.status := old.status;
      new.cur_lat := old.cur_lat; new.cur_lng := old.cur_lng; new.loc_updated_at := old.loc_updated_at;
      new.home_lat := old.home_lat; new.home_lng := old.home_lng; new.home_until := old.home_until;
      new.max_radius_km := old.max_radius_km;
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
end $$;

-- ٣) set_my_radius: الكابتن بيحدّد نطاقه
create or replace function public.set_my_radius(p_km numeric) returns numeric
language plpgsql security definer set search_path to 'public' as $$
declare v_km numeric;
begin
  v_km := round(coalesce(p_km, 10));
  if v_km < 1 then v_km := 1; end if;
  if v_km > 10 then v_km := 10; end if;
  update public.drivers set max_radius_km = v_km where auth_id = auth.uid() and approval = 'approved';
  if not found then raise exception 'driver_not_approved'; end if;
  return v_km;
end $$;
revoke all on function public.set_my_radius(numeric) from anon;
grant execute on function public.set_my_radius(numeric) to authenticated;

-- ٤) available_orders: يستعمل least(max_radius_km, حد العمر)
create or replace function public.available_orders(p_lat double precision default null, p_lng double precision default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_driver uuid; v_lat float8; v_lng float8; v_hlat float8; v_hlng float8; v_rad numeric; r json;
begin
  select id, coalesce(p_lat, cur_lat), coalesce(p_lng, cur_lng),
         case when home_until > now() then home_lat end, case when home_until > now() then home_lng end,
         coalesce(max_radius_km, 10)
  into v_driver, v_lat, v_lng, v_hlat, v_hlng, v_rad
  from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_driver is null then raise exception 'driver_not_approved'; end if;
  if v_lat is null or v_lng is null then return '[]'::json; end if;
  select coalesce(json_agg(x order by x.km), '[]'::json) into r from (
    select o.id, o.pickup_name, o.pickup_lat, o.pickup_lng, o.dest_name, o.dest_lat, o.dest_lng,
           o.price, o.created_at, round(km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng)::numeric, 2) km,
           o.note, o.passengers, o.bags, (o.rider_name is not null) for_other,
           customer_stats(o.customer_id) cust
    from orders o
    where o.status = 'pending'
      and o.created_at > now() - interval '3 minutes'
      and o.pickup_lat is not null and o.pickup_lng is not null
      and km_between(v_lat, v_lng, o.pickup_lat, o.pickup_lng) <=
          least(v_rad,
                case when o.created_at > now() - interval '60 seconds' then 3
                     when o.created_at > now() - interval '120 seconds' then 6
                     else 10 end)
      and not blocked_pair(o.customer_id, v_driver)
      and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = auth.uid())
      and (v_hlat is null or (o.dest_lat is not null
           and km_between(o.dest_lat, o.dest_lng, v_hlat, v_hlng) < km_between(v_lat, v_lng, v_hlat, v_hlng) - 1))
      and (o.created_at < now() - interval '15 seconds' or v_driver = (
            select d.id from drivers d
            where d.approval = 'approved' and d.status = 'available'
              and d.loc_updated_at > now() - interval '2 minutes'
              and d.cur_lat is not null
              and km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) <= coalesce(d.max_radius_km, 10)
              and not exists (select 1 from trips t where t.driver_id = d.id and t.status in ('coming','arrived','started'))
              and not blocked_pair(o.customer_id, d.id)
              and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = d.auth_id)
            order by km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) limit 1)
          or not exists (
            select 1 from drivers d
            where d.approval = 'approved' and d.status = 'available'
              and d.loc_updated_at > now() - interval '2 minutes' and d.cur_lat is not null
              and km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) <= coalesce(d.max_radius_km, 10)))
    order by 10
    limit 20) x;
  return r;
end $$;

-- ٥) accept_order: يحترم النطاق كمان
create or replace function public.accept_order(p_order_id uuid) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v_driver_id uuid; v_car_id uuid; v_trip_id uuid; v_d drivers%rowtype; v_o orders%rowtype; v_first uuid; v_dist numeric;
begin
  select * into v_d from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_d.id is null then raise exception 'driver_not_approved'; end if;
  v_driver_id := v_d.id;
  if exists (select 1 from trips where driver_id = v_driver_id
             and status in ('coming', 'arrived', 'started')) then
    raise exception 'driver_busy';
  end if;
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
  if v_d.status is distinct from 'available' then raise exception 'driver_offline'; end if;
  if v_d.cur_lat is null or v_d.loc_updated_at is null or v_d.loc_updated_at < now() - interval '2 minutes' then
    raise exception 'location_stale';
  end if;
  if v_o.pickup_lat is not null then
    v_dist := km_between(v_d.cur_lat, v_d.cur_lng, v_o.pickup_lat, v_o.pickup_lng);
    if v_dist > least(coalesce(v_d.max_radius_km, 10),
                      case when v_o.created_at > now() - interval '60 seconds' then 3
                           when v_o.created_at > now() - interval '120 seconds' then 6
                           else 10 end) + 1 then
      raise exception 'too_far';
    end if;
  end if;
  if v_o.pickup_lat is not null and v_o.created_at > now() - interval '12 seconds' then
    v_first := first_turn_driver(p_order_id);
    if v_first is not null and v_first <> v_driver_id then raise exception 'not_your_turn'; end if;
  end if;
  update orders set status = 'accepted' where id = p_order_id and status = 'pending';
  if not found then raise exception 'order_taken'; end if;
  insert into trips (order_id, driver_id, car_id)
  values (p_order_id, v_driver_id, v_car_id) returning id into v_trip_id;
  return v_trip_id;
end $$;

-- ٦) first_turn_driver: يتجاهل الكابتن الي الطلب برا دائرته (ما نضيّع 12 ثانية)
create or replace function public.first_turn_driver(p_order uuid) returns uuid
language sql stable security definer set search_path to 'public' as $$
  select d.id from drivers d, orders o
  where o.id = p_order
    and d.approval = 'approved' and d.status = 'available'
    and d.loc_updated_at > now() - interval '2 minutes'
    and d.cur_lat is not null
    and km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) <= coalesce(d.max_radius_km, 10)
    and not exists (select 1 from trips t where t.driver_id = d.id and t.status in ('coming','arrived','started'))
    and not blocked_pair(o.customer_id, d.id)
    and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = d.auth_id)
  order by km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng)
  limit 1
$$;

-- ٧) my_car: ترجّع النطاق للواجهة
create or replace function public.my_car() returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('type', c.type, 'color', c.color, 'plate', c.plate, 'home_until', d.home_until,
         'home_lat', d.home_lat, 'home_lng', d.home_lng,
         'license_expires', d.license_expires, 'papers_expires', d.papers_expires,
         'max_radius_km', coalesce(d.max_radius_km, 10))
  from drivers d left join cars c on c.driver_id = d.id where d.auth_id = auth.uid() limit 1
$$;
