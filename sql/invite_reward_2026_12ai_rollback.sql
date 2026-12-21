drop function if exists public.admin_set_invite_rewards(text, text, integer, numeric, numeric);
delete from public.app_config where key in ('invite_reward_text', 'ref_type', 'ref_amount');
create or replace function public._new_promo(p_note text) returns text language plpgsql security definer set search_path to 'public' as $$
declare v_code text; v_pct int; v_max numeric;
begin
  select coalesce(nullif(value, '')::int, 20) into v_pct from app_config where key = 'ref_percent';
  select coalesce(nullif(value, '')::numeric, 300) into v_max from app_config where key = 'ref_max';
  loop v_code := 'YL' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 7)); exit when not exists (select 1 from promo_codes where code = v_code); end loop;
  insert into promo_codes (code, percent, max_discount, max_uses, per_customer, expires_at, active, note)
  values (v_code, coalesce(v_pct, 20), v_max, 1, 1, now() + interval '60 days', true, p_note);
  return v_code;
end $$;
notify pgrst, 'reload schema';
