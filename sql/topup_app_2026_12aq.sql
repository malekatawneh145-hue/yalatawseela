-- تطبيق "شحن بطاقات" لصاحب التطبيق — شحن محافظ الكباتن
-- 1) جدول سجل العمليات بـidempotency key
-- 2) جدول أكواد الشحن
-- 3) جدول audit
-- 4) RPCs: charge_captain, issue_topup_code, cancel_topup_code, redeem_topup_code,
--          topup_search_captain, topup_history

-- ============ جداول ============

create table if not exists public.charge_operations (
  id           bigserial primary key,
  operation_id uuid unique not null,       -- idempotency key من العميل (UUID)
  captain_id   uuid references public.drivers(id) on delete set null,
  amount       numeric not null check (amount > 0 and amount <= 10000000),
  kind         text not null check (kind in ('direct','code_issued','code_redeemed','reverse','code_cancelled')),
  code         text,
  by_owner     uuid not null references auth.users(id) on delete set null,
  note         text check (note is null or length(note) between 1 and 300),
  created_at   timestamptz not null default now()
);
create index if not exists charge_ops_at on public.charge_operations(created_at desc);
create index if not exists charge_ops_cap on public.charge_operations(captain_id, created_at desc);
alter table public.charge_operations enable row level security;
revoke all on public.charge_operations from anon, authenticated;

create table if not exists public.topup_codes (
  code         text primary key check (code ~ '^[A-Z0-9]{12,20}$'),
  amount       numeric not null check (amount > 0 and amount <= 10000000),
  issued_by    uuid not null references auth.users(id) on delete set null,
  issued_at    timestamptz not null default now(),
  expires_at   timestamptz not null default (now() + interval '30 days'),
  used_by      uuid references public.drivers(id) on delete set null,
  used_at      timestamptz,
  cancelled_at timestamptz,
  cancel_note  text check (cancel_note is null or length(cancel_note) between 1 and 200)
);
create index if not exists topup_codes_issued on public.topup_codes(issued_at desc);
alter table public.topup_codes enable row level security;
revoke all on public.topup_codes from anon, authenticated;

-- سجل الأكواد المحاولة (معدل تحديد، منع brute force)
create table if not exists public.topup_code_attempts (
  id         bigserial primary key,
  driver_id  uuid references public.drivers(id) on delete cascade,
  code_tried text not null,
  at         timestamptz not null default now()
);
create index if not exists topup_attempts_drv_at on public.topup_code_attempts(driver_id, at desc);
alter table public.topup_code_attempts enable row level security;
revoke all on public.topup_code_attempts from anon, authenticated;

-- ============ دوال مساعدة ============

-- توليد كود عشوائي 16 حرف (A-Z 0-9 بدون 0/O/I/1 لتجنب اللبس)
create or replace function public._gen_topup_code() returns text
language plpgsql as $$
declare v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_code text; v_tries int := 0;
begin
  loop
    v_code := '';
    for i in 1..16 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from topup_codes where code = v_code);
    v_tries := v_tries + 1;
    if v_tries > 20 then raise exception 'code_gen_failed'; end if;
  end loop;
  return v_code;
end $$;

-- ============ RPC: شحن مباشر ============

create or replace function public.charge_captain(p_operation_id uuid, p_captain_id uuid, p_amount numeric, p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_amount numeric; v_existing charge_operations; v_balance numeric; v_cap_name text;
begin
  if not is_admin() or admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  if p_captain_id is null then raise exception 'captain_required'; end if;
  v_amount := round(coalesce(p_amount, 0));
  if v_amount <= 0 or v_amount > 10000000 then raise exception 'bad_amount'; end if;

  -- idempotency: لو نفس operation_id تم تسجيله، ارجاع نفس النتيجة
  select * into v_existing from charge_operations where operation_id = p_operation_id;
  if v_existing.id is not null then
    if v_existing.kind <> 'direct' or v_existing.captain_id is distinct from p_captain_id or v_existing.amount <> v_amount then
      raise exception 'operation_mismatch';
    end if;
    select coalesce(sum(amount), 0) into v_balance from wallet_transactions where captain_id = (select auth_id from drivers where id = p_captain_id);
    return json_build_object('ok', true, 'duplicate', true, 'balance', v_balance);
  end if;

  select auth_id, coalesce(name, first_name || ' ' || last_name) into v_cap_name, v_cap_name from drivers where id = p_captain_id;
  if v_cap_name is null then raise exception 'captain_not_found'; end if;

  insert into charge_operations (operation_id, captain_id, amount, kind, by_owner, note)
  values (p_operation_id, p_captain_id, v_amount, 'direct', auth.uid(), nullif(trim(coalesce(p_note, '')), ''));

  insert into wallet_transactions (captain_id, amount, type, note)
  values ((select auth_id from drivers where id = p_captain_id), v_amount, 'topup', 'شحن مباشر #' || p_operation_id::text);

  select coalesce(sum(amount), 0) into v_balance from wallet_transactions where captain_id = (select auth_id from drivers where id = p_captain_id);
  return json_build_object('ok', true, 'duplicate', false, 'balance', v_balance);
end $$;
revoke all on function public.charge_captain(uuid, uuid, numeric, text) from public, anon;
grant execute on function public.charge_captain(uuid, uuid, numeric, text) to authenticated;

-- ============ RPC: إصدار كود شحن ============

create or replace function public.issue_topup_code(p_operation_id uuid, p_amount numeric)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_amount numeric; v_existing charge_operations; v_code text;
begin
  if not is_admin() or admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  v_amount := round(coalesce(p_amount, 0));
  if v_amount <= 0 or v_amount > 10000000 then raise exception 'bad_amount'; end if;

  select * into v_existing from charge_operations where operation_id = p_operation_id;
  if v_existing.id is not null then
    if v_existing.kind <> 'code_issued' or v_existing.amount <> v_amount then raise exception 'operation_mismatch'; end if;
    return json_build_object('ok', true, 'duplicate', true, 'code', v_existing.code, 'amount', v_amount);
  end if;

  v_code := _gen_topup_code();
  insert into topup_codes (code, amount, issued_by) values (v_code, v_amount, auth.uid());
  insert into charge_operations (operation_id, amount, kind, code, by_owner) values (p_operation_id, v_amount, 'code_issued', v_code, auth.uid());
  return json_build_object('ok', true, 'duplicate', false, 'code', v_code, 'amount', v_amount);
end $$;
revoke all on function public.issue_topup_code(uuid, numeric) from public, anon;
grant execute on function public.issue_topup_code(uuid, numeric) to authenticated;

-- ============ RPC: إلغاء كود شحن ============

create or replace function public.cancel_topup_code(p_operation_id uuid, p_code text, p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_existing charge_operations; v_tc topup_codes;
begin
  if not is_admin() or admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  p_code := upper(trim(coalesce(p_code, '')));

  select * into v_existing from charge_operations where operation_id = p_operation_id;
  if v_existing.id is not null then
    if v_existing.kind <> 'code_cancelled' or v_existing.code is distinct from p_code then raise exception 'operation_mismatch'; end if;
    return json_build_object('ok', true, 'duplicate', true);
  end if;

  select * into v_tc from topup_codes where code = p_code for update;
  if v_tc.code is null then raise exception 'code_not_found'; end if;
  if v_tc.used_at is not null then raise exception 'code_already_used'; end if;
  if v_tc.cancelled_at is not null then raise exception 'code_already_cancelled'; end if;

  update topup_codes set cancelled_at = now(), cancel_note = nullif(trim(coalesce(p_note, '')), '') where code = p_code;
  insert into charge_operations (operation_id, amount, kind, code, by_owner, note)
  values (p_operation_id, v_tc.amount, 'code_cancelled', p_code, auth.uid(), nullif(trim(coalesce(p_note, '')), ''));
  return json_build_object('ok', true, 'duplicate', false);
end $$;
revoke all on function public.cancel_topup_code(uuid, text, text) from public, anon;
grant execute on function public.cancel_topup_code(uuid, text, text) to authenticated;

-- ============ RPC: استرداد الكود (الكابتن بيستدعيها) ============

create or replace function public.redeem_topup_code(p_code text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_drv uuid; v_auth uuid := auth.uid(); v_tc topup_codes; v_bal numeric; v_recent int;
begin
  select id into v_drv from drivers where auth_id = v_auth and approval = 'approved';
  if v_drv is null then raise exception 'not_captain'; end if;
  p_code := upper(regexp_replace(coalesce(p_code, ''), '[^A-Z0-9]', '', 'g'));
  if length(p_code) < 12 or length(p_code) > 20 then raise exception 'promo_invalid'; end if;

  -- محدّد معدل: 10 محاولات بالساعة
  select count(*) into v_recent from topup_code_attempts where driver_id = v_drv and at > now() - interval '1 hour';
  if v_recent >= 10 then raise exception 'promo_too_many'; end if;
  insert into topup_code_attempts (driver_id, code_tried) values (v_drv, p_code);

  select * into v_tc from topup_codes where code = p_code for update;
  if v_tc.code is null then raise exception 'promo_invalid'; end if;
  if v_tc.cancelled_at is not null then raise exception 'promo_invalid'; end if;
  if v_tc.used_at is not null then raise exception 'promo_already_used'; end if;
  if v_tc.expires_at < now() then raise exception 'promo_invalid'; end if;

  update topup_codes set used_at = now(), used_by = v_drv where code = p_code;
  insert into wallet_transactions (captain_id, amount, type, note)
  values (v_auth, v_tc.amount, 'topup', 'كود شحن ' || p_code);
  insert into charge_operations (operation_id, captain_id, amount, kind, code, by_owner)
  values (gen_random_uuid(), v_drv, v_tc.amount, 'code_redeemed', p_code, v_tc.issued_by);

  -- تنظيف المحاولات القديمة
  delete from topup_code_attempts where at < now() - interval '1 day';

  select coalesce(sum(amount), 0) into v_bal from wallet_transactions where captain_id = v_auth;
  return json_build_object('ok', true, 'amount', v_tc.amount, 'balance', v_bal);
end $$;
revoke all on function public.redeem_topup_code(text) from public, anon;
grant execute on function public.redeem_topup_code(text) to authenticated;

-- ============ RPC: بحث عن كابتن ============

create or replace function public.topup_search_captain(p_q text)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare r json;
begin
  if not is_admin() or admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  p_q := nullif(trim(coalesce(p_q, '')), '');
  if p_q is null or length(p_q) < 2 then return '[]'::json; end if;
  select coalesce(json_agg(x order by x.name), '[]'::json) into r from (
    select d.id, coalesce(d.name, (d.first_name || ' ' || d.last_name)) name, d.phone, d.plate, d.car_type,
           coalesce((select sum(amount) from wallet_transactions where captain_id = d.auth_id), 0) balance
    from drivers d
    where d.approval = 'approved'
      and (d.name ilike '%' || p_q || '%'
           or d.first_name ilike '%' || p_q || '%' or d.last_name ilike '%' || p_q || '%'
           or d.phone like '%' || regexp_replace(p_q, '\D', '', 'g') || '%'
           or d.plate ilike '%' || p_q || '%')
    limit 20
  ) x;
  return r;
end $$;
revoke all on function public.topup_search_captain(text) from public, anon;
grant execute on function public.topup_search_captain(text) to authenticated;

-- ============ RPC: سجل العمليات ============

create or replace function public.topup_history(p_from timestamptz default null, p_to timestamptz default null, p_limit int default 100)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare r json; v_from timestamptz; v_to timestamptz;
begin
  if not is_admin() or admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  v_from := coalesce(p_from, now() - interval '30 days');
  v_to   := coalesce(p_to, now());
  p_limit := greatest(1, least(coalesce(p_limit, 100), 500));
  select json_build_object(
    'today_total', coalesce((select sum(amount) from charge_operations
                             where kind in ('direct','code_redeemed')
                             and created_at >= date_trunc('day', now() at time zone 'Asia/Damascus') at time zone 'Asia/Damascus'), 0),
    'items', coalesce((select json_agg(x order by x.created_at desc) from (
      select o.id, o.operation_id, o.kind, o.amount, o.code, o.note, o.created_at,
             coalesce(d.name, (d.first_name || ' ' || d.last_name)) captain_name,
             d.phone captain_phone, d.plate captain_plate
      from charge_operations o
      left join drivers d on d.id = o.captain_id
      where o.created_at between v_from and v_to
      order by o.created_at desc
      limit p_limit
    ) x), '[]'::json)
  ) into r;
  return r;
end $$;
revoke all on function public.topup_history(timestamptz, timestamptz, int) from public, anon;
grant execute on function public.topup_history(timestamptz, timestamptz, int) to authenticated;
