-- 🔴 تصليحات حرجة لتطبيق "شحن بطاقات" من تقرير "خبير المقارنة"
-- 1) الأكواد تستخدم promo_codes بدل topup_codes لحتى redeem_captain_code الموجودة بالكابتن تشتغل
-- 2) فحص aal2 بالسيرفر (مش بالواجهة بس)
-- 3) topup_search_captain: ما يرجّع كل الكباتن لمّا البحث بالاسم بلا أرقام
-- 4) دالة شحن عكسي (خصم لتصحيح)
-- 5) _ensure_wallet قبل insert محفظة
-- 6) _gen_topup_code يستخدم gen_random_bytes (مش random()) لحتى يصير آمن

-- دالة فحص aal2
create or replace function public._owner_with_2fa() returns boolean
language plpgsql security definer set search_path to 'public','auth' as $$
begin
  if not is_admin() then return false; end if;
  if admin_role() <> 'owner' then return false; end if;
  -- aal2 من JWT
  if coalesce((current_setting('request.jwt.claims', true)::jsonb->>'aal'), 'aal1') <> 'aal2' then return false; end if;
  return true;
end $$;

-- كود عشوائي آمن (12 حرف)
create or replace function public._gen_topup_code() returns text
language plpgsql as $$
declare v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_code text; v_tries int := 0; v_b bytea;
begin
  loop
    v_code := '';
    v_b := gen_random_bytes(16);
    for i in 1..16 loop
      v_code := v_code || substr(v_alphabet, 1 + (get_byte(v_b, i-1) % length(v_alphabet)), 1);
    end loop;
    exit when not exists (select 1 from promo_codes where code = v_code);
    v_tries := v_tries + 1;
    if v_tries > 20 then raise exception 'code_gen_failed'; end if;
  end loop;
  return v_code;
end $$;

-- دالة _ensure_wallet (محفظة الكابتن لازم تكون جاهزة)
create or replace function public._ensure_wallet(p_auth uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  -- عمل أي تأكد لازم. نحن نستخدم wallet_transactions مباشرة فالمحفظة ضمنية.
  -- الموجود كان بس تأكد أن الصف موجود؛ هون ما في جدول لإنشاء إلا الـauth.users
  if not exists (select 1 from auth.users where id = p_auth) then
    raise exception 'captain_auth_not_found';
  end if;
end $$;

-- ================= charge_captain (حماية aal2 + _ensure_wallet + حد 50k) =================
create or replace function public.charge_captain(p_operation_id uuid, p_captain_id uuid, p_amount numeric, p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_amount numeric; v_existing charge_operations; v_balance numeric; v_cap_auth uuid; v_max numeric := _topup_max_amount();
begin
  if not _owner_with_2fa() then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  if p_captain_id is null then raise exception 'captain_required'; end if;
  v_amount := round(coalesce(p_amount, 0));
  if v_amount <= 0 or v_amount > v_max then raise exception 'bad_amount'; end if;
  select * into v_existing from charge_operations where operation_id = p_operation_id;
  if v_existing.id is not null then
    if v_existing.kind <> 'direct' or v_existing.captain_id is distinct from p_captain_id or v_existing.amount <> v_amount then
      raise exception 'operation_mismatch';
    end if;
    select coalesce(sum(amount), 0) into v_balance from wallet_transactions where captain_id = (select auth_id from drivers where id = p_captain_id);
    return json_build_object('ok', true, 'duplicate', true, 'balance', v_balance);
  end if;
  select auth_id into v_cap_auth from drivers where id = p_captain_id;
  if v_cap_auth is null then raise exception 'captain_not_found'; end if;
  perform _ensure_wallet(v_cap_auth);
  insert into charge_operations (operation_id, captain_id, amount, kind, by_owner, note)
  values (p_operation_id, p_captain_id, v_amount, 'direct', auth.uid(), nullif(trim(coalesce(p_note, '')), ''));
  insert into wallet_transactions (captain_id, amount, type, note)
  values (v_cap_auth, v_amount, 'topup', 'حوالة مباشرة #' || p_operation_id::text);
  select coalesce(sum(amount), 0) into v_balance from wallet_transactions where captain_id = v_cap_auth;
  return json_build_object('ok', true, 'duplicate', false, 'balance', v_balance);
end $$;

-- ================= issue_topup_code: تستعمل promo_codes (لحتى redeem_captain_code تشتغل) =================
create or replace function public.issue_topup_code(p_operation_id uuid, p_amount numeric)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_amount numeric; v_existing charge_operations; v_code text; v_max numeric := _topup_max_amount();
begin
  if not _owner_with_2fa() then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  v_amount := round(coalesce(p_amount, 0));
  if v_amount <= 0 or v_amount > v_max then raise exception 'bad_amount'; end if;
  select * into v_existing from charge_operations where operation_id = p_operation_id;
  if v_existing.id is not null then
    if v_existing.kind <> 'code_issued' or v_existing.amount <> v_amount then raise exception 'operation_mismatch'; end if;
    return json_build_object('ok', true, 'duplicate', true, 'code', v_existing.code, 'amount', v_amount);
  end if;
  v_code := _gen_topup_code();
  insert into promo_codes (code, amount, target, max_uses, per_customer, active, expires_at, note)
  values (v_code, v_amount, 'captain', 1, 1, true, now() + interval '30 days', 'كود حوالة يلا توصيله');
  insert into charge_operations (operation_id, amount, kind, code, by_owner)
  values (p_operation_id, v_amount, 'code_issued', v_code, auth.uid());
  return json_build_object('ok', true, 'duplicate', false, 'code', v_code, 'amount', v_amount);
end $$;

-- ================= cancel_topup_code: على promo_codes =================
create or replace function public.cancel_topup_code(p_operation_id uuid, p_code text, p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_existing charge_operations; v_pc promo_codes; v_used int;
begin
  if not _owner_with_2fa() then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  p_code := upper(trim(coalesce(p_code, '')));
  select * into v_existing from charge_operations where operation_id = p_operation_id;
  if v_existing.id is not null then
    if v_existing.kind <> 'code_cancelled' or v_existing.code is distinct from p_code then raise exception 'operation_mismatch'; end if;
    return json_build_object('ok', true, 'duplicate', true);
  end if;
  select * into v_pc from promo_codes where code = p_code and target = 'captain' for update;
  if v_pc.code is null then raise exception 'code_not_found'; end if;
  if not v_pc.active then raise exception 'code_already_cancelled'; end if;
  select count(*) into v_used from promo_redemptions where code = p_code;
  if v_used > 0 then raise exception 'code_already_used'; end if;
  update promo_codes set active = false, note = coalesce(note, '') || E'\n[ملغى] ' || coalesce(nullif(trim(coalesce(p_note, '')), ''), '') where code = p_code;
  insert into charge_operations (operation_id, amount, kind, code, by_owner, note)
  values (p_operation_id, v_pc.amount, 'code_cancelled', p_code, auth.uid(), nullif(trim(coalesce(p_note, '')), ''));
  return json_build_object('ok', true, 'duplicate', false);
end $$;

-- ================= reverse_charge: خصم تصحيح =================
create or replace function public.reverse_charge(p_operation_id uuid, p_captain_id uuid, p_amount numeric, p_note text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_amount numeric; v_existing charge_operations; v_balance numeric; v_cap_auth uuid; v_max numeric := _topup_max_amount();
begin
  if not _owner_with_2fa() then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  if p_captain_id is null then raise exception 'captain_required'; end if;
  if p_note is null or length(trim(p_note)) < 3 then raise exception 'reason_required'; end if;
  v_amount := round(coalesce(p_amount, 0));
  if v_amount <= 0 or v_amount > v_max then raise exception 'bad_amount'; end if;
  select * into v_existing from charge_operations where operation_id = p_operation_id;
  if v_existing.id is not null then
    if v_existing.kind <> 'reverse' or v_existing.captain_id is distinct from p_captain_id or v_existing.amount <> v_amount then
      raise exception 'operation_mismatch';
    end if;
    select coalesce(sum(amount), 0) into v_balance from wallet_transactions where captain_id = (select auth_id from drivers where id = p_captain_id);
    return json_build_object('ok', true, 'duplicate', true, 'balance', v_balance);
  end if;
  select auth_id into v_cap_auth from drivers where id = p_captain_id;
  if v_cap_auth is null then raise exception 'captain_not_found'; end if;
  insert into charge_operations (operation_id, captain_id, amount, kind, by_owner, note)
  values (p_operation_id, p_captain_id, v_amount, 'reverse', auth.uid(), trim(p_note));
  insert into wallet_transactions (captain_id, amount, type, note)
  values (v_cap_auth, -v_amount, 'adjust', 'تصحيح: ' || trim(p_note));
  select coalesce(sum(amount), 0) into v_balance from wallet_transactions where captain_id = v_cap_auth;
  return json_build_object('ok', true, 'duplicate', false, 'balance', v_balance);
end $$;
revoke all on function public.reverse_charge(uuid, uuid, numeric, text) from public, anon;
grant execute on function public.reverse_charge(uuid, uuid, numeric, text) to authenticated;

-- ================= topup_search_captain: ما يرجّع كل شي لمّا البحث نصّي بس =================
create or replace function public.topup_search_captain(p_q text)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare r json; v_digits text; v_has_digits boolean;
begin
  if not _owner_with_2fa() then raise exception 'owner_only'; end if;
  p_q := nullif(trim(coalesce(p_q, '')), '');
  if p_q is null or length(p_q) < 2 then return '[]'::json; end if;
  -- تحويل الأرقام العربية والـ963 لصيغة 09
  v_digits := regexp_replace(translate(p_q, '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g');
  if length(v_digits) >= 3 and left(v_digits, 3) = '963' then v_digits := '0' || substr(v_digits, 4); end if;
  v_has_digits := length(v_digits) >= 3;
  select coalesce(json_agg(x order by x.name), '[]'::json) into r from (
    select d.id, coalesce(d.name, (d.first_name || ' ' || d.last_name)) name, d.phone, d.plate, d.car_type,
           coalesce((select sum(amount) from wallet_transactions where captain_id = d.auth_id), 0) balance
    from drivers d
    where d.approval = 'approved'
      and (d.name ilike '%' || p_q || '%'
           or d.first_name ilike '%' || p_q || '%' or d.last_name ilike '%' || p_q || '%'
           or (v_has_digits and d.phone like '%' || v_digits || '%')
           or d.plate ilike '%' || p_q || '%')
    limit 20
  ) x;
  return r;
end $$;

-- ================= topup_history: يشمل reverse =================
create or replace function public.topup_history(p_from timestamptz default null, p_to timestamptz default null, p_limit int default 100)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare r json; v_from timestamptz; v_to timestamptz;
begin
  if not _owner_with_2fa() then raise exception 'owner_only'; end if;
  v_from := coalesce(p_from, now() - interval '30 days');
  v_to   := coalesce(p_to, now());
  p_limit := greatest(1, least(coalesce(p_limit, 100), 500));
  select json_build_object(
    'today_total', coalesce((select sum(case when kind = 'reverse' then -amount else amount end) from charge_operations
                             where kind in ('direct','reverse')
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

-- ================= حذف redeem_topup_code (ما عاد يلزم — redeem_captain_code الموجودة بتشتغل) =================
drop function if exists public.redeem_topup_code(text);
