-- رجوع عن sql/wallet_stop_2026_12ao.sql (المحافظ اللي انعملت بتضل)
CREATE OR REPLACE FUNCTION public.guard_wallet_min()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_min numeric; v_bal numeric; v_cap uuid;
begin
  select nullif(value, '')::numeric into v_min from app_config where key = 'wallet_min';
  if v_min is null then return new; end if;
  select auth_id into v_cap from drivers where id = new.driver_id;
  select coalesce(sum(amount), 0) into v_bal from wallet_transactions where captain_id = v_cap;
  if v_bal < v_min then raise exception 'wallet_low'; end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.admin_set_wallet_limit(p_max_debt numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_max_debt is not null and p_max_debt < 0 then raise exception 'bad_value'; end if;
  insert into app_config (key, value)
  values ('wallet_min', case when p_max_debt is null then '' else (-p_max_debt)::text end)
  on conflict (key) do update set value = excluded.value;
end $function$;
CREATE OR REPLACE FUNCTION public.admin_wallet_add(p_captain uuid, p_amount numeric, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 10000000 then raise exception 'bad_amount'; end if;
  if not exists (select 1 from captains where id = p_captain) then raise exception 'no_captain'; end if;
  insert into wallet_transactions (captain_id, amount, type, note)
  values (p_captain, p_amount, case when p_amount > 0 then 'topup' else 'adjust' end, left(coalesce(nullif(trim(p_note), ''), case when p_amount > 0 then 'دفعة للمكتب' else 'تصحيح' end), 120));
end $function$;
CREATE OR REPLACE FUNCTION public.available_orders(p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;
CREATE OR REPLACE FUNCTION public.first_turn_driver(p_order uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public.nearby_cars(p_lat double precision, p_lng double precision)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(json_build_object('lat', x.lat, 'lng', x.lng)), '[]'::json)
  from (
    select round(d.cur_lat::numeric, 3) lat, round(d.cur_lng::numeric, 3) lng
    from drivers d
    where d.approval = 'approved'
      and d.status = 'available'
      and d.loc_updated_at > now() - interval '3 minutes'
      and km_between(p_lat, p_lng, d.cur_lat, d.cur_lng) <= 3
      and not exists (select 1 from trips t where t.driver_id = d.id
                      and t.status in ('coming', 'arrived', 'started'))
    limit 15
  ) x
$function$;
drop trigger if exists driver_wallet on public.drivers;
drop function if exists _driver_wallet(), my_wallet_state(), wallet_ok(uuid), _ensure_wallet(uuid);
delete from public.app_config where key = 'wallet_stop';
-- القيمة اللي كانت قبل التعديل (wallet_min القديم = أقصى دين)
update public.app_config set value = '-17' where key = 'wallet_min';
