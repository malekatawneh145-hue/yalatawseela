-- حلول للسلبيات المجانية (2026-12-19)
-- 1) حد أقصى للمبلغ اللي على الكابتن (من الإعدادات): إذا تعدّاه ما بيقبل طلبات لحد ما يدفع
-- 2) مسح بيانات حساب طلب الحذف (بكبسة من الإدارة): بيشيل الاسم والرقم والأوراق والأماكن المحفوظة.
--    الرحلات والمبالغ بتضل للحسابات بدون اسم صاحبها.

create or replace function public.admin_set_wallet_limit(p_max_debt numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_max_debt is not null and p_max_debt < 0 then raise exception 'bad_value'; end if;
  insert into app_config (key, value)
  values ('wallet_min', case when p_max_debt is null then '' else (-p_max_debt)::text end)
  on conflict (key) do update set value = excluded.value;
end $$;
revoke execute on function public.admin_set_wallet_limit(numeric) from public, anon;
grant execute on function public.admin_set_wallet_limit(numeric) to authenticated;

create or replace function public.admin_purge_account(p_request bigint)
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid; v_tag text;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  select user_id into v_user from deletion_requests where id = p_request;
  if v_user is null then raise exception 'not_found'; end if;
  if exists (select 1 from admins where id = v_user) then raise exception 'is_admin'; end if;
  v_tag := 'deleted-' || left(v_user::text, 8);

  update customers set name = 'حساب محذوف', phone = v_tag, invite_code = null, blocked = true where auth_id = v_user;
  update drivers set name = 'حساب محذوف', first_name = null, last_name = null, phone = v_tag, plate = null,
         id_url = null, license_url = null, vehicle_url = null, cur_lat = null, cur_lng = null,
         home_lat = null, home_lng = null, approval = 'suspended', status = 'offline'
   where auth_id = v_user;
  update captains set full_name = 'حساب محذوف', phone = null, email = null, avatar_url = null, plate = null,
         id_url = null, license_url = null, vehicle_url = null, invite_code = null
   where id = v_user;
  delete from saved_places where user_id = v_user;
  -- حساب الدخول: بدون إيميل ولا معلومات، وموقوف
  update auth.users set email = v_tag || '@deleted.invalid', phone = null,
         raw_user_meta_data = '{}'::jsonb, banned_until = 'infinity'
   where id = v_user;
  update deletion_requests set done = true where user_id = v_user;
end $$;
revoke execute on function public.admin_purge_account(bigint) from public, anon;
grant execute on function public.admin_purge_account(bigint) to authenticated;

notify pgrst, 'reload schema';
