-- رجوع عن sql/customer_wallet_2026_12ag.sql
drop function if exists public.my_customer_wallet();
drop function if exists public.admin_customer_wallet_add(uuid, numeric, text);
drop function if exists public.redeem_customer_balance_code(text);
drop view if exists public.customer_wallet_balance;
drop table if exists public.customer_wallet_transactions;
alter table public.promo_codes drop constraint if exists promo_codes_target_check;
alter table public.promo_codes add constraint promo_codes_target_check check (target in ('customer', 'captain'));
alter table public.promo_redemptions drop constraint if exists promo_redemptions_kind_check;
alter table public.promo_redemptions drop column if exists kind;
-- promo_validate و admin_promo_list و admin_promo_save و admin_customers بدها ترجع لنسختهم الأصلية
-- (هي محفوظة بـ promo_admin_2026_12ac.sql و admin_people_2026_12aa.sql)
notify pgrst, 'reload schema';
