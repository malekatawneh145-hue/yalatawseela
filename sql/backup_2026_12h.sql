-- نسخ احتياطية يومية — دفعة 12h (2026-12-19)
-- كل يوم الساعة 3:17 الفجر بتوقيت دمشق (00:17 UTC) بتنحفظ نسخة كاملة من كل جداول التطبيق
-- بجدول backup.snapshots (مخفي عن التطبيق وعن الإنترنت، بس صاحب المشروع بيوصله).
-- منحتفظ بآخر 30 نسخة يومية، والأقدم منها بتنمسح لحالها (النسخ بس، مش البيانات).

create schema if not exists backup;
revoke all on schema backup from public, anon, authenticated;

create table if not exists backup.snapshots (
  taken_at timestamptz not null,
  tbl text not null,
  row_count int not null,
  data jsonb not null,
  primary key (taken_at, tbl)
);
revoke all on backup.snapshots from public, anon, authenticated;

create or replace function backup.take_snapshot()
returns int language plpgsql security definer set search_path = public, backup as $$
declare t text; n int; d jsonb; ts timestamptz := now(); c int := 0;
begin
  for t in select tablename from pg_tables where schemaname = 'public' order by 1 loop
    execute format('select count(*)::int, coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t) into n, d;
    insert into backup.snapshots (taken_at, tbl, row_count, data) values (ts, t, n, d);
    c := c + 1;
  end loop;
  delete from backup.snapshots where taken_at < now() - interval '30 days';
  return c;
end $$;
revoke all on function backup.take_snapshot() from public, anon, authenticated;

-- الجدولة اليومية
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'yl-daily-backup';
select cron.schedule('yl-daily-backup', '17 0 * * *', 'select backup.take_snapshot()');

-- ===== كيف نرجّع جدول من نسخة (ما بينعمل إلا بموافقتك) =====
-- 1) شوف النسخ الموجودة:
--    select taken_at, tbl, row_count from backup.snapshots order by taken_at desc, tbl;
-- 2) شوف السجلات اللي بالنسخة بدون ما تغيّر اشي:
--    select * from jsonb_populate_recordset(null::public.orders,
--      (select data from backup.snapshots where tbl = 'orders' and taken_at = '<التاريخ>'));
-- 3) رجّع السجلات الناقصة بس (ما بتلمس الموجود)، والتريغرات موقّفة خلال الإرجاع:
--    begin; set local session_replication_role = replica;
--    insert into public.orders select * from jsonb_populate_recordset(null::public.orders,
--      (select data from backup.snapshots where tbl = 'orders' and taken_at = '<التاريخ>'))
--    on conflict (id) do nothing;
--    commit;
