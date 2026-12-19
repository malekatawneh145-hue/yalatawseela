-- 2026-12-19: آخر 5 وجهات مختلفة للزبون (للقائمة بشاشة "وين رايح؟" حتى لو غيّر موبايله). قراءة بس.
create or replace function public.my_recent_places()
 returns json
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select coalesce(json_agg(json_build_object('n', n, 'll', json_build_array(la, lo)) order by at desc), '[]'::json)
  from (
    select * from (
      select distinct on (o.dest_name) o.dest_name n, o.dest_lat la, o.dest_lng lo, o.created_at at
      from orders o
      where o.customer_id = my_customer_id()
        and o.dest_lat is not null and o.dest_lng is not null
        and nullif(trim(o.dest_name), '') is not null
        and o.dest_name not in ('بدون وجهة', 'البيت', 'الشغل', 'موقعي الحالي')
        and o.created_at > now() - interval '180 days'
      order by o.dest_name, o.created_at desc
    ) y order by at desc limit 5
  ) x
$function$;
revoke all on function public.my_recent_places() from public, anon;
grant execute on function public.my_recent_places() to authenticated;
