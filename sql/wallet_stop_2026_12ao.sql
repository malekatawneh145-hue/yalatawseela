-- المحفظة مسبقة الدفع: الكابتن بيشحن رصيد، والعمولة بتنخصم منه. لما رصيده يصير = wallet_stop أو أقل ما بيوصله ولا طلب.
-- wallet_stop فاضي = ما منوقّف حدا. (بدل wallet_min اللي كان "أقصى دين")
-- لازم ينطبّق قبل sql/push_2026_12an.sql

-- 1) كل كابتن لازم يكون إله محفظة. كان full_name إجباري والتطبيق ما بيبعته، فكباتن مقبولين ضلّوا بلا محفظة:
--    لا عمولتهم كانت تنسجّل ولا كان ينفع ينشحنلهم
alter table public.captains alter column full_name set default 'كابتن';
create or replace function public._ensure_wallet(p_auth uuid)
returns void language sql security definer set search_path to 'public' as $$
  insert into captains (id, full_name, phone)
  select d.auth_id, coalesce(nullif(trim(d.name), ''), 'كابتن'), d.phone from drivers d where d.auth_id = p_auth and p_auth is not null
  on conflict (id) do nothing
$$;
create or replace function public._driver_wallet()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin if new.approval = 'approved' then perform _ensure_wallet(new.auth_id); end if; return null; end $$;
drop trigger if exists driver_wallet on public.drivers;
create trigger driver_wallet after insert or update of approval on public.drivers for each row execute function _driver_wallet();
select _ensure_wallet(auth_id) from public.drivers where approval in ('approved', 'suspended');

-- 2) القاعدة بمكان واحد
create or replace function public.wallet_ok(p_auth uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select s.v is null or coalesce((select sum(amount) from wallet_transactions where captain_id = p_auth), 0) > s.v
  from (select (select nullif(value, '')::numeric from app_config where key = 'wallet_stop') v) s
$$;
-- للكابتن: رصيده وإذا موقّف
create or replace function public.my_wallet_state()
returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object('ok', wallet_ok(auth.uid()),
    'balance', coalesce((select sum(amount) from wallet_transactions where captain_id = auth.uid()), 0),
    'stop', (select nullif(value, '')::numeric from app_config where key = 'wallet_stop'))
$$;

create or replace function public.guard_wallet_min()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if not wallet_ok((select auth_id from drivers where id = new.driver_id)) then raise exception 'wallet_low'; end if;
  return new;
end $$;

-- نفس الدالة القديمة، حتى الصفحة المنشورة هلأ تضل تشتغل. wallet_min السالب بس للعرض بالصفحة القديمة
create or replace function public.admin_set_wallet_limit(p_max_debt numeric)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_max_debt is not null and p_max_debt < 0 then raise exception 'bad_value'; end if;
  insert into app_config (key, value) values ('wallet_stop', coalesce(p_max_debt::text, '')), ('wallet_min', coalesce((-p_max_debt)::text, ''))
  on conflict (key) do update set value = excluded.value;
end $$;

create or replace function public.admin_wallet_add(p_captain uuid, p_amount numeric, p_note text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 10000000 then raise exception 'bad_amount'; end if;
  perform _ensure_wallet(p_captain);
  if not exists (select 1 from captains where id = p_captain) then raise exception 'no_captain'; end if;
  insert into wallet_transactions (captain_id, amount, type, note)
  values (p_captain, p_amount, case when p_amount > 0 then 'topup' else 'adjust' end, left(coalesce(nullif(trim(p_note), ''), case when p_amount > 0 then 'شحن رصيد' else 'تصحيح' end), 120));
end $$;

-- 3) الكابتن الموقّف: ما بيشوف طلبات، وما بينحسب "أقرب كابتن" (كان رح يأخّر الطلب عن غيره)، وما بتبيّن سيارته للزبون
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
  if not wallet_ok(auth.uid()) then return '[]'::json; end if;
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
              and d.cur_lat is not null and wallet_ok(d.auth_id)
              and km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) <= coalesce(d.max_radius_km, 10)
              and not exists (select 1 from trips t where t.driver_id = d.id and t.status in ('coming','arrived','started'))
              and not blocked_pair(o.customer_id, d.id)
              and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = d.auth_id)
            order by km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) limit 1)
          or not exists (
            select 1 from drivers d
            where d.approval = 'approved' and d.status = 'available'
              and d.loc_updated_at > now() - interval '2 minutes' and d.cur_lat is not null and wallet_ok(d.auth_id)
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
    and wallet_ok(d.auth_id)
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
      and wallet_ok(d.auth_id)
      and d.loc_updated_at > now() - interval '3 minutes'
      and km_between(p_lat, p_lng, d.cur_lat, d.cur_lng) <= 3
      and not exists (select 1 from trips t where t.driver_id = d.id
                      and t.status in ('coming', 'arrived', 'started'))
    limit 15
  ) x
$function$;
insert into public.app_config (key, value) values ('wallet_stop', '19') on conflict (key) do update set value = excluded.value;
update public.app_config set value = '-19' where key = 'wallet_min';

revoke all on function _ensure_wallet(uuid), _driver_wallet(), wallet_ok(uuid), my_wallet_state() from public, anon, authenticated;
grant execute on function my_wallet_state() to authenticated;
