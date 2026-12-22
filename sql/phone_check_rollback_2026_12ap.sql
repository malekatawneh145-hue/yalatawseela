-- 🔴 طارئ: إلغاء قيود الهاتف من input_validation_2026_12ao
-- السبب: NOT VALID كان بيخلّي الصفوف القديمة، بس أي UPDATE على الصف بيرجّع فحصها كلها، فأي كابتن رقمه مش 09 بيفشل set_my_online / update_my_location
-- الحل المؤقت: إزالة قيود الهاتف. الحل الدائم ترك للجلسة الثانية (phone_check_2026_12ar بـclaude/customer-home — trigger بيفحص الرقم بس لما يتغيّر)
alter table public.drivers   drop constraint if exists drivers_phone_chk;
alter table public.customers drop constraint if exists customers_phone_chk;
alter table public.captains  drop constraint if exists captains_phone_chk;
alter table public.orders    drop constraint if exists orders_rider_phone_chk;
