-- لوحة الإدارة: بلاغات الطوارئ + إنهاء/إلغاء رحلة علقانة من رقم الطلب
-- ما في حذف لأي بيانات

create or replace function public.admin_sos()
returns json language plpgsql stable security definer set search_path to 'public' as $$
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
end $$;
revoke execute on function public.admin_sos() from public, anon;
grant execute on function public.admin_sos() to authenticated;

create or replace function public.admin_close_order(p_order uuid, p_finish boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_trip uuid;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  select id into v_trip from trips where order_id = p_order and status in ('coming', 'arrived', 'started') limit 1;
  if v_trip is null then raise exception 'trip_not_found'; end if;
  perform admin_close_trip(v_trip, p_finish);
end $$;
revoke execute on function public.admin_close_order(uuid, boolean) from public, anon;
grant execute on function public.admin_close_order(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
