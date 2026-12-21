-- 2026-12-21: نص شاشة "ادعُ أصحابك" قابل للتعديل من لوحة الإدارة
-- وتغيير وظيفة خانة "فعّل الكود" من الـ referral لرصيد المحفظة
-- ما في مسح بيانات. ملف الرجوع: sql/invite_text_2026_12ah_rollback.sql

-- ============ مفتاح جديد بـ app_config ============
insert into public.app_config (key, value) values
  ('invite_text', 'ابعت كودك لأصحابك واستفيدوا مع بعض من يلا توصيله.')
on conflict (key) do nothing;

-- ============ RPC: المالك يعدّل النص ============
create or replace function public.admin_set_invite_text(p_text text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  insert into app_config (key, value) values ('invite_text', left(coalesce(p_text, ''), 1000))
  on conflict (key) do update set value = excluded.value;
end $function$;
revoke all on function public.admin_set_invite_text(text) from public, anon;
grant execute on function public.admin_set_invite_text(text) to authenticated;

notify pgrst, 'reload schema';
