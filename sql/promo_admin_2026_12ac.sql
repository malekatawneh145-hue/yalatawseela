-- 2026-12-20: أكواد الخصم من لوحة الإدارة (للزبون وللكابتن)، أرباح الكابتن الصافية، وصلاحيات المالك
-- ما في مسح بيانات. ملف الرجوع: sql/promo_admin_2026_12ac_rollback.sql

-- ============ أكواد الخصم: للزبون أو للكابتن ============
alter table public.promo_codes add column if not exists target text not null default 'customer';
alter table public.promo_codes drop constraint if exists promo_codes_target_check;
alter table public.promo_codes add constraint promo_codes_target_check check (target in ('customer', 'captain'));

-- استعمالات أكواد الكابتن (الزبون: الاستعمال محسوب من الطلبات متل قبل)
create table if not exists public.promo_redemptions (
  id bigserial primary key,
  code text not null,
  captain_id uuid not null,
  amount numeric not null,
  at timestamptz not null default now()
);
create index if not exists promo_redemptions_code_idx on public.promo_redemptions (code, captain_id);
alter table public.promo_redemptions enable row level security; -- ما في سياسات: ما حدا بيقراها إلا عن طريق الدوال

-- حركة محفظة جديدة: رصيد من كود خصم للكابتن
alter table public.wallet_transactions drop constraint if exists wallet_transactions_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_type_check
  check (type in ('topup', 'trip_fee', 'referral_bonus', 'promo_refund', 'adjust', 'captain_promo'));

-- كود الكابتن ما بينفع للزبون
create or replace function public.promo_validate(p_code text, p_customer uuid)
 returns promo_codes
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare r promo_codes;
begin
  select * into r from promo_codes where code = upper(trim(p_code));
  if not found or not r.active or r.target <> 'customer' or (r.expires_at is not null and r.expires_at < now()) then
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

-- قائمة الأكواد للإدارة بس (مع كم مرة انستعمل وكم خصم انعطى)
create or replace function public.admin_promo_list()
 returns json
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.created_at desc), '[]'::json) from (
    select p.code, p.target, p.percent, p.amount, p.max_discount, p.max_uses, p.per_customer, p.expires_at, p.active, p.note, p.created_at,
           case when p.target = 'captain' then (select count(*) from promo_redemptions r where r.code = p.code)
                else (select count(*) from orders o where o.promo_code = p.code and o.status <> 'cancelled') end uses,
           case when p.target = 'captain' then (select coalesce(sum(r.amount), 0) from promo_redemptions r where r.code = p.code)
                else (select coalesce(sum(o.discount), 0) from orders o join trips t on t.order_id = o.id
                      where o.promo_code = p.code and t.status = 'finished') end given
    from promo_codes p
    order by p.created_at desc limit 300) x);
end $function$;

-- إنشاء أو تعديل كود: صاحب التطبيق بس
create or replace function public.admin_promo_save(p_code text, p_target text, p_percent integer, p_amount numeric,
  p_max_discount numeric default null, p_max_uses integer default null, p_per_person integer default 1,
  p_expires timestamptz default null, p_note text default null)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_code text := upper(trim(coalesce(p_code, '')));
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  if v_code !~ '^[A-Z0-9_-]{3,30}$' then raise exception 'bad_code'; end if;
  if p_target not in ('customer', 'captain') then raise exception 'bad_target'; end if;
  p_percent := coalesce(p_percent, 0); p_amount := coalesce(p_amount, 0);
  if p_percent < 0 or p_percent > 100 or p_amount < 0 or p_amount > 10000000 then raise exception 'bad_value'; end if;
  if p_percent = 0 and p_amount = 0 then raise exception 'bad_value'; end if;
  -- كود الكابتن: مبلغ ثابت بس (بينضاف رصيد بمحفظته)
  if p_target = 'captain' and (p_percent <> 0 or p_amount <= 0) then raise exception 'captain_amount_only'; end if;
  if p_max_uses is not null and p_max_uses <= 0 then p_max_uses := null; end if;
  insert into promo_codes (code, target, percent, amount, max_discount, max_uses, per_customer, expires_at, active, note)
  values (v_code, p_target, nullif(p_percent, 0), nullif(p_amount, 0), nullif(p_max_discount, 0), p_max_uses,
          greatest(coalesce(p_per_person, 1), 1), p_expires, true, left(nullif(trim(p_note), ''), 120))
  on conflict (code) do update set target = excluded.target, percent = excluded.percent, amount = excluded.amount,
    max_discount = excluded.max_discount, max_uses = excluded.max_uses, per_customer = excluded.per_customer,
    expires_at = excluded.expires_at, note = excluded.note;
  return v_code;
end $function$;

create or replace function public.admin_promo_toggle(p_code text, p_active boolean)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  update promo_codes set active = coalesce(p_active, false) where code = upper(trim(p_code));
  if not found then raise exception 'not_found'; end if;
end $function$;

-- الكابتن بيدخّل كود: المبلغ بينضاف رصيد بمحفظته
create or replace function public.redeem_captain_code(p_code text)
 returns numeric
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r promo_codes; v_uid uuid := auth.uid();
begin
  if not exists (select 1 from drivers where auth_id = v_uid and approval = 'approved') then raise exception 'not_captain'; end if;
  if not exists (select 1 from captains where id = v_uid) then raise exception 'not_captain'; end if;
  -- ما حدا بيجرّب أكواد كتير (8 بالساعة)
  delete from promo_attempts where at < now() - interval '1 day';
  if (select count(*) from promo_attempts where customer_id = v_uid and at > now() - interval '1 hour') >= 8 then raise exception 'promo_too_many'; end if;
  insert into promo_attempts (customer_id) values (v_uid);
  select * into r from promo_codes where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found or not r.active or r.target <> 'captain' or coalesce(r.amount, 0) <= 0
     or (r.expires_at is not null and r.expires_at < now()) then raise exception 'promo_invalid'; end if;
  if r.max_uses is not null and (select count(*) from promo_redemptions where code = r.code) >= r.max_uses then raise exception 'promo_used_up'; end if;
  if (select count(*) from promo_redemptions where code = r.code and captain_id = v_uid) >= r.per_customer then raise exception 'promo_already_used'; end if;
  insert into promo_redemptions (code, captain_id, amount) values (r.code, v_uid, r.amount);
  insert into wallet_transactions (captain_id, amount, type, note) values (v_uid, r.amount, 'captain_promo', left('كود ' || r.code, 120));
  return r.amount;
end $function$;

revoke all on function public.admin_promo_list() from public, anon;
revoke all on function public.admin_promo_save(text, text, integer, numeric, numeric, integer, integer, timestamptz, text) from public, anon;
revoke all on function public.admin_promo_toggle(text, boolean) from public, anon;
revoke all on function public.redeem_captain_code(text) from public, anon;
grant execute on function public.admin_promo_list() to authenticated;
grant execute on function public.admin_promo_save(text, text, integer, numeric, numeric, integer, integer, timestamptz, text) to authenticated;
grant execute on function public.admin_promo_toggle(text, boolean) to authenticated;
grant execute on function public.redeem_captain_code(text) to authenticated;

-- ============ أرباح الكابتن الصافية: الأجرة ناقص العمولة ============
-- (الزبون بيدفع الأجرة ناقص الخصم كاش، والخصم بيرجع للكابتن بمحفظته، والعمولة بتنقص من المحفظة)
create or replace function public.my_earnings()
 returns json
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with f as (
    select o.price + coalesce((select sum(w.amount) from wallet_transactions w where w.order_id = o.id and w.type = 'trip_fee'), 0) price,
           (t.updated_at at time zone 'Asia/Damascus') at
    from trips t join drivers d on d.id = t.driver_id join orders o on o.id = t.order_id
    where d.auth_id = auth.uid() and t.status = 'finished' and o.price is not null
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

-- ============ أشياء المصاري والكباتن: لصاحب التطبيق بس (مش حساب الدعم) ============
create or replace function public.admin_wallet_add(p_captain uuid, p_amount numeric, p_note text default null::text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not is_owner() then raise exception 'owner_only'; end if;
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
  -- حساب الدعم (أدمن مش مالك) ما بيقبل ولا بيوقف ولا بيرفض كباتن: بس صاحب التطبيق
  if tg_op = 'UPDATE' and current_user in ('authenticated', 'anon') and public.is_admin() and not public.is_owner()
     and (new.approval is distinct from old.approval or new.reject_reason is distinct from old.reject_reason) then
    raise exception 'owner_only';
  end if;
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
