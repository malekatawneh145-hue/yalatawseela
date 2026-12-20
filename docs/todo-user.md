# شغلات محجوزة إلك (لما تفضى)

آخر تحديث: 2026-12-20

---

## 1️⃣ تصليح النسخة الاحتياطية على GitHub

**ليش؟** هلأ النسخة الاحتياطية بتنعمل يومياً جوا قاعدة البيانات نفسها (بتضل آخر 30 يوم). النسخة على GitHub بتزيد حماية: لو صار شي لمشروع Supabase (انحذف أو تجمّد)، تضل البيانات معك بمستودع خاص.

**ليش توقّفت؟** وقت الإعداد، كلمة السر اللي حطّيتها بالرابط طلعت غلط. فالشغلة بتوصل لقاعدة البيانات ومرفوضة.

### شو تعمل:

**الخطوة 1: كلمة سر جديدة لقاعدة البيانات**

1. افتح: https://supabase.com/dashboard/project/lwlnavdeagdosnmbjiyr/database/settings
2. نزّل لتحت لحد ما تلاقي قسم **"Database password"**.
3. اضغط **"Reset database password"**.
4. سيبه يولّد كلمة سر لحاله (ضغطة على **"Generate password"**)، وانسخها.
5. **خزّنها بمكان آمن** (مثلاً بملف نصوص بالموبايل) لأنها ما بتظهر مرة ثانية.
6. اضغط **"Reset password"** لتفعيلها.

**الخطوة 2: احصل على رابط الاتصال**

1. افتح المشروع: https://supabase.com/dashboard/project/lwlnavdeagdosnmbjiyr
2. اضغط زر **"Connect"** فوق جنب اسم المشروع.
3. اختار **"Direct"** (Connection string).
4. انسخ الرابط. بيكون شكله:
   ```
   postgresql://postgres:[YOUR-PASSWORD]@db.lwlnavdeagdosnmbjiyr.supabase.co:5432/postgres
   ```
5. **بدّل `[YOUR-PASSWORD]` بكلمة السر الجديدة** (اللي خزّنتها بالخطوة 1).
   - **مهم:** بدون الأقواس `[` و `]`. يعني الرابط بيصير شكله:
     ```
     postgresql://postgres:ABC123xyz@db.lwlnavdeagdosnmbjiyr.supabase.co:5432/postgres
     ```

**الخطوة 3: حدّث السر على GitHub**

1. افتح: https://github.com/malekatawneh145-hue/yalla-backups/settings/secrets/actions
2. دوّر على `SUPABASE_DB_URL` بالقائمة.
3. اضغط عليه، بعدين اضغط **"Update secret"**.
4. الصق الرابط الكامل (مع كلمة السر جواته).
5. اضغط **"Update secret"** الأخضر.

**الخطوة 4: شغّلها**

1. افتح: https://github.com/malekatawneh145-hue/yalla-backups/actions
2. اختار من اليسار **"نسخة احتياطية يومية"**.
3. اضغط **"Run workflow"** الأزرق فوق لليمين.
4. اختار **"main"** واضغط **"Run workflow"** الأخضر.
5. استنى دقيقة وحدة.

**الخطوة 5: احكيلي**

قلّي "خلصت نسخة احتياطية" وأنا بشوف إذا نجحت وبخبّرك. إذا فشلت، بقلك شو الخطأ.

---

## 2️⃣ Cloudflare Turnstile (حماية من الروبوتات)

**ليش؟** هلأ أي حدا يقدر يجرّب كلمات سر كتير بشاشات الدخول. Turnstile بيمنع الروبوتات وبيطلب من الزوار الحقيقيين تحقق خفيف (معظم الوقت بدون أي تدخّل).

**مجاني** حتى لو عندك ملايين الطلبات.

### شو تعمل:

**الخطوة 1: احصل على حساب Cloudflare**

1. افتح: https://dash.cloudflare.com/sign-up
2. سجّل بإيميلك (ما بدك دومين، ما بدك فيزا).
3. فعّل الإيميل اللي بيوصلك.

**الخطوة 2: إنشاء Turnstile Widget**

1. بعد التسجيل، افتح: https://dash.cloudflare.com/?to=/:account/turnstile
2. اضغط **"Add site"** (أو "Add widget").
3. عبّي الحقول:
   - **Widget name:** `yalla-tawseela`
   - **Hostnames:** 
     - `malekatawneh145-hue.github.io`
     (اضغط Enter بعد الاسم)
   - **Widget mode:** اختار **"Managed"** (الأفضل، بيقرّر Cloudflare لحاله إذا بدو تحدي).
   - **Pre-clearance:** خلّيها off.
4. اضغط **"Create"**.

**الخطوة 3: انسخ المفاتيح**

Cloudflare بيعطيك مفتاحين:
- **Site Key** (بينبلّش بـ `0x4AAAAA...`) — هاد **مش سري**، منحطّه بالتطبيق.
- **Secret Key** (بينبلّش بـ `0x4AAAAA...`) — هاد **سري**، منحطّه بـ Supabase.

**خزّنهم بمكان آمن.**

**الخطوة 4: حطّ الـ Secret Key بـ Supabase**

1. افتح: https://supabase.com/dashboard/project/lwlnavdeagdosnmbjiyr/auth/providers
2. دوّر على إعدادات **"Attack Protection"** أو **"CAPTCHA protection"** (ممكن تكون بقائمة جانبية).
3. فعّل **"Enable CAPTCHA protection"**.
4. اختار **Provider: Turnstile**.
5. الصق **Secret Key** بالخانة.
6. احفظ.

**الخطوة 5: ابعتلي الـ Site Key**

قلّي الـ Site Key بالشات (**مش السري**، بس الـ Site Key). أنا بحطّه بـ `captcha.js`، وبنشر التطبيق.

**ملاحظة أمان:** الـ Site Key مش سري، بيظهر بكود التطبيق لأي زائر. بس الـ Secret Key لازم يضل عندك وعند Supabase، ما تبعتهولي ولا ولا تحطو بالكود.

---

## الترتيب المقترح

- رقم 1 أسهل (5-10 دقايق): ما بدك حساب جديد.
- رقم 2 أكمل (15-20 دقيقة): إنشاء حساب Cloudflare + إعداد Widget.

ما في ترتيب إلزامي. فيك تبلّش بأيهم.

لو عندك أي سؤال، احكيلي.
