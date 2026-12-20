-- رجوع عن sql/promo_fix_2026_12ad.sql
drop function if exists public.redeem_captain_code(text);
CREATE OR REPLACE FUNCTION public.redeem_captain_code(p_code text)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

CREATE OR REPLACE FUNCTION public.promo_on_order()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.discount := 0;
  if nullif(trim(new.promo_code), '') is null then
    new.promo_code := null;
  else
    new.promo_code := (promo_validate(new.promo_code, new.customer_id)).code;
    new.discount := promo_calc(new.promo_code, new.price);
  end if;
  return new;
end $function$;

revoke all on function public.redeem_captain_code(text) from public, anon;
grant execute on function public.redeem_captain_code(text) to authenticated;
notify pgrst, 'reload schema';
