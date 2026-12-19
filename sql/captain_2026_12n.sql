-- للكابتن: "رايح عالبيت"، تعديل السيارة، خريطة أماكن الطلبات
-- ما في حذف لأي بيانات. أعمدة جديدة بس + دوال.

-- ===== 48: رايح عالبيت =====
alter table public.drivers add column if not exists home_lat double precision;
alter table public.drivers add column if not exists home_lng double precision;
alter table public.drivers add column if not exists home_until timestamptz;

create or replace function public.set_going_home(p_on boolean, p_lat double precision default null, p_lng double precision default null)
returns timestamptz language plpgsql security definer set search_path to 'public' as $$
declare v_until timestamptz;
begin
  if p_on then
    if p_lat is null or p_lng is null then raise exception 'bad_location'; end if;
    v_until := now() + interval '2 hours';
    update drivers set home_lat = p_lat, home_lng = p_lng, home_until = v_until where auth_id = auth.uid();
  else
    update drivers set home_until = null where auth_id = auth.uid();
  end if;
  if not found then raise exception 'not_driver'; end if;
  return v_until;
end $$;
revoke execute on function public.set_going_home(boolean, double precision, double precision) from public, anon;
grant execute on function public.set_going_home(boolean, double precision, double precision) to authenticated;

create or replace function public.available_orders(p_lat double precision default null, p_lng double precision default null)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare v_driver uuid; v_lat float8; v_lng float8; v_hlat float8; v_hlng float8; r json;
begin
  select id, coalesce(p_lat, cur_lat), coalesce(p_lng, cur_lng),
         case when home_until > now() then home_lat end, case when home_until > now() then home_lng end
  into v_driver, v_lat, v_lng, v_hlat, v_hlng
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
          case when o.created_at > now() - interval '60 seconds' then 3
               when o.created_at > now() - interval '120 seconds' then 6
               else 10 end
      and not blocked_pair(o.customer_id, v_driver)
      and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = auth.uid())
      -- "رايح عالبيت": بس الطلبات اللي وجهتها بتقرّبه من بيته
      and (v_hlat is null or (o.dest_lat is not null
           and km_between(o.dest_lat, o.dest_lng, v_hlat, v_hlng) < km_between(v_lat, v_lng, v_hlat, v_hlng) - 1))
      -- أول 15 ثانية: بس لأقرب كابتن متاح
      and (o.created_at < now() - interval '15 seconds' or v_driver = (
            select d.id from drivers d
            where d.approval = 'approved' and d.status = 'available'
              and d.loc_updated_at > now() - interval '2 minutes'
              and d.cur_lat is not null
              and not exists (select 1 from trips t where t.driver_id = d.id and t.status in ('coming','arrived','started'))
              and not blocked_pair(o.customer_id, d.id)
              and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = d.auth_id)
            order by km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) limit 1)
          or not exists (
            select 1 from drivers d
            where d.approval = 'approved' and d.status = 'available'
              and d.loc_updated_at > now() - interval '2 minutes' and d.cur_lat is not null))
    order by 10
    limit 20) x;
  return r;
end $function$;

-- ===== 56: الكابتن بيعدّل معلومات سيارته =====
create or replace function public.update_my_car(p_type text, p_color text, p_plate text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_driver uuid;
begin
  select id into v_driver from drivers where auth_id = auth.uid();
  if v_driver is null then raise exception 'not_driver'; end if;
  p_type := left(nullif(trim(p_type), ''), 40); p_color := left(nullif(trim(p_color), ''), 30); p_plate := left(nullif(trim(p_plate), ''), 20);
  if p_type is null or p_plate is null then raise exception 'missing_fields'; end if;
  update cars set type = p_type, color = coalesce(p_color, color), plate = p_plate where driver_id = v_driver;
  if not found then insert into cars (driver_id, type, color, plate) values (v_driver, p_type, coalesce(p_color, '-'), p_plate); end if;
  update drivers set car_type = p_type, plate = p_plate where id = v_driver;
end $$;
revoke execute on function public.update_my_car(text, text, text) from public, anon;
grant execute on function public.update_my_car(text, text, text) to authenticated;

create or replace function public.my_car()
returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object('type', c.type, 'color', c.color, 'plate', c.plate, 'home_until', d.home_until, 'home_lat', d.home_lat, 'home_lng', d.home_lng)
  from drivers d left join cars c on c.driver_id = d.id where d.auth_id = auth.uid() limit 1
$$;
revoke execute on function public.my_car() from public, anon;
grant execute on function public.my_car() to authenticated;

-- ===== 36: خريطة أماكن الطلبات (آخر 7 أيام، مربعات تقريبية حوالي نص كيلو، بدون عناوين) =====
create or replace function public.demand_points()
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from drivers where auth_id = auth.uid() and approval = 'approved') then raise exception 'driver_not_approved'; end if;
  return (select coalesce(json_agg(json_build_object('lat', lat, 'lng', lng, 'n', n) order by n desc), '[]'::json) from (
    select round(pickup_lat::numeric * 200) / 200 lat, round(pickup_lng::numeric * 200) / 200 lng, count(*) n
    from orders where created_at > now() - interval '7 days' and pickup_lat is not null
    group by 1, 2 having count(*) >= 2 order by 3 desc limit 150) x);
end $$;
revoke execute on function public.demand_points() from public, anon;
grant execute on function public.demand_points() to authenticated;

notify pgrst, 'reload schema';
