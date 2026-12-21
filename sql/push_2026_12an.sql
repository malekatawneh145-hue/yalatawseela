-- إشعارات خارجية (بتوصل والتطبيق مسكّر): للزبون والكابتن + إرسال من لوحة الإدارة
-- بدها: دالة push منشورة (tools/push/index.ts) + سر اسمه push_hook_secret بالـ vault. الخطوات: docs/push.md
create extension if not exists pg_net;

-- كل موبايل مفعّل الإشعارات. ما حدا بيقرأه من التطبيق، بس الدوال
create table if not exists public.push_subs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null check (app in ('passenger', 'captain')),
  kind text not null check (kind in ('web', 'fcm')),
  endpoint text not null check (length(endpoint) between 20 and 1000),
  p256dh text, auth text,
  duty boolean not null default true, -- الكابتن حاطط حاله "متصل" (ما بيتغيّر لما الشاشة تنطفي)
  at timestamptz not null default now(),
  unique (endpoint, app)
);
create index if not exists push_subs_user on public.push_subs (user_id, app);

-- سجل اللي انبعت من اللوحة
create table if not exists public.push_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  admin_id uuid,
  audience text not null check (audience in ('all', 'passenger', 'captain', 'one')),
  phone text, title text not null, body text, promo text,
  started_at timestamptz, sent int, failed int
);

-- منع التكرار: نفس الحدث ما بيوصل مرتين لنفس الشخص
create table if not exists public.push_sent (
  ref text not null, user_id uuid not null, at timestamptz not null default now(),
  primary key (ref, user_id)
);

alter table public.push_subs enable row level security;
alter table public.push_log enable row level security;
alter table public.push_sent enable row level security;
revoke all on public.push_subs, public.push_log, public.push_sent from anon, authenticated;
grant select on public.push_log to authenticated;
drop policy if exists "admin reads push log" on public.push_log;
create policy "admin reads push log" on public.push_log for select to authenticated using (is_admin());

-- ===== من التطبيق =====
create or replace function public.push_save(p_app text, p_kind text, p_endpoint text, p_p256dh text default null, p_auth text default null, p_duty boolean default true)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  if p_app not in ('passenger', 'captain') or p_kind not in ('web', 'fcm') then raise exception 'bad_input'; end if;
  -- بس سيرفرات الإشعارات المعروفة (حتى ما حدا يخلّي سيرفرنا يبعت لعنوان من عنده)
  if p_kind = 'web' and (p_p256dh is null or p_auth is null or p_endpoint !~
     '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/') then
    raise exception 'bad_endpoint';
  end if;
  insert into push_subs (user_id, app, kind, endpoint, p256dh, auth, duty)
  values (auth.uid(), p_app, p_kind, p_endpoint, p_p256dh, p_auth, coalesce(p_duty, true))
  on conflict (endpoint, app) do update set user_id = excluded.user_id, kind = excluded.kind,
    p256dh = excluded.p256dh, auth = excluded.auth, duty = excluded.duty, at = now();
  -- لحد 10 أجهزة للشخص
  delete from push_subs where id in (select id from push_subs where user_id = auth.uid() order by at desc, id desc offset 10);
end $$;

create or replace function public.push_drop(p_endpoint text)
returns void language sql security definer set search_path to 'public' as $$
  delete from push_subs where endpoint = p_endpoint and user_id = auth.uid()
$$;

create or replace function public.push_duty(p_on boolean)
returns void language sql security definer set search_path to 'public' as $$
  update push_subs set duty = p_on where user_id = auth.uid() and app = 'captain' and duty is distinct from p_on
$$;

-- ===== من لوحة الإدارة =====
create or replace function public._push_audience(p_audience text, p_phone text)
returns setof public.push_subs language sql stable security definer set search_path to 'public' as $$
  select s.* from push_subs s
  left join customers c on s.app = 'passenger' and c.auth_id = s.user_id
  left join drivers d on s.app = 'captain' and d.auth_id = s.user_id
  where not coalesce(c.blocked, false) and coalesce(d.approval, '') <> 'suspended'
    and case p_audience when 'all' then true
             when 'one' then length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 9
              and right(regexp_replace(coalesce(c.phone, d.phone, ''), '\D', '', 'g'), 9) = right(regexp_replace(p_phone, '\D', '', 'g'), 9)
             else s.app = p_audience end
$$;

create or replace function public.admin_push_count(p_audience text, p_phone text default null)
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select json_build_object('people', count(distinct user_id), 'devices', count(*)) from _push_audience(p_audience, p_phone));
end $$;

create or replace function public.admin_push_start(p_audience text, p_title text, p_body text default null, p_phone text default null, p_promo text default null)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v_id bigint; v_title text := left(trim(coalesce(p_title, '')), 80); v_body text := left(nullif(trim(p_body), ''), 300); v_promo text := upper(nullif(trim(p_promo), ''));
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if v_title = '' then raise exception 'no_title'; end if;
  if p_audience is null or p_audience not in ('all', 'passenger', 'captain', 'one') then raise exception 'bad_audience'; end if;
  if v_promo is not null and not exists (select 1 from promo_codes where code = v_promo and active and (expires_at is null or expires_at > now())) then
    raise exception 'bad_promo';
  end if;
  -- كبسة بالغلط مرتين
  if exists (select 1 from push_log where audience = p_audience and phone is not distinct from nullif(trim(p_phone), '')
             and title = v_title and body is not distinct from v_body and at > now() - interval '2 minutes') then
    raise exception 'duplicate';
  end if;
  insert into push_log (admin_id, audience, phone, title, body, promo)
  values (auth.uid(), p_audience, nullif(trim(p_phone), ''), v_title, v_body, v_promo) returning id into v_id;
  return v_id;
end $$;

-- ===== للمرسل (service_role بس) =====
-- شو نبعت ولمين. kind: admin (رقم السجل)، order (طلب جديد)، order_end، trip، chat
create or replace function public.push_job(p_kind text, p_ref text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_title text; v_body text; v_tag text := 'ride'; v_url text := './'; v_ttl int := 600; v_live boolean := true;
        v_ref text := p_kind || ':' || p_ref; v_app text; v_to uuid[]; v_subs jsonb;
        l push_log%rowtype; o orders%rowtype; t trips%rowtype; m messages%rowtype; v_cust uuid; v_drv uuid; v_name text; v_rad numeric;
begin
  if p_kind = 'admin' then
    update push_log set started_at = now() where id = p_ref::bigint and started_at is null returning * into l;
    if l.id is null then return null; end if;
    select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)) into v_subs
    from _push_audience(l.audience, l.phone);
    return jsonb_build_object('title', l.title, 'body', coalesce(l.body, ''), 'tag', 'admin-' || l.id, 'ttl', 86400, 'live', false,
      'url', case when l.promo is null then './' else './?promo=' || l.promo end, 'subs', coalesce(v_subs, '[]'::jsonb));

  elsif p_kind = 'order' then
    select * into o from orders where id = p_ref::uuid;
    if o.id is null or o.status <> 'pending' or o.created_at < now() - interval '170 seconds' or o.pickup_lat is null then return null; end if;
    -- نفس توسيع الدائرة تبع available_orders
    v_rad := case when o.created_at > now() - interval '50 seconds' then 3 when o.created_at > now() - interval '110 seconds' then 6 else 10 end;
    v_app := 'captain'; v_tag := 'order'; v_ttl := 120;
    v_title := 'طلب جديد 🚕';
    v_body := 'من ' || coalesce(o.pickup_name, '-') || case when o.dest_lat is null then ' · بدون وجهة (بالعداد)' else ' لـ ' || coalesce(o.dest_name, '-') || coalesce(' · ' || o.price::int, '') end;
    select array_agg(d.auth_id) into v_to from drivers d
    where d.approval = 'approved' and d.cur_lat is not null
      and wallet_ok(d.auth_id) -- رصيده خلص: ما بيوصله طلبات (sql/wallet_stop_2026_12ao.sql)
      and d.loc_updated_at > now() - interval '3 hours' -- شاشته مطفية بس لسا بالشغل (duty)
      and km_between(d.cur_lat, d.cur_lng, o.pickup_lat, o.pickup_lng) <= least(coalesce(d.max_radius_km, 10), v_rad)
      and not exists (select 1 from trips x where x.driver_id = d.id and x.status in ('coming', 'arrived', 'started'))
      and not exists (select 1 from customers c where c.id = o.customer_id and c.auth_id = d.auth_id)
      and not blocked_pair(o.customer_id, d.id)
      and (d.home_until is null or d.home_until < now() or d.home_lat is null or (o.dest_lat is not null
           and km_between(o.dest_lat, o.dest_lng, d.home_lat, d.home_lng) < km_between(d.cur_lat, d.cur_lng, d.home_lat, d.home_lng) - 1));

  elsif p_kind = 'order_end' then -- ما حدا قبل الطلب
    select * into o from orders where id = p_ref::uuid;
    if o.id is null or o.status <> 'cancelled' then return null; end if;
    v_app := 'passenger'; v_title := 'ما لقينا كابتن فاضي'; v_body := 'كل الكباتن القريبين مشغولين هلأ. جرّب اطلب كمان مرة.';
    v_to := array(select auth_id from customers where id = o.customer_id);

  elsif p_kind = 'trip' then
    select * into t from trips where id = p_ref::uuid;
    if t.id is null or t.updated_at < now() - interval '15 minutes' then return null; end if;
    select * into o from orders where id = t.order_id;
    select auth_id into v_cust from customers where id = o.customer_id;
    select auth_id, name into v_drv, v_name from drivers where id = t.driver_id;
    v_ref := v_ref || ':' || t.status;
    v_app := 'passenger'; v_to := array[v_cust];
    if t.status = 'coming' then v_title := 'لقينالك كابتن 🚕'; v_body := coalesce(v_name, 'الكابتن') || ' جاي عليك';
    elsif t.status = 'arrived' then v_title := 'الكابتن وصل 📍'; v_body := 'الكابتن ناطرك بمكانك';
    elsif t.status = 'cancelled' and coalesce(o.cancel_reason, '') ~ '^(الكابتن:|انلغت تلقائياً)' then v_title := 'انلغت الرحلة'; v_body := 'الكابتن ما قدر يكمّل. فيك تطلب سيارة تانية.';
    elsif t.status = 'cancelled' then v_app := 'captain'; v_to := array[v_drv]; v_tag := 'trip'; v_title := 'انلغت الرحلة'; v_body := 'رحلة ' || coalesce(o.pickup_name, '-') || ' انلغت، لا تكمّل عليها.';
    else return null; end if;

  elsif p_kind = 'chat' then
    select * into m from messages where id = p_ref::bigint;
    if m.id is null or m.at < now() - interval '15 minutes' then return null; end if;
    select * into t from trips where id = m.trip_id;
    v_tag := 'chat'; v_title := 'رسالة جديدة 💬'; v_body := left(m.body, 150);
    if m.from_driver then v_app := 'passenger'; v_to := array(select c.auth_id from orders x join customers c on c.id = x.customer_id where x.id = t.order_id);
    else v_app := 'captain'; v_to := array(select auth_id from drivers where id = t.driver_id); end if;
  else
    return null;
  end if;

  -- مرة وحدة لكل شخص عن كل حدث (منحسب بس اللي عنده موبايل مفعّل)
  with tgt as (select distinct s.user_id from push_subs s where s.user_id = any(v_to) and s.app = v_app and (p_kind <> 'order' or s.duty)),
       ins as (insert into push_sent (ref, user_id) select v_ref, user_id from tgt on conflict do nothing returning user_id)
  select jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into v_subs
  from push_subs s join ins on ins.user_id = s.user_id where s.app = v_app;
  if v_subs is null then return null; end if;
  return jsonb_build_object('title', v_title, 'body', v_body, 'tag', v_tag, 'ttl', v_ttl, 'live', v_live, 'url', v_url, 'subs', v_subs);
end $$;

-- نتيجة الإرسال: منسجّل العدد ومنشيل الموبايلات اللي حذفت التطبيق
create or replace function public.push_result(p_kind text, p_ref text, p_sent int, p_failed int, p_dead bigint[])
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  delete from push_subs where id = any(p_dead);
  if p_kind = 'admin' then update push_log set sent = p_sent, failed = p_failed where id = p_ref::bigint; end if;
end $$;

-- ===== الأحداث التلقائية =====
-- أي خطأ هون ما بيأثر عالطلب ولا الرحلة
create or replace function public._push_fire(p_kind text, p_ref text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_s text;
begin
  select decrypted_secret into v_s from vault.decrypted_secrets where name = 'push_hook_secret';
  if v_s is null then return; end if;
  perform net.http_post(url := 'https://lwlnavdeagdosnmbjiyr.supabase.co/functions/v1/push',
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', v_s),
    body := jsonb_build_object('kind', p_kind, 'ref', p_ref), timeout_milliseconds := 20000);
exception when others then null;
end $$;

create or replace function public._push_on_event()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_table_name = 'messages' then
    perform _push_fire('chat', new.id::text);
  elsif tg_table_name = 'trips' then
    if tg_op = 'INSERT' or new.status is distinct from old.status then
      if new.status in ('coming', 'arrived', 'cancelled') then perform _push_fire('trip', new.id::text); end if;
    end if;
  elsif tg_op = 'INSERT' then
    if new.status = 'pending' then perform _push_fire('order', new.id::text); end if;
  elsif new.status = 'cancelled' and old.status = 'pending' and new.cancel_reason like 'انتهت المهلة%' then
    perform _push_fire('order_end', new.id::text);
  end if;
  return null;
end $$;

drop trigger if exists push_event on public.orders;
create trigger push_event after insert or update of status on public.orders for each row execute function _push_on_event();
drop trigger if exists push_event on public.trips;
create trigger push_event after insert or update of status on public.trips for each row execute function _push_on_event();
drop trigger if exists push_event on public.messages;
create trigger push_event after insert on public.messages for each row execute function _push_on_event();

-- طلب حذف حساب: منوقّف إشعاراته فوراً
create or replace function public._push_on_delete_request()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin delete from push_subs where user_id = new.user_id and app = new.app; return null; end $$;
drop trigger if exists push_forget on public.deletion_requests;
create trigger push_forget after insert on public.deletion_requests for each row execute function _push_on_delete_request();

-- كل دقيقة: الطلب اللي لسا ما انقبل بيوصل لكباتن أبعد شوي (3 ← 6 ← 10 كم)
create or replace function public.push_tick()
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform _push_fire('order', id::text) from orders where status = 'pending' and created_at between now() - interval '170 seconds' and now() - interval '50 seconds';
  delete from push_sent where at < now() - interval '1 day';
end $$;
select cron.schedule('push-tick', '* * * * *', 'select public.push_tick()');

-- ===== الصلاحيات =====
revoke all on function push_save(text, text, text, text, text, boolean), push_drop(text), push_duty(boolean), _push_audience(text, text),
  admin_push_count(text, text), admin_push_start(text, text, text, text, text), push_job(text, text), push_result(text, text, int, int, bigint[]),
  _push_fire(text, text), _push_on_event(), _push_on_delete_request(), push_tick() from public, anon, authenticated;
grant execute on function push_save(text, text, text, text, text, boolean), push_drop(text), push_duty(boolean),
  admin_push_count(text, text), admin_push_start(text, text, text, text, text) to authenticated;
grant execute on function push_job(text, text), push_result(text, text, int, int, bigint[]) to service_role;
