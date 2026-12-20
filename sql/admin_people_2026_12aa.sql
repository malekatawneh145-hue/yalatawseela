-- 2026-12-20: قسمي "الكباتن" و"الزبائن" بلوحة الإدارة (طلب صاحب المشروع)
-- الإيميل وتاريخ التسجيل وآخر دخول من auth.users. ما في ولا كلمة سر ولا hash بأي رد.
-- كل الدوال بس للإدارة (is_admin: إذا الأدمن مفعّل التحقق بخطوتين لازم يكون داخل فيه).
-- ما في مسح بيانات. ملف الرجوع: sql/admin_people_2026_12aa_rollback.sql

-- ============ الزبائن: نفس القائمة القديمة + الإيميل والتقييم وآخر دخول ============
create or replace function public.admin_customers(p_q text default null::text)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r json;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select c.id, c.auth_id, c.name, c.phone, c.blocked, c.created_at,
           u.email::text email, u.last_sign_in_at last_login,
           (select count(*) from orders o where o.customer_id = c.id) orders,
           (select count(*) from orders o join trips t on t.order_id = o.id
              where o.customer_id = c.id and t.status = 'finished') finished,
           (select count(*) from orders o where o.customer_id = c.id and o.status = 'cancelled') cancelled,
           (select round(avg(cr.stars), 1) from captain_ratings cr
              where cr.customer_id = c.id or (cr.customer_id is null and cr.customer_phone = c.phone)) rating
    from customers c
    left join auth.users u on u.id = c.auth_id
    where p_q is null or p_q = '' or c.name ilike '%' || p_q || '%' or c.phone ilike '%' || p_q || '%'
       or u.email ilike '%' || p_q || '%'
    order by c.created_at desc limit 300) x;
  return r;
end $function$;
revoke all on function public.admin_customers(text) from public, anon;
grant execute on function public.admin_customers(text) to authenticated;

-- ============ الكباتن: كل المعلومات بجدول واحد ============
create or replace function public.admin_captains(p_q text default null::text)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r json;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  select coalesce(json_agg(x order by x.created_at desc nulls last), '[]'::json) into r from (
    select d.id, d.auth_id, coalesce(nullif(d.name, ''), trim(coalesce(d.first_name, '') || ' ' || coalesce(d.last_name, ''))) name,
           d.phone, d.car_type, d.plate, d.approval, d.status,
           (d.status = 'available' and d.loc_updated_at > now() - interval '3 minutes') online,
           u.email::text email, u.created_at, u.last_sign_in_at last_login,
           (select count(*) from trips t where t.driver_id = d.id and t.status = 'finished') trips,
           (select round(avg(tr.stars), 1) from trip_ratings tr where tr.driver_id = d.id) rating,
           coalesce((select sum(w.amount) from wallet_transactions w where w.captain_id = d.auth_id), 0) balance,
           d.id_url, d.license_url, d.vehicle_url, d.license_expires, d.papers_expires, d.reject_reason
    from drivers d
    left join auth.users u on u.id = d.auth_id
    where p_q is null or p_q = '' or d.name ilike '%' || p_q || '%' or d.first_name ilike '%' || p_q || '%'
       or d.last_name ilike '%' || p_q || '%' or d.phone ilike '%' || p_q || '%' or d.plate ilike '%' || p_q || '%'
       or u.email ilike '%' || p_q || '%'
    limit 300) x;
  return r;
end $function$;
revoke all on function public.admin_captains(text) from public, anon;
grant execute on function public.admin_captains(text) to authenticated;

-- ============ سجل رحلات زبون ============
create or replace function public.admin_customer_trips(p_customer uuid)
 returns json
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
    select o.created_at at, coalesce(t.status, o.status) status, o.pickup_name, o.dest_name,
           o.price, o.discount, o.cancel_reason,
           coalesce(nullif(d.name, ''), trim(coalesce(d.first_name, '') || ' ' || coalesce(d.last_name, ''))) driver
    from orders o
    left join trips t on t.order_id = o.id
    left join drivers d on d.id = t.driver_id
    where o.customer_id = p_customer
    order by o.created_at desc limit 50) x);
end $function$;
revoke all on function public.admin_customer_trips(uuid) from public, anon;
grant execute on function public.admin_customer_trips(uuid) to authenticated;

notify pgrst, 'reload schema';
