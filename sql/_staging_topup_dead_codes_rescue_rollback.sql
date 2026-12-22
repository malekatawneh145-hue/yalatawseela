-- 🧪 rollback للملف _staging_topup_dead_codes_rescue.sql
-- يحذف الكودين من promo_codes فقط لو ما انصرفوا بعد، ويرجّع migrated_at=null بـtopup_codes.

begin;

-- احذف من promo_codes فقط لو ما انصرفوا (لحتى ما نكسر رصيد صرفوا بعد)
delete from public.promo_codes
 where code in ('7KVQA97NRXMP9M3A','LC23EZU36FBDUJPD')
   and target = 'captain'
   and not exists (select 1 from promo_redemptions pr where pr.code = promo_codes.code);

-- رجّع migrated_at
update public.topup_codes
   set migrated_at = null
 where code in ('7KVQA97NRXMP9M3A','LC23EZU36FBDUJPD');

commit;
