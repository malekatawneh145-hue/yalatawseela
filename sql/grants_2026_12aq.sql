-- (مطبّقة 22-12-2026) صلاحيات ناقصة: التطبيق بيقرأ هالجداول مباشرة، وكان السيرفر يرفض (permission denied) من 21-12-2026.
-- النتيجة كانت: رصيد الكابتن 0 بالقائمة، عمليات المحفظة وصفحة الإشعارات فاضية، ورقم الدعم من اللوحة ما بيوصل للتطبيقين.
-- الصفوف محمية بالسياسات (RLS) الموجودة: كل واحد بيشوف تبعه بس. app_config ما فيها أسرار.
-- الرجوع: revoke select on ... from authenticated;
grant select on public.app_config, public.notifications, public.wallet_transactions, public.wallet_balance to authenticated;
grant update (is_read) on public.notifications to authenticated;
-- أرصدة كل الزباين كانت مقروءة لأي حدا مسجّل دخول. التطبيق ما بيستعملها مباشرة (بس دوال السيرفر)
revoke select on public.customer_wallet_balance from anon, authenticated;
