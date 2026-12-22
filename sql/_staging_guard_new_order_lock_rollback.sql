-- 🧪 rollback لـ_staging_guard_new_order_lock.sql
-- يرجّع guard_new_order للنسخة بدون pg_advisory_xact_lock

create or replace function public.guard_new_order()
returns trigger language plpgsql set search_path to 'public' as $$
declare v_floor numeric;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  new.created_at := now();
  if exists (select 1 from customers where id = new.customer_id and blocked) then
    raise exception 'customer_blocked';
  end if;
  if exists (select 1 from trips t join drivers d on d.id = t.driver_id
             where d.auth_id = auth.uid() and t.status in ('coming', 'arrived', 'started')) then
    raise exception 'driver_on_trip';
  end if;
  if exists (
    select 1 from orders o left join trips t on t.order_id = o.id
    where o.customer_id = new.customer_id
      and ((o.status = 'pending' and o.created_at > now() - interval '3 minutes')
           or t.status in ('coming', 'arrived', 'started'))) then
    raise exception 'active_order';
  end if;
  if (select count(*) from orders where customer_id = new.customer_id
        and created_at > now() - interval '1 hour') >= 12 then
    raise exception 'too_many_orders';
  end if;
  new.pickup_name := left(new.pickup_name, 150);
  new.dest_name := left(new.dest_name, 150);
  new.promo_code := left(new.promo_code, 30);
  new.note := left(nullif(trim(new.note), ''), 200);
  new.rider_name := left(nullif(trim(new.rider_name), ''), 60);
  new.rider_phone := left(nullif(regexp_replace(coalesce(new.rider_phone, ''), '[^0-9+]', '', 'g'), ''), 20);
  new.passengers := least(greatest(coalesce(new.passengers, 1), 1), 7);
  new.bags := least(greatest(coalesce(new.bags, 0), 0), 6);
  if new.dest_lat is null or new.dest_lng is null then
    new.price := null;
  else
    v_floor := fare_for_km(km_between(new.pickup_lat, new.pickup_lng, new.dest_lat, new.dest_lng));
    new.price := least(greatest(coalesce(new.price, v_floor), v_floor), round(v_floor * 2.5));
  end if;
  new.est_price := new.price;
  return new;
end $$;
