-- رجوع عن sql/wait_fare_2026_12aj.sql
-- (الأعمدة wait_free_minutes و wait_per_minute بـ fare_settings كانت موجودة من قبل، فما نحذفها)
drop function if exists public.fare_full(numeric, numeric);
drop function if exists public.wait_fee_amount(numeric);

create or replace function public.final_price(p_est numeric, p_km numeric)
 returns numeric language sql stable set search_path to 'public'
as $$
  select case
    when p_est is null then fare_for_km(coalesce(p_km, 0))
    when p_km is null or p_km <= 0 or fare_for_km(p_km) < p_est * 0.5 then p_est
    else least(fare_for_km(p_km), round(p_est * 1.2))
  end
$$;

-- set_trip_status و customer_close_stale_trip: الأفضل من ملفاتها القديمة (security_2026_12y.sql و hardening_2026_12ae.sql)
notify pgrst, 'reload schema';
