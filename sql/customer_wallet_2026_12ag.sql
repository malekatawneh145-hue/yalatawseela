-- 2026-12-21: محفظة الزبون — تخزين رصيد بس (ما يُستعمل بالدفع هلأ)
-- المالك يضيف مصاري من لوحة الإدارة، والزبون يقدر يدخّل كود لإضافة رصيد.
-- ما في مسح بيانات. ملف الرجوع: sql/customer_wallet_2026_12ag_rollback.sql

-- ============ جدول حركات محفظة الزبون ============
create table if not exists public.customer_wallet_transactions (
  id bigserial primary key,
  customer_id uuid not null references public.customers(id) on delete cascade,
  amount numeric not null,
  type text not null check (type in ('topup', 'promo', 'adjust', 'use')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists cwt_customer_idx on public.customer_wallet_transactions (customer_id, created_at desc);
alter table public.customer_wallet_transactions enable row level security;

drop policy if exists "own cwt" on public.customer_wallet_transactions;
create policy "own cwt" on public.customer_wallet_transactions for select to authenticated
  using (customer_id = my_customer_id());

-- ============ رصيد الزبون ============
create or replace view public.customer_wallet_balance as
  select customer_id, coalesce(sum(amount), 0)::numeric balance
  from public.customer_wallet_transactions
  group by customer_id;

grant select on public.customer_wallet_balance to authenticated;

-- ============ RPC: الزبون يشوف رصيده + آخر 30 حركة ============
create or replace function public.my_customer_wallet()
 returns json
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select json_build_object(
    'balance', coalesce((select balance from customer_wallet_balance where customer_id = my_customer_id()), 0),
    'transactions', coalesce((select json_agg(x order by x.created_at desc) from (
      select amount, type, note, created_at
      from customer_wallet_transactions
      where customer_id = my_customer_id()
      order by created_at desc limit 30) x), '[]'::json))
$function$;
revoke all on function public.my_customer_wallet() from public, anon;
grant execute on function public.my_customer_wallet() to authenticated;

-- ============ لوحة الإدارة: إضافة مصاري للزبون (المالك فقط) ============
create or replace function public.admin_customer_wallet_add(p_customer uuid, p_amount numeric, p_note text default null)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 10000000 then raise exception 'bad_amount'; end if;
  if not exists (select 1 from customers where id = p_customer) then raise exception 'no_customer'; end if;
  insert into customer_wallet_transactions (customer_id, amount, type, note)
  values (p_customer, p_amount,
          case when p_amount > 0 then 'topup' else 'adjust' end,
          left(coalesce(nullif(trim(p_note), ''), case when p_amount > 0 then 'دفعة كاش' else 'تصحيح' end), 120));
end $function$;
revoke all on function public.admin_customer_wallet_add(uuid, numeric, text) from public, anon;
grant execute on function public.admin_customer_wallet_add(uuid, numeric, text) to authenticated;

-- ============ كود رصيد للزبون ============
-- نضيف target 'customer_balance' للأكواد (بالإضافة إلى customer و captain الموجودين)
alter table public.promo_codes drop constraint if exists promo_codes_target_check;
alter table public.promo_codes add constraint promo_codes_target_check check (target in ('customer', 'captain', 'customer_balance'));

-- promo_validate و promo_on_order لازم يرفضوا كود balance (مش كود خصم رحلة)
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

-- جدول استعمال الأكواد: نستعمل promo_redemptions الموجود مع type=customer_balance
alter table public.promo_redemptions add column if not exists kind text not null default 'captain';
alter table public.promo_redemptions drop constraint if exists promo_redemptions_kind_check;
alter table public.promo_redemptions add constraint promo_redemptions_kind_check check (kind in ('captain', 'customer_balance'));
-- promo_redemptions.captain_id هو حساب الكابتن. لحالة customer_balance، بنخزّن auth_id تبع الزبون فيه (كشرط فريد).

create or replace function public.redeem_customer_balance_code(p_code text)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r promo_codes; v_uid uuid := auth.uid(); v_cust uuid;
begin
  select id into v_cust from customers where auth_id = v_uid;
  if v_cust is null then return json_build_object('ok', false, 'reason', 'not_customer'); end if;
  -- حد 8 محاولات بالساعة (نفس حد كود الكابتن، يستعمل نفس promo_attempts)
  delete from promo_attempts where at < now() - interval '1 day';
  if (select count(*) from promo_attempts where customer_id = v_cust and at > now() - interval '1 hour') >= 8 then
    return json_build_object('ok', false, 'reason', 'promo_too_many');
  end if;
  insert into promo_attempts (customer_id) values (v_cust);
  select * into r from promo_codes where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found or not r.active or r.target <> 'customer_balance' or coalesce(r.amount, 0) <= 0
     or (r.expires_at is not null and r.expires_at < now()) then
    return json_build_object('ok', false, 'reason', 'promo_invalid');
  end if;
  if r.max_uses is not null and (select count(*) from promo_redemptions where code = r.code and kind = 'customer_balance') >= r.max_uses then
    return json_build_object('ok', false, 'reason', 'promo_used_up');
  end if;
  if (select count(*) from promo_redemptions where code = r.code and captain_id = v_uid and kind = 'customer_balance') >= r.per_customer then
    return json_build_object('ok', false, 'reason', 'promo_already_used');
  end if;
  insert into promo_redemptions (code, captain_id, amount, kind) values (r.code, v_uid, r.amount, 'customer_balance');
  insert into customer_wallet_transactions (customer_id, amount, type, note) values (v_cust, r.amount, 'promo', left('كود ' || r.code, 120));
  return json_build_object('ok', true, 'amount', r.amount);
end $function$;
revoke all on function public.redeem_customer_balance_code(text) from public, anon;
grant execute on function public.redeem_customer_balance_code(text) to authenticated;

-- ============ تحديث admin_promo_list و admin_promo_save للكود الجديد ============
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
  if p_target not in ('customer', 'captain', 'customer_balance') then raise exception 'bad_target'; end if;
  p_percent := coalesce(p_percent, 0); p_amount := coalesce(p_amount, 0);
  if p_percent < 0 or p_percent > 100 or p_amount < 0 or p_amount > 10000000 then raise exception 'bad_value'; end if;
  if p_percent = 0 and p_amount = 0 then raise exception 'bad_value'; end if;
  -- أكواد الكابتن ورصيد الزبون: مبلغ ثابت بس
  if p_target in ('captain', 'customer_balance') and (p_percent <> 0 or p_amount <= 0) then raise exception 'captain_amount_only'; end if;
  if p_max_uses is not null and p_max_uses <= 0 then p_max_uses := null; end if;
  insert into promo_codes (code, target, percent, amount, max_discount, max_uses, per_customer, expires_at, active, note)
  values (v_code, p_target, nullif(p_percent, 0), nullif(p_amount, 0), nullif(p_max_discount, 0), p_max_uses,
          greatest(coalesce(p_per_person, 1), 1), p_expires, true, left(nullif(trim(p_note), ''), 120))
  on conflict (code) do update set target = excluded.target, percent = excluded.percent, amount = excluded.amount,
    max_discount = excluded.max_discount, max_uses = excluded.max_uses, per_customer = excluded.per_customer,
    expires_at = excluded.expires_at, note = excluded.note;
  return v_code;
end $function$;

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
           case when p.target = 'captain' then (select count(*) from promo_redemptions r where r.code = p.code and r.kind = 'captain')
                when p.target = 'customer_balance' then (select count(*) from promo_redemptions r where r.code = p.code and r.kind = 'customer_balance')
                else (select count(*) from orders o where o.promo_code = p.code and o.status <> 'cancelled') end uses,
           case when p.target = 'captain' then (select coalesce(sum(r.amount), 0) from promo_redemptions r where r.code = p.code and r.kind = 'captain')
                when p.target = 'customer_balance' then (select coalesce(sum(r.amount), 0) from promo_redemptions r where r.code = p.code and r.kind = 'customer_balance')
                else (select coalesce(sum(o.discount), 0) from orders o join trips t on t.order_id = o.id
                      where o.promo_code = p.code and t.status = 'finished') end given
    from promo_codes p
    order by p.created_at desc limit 300) x);
end $function$;

-- ============ الإدارة: محفظات الزبائن (إضافة للـ admin_customers) ============
-- نضيف balance للعرض السريع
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
              where cr.customer_id = c.id or (cr.customer_id is null and cr.customer_phone = c.phone)) rating,
           coalesce((select balance from customer_wallet_balance where customer_id = c.id), 0) wallet
    from customers c
    left join auth.users u on u.id = c.auth_id
    where p_q is null or p_q = '' or c.name ilike '%' || p_q || '%' or c.phone ilike '%' || p_q || '%'
       or u.email ilike '%' || p_q || '%'
    order by c.created_at desc limit 300) x;
  return r;
end $function$;

notify pgrst, 'reload schema';
