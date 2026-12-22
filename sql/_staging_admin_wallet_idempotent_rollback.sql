-- 🧪 rollback للملف _staging_admin_wallet_idempotent.sql
-- يحذف النسخة الجديدة (4 باراميترات) ويرجّع admin_wallet_add القديمة بالبصمة (3 باراميترات) فقط.
-- العمود operation_id بـwallet_transactions بيضل — إزالته يدوية لو بدك، لأنه ما بيأثر على القديم.

begin;

drop function if exists public.admin_wallet_add(uuid, uuid, numeric, text);

-- النسخة القديمة لازم تظل موجودة (البصمة القديمة 3 باراميترات) — ما نكتب create هون
-- لأنها موجودة أصلاً بـtopup_app_2026_12aq أو upgrade_2026_12b.

commit;
