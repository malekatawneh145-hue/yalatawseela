-- رجوع عن sql/expert_2026_12z.sql (ما بيمسح بيانات؛ أعمدة sos_events الجديدة بتضل)
drop trigger if exists audit_admin on public.wallet_transactions;
drop trigger if exists audit_admin on public.orders;
drop policy if exists "owner lists user files" on storage.objects;
drop policy if exists "owner deletes user files" on storage.objects;
drop function if exists public.admin_deletion_user(bigint);
drop function if exists public.report_sos_captain(double precision, double precision);
drop function if exists public.admin_sos_new();
drop function if exists public.admin_sos_seen();
alter table public.sos_events drop constraint if exists sos_events_who_check;

CREATE OR REPLACE FUNCTION public.accept_order(p_order_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public.admin_sos()
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
    select s.at, s.lat, s.lng, c.name customer, c.phone customer_phone, t.status trip_status,
           d.name driver, d.phone driver_phone
    from sos_events s
    left join customers c on c.id = s.customer_id
    left join trips t on t.id = s.trip_id
    left join drivers d on d.id = t.driver_id
    order by s.at desc limit 100) x);
end $function$
;

drop function if exists public.first_turn_driver(uuid);
drop function if exists public.is_owner();

notify pgrst, 'reload schema';
