-- 2026-12-21: نص "ادعُ أصحابك" قابل للتعديل، والمكافأة نسبة أو مبلغ ثابت
-- ما في مسح بيانات. ملف الرجوع: sql/invite_reward_2026_12ai_rollback.sql

-- ============ مفاتيح جديدة ============
insert into public.app_config (key, value) values
  ('invite_reward_text', 'ابعت كودك لأصحابك. صاحبك بياخد خصم على أول رحلة، وإنت بتاخد خصم لما يخلّص رحلته الأولى.'),
  ('ref_type', 'percent')  -- 'percent' أو 'amount'
on conflict (key) do nothing;

-- ============ تحديث _new_promo لدعم المبلغ الثابت ============
create or replace function public._new_promo(p_note text)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_code text; v_type text; v_pct int; v_amt numeric; v_max numeric;
begin
  select coalesce(nullif(value, ''), 'percent') into v_type from app_config where key = 'ref_type';
  select coalesce(nullif(value, '')::int, 20) into v_pct from app_config where key = 'ref_percent';
  select coalesce(nullif(value, '')::numeric, 0) into v_amt from app_config where key = 'ref_amount';
  select coalesce(nullif(value, '')::numeric, 300) into v_max from app_config where key = 'ref_max';
  loop
    v_code := 'YL' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 7));
    exit when not exists (select 1 from promo_codes where code = v_code);
  end loop;
  if v_type = 'amount' and coalesce(v_amt, 0) > 0 then
    -- مبلغ ثابت: بننشئ كود بـ amount فقط
    insert into promo_codes (code, target, percent, amount, max_discount, max_uses, per_customer, expires_at, active, note)
    values (v_code, 'customer', null, v_amt, null, 1, 1, now() + interval '60 days', true, p_note);
  else
    -- نسبة: متل القديم
    insert into promo_codes (code, target, percent, amount, max_discount, max_uses, per_customer, expires_at, active, note)
    values (v_code, 'customer', coalesce(v_pct, 20), null, v_max, 1, 1, now() + interval '60 days', true, p_note);
  end if;
  return v_code;
end $function$;

-- ============ RPC: المالك يعدّل كل الإعدادات هاي ============
create or replace function public.admin_set_invite_rewards(p_text text default null, p_type text default null, p_percent integer default null, p_amount numeric default null, p_max numeric default null)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  if p_text is not null then
    insert into app_config (key, value) values ('invite_reward_text', left(p_text, 2000))
    on conflict (key) do update set value = excluded.value;
  end if;
  if p_type is not null then
    if p_type not in ('percent', 'amount') then raise exception 'bad_type'; end if;
    insert into app_config (key, value) values ('ref_type', p_type)
    on conflict (key) do update set value = excluded.value;
  end if;
  if p_percent is not null then
    if p_percent < 0 or p_percent > 100 then raise exception 'bad_percent'; end if;
    insert into app_config (key, value) values ('ref_percent', p_percent::text)
    on conflict (key) do update set value = excluded.value;
  end if;
  if p_amount is not null then
    if p_amount < 0 or p_amount > 10000000 then raise exception 'bad_amount'; end if;
    insert into app_config (key, value) values ('ref_amount', p_amount::text)
    on conflict (key) do update set value = excluded.value;
  end if;
  if p_max is not null then
    if p_max < 0 or p_max > 10000000 then raise exception 'bad_max'; end if;
    insert into app_config (key, value) values ('ref_max', p_max::text)
    on conflict (key) do update set value = excluded.value;
  end if;
end $function$;
revoke all on function public.admin_set_invite_rewards(text, text, integer, numeric, numeric) from public, anon;
grant execute on function public.admin_set_invite_rewards(text, text, integer, numeric, numeric) to authenticated;

notify pgrst, 'reload schema';
