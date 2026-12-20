-- رجوع عن sql/promo_admin_2026_12ac.sql (ما بيمسح بيانات؛ عمود target وجدول promo_redemptions ونوع captain_promo بيضلوا)
drop function if exists public.admin_promo_list();
drop function if exists public.admin_promo_save(text, text, integer, numeric, numeric, integer, integer, timestamptz, text);
drop function if exists public.admin_promo_toggle(text, boolean);
drop function if exists public.redeem_captain_code(text);

CREATE OR REPLACE FUNCTION public.promo_validate(p_code text, p_customer uuid)
 RETURNS promo_codes
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r promo_codes;
begin
  select * into r from promo_codes where code = upper(trim(p_code));
  if not found or not r.active or (r.expires_at is not null and r.expires_at < now()) then
    raise exception 'promo_invalid';
  end if;
  if r.max_uses is not null and (select count(*) from orders where promo_code = r.code and status <> 'cancelled') >= r.max_uses then
    raise exception 'promo_used_up';
  end if;
  if (select count(*) from orders where promo_code = r.code and customer_id = p_customer and status <> 'cancelled') >= r.per_customer then
    raise exception 'promo_already_used';
  end if;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.my_earnings()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with f as (
    select o.price, (t.updated_at at time zone 'Asia/Damascus') at
    from trips t join drivers d on d.id = t.driver_id join orders o on o.id = t.order_id
    where d.auth_id = auth.uid() and t.status = 'finished'
  ), n as (select now() at time zone 'Asia/Damascus' n)
  select json_build_object(
    'today_sum',  coalesce(sum(price) filter (where at >= date_trunc('day', n)), 0),
    'today_cnt',  count(*) filter (where at >= date_trunc('day', n)),
    'week_sum',   coalesce(sum(price) filter (where at >= date_trunc('day', n) - interval '6 days'), 0),
    'week_cnt',   count(*) filter (where at >= date_trunc('day', n) - interval '6 days'),
    'month_sum',  coalesce(sum(price) filter (where at >= date_trunc('month', n)), 0),
    'month_cnt',  count(*) filter (where at >= date_trunc('month', n)),
    'all_sum',    coalesce(sum(price), 0),
    'all_cnt',    count(*))
  from f, n
$function$;

CREATE OR REPLACE FUNCTION public.admin_wallet_add(p_captain uuid, p_amount numeric, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 10000000 then raise exception 'bad_amount'; end if;
  if not exists (select 1 from captains where id = p_captain) then raise exception 'no_captain'; end if;
  insert into wallet_transactions (captain_id, amount, type, note)
  values (p_captain, p_amount, case when p_amount > 0 then 'topup' else 'adjust' end, left(coalesce(nullif(trim(p_note), ''), case when p_amount > 0 then 'دفعة للمكتب' else 'تصحيح' end), 120));
end $function$;

CREATE OR REPLACE FUNCTION public.guard_driver_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval := 'pending';
      new.auth_id := auth.uid();
      new.id := auth.uid();
      new.license_expires := null;
      new.papers_expires := null;
      new.reject_reason := null;
      if new.id_url not like auth.uid()::text || '/%' or position('..' in new.id_url) > 0 then new.id_url := null; end if;
      if new.license_url not like auth.uid()::text || '/%' or position('..' in new.license_url) > 0 then new.license_url := null; end if;
      if new.vehicle_url not like auth.uid()::text || '/%' or position('..' in new.vehicle_url) > 0 then new.vehicle_url := null; end if;
      new.status := 'offline';
      new.cur_lat := null; new.cur_lng := null; new.loc_updated_at := null;
      new.home_lat := null; new.home_lng := null; new.home_until := null;
    else
      new.approval := old.approval;
      new.auth_id := old.auth_id;
      new.id := old.id;
      new.license_expires := old.license_expires;
      new.papers_expires := old.papers_expires;
      new.reject_reason := old.reject_reason;
      -- روابط الأوراق لازم تكون بمجلد الكابتن نفسه (ما يحط ورقة كابتن تاني)
      if new.id_url is distinct from old.id_url and new.id_url is not null and (new.id_url not like old.auth_id::text || '/%' or position('..' in new.id_url) > 0) then new.id_url := old.id_url; end if;
      if new.license_url is distinct from old.license_url and new.license_url is not null and (new.license_url not like old.auth_id::text || '/%' or position('..' in new.license_url) > 0) then new.license_url := old.license_url; end if;
      if new.vehicle_url is distinct from old.vehicle_url and new.vehicle_url is not null and (new.vehicle_url not like old.auth_id::text || '/%' or position('..' in new.vehicle_url) > 0) then new.vehicle_url := old.vehicle_url; end if;
      -- الموقع والحالة و"رايح عالبيت": بس عن طريق update_my_location / set_my_online / set_going_home
      new.status := old.status;
      new.cur_lat := old.cur_lat; new.cur_lng := old.cur_lng; new.loc_updated_at := old.loc_updated_at;
      new.home_lat := old.home_lat; new.home_lng := old.home_lng; new.home_until := old.home_until;
      if old.approval = 'rejected' and (
           new.id_url is distinct from old.id_url or
           new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
      end if;
      if old.approval = 'approved' and (
           new.plate is distinct from old.plate or new.car_type is distinct from old.car_type or
           new.name is distinct from old.name or new.first_name is distinct from old.first_name or
           new.last_name is distinct from old.last_name or new.phone is distinct from old.phone or
           new.id_url is distinct from old.id_url or new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
        new.status := 'offline';
        new.reject_reason := 'عدّلت بياناتك، ورجعت للمراجعة. الإدارة بتوافق بأقرب وقت';
      end if;
    end if;
  end if;
  return new;
end $function$;

notify pgrst, 'reload schema';
