-- 17: محفظة الكابتن والعمولة + 26: "ادعُ أصحابك" للزبائن (كود خصم للطرفين)
-- ما في حذف لأي بيانات. أعمدة وجداول ودوال وتريغرات جديدة.

-- ===== 17: العمولة بتنسجل لحالها بمحفظة الكابتن لما تخلص الرحلة =====
alter table public.wallet_transactions add column if not exists order_id uuid;
create unique index if not exists wallet_tx_order_type on public.wallet_transactions (order_id, type) where order_id is not null;

-- عمولة التطبيق (سالب) + فرق كود الخصم اللي بيرجعله للكابتن (موجب). بتنحسب كل ما تغيّر السعر النهائي.
create or replace function public.settle_order_wallet()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_cap uuid; v_pct numeric; v_fee numeric; v_disc numeric;
begin
  select d.auth_id into v_cap from trips t join drivers d on d.id = t.driver_id
  where t.order_id = new.id and t.status = 'finished' limit 1;
  if v_cap is null or new.price is null then return null; end if;
  select coalesce(nullif(value, '')::numeric, 0) into v_pct from app_config where key = 'commission_percent';
  v_fee := round(new.price * coalesce(v_pct, 0) / 100);
  v_disc := round(coalesce(new.discount, 0));
  if not exists (select 1 from captains where id = v_cap) then return null; end if;
  if v_fee > 0 then
    insert into wallet_transactions (captain_id, amount, type, note, order_id)
    values (v_cap, -v_fee, 'trip_fee', 'عمولة رحلة (' || v_pct || '%)', new.id)
    on conflict (order_id, type) where order_id is not null do update set amount = excluded.amount, note = excluded.note;
  end if;
  if v_disc > 0 then
    insert into wallet_transactions (captain_id, amount, type, note, order_id)
    values (v_cap, v_disc, 'promo_refund', 'فرق كود خصم الزبون', new.id)
    on conflict (order_id, type) where order_id is not null do update set amount = excluded.amount;
  end if;
  return null;
end $$;
revoke execute on function public.settle_order_wallet() from public, anon, authenticated;
drop trigger if exists settle_order_wallet on public.orders;
create trigger settle_order_wallet after update of price, discount on public.orders
  for each row execute function public.settle_order_wallet();

-- الإدارة: أرصدة الكباتن + تسجيل دفعة (الكابتن دفع العمولة كاش للمكتب، أو تصحيح)
create or replace function public.admin_wallets()
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.balance), '[]'::json) from (
    select d.auth_id captain_id, coalesce(d.first_name, d.name) name, d.phone,
           coalesce((select sum(amount) from wallet_transactions w where w.captain_id = d.auth_id), 0) balance,
           (select max(created_at) from wallet_transactions w where w.captain_id = d.auth_id and w.type = 'topup') last_topup
    from drivers d where d.approval in ('approved', 'suspended')) x);
end $$;
revoke execute on function public.admin_wallets() from public, anon;
grant execute on function public.admin_wallets() to authenticated;

create or replace function public.admin_wallet_add(p_captain uuid, p_amount numeric, p_note text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 10000000 then raise exception 'bad_amount'; end if;
  if not exists (select 1 from captains where id = p_captain) then raise exception 'no_captain'; end if;
  insert into wallet_transactions (captain_id, amount, type, note)
  values (p_captain, p_amount, case when p_amount > 0 then 'topup' else 'adjust' end, left(coalesce(nullif(trim(p_note), ''), case when p_amount > 0 then 'دفعة للمكتب' else 'تصحيح' end), 120));
end $$;
revoke execute on function public.admin_wallet_add(uuid, numeric, text) from public, anon;
grant execute on function public.admin_wallet_add(uuid, numeric, text) to authenticated;

-- حد أدنى للرصيد (اختياري): إذا الإدارة حطت wallet_min بالإعدادات، الكابتن اللي رصيده أقل ما بيقبل طلبات جديدة
create or replace function public.guard_wallet_min()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_min numeric; v_bal numeric; v_cap uuid;
begin
  select nullif(value, '')::numeric into v_min from app_config where key = 'wallet_min';
  if v_min is null then return new; end if;
  select auth_id into v_cap from drivers where id = new.driver_id;
  select coalesce(sum(amount), 0) into v_bal from wallet_transactions where captain_id = v_cap;
  if v_bal < v_min then raise exception 'wallet_low'; end if;
  return new;
end $$;
revoke execute on function public.guard_wallet_min() from public, anon, authenticated;
drop trigger if exists guard_wallet_min on public.trips;
create trigger guard_wallet_min before insert on public.trips for each row execute function public.guard_wallet_min();

-- ===== 26: ادعُ أصحابك (للزبائن) =====
alter table public.customers add column if not exists invite_code text;
create unique index if not exists customers_invite_code on public.customers (invite_code) where invite_code is not null;

create table if not exists public.customer_referrals (
  id bigserial primary key,
  inviter_id uuid not null,
  invited_id uuid not null unique,
  welcome_code text,
  reward_code text,
  at timestamptz not null default now(),
  rewarded_at timestamptz
);
alter table public.customer_referrals enable row level security;  -- بس عن طريق الدوال

insert into app_config (key, value) values ('ref_percent', '20'), ('ref_max', '300')
  on conflict (key) do nothing;

create or replace function public._new_promo(p_note text)
returns text language plpgsql security definer set search_path to 'public' as $$
declare v_code text; v_pct int; v_max numeric;
begin
  select coalesce(nullif(value, '')::int, 20) into v_pct from app_config where key = 'ref_percent';
  select coalesce(nullif(value, '')::numeric, 300) into v_max from app_config where key = 'ref_max';
  loop
    v_code := 'YL' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 7));
    exit when not exists (select 1 from promo_codes where code = v_code);
  end loop;
  insert into promo_codes (code, percent, max_discount, max_uses, per_customer, expires_at, active, note)
  values (v_code, coalesce(v_pct, 20), v_max, 1, 1, now() + interval '60 days', true, p_note);
  return v_code;
end $$;
revoke execute on function public._new_promo(text) from public, anon, authenticated;

create or replace function public.my_invite()
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_cust uuid := my_customer_id(); v_code text;
begin
  if v_cust is null then raise exception 'no_customer'; end if;
  select invite_code into v_code from customers where id = v_cust;
  if v_code is null then
    loop
      v_code := upper(substr(md5(random()::text || v_cust::text), 1, 6));
      exit when not exists (select 1 from customers where invite_code = v_code);
    end loop;
    update customers set invite_code = v_code where id = v_cust;
  end if;
  return json_build_object('code', v_code,
    'percent', (select value from app_config where key = 'ref_percent'),
    'friends', (select count(*) from customer_referrals where inviter_id = v_cust),
    'rewards', (select coalesce(json_agg(json_build_object('code', r.reward_code, 'used', exists (select 1 from orders o where o.promo_code = r.reward_code and o.status <> 'cancelled'))), '[]'::json)
                from customer_referrals r where r.inviter_id = v_cust and r.reward_code is not null),
    'welcome', (select welcome_code from customer_referrals where invited_id = v_cust));
end $$;
revoke execute on function public.my_invite() from public, anon;
grant execute on function public.my_invite() to authenticated;

-- الصاحب الجديد بيدخل الكود: بياخد كود خصم لأول رحلة، واللي دعاه بياخد كود بعد ما يخلّص صاحبه أول رحلة
create or replace function public.use_invite(p_code text)
returns text language plpgsql security definer set search_path to 'public' as $$
declare v_cust uuid := my_customer_id(); v_inviter uuid; v_welcome text; v_phone text;
begin
  if v_cust is null then raise exception 'no_customer'; end if;
  select id into v_inviter from customers where invite_code = upper(trim(p_code));
  if v_inviter is null then raise exception 'invite_invalid'; end if;
  if v_inviter = v_cust then raise exception 'invite_own'; end if;
  if exists (select 1 from customer_referrals where invited_id = v_cust) then raise exception 'invite_used'; end if;
  -- بس للحسابات الجديدة: ما عمل رحلة قبل، ورقمه مش مستعمل بحساب ثاني (منع الحسابات الوهمية)
  if exists (select 1 from orders o join trips t on t.order_id = o.id where o.customer_id = v_cust and t.status = 'finished') then raise exception 'invite_not_new'; end if;
  select phone into v_phone from customers where id = v_cust;
  if v_phone is null or exists (select 1 from customers where phone = v_phone and id <> v_cust)
     or v_phone = (select phone from customers where id = v_inviter) then raise exception 'invite_not_new'; end if;
  if (select count(*) from customer_referrals where inviter_id = v_inviter and at > now() - interval '1 day') >= 10 then raise exception 'invite_limit'; end if;
  v_welcome := _new_promo('ترحيب بدعوة');
  insert into customer_referrals (inviter_id, invited_id, welcome_code) values (v_inviter, v_cust, v_welcome);
  return v_welcome;
end $$;
revoke execute on function public.use_invite(text) from public, anon;
grant execute on function public.use_invite(text) to authenticated;

-- أول رحلة منتهية للصاحب: منعطي اللي دعاه كود خصم
create or replace function public.reward_inviter()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_cust uuid; r customer_referrals;
begin
  if new.status <> 'finished' or old.status = 'finished' then return null; end if;
  select customer_id into v_cust from orders where id = new.order_id;
  select * into r from customer_referrals where invited_id = v_cust and reward_code is null;
  if not found then return null; end if;
  update customer_referrals set reward_code = _new_promo('مكافأة دعوة'), rewarded_at = now() where id = r.id;
  return null;
end $$;
revoke execute on function public.reward_inviter() from public, anon, authenticated;
drop trigger if exists reward_inviter on public.trips;
create trigger reward_inviter after update of status on public.trips for each row execute function public.reward_inviter();

notify pgrst, 'reload schema';
