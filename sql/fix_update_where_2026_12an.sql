-- تصليح: admin_set_settings كان بيعمل UPDATE بدون WHERE، وSupabase بيرفضه (sql_safe_updates)
create or replace function public.admin_set_settings(p_opening_fee integer, p_min_fare integer, p_free_km numeric, p_per_km integer, p_wait_free_minutes numeric, p_wait_per_minute integer, p_commission_percent numeric, p_support_phone text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if admin_role() <> 'owner' then raise exception 'owner_only'; end if;
  if p_opening_fee < 0 or p_min_fare < 0 or p_free_km < 0 or p_per_km < 0
     or p_wait_free_minutes < 0 or p_wait_per_minute < 0
     or p_commission_percent < 0 or p_commission_percent > 50 then
    raise exception 'bad_value';
  end if;
  update fare_settings set opening_fee = p_opening_fee, min_fare = p_min_fare, free_km = p_free_km,
         per_km = p_per_km, wait_free_minutes = p_wait_free_minutes, wait_per_minute = p_wait_per_minute
   where id is not null;
  insert into app_config (key, value) values ('commission_percent', p_commission_percent::text)
    on conflict (key) do update set value = excluded.value;
  if coalesce(trim(p_support_phone), '') <> '' then
    insert into app_config (key, value) values ('support_phone', trim(p_support_phone))
      on conflict (key) do update set value = excluded.value;
  end if;
end $$;
