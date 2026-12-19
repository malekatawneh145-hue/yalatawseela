-- لوحة الإدارة: صلاحيات (مالك / دعم)، سجل مين عمل شو، خريطة الكباتن المباشرة، تاريخ انتهاء الأوراق
-- ما في حذف لأي بيانات. أعمدة وجداول ودوال جديدة، وتعديل admin_set_settings (بس المالك بيغيّر الأسعار).

-- ===== الصلاحيات =====
alter table public.admins add column if not exists role text not null default 'owner';
alter table public.admins drop constraint if exists admins_role_check;
alter table public.admins add constraint admins_role_check check (role in ('owner', 'support'));
alter table public.admins add column if not exists name text;

create or replace function public.admin_role()
returns text language sql stable security definer set search_path to 'public' as $$
  select role from admins where id = auth.uid()
$$;
revoke execute on function public.admin_role() from public, anon;
grant execute on function public.admin_role() to authenticated;

-- ===== سجل الإدارة =====
create table if not exists public.admin_audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  admin_id uuid,
  tbl text not null,
  op text not null,
  row_id text,
  changes jsonb
);
create index if not exists admin_audit_at on public.admin_audit (at desc);
alter table public.admin_audit enable row level security;
grant select on public.admin_audit to authenticated;
drop policy if exists "admin reads audit" on public.admin_audit;
create policy "admin reads audit" on public.admin_audit for select to authenticated using (is_admin());

-- بيسجّل أي تغيير بيعمله حساب إدارة (القديم والجديد للأعمدة اللي تغيّرت بس)
create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare o jsonb; n jsonb; ch jsonb := '{}'::jsonb; k text;
begin
  if auth.uid() is null or not exists (select 1 from admins where id = auth.uid()) then return null; end if;
  o := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k not in ('cur_lat', 'cur_lng', 'loc_updated_at', 'updated_at') and (o -> k) is distinct from (n -> k) then
        ch := ch || jsonb_build_object(k, jsonb_build_array(o -> k, n -> k));
      end if;
    end loop;
    if ch = '{}'::jsonb then return null; end if;
  else
    ch := coalesce(n, o);
  end if;
  insert into admin_audit (admin_id, tbl, op, row_id, changes)
  values (auth.uid(), tg_table_name, tg_op, coalesce(n ->> 'id', o ->> 'id', n ->> 'key', o ->> 'key'), ch);
  return null;
end $$;
revoke execute on function public.audit_admin_change() from public, anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['drivers', 'customers', 'fare_settings', 'app_config', 'announcements', 'complaints', 'trips', 'deletion_requests', 'promo_codes', 'admins'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists audit_admin on public.%I', t);
      execute format('create trigger audit_admin after insert or update or delete on public.%I for each row execute function public.audit_admin_change()', t);
    end if;
  end loop;
end $$;

-- ===== خريطة الكباتن المباشرة =====
create or replace function public.admin_live_drivers()
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(json_build_object('id', d.id, 'name', coalesce(d.first_name, d.name), 'phone', d.phone, 'status', d.status,
            'lat', d.cur_lat, 'lng', d.cur_lng, 'seen_s', floor(extract(epoch from now() - d.loc_updated_at)),
            'on_trip', exists (select 1 from trips t where t.driver_id = d.id and t.status in ('coming', 'arrived', 'started')))), '[]'::json)
          from drivers d
          where d.approval = 'approved' and d.cur_lat is not null and d.loc_updated_at > now() - interval '30 minutes');
end $$;
revoke execute on function public.admin_live_drivers() from public, anon;
grant execute on function public.admin_live_drivers() to authenticated;

-- ===== 25: تاريخ انتهاء أوراق الكابتن =====
alter table public.drivers add column if not exists license_expires date;
alter table public.drivers add column if not exists papers_expires date;

-- كل يوم: الكابتن اللي انتهت رخصته أو أوراق سيارته بيتوقف لحاله لحد ما يجدد
create or replace function public.check_doc_expiry()
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  update drivers set approval = 'suspended', status = 'offline',
         reject_reason = 'انتهت صلاحية ' || case when license_expires < current_date then 'الرخصة' else 'أوراق السيارة' end || '. جدّدها وارفعها من جديد.'
  where approval = 'approved' and (license_expires < current_date or papers_expires < current_date);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.check_doc_expiry() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'yl-doc-expiry';
select cron.schedule('yl-doc-expiry', '23 1 * * *', 'select public.check_doc_expiry()');

create or replace function public.my_car()
returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object('type', c.type, 'color', c.color, 'plate', c.plate, 'home_until', d.home_until, 'home_lat', d.home_lat, 'home_lng', d.home_lng,
         'license_expires', d.license_expires, 'papers_expires', d.papers_expires)
  from drivers d left join cars c on c.driver_id = d.id where d.auth_id = auth.uid() limit 1
$$;

CREATE OR REPLACE FUNCTION public.admin_set_settings(p_opening_fee integer, p_min_fare integer, p_free_km numeric, p_per_km integer, p_wait_free_minutes numeric, p_wait_per_minute integer, p_commission_percent numeric, p_support_phone text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_opening_fee < 0 or p_min_fare < 0 or p_free_km < 0 or p_per_km < 0
     or p_wait_free_minutes < 0 or p_wait_per_minute < 0
     or p_commission_percent < 0 or p_commission_percent > 50 then
    raise exception 'bad_value';
  end if;
  update fare_settings set opening_fee = p_opening_fee, min_fare = p_min_fare, free_km = p_free_km,
         per_km = p_per_km, wait_free_minutes = p_wait_free_minutes, wait_per_minute = p_wait_per_minute;
  insert into app_config (key, value) values ('commission_percent', p_commission_percent::text)
    on conflict (key) do update set value = excluded.value;
  if coalesce(trim(p_support_phone), '') <> '' then
    insert into app_config (key, value) values ('support_phone', trim(p_support_phone))
      on conflict (key) do update set value = excluded.value;
  end if;
end $function$
;

notify pgrst, 'reload schema';
