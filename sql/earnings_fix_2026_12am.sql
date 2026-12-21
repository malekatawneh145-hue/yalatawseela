-- تصليحات حسابية وأمنية لقسم الأرباح (من مراجعة المراقب)
-- 1) أجرة الوقت ما نضيفها فوق price (موجودة جوّاها عبر final_price)
-- 2) الصافي = price - commission (الخصم رجع للكابتن كـpromo_refund)
-- 3) wallet_transactions.captain_id = auth.uid() (مش drivers.id)
-- 4) ضبط الصلاحيات: revoke PUBLIC، grant authenticated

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

  -- دخل الرحلات (price جاهزة وشاملة أجرة الوقت)
  select coalesce(sum(coalesce(o.price,0)),0),
         coalesce(sum(coalesce(o.discount,0)),0),
         coalesce(sum(coalesce(t.wait_fee,0)),0),
         count(*)
    into v_sum_price, v_sum_discount, v_sum_wait, v_count_trips
    from trips t join orders o on o.id = t.order_id
   where t.driver_id = v_drv and t.status = 'finished' and t.updated_at >= v_start;

  v_cash_received := v_sum_price - v_sum_discount;

  -- محفظة: captain_id = auth.uid() (مش drivers.id)
  select coalesce(sum(case when type = 'trip_fee' then -amount else 0 end), 0),
         coalesce(sum(case when amount > 0 and type <> 'trip_fee' then amount else 0 end), 0)
    into v_sum_comm, v_wallet_added
    from wallet_transactions
   where captain_id = v_auth and created_at >= v_start;

  select coalesce(sum(amount), 0) into v_wallet_balance from wallet_transactions where captain_id = v_auth;

  -- وقت أونلاين
  select coalesce(sum(extract(epoch from (coalesce(ended_at, now()) - greatest(started_at, v_start)))), 0)::bigint
    into v_online_seconds
    from driver_sessions
   where driver_id = v_drv and coalesce(ended_at, now()) >= v_start;

  select count(*),
         count(*) filter (where state = 'accepted'),
         count(*) filter (where state = 'ignored')
    into v_shown, v_accepted, v_ignored
    from order_offers
   where driver_id = v_drv and shown_at >= v_start;

  select count(*) filter (where t.status = 'cancelled'),
         count(*) filter (where t.status = 'finished')
    into v_cancelled, v_completed
    from trips t
   where t.driver_id = v_drv and t.updated_at >= v_start;

  -- رسم بياني: الصافي = price - العمولة لكل يوم
  with days as (select generate_series(0, 6) d),
  per as (
    select d,
      to_char((v_now_damascus - make_interval(days => d))::date, 'TMDay') label,
      coalesce(sum(coalesce(o.price,0)), 0) price_sum,
      count(t.id) trips,
      coalesce((
        select -sum(w.amount) from wallet_transactions w
        where w.captain_id = v_auth and w.type = 'trip_fee'
          and (w.created_at at time zone 'Asia/Damascus')::date = (v_now_damascus - make_interval(days => d))::date
      ), 0) comm_sum
    from days
    left join trips t on t.driver_id = v_drv and t.status = 'finished'
      and (t.updated_at at time zone 'Asia/Damascus')::date = (v_now_damascus - make_interval(days => d))::date
    left join orders o on o.id = t.order_id
    group by d, label
    order by d desc
  )
  select coalesce(json_agg(json_build_object('label', label, 'net', (price_sum - comm_sum), 'trips', trips) order by d desc), '[]'::json)
    into v_chart from per;

  j := json_build_object(
    'period', p_period,
    'online_seconds', v_online_seconds,
    'orders', json_build_object(
       'shown', v_shown, 'accepted', v_accepted, 'completed', v_completed,
       'ignored', v_ignored, 'cancelled', v_cancelled),
    'income', json_build_object(
       'fare', v_sum_price,
       'discount', v_sum_discount,
       'wait', v_sum_wait,  -- للعرض كتفصيل بس
       'commission', v_sum_comm,
       'net', v_sum_price - v_sum_comm,
       'trips', v_count_trips),
    'wallet', json_build_object(
       'cash_received', v_cash_received,
       'commission_deducted', v_sum_comm,
       'credits_added', v_wallet_added,
       'balance', v_wallet_balance),
    'chart7', v_chart
  );
  return j;
end $$;

-- my_wallet_log: captain_id = auth.uid()
create or replace function public.my_wallet_log(p_limit int default 50) returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(x order by created_at desc), '[]'::json) from (
    select w.created_at, w.amount, w.type, w.note, w.order_id
    from wallet_transactions w
    where w.captain_id = auth.uid()
    order by w.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 200))
  ) x
$$;

-- ضبط الصلاحيات: revoke PUBLIC، grant authenticated
revoke all on function public.my_earnings_full(text)   from public, anon;
revoke all on function public.my_wallet_log(int)       from public, anon;
revoke all on function public.mark_offers_shown(uuid[])from public, anon;
revoke all on function public.mark_offer_ignored(uuid) from public, anon;
revoke all on function public.set_my_radius(numeric)   from public, anon;
revoke all on function public.cleanup_driver_analytics() from public, anon, authenticated;

grant execute on function public.my_earnings_full(text)   to authenticated;
grant execute on function public.my_wallet_log(int)       to authenticated;
grant execute on function public.mark_offers_shown(uuid[])to authenticated;
grant execute on function public.mark_offer_ignored(uuid) to authenticated;
grant execute on function public.set_my_radius(numeric)   to authenticated;
