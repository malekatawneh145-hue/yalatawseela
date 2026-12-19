-- 2026-12-20: لوحة الإدارة بتشوف آخر 30 تقييم لكل كابتن مع التعليقات. للإدارة بس، قراءة بس.
create or replace function public.admin_driver_ratings(p_driver uuid)
 returns json
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
    select r.stars, r.note, r.blocked, r.created_at at, split_part(coalesce(c.name, ''), ' ', 1) customer
    from trip_ratings r left join customers c on c.id = r.customer_id
    where r.driver_id = p_driver
    order by r.created_at desc limit 30) x);
end $function$;
revoke all on function public.admin_driver_ratings(uuid) from public, anon;
grant execute on function public.admin_driver_ratings(uuid) to authenticated;
