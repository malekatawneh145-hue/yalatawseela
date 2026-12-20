-- 2026-12-20: نواقص من تقرير "خبير تطبيقات النقل" (البنود 3 لـ 6)
-- ما في مسح بيانات. بس: تريغرات سجل، دوال معدّلة/جديدة، أعمدة جديدة، سياسات ملفات للمالك.
-- ملف الرجوع: sql/expert_2026_12z_rollback.sql

-- ============ 3. سجل "مين عمل شو": حركات المحفظة والطلبات (بيسجّل بس تعديلات الإدارة) ============
do $$ declare t text; begin
  foreach t in array array['wallet_transactions', 'orders'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists audit_admin on public.%I', t);
      execute format('create trigger audit_admin after insert or update or delete on public.%I for each row execute function public.audit_admin_change()', t);
    end if;
  end loop;
end $$;

-- ============ 4. "الأقرب أولاً" مفروض من السيرفر ============
create or replace function public.first_turn_driver(p_order uuid)
returns uuid language sql stable security definer set search_path to 'public' as $$
  select d.id from drivers d, orders o
  where o.id = p_order
    and d.approval = 'approved' and d.status = 'available'
    and d.loc_updated_at > now() - interval '2 minutes'
    and d.cur_lat is not null
    and not exists (select 1 from trips t where t.driver_id = d.id and t.status in ('coming','arrived','started'))
    and not blocked_pair(o.customer_id, d.id)
    and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = d.auth_id)
  order by km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng)
  limit 1
$$;
revoke all on function public.first_turn_driver(uuid) from public, anon, authenticated;

create or replace function public.accept_order(p_order_id uuid)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_driver_id uuid; v_car_id uuid; v_trip_id uuid; v_d drivers%rowtype; v_o orders%rowtype; v_first uuid;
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
  -- أول 12 ثانية: الطلب بس لأقرب كابتن متاح (نفس فكرة قائمة الطلبات، بس مفروضة من السيرفر)
  if v_o.pickup_lat is not null and v_o.created_at > now() - interval '12 seconds' then
    v_first := first_turn_driver(p_order_id);
    if v_first is not null and v_first <> v_driver_id then raise exception 'not_your_turn'; end if;
  end if;
  update orders set status = 'accepted' where id = p_order_id and status = 'pending';
  if not found then raise exception 'order_taken'; end if;
  insert into trips (order_id, driver_id, car_id)
  values (p_order_id, v_driver_id, v_car_id) returning id into v_trip_id;
  return v_trip_id;
end $function$;

revoke execute on function public.accept_order(uuid) from public, anon;
grant execute on function public.accept_order(uuid) to authenticated;

-- ============ 5. حذف الحساب: صاحب التطبيق بيقدر يمسح ملفات الحساب (صور وأوراق) ============
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path to 'public' as $$
  -- صاحب التطبيق + لازم يكون داخل بالتحقق بخطوتين (is_admin بتفحصه)
  select public.is_admin() and exists (select 1 from public.admins where id = auth.uid() and role = 'owner')
$$;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

drop policy if exists "owner lists user files" on storage.objects;
create policy "owner lists user files" on storage.objects for select to authenticated
  using (bucket_id in ('captain-docs', 'documents', 'avatars') and public.is_owner());
drop policy if exists "owner deletes user files" on storage.objects;
create policy "owner deletes user files" on storage.objects for delete to authenticated
  using (bucket_id in ('captain-docs', 'documents', 'avatars') and public.is_owner());

create or replace function public.admin_deletion_user(p_request bigint)
returns uuid language plpgsql stable security definer set search_path to 'public' as $$
declare v_user uuid;
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  select user_id into v_user from deletion_requests where id = p_request and not coalesce(done, false);
  if v_user is null then raise exception 'not_found'; end if;
  if exists (select 1 from admins where id = v_user) then raise exception 'is_admin'; end if;
  return v_user;
end $$;
revoke execute on function public.admin_deletion_user(bigint) from public, anon;
grant execute on function public.admin_deletion_user(bigint) to authenticated;

-- ============ 6. زر طوارئ للكابتن + تنبيه فوري للإدارة ============
alter table public.sos_events add column if not exists driver_id uuid;
alter table public.sos_events add column if not exists who text not null default 'customer';
alter table public.sos_events add column if not exists seen_at timestamptz;
alter table public.sos_events drop constraint if exists sos_events_who_check;
alter table public.sos_events add constraint sos_events_who_check check (who in ('customer', 'captain'));

create or replace function public.report_sos_captain(p_lat double precision default null, p_lng double precision default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_driver uuid; v_trip uuid;
begin
  select id into v_driver from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_driver is null then raise exception 'not_driver'; end if;
  select id into v_trip from trips where driver_id = v_driver and status in ('coming', 'arrived', 'started') limit 1;
  if (select count(*) from sos_events where driver_id = v_driver and at > now() - interval '10 minutes') < 5 then
    insert into sos_events (trip_id, driver_id, who, lat, lng) values (v_trip, v_driver, 'captain', p_lat, p_lng);
  end if;
end $$;
revoke execute on function public.report_sos_captain(double precision, double precision) from public, anon;
grant execute on function public.report_sos_captain(double precision, double precision) to authenticated;

create or replace function public.admin_sos()
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
    select s.id, s.at, s.lat, s.lng, s.who, s.seen_at, c.name customer, c.phone customer_phone, t.status trip_status,
           d.name driver, d.phone driver_phone
    from sos_events s
    left join trips t on t.id = s.trip_id
    left join orders o on o.id = t.order_id
    left join customers c on c.id = coalesce(s.customer_id, o.customer_id)
    left join drivers d on d.id = coalesce(s.driver_id, t.driver_id)
    order by s.at desc limit 100) x);
end $$;
revoke execute on function public.admin_sos() from public, anon;
grant execute on function public.admin_sos() to authenticated;

create or replace function public.admin_sos_new()
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return json_build_object('n', (select count(*) from sos_events where seen_at is null and at > now() - interval '24 hours'),
                           'last', (select max(at) from sos_events where seen_at is null and at > now() - interval '24 hours'));
end $$;
revoke execute on function public.admin_sos_new() from public, anon;
grant execute on function public.admin_sos_new() to authenticated;

create or replace function public.admin_sos_seen()
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  update sos_events set seen_at = now() where seen_at is null;
end $$;
revoke execute on function public.admin_sos_seen() from public, anon;
grant execute on function public.admin_sos_seen() to authenticated;

notify pgrst, 'reload schema';
