-- صفحة "التقييمات" باللوحة: تقييمات الزباين للكباتن والكباتن للزباين بمكان واحد (ملاحظات الكباتن ما كانت تبيّن بأي مكان)
-- p_by: passenger / captain / فاضي للكل. p_low: 3 نجوم وأقل. p_notes: بس اللي فيها ملاحظة. p_customer: عن زبون معيّن (من الكباتن). p_before: للصفحة الجاية
-- الرجوع: drop function public.admin_ratings(text, boolean, boolean, uuid, timestamptz);
create or replace function public.admin_ratings(p_by text default null, p_low boolean default false, p_notes boolean default false, p_customer uuid default null, p_before timestamptz default null)
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (
    select y.at, y.by, y.stars, y.note, y.blocked, y.captain, y.customer, o.pickup_name, o.dest_name
    from (
      select r.created_at at, 'passenger' by, r.stars, nullif(trim(r.note), '') note, coalesce(r.blocked, false) blocked, d.name captain, c.name customer, r.trip_id
      from trip_ratings r left join drivers d on d.id = r.driver_id left join customers c on c.id = r.customer_id
      where p_customer is null
      union all
      -- التقييمات القديمة ما فيها رقم الزبون، بس رقم موبايله
      select r.created_at, 'captain', r.stars, nullif(trim(r.note), ''), coalesce(r.blocked, false), d.name, coalesce(c.name, r.customer_phone), r.trip_id
      from captain_ratings r left join drivers d on d.auth_id = r.captain_id
      left join lateral (select k.id, k.name from customers k where k.id = r.customer_id or (r.customer_id is null and k.phone = r.customer_phone) limit 1) c on true
      where p_customer is null or c.id = p_customer
    ) y left join trips t on t.id = y.trip_id left join orders o on o.id = t.order_id
    where (p_by is null or y.by = p_by) and (not coalesce(p_low, false) or y.stars <= 3)
      and (not coalesce(p_notes, false) or y.note is not null) and (p_before is null or y.at < p_before)
    order by y.at desc limit 50) x);
end $$;
revoke all on function public.admin_ratings(text, boolean, boolean, uuid, timestamptz) from public, anon;
grant execute on function public.admin_ratings(text, boolean, boolean, uuid, timestamptz) to authenticated;
