-- تسجيل الأخطاء — دفعة 12i (2026-12-19)
-- لما يصير خطأ بتطبيق الزبون أو الكابتن أو الإدارة بينحفظ هون، والأدمن بيشوفه بلوحة الإدارة.
-- حدود: 30 خطأ بالساعة لكل مستخدم، 300 بالساعة لكل اللي مش مسجّلين، ونفس الخطأ ما بيتكرّر خلال 10 دقايق.
-- الأخطاء الأقدم من 30 يوم بتنمسح لحالها مع النسخة الاحتياطية اليومية (سجل الأخطاء بس).

create table if not exists public.client_errors (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id uuid,
  app text not null,
  msg text not null,
  src text,
  line int,
  stack text,
  url text,
  ua text
);
create index if not exists client_errors_at on public.client_errors (at desc);
create index if not exists client_errors_user_at on public.client_errors (user_id, at);
alter table public.client_errors enable row level security;
grant select on public.client_errors to authenticated;  -- السياسة تحت بتخلّي الأدمن بس يشوف
drop policy if exists "admin reads errors" on public.client_errors;
create policy "admin reads errors" on public.client_errors for select to authenticated using (is_admin());

create or replace function public.log_client_error(p_app text, p_msg text, p_src text default null, p_line int default null,
  p_stack text default null, p_url text default null, p_ua text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_msg text := left(coalesce(nullif(trim(p_msg), ''), '?'), 500);
begin
  if p_app not in ('passenger', 'captain', 'admin') then return; end if;
  if v_uid is null then
    if (select count(*) from client_errors where user_id is null and at > now() - interval '1 hour') >= 300 then return; end if;
  else
    if (select count(*) from client_errors where user_id = v_uid and at > now() - interval '1 hour') >= 30 then return; end if;
  end if;
  if exists (select 1 from client_errors where user_id is not distinct from v_uid and msg = v_msg
             and at > now() - interval '10 minutes') then return; end if;
  insert into client_errors (user_id, app, msg, src, line, stack, url, ua)
  values (v_uid, p_app, v_msg, left(p_src, 300), p_line, left(p_stack, 2000), left(p_url, 300), left(p_ua, 300));
end $$;
revoke execute on function public.log_client_error(text, text, text, int, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, int, text, text, text) to anon, authenticated;

-- تنظيف سجل الأخطاء القديم مع النسخة اليومية
create or replace function backup.take_snapshot()
returns int language plpgsql security definer set search_path = public, backup as $$
declare t text; n int; d jsonb; ts timestamptz := now(); c int := 0;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename not in ('client_errors', 'promo_attempts') order by 1 loop
    execute format('select count(*)::int, coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t) into n, d;
    insert into backup.snapshots (taken_at, tbl, row_count, data) values (ts, t, n, d);
    c := c + 1;
  end loop;
  delete from backup.snapshots where taken_at < now() - interval '30 days';
  delete from public.client_errors where at < now() - interval '30 days';
  return c;
end $$;
revoke all on function backup.take_snapshot() from public, anon, authenticated;
