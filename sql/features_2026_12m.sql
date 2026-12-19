-- دفعة ميزات: حذف الحساب (طلب)، الشكاوي، إعلانات الإدارة، الأماكن المحفوظة بالحساب، الكباتن المحظورين
-- ما في حذف لأي بيانات موجودة. كله جداول ودوال جديدة.

-- ===== 19: طلب حذف الحساب =====
-- الحساب بيتوقف فوراً، والحذف الفعلي بتعمله الإدارة (بعد ما تتأكد) خلال 30 يوم
create table if not exists public.deletion_requests (
  id bigserial primary key,
  user_id uuid not null,
  app text not null check (app in ('passenger', 'captain')),
  reason text,
  at timestamptz not null default now(),
  done boolean not null default false
);
alter table public.deletion_requests enable row level security;
grant select, update on public.deletion_requests to authenticated;
drop policy if exists "admin reads deletions" on public.deletion_requests;
create policy "admin reads deletions" on public.deletion_requests for select to authenticated using (is_admin());
drop policy if exists "admin marks deletions" on public.deletion_requests;
create policy "admin marks deletions" on public.deletion_requests for update to authenticated using (is_admin()) with check (is_admin());

create or replace function public.request_account_deletion(p_app text, p_reason text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  if p_app not in ('passenger', 'captain') then raise exception 'bad_app'; end if;
  if not exists (select 1 from deletion_requests where user_id = auth.uid() and app = p_app and not done) then
    insert into deletion_requests (user_id, app, reason) values (auth.uid(), p_app, left(nullif(trim(p_reason), ''), 300));
  end if;
  if p_app = 'passenger' then
    update customers set blocked = true where auth_id = auth.uid();
  else
    update drivers set approval = 'suspended', status = 'offline' where auth_id = auth.uid();
  end if;
end $$;
revoke execute on function public.request_account_deletion(text, text) from public, anon;
grant execute on function public.request_account_deletion(text, text) to authenticated;

-- ===== 18: الشكاوي =====
create table if not exists public.complaints (
  id bigserial primary key,
  user_id uuid not null,
  app text not null check (app in ('passenger', 'captain')),
  trip_id uuid,
  kind text not null,
  body text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  admin_note text,
  at timestamptz not null default now()
);
create index if not exists complaints_user on public.complaints (user_id, at desc);
alter table public.complaints enable row level security;
grant select on public.complaints to authenticated;
drop policy if exists "own or admin reads complaints" on public.complaints;
create policy "own or admin reads complaints" on public.complaints for select to authenticated
  using (user_id = (select auth.uid()) or is_admin());

create or replace function public.send_complaint(p_app text, p_kind text, p_body text, p_trip uuid default null)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v_id bigint; v_body text := left(nullif(trim(p_body), ''), 1000);
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  if v_body is null then raise exception 'empty'; end if;
  if (select count(*) from complaints where user_id = auth.uid() and at > now() - interval '1 day') >= 5 then
    raise exception 'too_many_complaints';
  end if;
  -- الرحلة لازم تكون إله (زبون أو كابتن)، غير هيك منتجاهلها
  if p_trip is not null and not exists (
      select 1 from trips t join orders o on o.id = t.order_id
      left join customers c on c.id = o.customer_id left join drivers d on d.id = t.driver_id
      where t.id = p_trip and (c.auth_id = auth.uid() or d.auth_id = auth.uid())) then
    p_trip := null;
  end if;
  insert into complaints (user_id, app, trip_id, kind, body)
  values (auth.uid(), case when p_app = 'captain' then 'captain' else 'passenger' end, p_trip, left(coalesce(nullif(trim(p_kind), ''), 'ثاني'), 60), v_body)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.send_complaint(text, text, text, uuid) from public, anon;
grant execute on function public.send_complaint(text, text, text, uuid) to authenticated;

create or replace function public.admin_complaints()
returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(json_agg(x order by x.status = 'closed', x.at desc), '[]'::json) from (
    select k.id, k.app, k.kind, k.body, k.status, k.admin_note, k.at, k.trip_id,
           coalesce(c.name, d.name) who, coalesce(c.phone, d.phone) phone
    from complaints k
    left join customers c on k.app = 'passenger' and c.auth_id = k.user_id
    left join drivers d on k.app = 'captain' and d.auth_id = k.user_id
    order by k.at desc limit 200) x);
end $$;
revoke execute on function public.admin_complaints() from public, anon;
grant execute on function public.admin_complaints() to authenticated;

create or replace function public.admin_close_complaint(p_id bigint, p_note text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  update complaints set status = 'closed', admin_note = left(nullif(trim(p_note), ''), 500) where id = p_id;
end $$;
revoke execute on function public.admin_close_complaint(bigint, text) from public, anon;
grant execute on function public.admin_close_complaint(bigint, text) to authenticated;

-- ===== 54: إعلانات من الإدارة =====
create table if not exists public.announcements (
  id bigserial primary key,
  audience text not null check (audience in ('passenger', 'captain', 'all')),
  title text not null,
  body text,
  active boolean not null default true,
  until timestamptz,
  at timestamptz not null default now()
);
alter table public.announcements enable row level security;
grant select, insert, update on public.announcements to authenticated;
grant usage on sequence public.announcements_id_seq to authenticated;
drop policy if exists "read active announcements" on public.announcements;
create policy "read active announcements" on public.announcements for select to authenticated
  using ((active and (until is null or until > now())) or is_admin());
drop policy if exists "admin writes announcements" on public.announcements;
create policy "admin writes announcements" on public.announcements for insert to authenticated with check (is_admin());
drop policy if exists "admin edits announcements" on public.announcements;
create policy "admin edits announcements" on public.announcements for update to authenticated using (is_admin()) with check (is_admin());

-- ===== 52 + 55: الأماكن المحفوظة بحساب الزبون =====
create table if not exists public.saved_places (
  user_id uuid not null default auth.uid(),
  k text not null,
  name text,
  lat double precision not null,
  lng double precision not null,
  at timestamptz not null default now(),
  primary key (user_id, k)
);
alter table public.saved_places enable row level security;
grant select, insert, update, delete on public.saved_places to authenticated;
drop policy if exists "own places" on public.saved_places;
create policy "own places" on public.saved_places for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.saved_places_limit()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  new.k := left(new.k, 40); new.name := left(new.name, 80);
  if (select count(*) from saved_places where user_id = new.user_id and k <> new.k) >= 20 then
    raise exception 'too_many_places';
  end if;
  return new;
end $$;
revoke execute on function public.saved_places_limit() from public, anon, authenticated;
drop trigger if exists saved_places_limit on public.saved_places;
create trigger saved_places_limit before insert on public.saved_places for each row execute function public.saved_places_limit();

-- ===== 49: الكباتن اللي حظرهم الزبون (مع فك الحظر) =====
create or replace function public.my_blocked_captains()
returns json language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(json_build_object('driver_id', d.id, 'name', split_part(coalesce(d.first_name, d.name, ''), ' ', 1),
         'car', concat_ws(' ', d.car_type, d.plate), 'at', x.at) order by x.at desc), '[]'::json)
  from (select r.driver_id, max(r.created_at) at from trip_ratings r
        where r.customer_id = my_customer_id() and r.blocked group by r.driver_id) x
  join drivers d on d.id = x.driver_id
$$;
revoke execute on function public.my_blocked_captains() from public, anon;
grant execute on function public.my_blocked_captains() to authenticated;

create or replace function public.unblock_captain(p_driver uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  update trip_ratings set blocked = false where customer_id = my_customer_id() and driver_id = p_driver and blocked;
end $$;
revoke execute on function public.unblock_captain(uuid) from public, anon;
grant execute on function public.unblock_captain(uuid) to authenticated;

notify pgrst, 'reload schema';
