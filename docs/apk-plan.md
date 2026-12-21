# خطة تحويل التطبيقات إلى APK

## الفكرة الأساسية
نستخدم **Capacitor** كغلاف Android رقيق حول موقع GitHub Pages الحالي.
يعني الـAPK بس فيه WebView بيفتح الرابط. أي تعديل بتنشره على الموقع = بيظهر بالتطبيق فوراً بدون APK جديد.

APK جديد بس عند:
- تغيير اسم/أيقونة التطبيق
- تحديث إعدادات Firebase / Push
- إضافة إذن جديد (كاميرا، موقع، إلخ)

## البناء
GitHub Actions بتبني الـAPK على سيرفرات GitHub (مجاناً، ما بحاجة Android SDK على جهاز).

### كيف تبني أول APK (تجريبي، بدون توقيع):
1. اعمل commit + push للملفات الجديدة.
2. روح: Repo → Actions → "Build Android APK" → Run workflow.
3. استنى ~5 دقائق، نزّل الـAPK من Artifacts.
4. ثبته على تلفونك (بدك تسمح "تثبيت من مصادر غير معروفة").

### لإصدار موقّع للتوزيع:
1. أنشئ keystore (مرة وحدة بس، احفظه بأمان — لو ضاع ما بتقدر تنشر تحديث لنفس التطبيق!):
   ```
   keytool -genkey -v -keystore yalla.jks -keyalg RSA -keysize 2048 -validity 10000 -alias yalla
   ```
2. حوّله base64: `base64 -w0 yalla.jks > yalla.b64`
3. ضع في Repo → Settings → Secrets:
   - `ANDROID_KEYSTORE_B64` = محتوى yalla.b64
   - `KS_PASS` = كلمة سر الـkeystore
   - `KS_ALIAS` = yalla
   - `KS_KEY_PASS` = كلمة سر المفتاح
4. اعمل tag: `git tag apk-v1.0.0 && git push --tags`
5. GitHub Actions بتبني وبترفع APK موقّع في Releases.

## Firebase (Push Notifications) — الخطوة اللاحقة
1. أنشئ مشروع على https://console.firebase.google.com
2. أضف تطبيق Android بـapplicationId: `com.yallatawseela.customer`
3. نزّل `google-services.json` وضعه في `mobile/android/app/`
4. أضف `@capacitor/push-notifications` (موجود أصلاً بالـpackage.json)

## التوزيع
- رفع الـAPK في GitHub Releases
- رابط مباشر للتحميل من الموقع/الواتساب
- بدون Google Play ($0)

## نفس الخطوات للتطبيقين الآخرين
- `captain/mobile/` للكابتن
- `captain/admin-mobile/` للإدارة (نفس الـrepo)
بعدين نعملهم بنفس الطريقة لمّا هاد يشتغل تمام.
