# ⚠️ ملاحظة مهمة

قيود الهاتف في هذا الملف (`drivers_phone_chk`, `customers_phone_chk`, `captains_phone_chk`, `orders_rider_phone_chk`) تم **إزالتها** يوم 2026-12-22.

**السبب:** `NOT VALID` كان يتخطّى الصفوف القديمة عند الإضافة، لكن أي `UPDATE` على الصف كان يُعيد فحصها كلها — ففشلت `set_my_online` و `update_my_location` على كباتن أرقامهم قديمة (3 من 4).

**البديل الحالي:** trigger اسمه `phone_guard` على جداول `drivers/captains/customers` يفحص الهاتف **فقط عند تغييره** (مطبّق من فرع `claude/customer-home`، ملف `sql/phone_check_2026_12ar.sql`).

**لا تعيد تطبيق قسم قيود الهاتف من هذا الملف.** باقي القيود (الاسم، الإيميل، اللوحة، البودي، إلخ) آمنة.
