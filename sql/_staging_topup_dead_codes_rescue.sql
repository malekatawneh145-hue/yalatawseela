-- 🧪 مُجهّز على staging فقط — لا يُنفّذ على القاعدة الحقيقية إلا بموافقة صاحب المشروع
--
-- المشكلة:
--   كودين انصدروا 22-12 الساعة 17:37 UTC وانحفظوا بـtopup_codes:
--     7KVQA97NRXMP9M3A  (100 ل.س)
--     LC23EZU36FBDUJPD  (200 ل.س)
--   بعد تحديث topup_fix_2026_12as، دالتا redeem_captain_code و cancel_topup_code
--   صاروا يدوّروا بـpromo_codes. فالكودين الموجودين بـtopup_codes:
--     • الكابتن ما بيقدر يصرفهم (promo_codes ما فيها الكود)
--     • صاحب المشروع ما بيقدر يلغيهم من تطبيق الشحن (نفس السبب)
--
-- الحل: هجرة الأكواد النشطة من topup_codes إلى promo_codes، بشكل idempotent،
--   مع تعليم الكود بـtopup_codes إنه هاجر لحتى ما تنعاد الهجرة لو انشغّل الـscript مرتين.

begin;

-- ١) عمود migrated_at (idempotent)
alter table public.topup_codes add column if not exists migrated_at timestamptz;

-- ٢) هجرة الكودين النشطين فقط (غير مستعملين وغير ملغيين وغير منتهية صلاحيتهم)
--    + on conflict do nothing: لو الكود موجود بـpromo_codes مسبقاً، ما نسحب
insert into public.promo_codes (code, amount, target, max_uses, per_customer, active, expires_at, note, created_at)
select tc.code, tc.amount, 'captain', 1, 1, true, tc.expires_at,
       'كود حوالة يلا توصيله (هُجر من topup_codes)', tc.issued_at
from public.topup_codes tc
where tc.used_at is null
  and tc.cancelled_at is null
  and tc.expires_at > now()
  and tc.migrated_at is null
on conflict (code) do nothing;

-- ٣) علّم الصفوف المهاجرة (بس اللي فعلاً انضافت أو موجودة أصلاً بـpromo_codes)
update public.topup_codes
   set migrated_at = now()
 where migrated_at is null
   and used_at is null
   and cancelled_at is null
   and exists (select 1 from public.promo_codes pc where pc.code = topup_codes.code);

-- ٤) تحقّق بعد التنفيذ: لازم الاثنين موجودين بالاتنين
-- select code, amount, 'topup_codes' tbl from topup_codes where code in ('7KVQA97NRXMP9M3A','LC23EZU36FBDUJPD')
-- union all
-- select code, amount, 'promo_codes' tbl from promo_codes where code in ('7KVQA97NRXMP9M3A','LC23EZU36FBDUJPD');

commit;
