-- أرباح الكابتن المحسّنة: جلسات الاتصال + تتبّع الطلبات المعروضة + دالة ملخّصة
-- كل الأرقام من دالة واحدة SECURITY DEFINER مقيّدة بـauth.uid()

-- ١) جدول جلسات الاتصال
create table if not exists public.driver_sessions (
  id         bigserial primary key,
  driver_id  uuid not null references public.drivers(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at   timestamptz
);
create index if not exists driver_sessions_drv_at on public.driver_sessions(driver_id, started_at desc);
alter table public.driver_sessions enable row level security;
drop policy if exists drv_sess_self on public.driver_sessions;
create policy drv_sess_self on public.driver_sessions for select to authenticated
  using (driver_id in (select id from public.drivers where auth_id = auth.uid()));
revoke all on public.driver_sessions from anon, authenticated;
grant select on public.driver_sessions to authenticated;

-- ٢) جدول عرض الطلبات على الكابتن
create table if not exists public.order_offers (
  id         bigserial primary key,
  order_id   uuid not null references public.orders(id) on delete cascade,
  driver_id  uuid not null references public.drivers(id) on delete cascade,
  shown_at   timestamptz not null default now(),
  state      text not null default 'shown' check (state in ('shown','accepted','ignored','expired'))
);
create unique index if not exists order_offers_uniq on public.order_offers(order_id, driver_id);
create index if not exists order_offers_drv_at on public.order_offers(driver_id, shown_at desc);
alter table public.order_offers enable row level security;
drop policy if exists order_off_self on public.order_offers;
create policy order_off_self on public.order_offers for select to authenticated
  using (driver_id in (select id from public.drivers where auth_id = auth.uid()));
revoke all on public.order_offers from anon, authenticated;
grant select on public.order_offers to authenticated;

-- ٣) تنظيف تلقائي بعد 90 يوم
create or replace function public.cleanup_driver_analytics() returns void
language sql security definer set search_path to 'public' as $$
  delete from public.driver_sessions where started_at < now() - interval '90 days';
  delete from public.order_offers    where shown_at   < now() - interval '90 days';
$$;

-- ٤) set_my_online: يسجّل جلسة
create or replace function public.set_my_online(p_online boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_drv uuid;
begin
  update drivers set status = case when p_online then 'available' else 'offline' end
   where auth_id = auth.uid() and approval = 'approved'
   returning id into v_drv;
  if v_drv is null then return; end if;
  if p_online then
    -- سكّر أي جلسة مفتوحة قبل، وافتح جلسة جديدة
    update driver_sessions set ended_at = now() where driver_id = v_drv and ended_at is null;
    insert into driver_sessions (driver_id) values (v_drv);
  else
    update driver_sessions set ended_at = now() where driver_id = v_drv and ended_at is null;
  end if;
end $$;

-- ٥) تسجيل عرض الطلب (الكابتن بيستدعيها لمّا طلب يظهر بقائمته)
create or replace function public.mark_offers_shown(p_order_ids uuid[]) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_drv uuid;
begin
  if p_order_ids is null or array_length(p_order_ids, 1) is null then return; end if;
  select id into v_drv from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_drv is null then return; end if;
  insert into order_offers (order_id, driver_id)
  select unnest(p_order_ids), v_drv
  on conflict (order_id, driver_id) do nothing;
end $$;

-- ٦) تسجيل تجاهل طلب
create or replace function public.mark_offer_ignored(p_order_id uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_drv uuid;
begin
  select id into v_drv from drivers where auth_id = auth.uid() and approval = 'approved';
  if v_drv is null then return; end if;
  update order_offers set state = 'ignored'
   where order_id = p_order_id and driver_id = v_drv and state = 'shown';
end $$;

-- ٧) accept_order: نحدّث حالة العرض بعد القبول الناجح
-- (نضيفها كـwrapper هيّن: trigger بعد insert في trips)
create or replace function public._offer_accepted_from_trip() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  update order_offers set state = 'accepted'
   where order_id = new.order_id and driver_id = new.driver_id;
  return new;
end $$;
drop trigger if exists trg_offer_accepted on public.trips;
create trigger trg_offer_accepted after insert on public.trips
  for each row execute function public._offer_accepted_from_trip();

-- ٨) دالة شاملة للأرباح والإحصائيات: اليوم / الأسبوع، توقيت دمشق
create or replace function public.my_earnings_full(p_period text default 'day') returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_drv uuid; v_auth uuid := auth.uid(); v_start timestamptz; v_now_damascus timestamptz; j json;
  v_sum_price numeric := 0; v_sum_discount numeric := 0; v_sum_wait numeric := 0; v_sum_comm numeric := 0; v_count_trips int := 0;
  v_cash_received numeric := 0; v_wallet_added numeric := 0; v_wallet_balance numeric := 0;
  v_online_seconds bigint := 0;
  v_shown int := 0; v_accepted int := 0; v_ignored int := 0; v_cancelled int := 0; v_completed int := 0;
  v_chart json;
begin
  select id into v_drv from drivers where auth_id = v_auth and approval = 'approved';
  if v_drv is null then raise exception 'driver_not_approved'; end if;

  v_now_damascus := (now() at time zone 'Asia/Damascus');
  if p_period = 'week' then
    v_start := (date_trunc('day', v_now_damascus) - interval '6 days') at time zone 'Asia/Damascus';
  else
    v_start := date_trunc('day', v_now_damascus) at time zone 'Asia/Damascus';
    p_period := 'day';
  end if;

  -- دخل الرحلات
  select coalesce(sum(coalesce(o.price,0)),0),
         coalesce(sum(coalesce(o.discount,0)),0),
         coalesce(sum(coalesce(t.wait_fee,0)),0),
         count(*)
    into v_sum_price, v_sum_discount, v_sum_wait, v_count_trips
    from trips t join orders o on o.id = t.order_id
   where t.driver_id = v_drv and t.status = 'finished' and t.updated_at >= v_start;

  v_cash_received := v_sum_price - v_sum_discount;

  -- محفظة (عمولة والإضافات)
  select
    coalesce(sum(case when amount < 0 then -amount else 0 end), 0),
    coalesce(sum(case when amount > 0 then  amount else 0 end), 0)
    into v_sum_comm, v_wallet_added
    from wallet_transactions
   where captain_id = v_drv and created_at >= v_start;

  select coalesce(sum(amount), 0) into v_wallet_balance from wallet_transactions where captain_id = v_drv;

  -- وقت أونلاين
  select coalesce(sum(extract(epoch from (coalesce(ended_at, now()) - greatest(started_at, v_start)))), 0)::bigint
    into v_online_seconds
    from driver_sessions
   where driver_id = v_drv and coalesce(ended_at, now()) >= v_start;

  -- عدّادات العروض
  select
    count(*),
    count(*) filter (where state = 'accepted'),
    count(*) filter (where state = 'ignored')
    into v_shown, v_accepted, v_ignored
    from order_offers
   where driver_id = v_drv and shown_at >= v_start;

  -- الرحلات الملغاة والمكتملة (من ناحية الكابتن)
  select count(*) filter (where t.status = 'cancelled'),
         count(*) filter (where t.status = 'finished')
    into v_cancelled, v_completed
    from trips t
   where t.driver_id = v_drv and t.updated_at >= v_start;

  -- رسم بياني لآخر 7 أيام (دائماً، مش بس للأسبوع)
  with days as (
    select generate_series(0, 6) d
  ), per as (
    select d,
           to_char((v_now_damascus - make_interval(days => d))::date, 'TMDay') label,
           coalesce(sum((coalesce(o.price,0) - coalesce(o.discount,0)) + coalesce(t.wait_fee,0)), 0) net,
           count(t.id) trips
      from days
      left join trips t
             on t.driver_id = v_drv and t.status = 'finished'
            and (t.updated_at at time zone 'Asia/Damascus')::date = (v_now_damascus - make_interval(days => d))::date
      left join orders o on o.id = t.order_id
     group by d, label
     order by d desc
  )
  select coalesce(json_agg(json_build_object('label', label, 'net', net, 'trips', trips) order by d desc), '[]'::json)
    into v_chart from per;

  j := json_build_object(
    'period', p_period,
    'online_seconds', v_online_seconds,
    'orders', json_build_object(
       'shown', v_shown, 'accepted', v_accepted, 'completed', v_completed,
       'ignored', v_ignored, 'cancelled', v_cancelled),
    'income', json_build_object(
       'fare', v_sum_price, 'discount', v_sum_discount, 'wait', v_sum_wait,
       'commission', v_sum_comm, 'net', v_sum_price - v_sum_discount + v_sum_wait - v_sum_comm,
       'trips', v_count_trips),
    'wallet', json_build_object(
       'cash_received', v_cash_received, 'commission_deducted', v_sum_comm,
       'credits_added', v_wallet_added, 'balance', v_wallet_balance),
    'chart7', v_chart
  );
  return j;
end $$;
revoke all on function public.my_earnings_full(text) from anon;
grant execute on function public.my_earnings_full(text) to authenticated;

-- ٩) سجل المحفظة بالتفصيل
create or replace function public.my_wallet_log(p_limit int default 50) returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(x order by created_at desc), '[]'::json) from (
    select w.created_at, w.amount, w.type, w.note, w.order_id
    from wallet_transactions w
    join drivers d on d.id = w.captain_id
    where d.auth_id = auth.uid()
    order by w.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 200))
  ) x
$$;
revoke all on function public.my_wallet_log(int) from anon;
grant execute on function public.my_wallet_log(int) to authenticated;

-- ١٠) تنظيف أسبوعي لجدولي التحليلات
select cron.schedule('cleanup-driver-analytics', '15 4 * * 0', $$select public.cleanup_driver_analytics()$$)
where not exists (select 1 from cron.job where jobname = 'cleanup-driver-analytics');
