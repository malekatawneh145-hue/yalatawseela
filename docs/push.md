# الإشعارات الخارجية (والتطبيق مسكّر)

**الوضع: مفعّل عالسيرفر من 21-12-2026 (المحفظة، جداول الإشعارات، والدالة `push`). ناقص: Firebase لتطبيقات الـ APK.**

- `sql/push_2026_12an.sql`: الجداول والدوال والأحداث التلقائية. الرجوع: `sql/push_2026_12an_rollback.sql`
- `tools/push/index.ts`: المرسل (Supabase Edge Function اسمها `push`)
- `push.js` بالتطبيقين (نفس الملف)، و`sw.js`، وصفحة "إشعارات الموبايل" بـ `admin.js`

## التفعيل بالترتيب
1. مفاتيح VAPID جديدة (مرة وحدة. إذا تغيّروا، كل موبايل بيرجع يتسجّل لما يفتح التطبيق). المفتاح الخاص والسر ما بينحطوا بالريبو أبداً.
2. نشر الدالة `push` مع `verify_jwt=false` (هي بتفحص لحالها)، وأسرارها: `VAPID_PUBLIC`, `VAPID_PRIVATE`, `PUSH_HOOK_SECRET`.
3. تطبيق `sql/wallet_stop_2026_12ao.sql` أول (إذا مش مطبّق)، وبعده ملف الـ SQL تبع الإشعارات، وبعدهم:
   - `select vault.create_secret('<نفس PUSH_HOOK_SECRET>', 'push_hook_secret');`
   - `insert into app_config(key, value) values ('push_public_key', '<VAPID_PUBLIC>');`
4. نشر التطبيقين واللوحة، وتجربة "لشخص واحد" قبل أي إرسال للكل.

لحد ما تنعمل الخطوة 3، `push.js` ما بيعمل شي، وصفحة اللوحة بتعطي خطأ لأنه الجدول مش موجود.

## تطبيقات الـ APK
الـ APK ما بيدعم إشعارات المتصفح، بده Firebase (مجاني):
1. مشروع Firebase + تطبيقين أندرويد: `com.yallatawseela.customer` و `com.yallatawseela.captain`
2. `google-services.json` لكل واحد بـ `mobile/` و `mobile-captain/`
3. ملف حساب الخدمة (سرّي) بسر الدالة `FCM_SA`
4. بناء APK جديد والناس تنزّله. القديم ما بيستلم.
