-- 62: تحقق بخطوتين لحساب الإدارة
-- إذا حساب الإدارة فعّل التحقق بخطوتين (تطبيق Google Authenticator أو مثله)، صلاحيات الإدارة بتشتغل بس بعد ما يدخل الرمز.
-- الحساب اللي ما فعّله لسا بيضل شغّال متل قبل.
-- إذا ضاع الموبايل: من Supabase ← Authentication ← Users ← الحساب ← امسح الـ MFA factor.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.admins where id = auth.uid())
     and (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
          or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
$$;
