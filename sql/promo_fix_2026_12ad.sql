-- 2026-12-20: ملاحظات المراقب على أكواد الخصم (25 و26). ما في مسح بيانات.
-- الرجوع: sql/promo_fix_2026_12ad_rollback.sql

-- ============ 25. كود الكابتن: المحاولة الغلط بتنحسب (كان الخطأ يلغي تسجيلها، فحد الـ8 بالساعة ما يشتغل) ============
-- منرجّع json فيه ok بدل ما نعمل خطأ، فالمحاولة بتضل محفوظة
drop function if exists public.redeem_captain_code(text);
create function public.redeem_captain_code(p_code text)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r promo_codes; v_uid uuid := auth.uid();
begin
  if not exists (select 1 from drivers where auth_id = v_uid and approval = 'approved')
     or not exists (select 1 from captains where id = v_uid) then
    return json_build_object('ok', false, 'reason', 'not_captain');
  end if;
  delete from promo_attempts where at < now() - interval '1 day';
  if (select count(*) from promo_attempts where customer_id = v_uid and at > now() - interval '1 hour') >= 8 then
    return json_build_object('ok', false, 'reason', 'promo_too_many');
  end if;
  insert into promo_attempts (customer_id) values (v_uid);
  select * into r from promo_codes where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found or not r.active or r.target <> 'captain' or coalesce(r.amount, 0) <= 0
     or (r.expires_at is not null and r.expires_at < now()) then
    return json_build_object('ok', false, 'reason', 'promo_invalid');
  end if;
  if r.max_uses is not null and (select count(*) from promo_redemptions where code = r.code) >= r.max_uses then
    return json_build_object('ok', false, 'reason', 'promo_used_up');
  end if;
  if (select count(*) from promo_redemptions where code = r.code and captain_id = v_uid) >= r.per_customer then
    return json_build_object('ok', false, 'reason', 'promo_already_used');
  end if;
  insert into promo_redemptions (code, captain_id, amount) values (r.code, v_uid, r.amount);
  insert into wallet_transactions (captain_id, amount, type, note) values (v_uid, r.amount, 'captain_promo', left('كود ' || r.code, 120));
  return json_build_object('ok', true, 'amount', r.amount);
end $function$;
revoke all on function public.redeem_captain_code(text) from public, anon;
grant execute on function public.redeem_captain_code(text) to authenticated;

-- ============ 26. كود الزبون الغلط وقت الطلب: بينشال بصمت (كان يلغي الطلب، فيصير تجريب أكواد بلا حد) ============
-- التحقق مع الحد (8 بالساعة) بيصير بـ check_promo قبل الطلب
create or replace function public.promo_on_order()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  new.discount := 0;
  if nullif(trim(new.promo_code), '') is null then
    new.promo_code := null;
  else
    begin
      new.promo_code := (promo_validate(new.promo_code, new.customer_id)).code;
      new.discount := promo_calc(new.promo_code, new.price);
    exception when others then
      new.promo_code := null; new.discount := 0;
    end;
  end if;
  return new;
end $function$;

notify pgrst, 'reload schema';
