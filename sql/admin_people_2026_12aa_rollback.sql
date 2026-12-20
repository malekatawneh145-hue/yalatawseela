-- رجوع عن sql/admin_people_2026_12aa.sql (ما بيمسح بيانات)
drop function if exists public.admin_captains(text);
drop function if exists public.admin_customer_trips(uuid);

CREATE OR REPLACE FUNCTION public.admin_customers(p_q text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r json;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select c.id, c.name, c.phone, c.blocked, c.created_at,
           (select count(*) from orders o where o.customer_id = c.id) orders,
           (select count(*) from orders o join trips t on t.order_id = o.id
              where o.customer_id = c.id and t.status = 'finished') finished,
           (select count(*) from orders o where o.customer_id = c.id and o.status = 'cancelled') cancelled
    from customers c
    where p_q is null or p_q = '' or c.name ilike '%' || p_q || '%' or c.phone ilike '%' || p_q || '%'
    order by c.created_at desc limit 200) x;
  return r;
end $function$;

notify pgrst, 'reload schema';
