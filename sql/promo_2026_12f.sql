-- كود خصم للزبون. الأكواد بتنضاف من الإدارة (هلأ ما في ولا كود).
-- الخصم على حساب التطبيق: سعر الرحلة (price) بيضل كامل للكابتن، والزبون بيدفع price - discount
create table if not exists promo_codes (
  code text primary key check (code = upper(code) and length(code) between 3 and 30),
  percent int check (percent between 0 and 100),
  amount numeric check (amount >= 0),
  max_discount numeric check (max_discount >= 0),
  max_uses int check (max_uses > 0),
  per_customer int not null default 1 check (per_customer > 0),
  expires_at timestamptz,
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);
alter table promo_codes enable row level security; -- بدون سياسات: الزبون ما بيقدر يقرأ الأكواد، بس بيفحص كود بيعرفه
alter table orders add column if not exists promo_code text;
alter table orders add column if not exists discount numeric not null default 0;

-- قيمة الخصم على سعر معين (بدون فحص)
create or replace function promo_calc(p_code text, p_price numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select least(p_price, coalesce(max_discount, p_price),
           round(coalesce(p_price * percent / 100.0, 0) + coalesce(amount, 0)))
         from promo_codes where code = p_code and p_price is not null), 0)
$$;

-- فحص الكود لزبون معين: بيرمي خطأ إذا الكود مش صالح
create or replace function promo_validate(p_code text, p_customer uuid) returns promo_codes
language plpgsql stable security definer set search_path = public as $$
declare r promo_codes;
begin
  select * into r from promo_codes where code = upper(trim(p_code));
  if not found or not r.active or (r.expires_at is not null and r.expires_at < now()) then
    raise exception 'promo_invalid';
  end if;
  if r.max_uses is not null and (select count(*) from orders where promo_code = r.code and status <> 'cancelled') >= r.max_uses then
    raise exception 'promo_used_up';
  end if;
  if (select count(*) from orders where promo_code = r.code and customer_id = p_customer and status <> 'cancelled') >= r.per_customer then
    raise exception 'promo_already_used';
  end if;
  return r;
end $$;

-- للزبون: يفحص الكود قبل ما يطلب
create or replace function check_promo(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare r promo_codes;
begin
  r := promo_validate(p_code, my_customer_id());
  return json_build_object('ok', true, 'code', r.code, 'percent', r.percent, 'amount', r.amount, 'max_discount', r.max_discount);
exception when others then
  return json_build_object('ok', false, 'reason', sqlerrm);
end $$;
grant execute on function check_promo(text) to authenticated;
revoke execute on function promo_calc(text, numeric) from public, anon, authenticated;
revoke execute on function promo_validate(text, uuid) from public, anon, authenticated;

-- وقت الطلب: السيرفر بيحسب الخصم بنفسه (الزبون ما بيقدر يكتب رقم خصم)
-- تريغر منفصل بصلاحية النظام، بيشتغل بعد guard_new_order (بالترتيب الأبجدي) يعني بعد ما ينحسب السعر
create or replace function promo_on_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.discount := 0;
  if nullif(trim(new.promo_code), '') is null then
    new.promo_code := null;
  else
    new.promo_code := (promo_validate(new.promo_code, new.customer_id)).code;
    new.discount := promo_calc(new.promo_code, new.price);
  end if;
  return new;
end $$;
drop trigger if exists promo_on_order on orders;
create trigger promo_on_order before insert on orders for each row execute function promo_on_order();
-- ما بنسمح للزبون يعدّل الكود أو الخصم بعد الطلب
-- (الزبون أصلاً ما عنده صلاحية يعدّل الطلبات: ما في سياسة UPDATE على orders)

-- نهاية الرحلة: الخصم على السعر النهائي (مهم لطلبات العداد)
create or replace function set_trip_status(p_trip uuid, p_status text, p_wait_seconds integer default 0, p_km numeric default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_started timestamptz; v_km numeric; v_price numeric;
begin
  if p_status not in ('arrived','started','finished') then raise exception 'bad_status'; end if;
  update trips set status = p_status, updated_at = now(),
         started_at = case when p_status = 'started' then coalesce(started_at, now()) else started_at end
   where id = p_trip and status in ('coming','arrived','started')
     and driver_id in (select id from drivers where auth_id = auth.uid())
  returning order_id, started_at, meter_km into v_order, v_started, v_km;
  if not found then raise exception 'trip_not_found'; end if;
  if p_status <> 'finished' then return null; end if;
  v_km := _meter_km(v_km, p_km, v_started);
  update trips set wait_seconds = 0, wait_fee = 0, meter_km = v_km where id = p_trip;
  update orders set price = coalesce(price, fare_for_km(v_km)) where id = v_order returning price into v_price;
  update orders set discount = case when promo_code is null then 0 else promo_calc(promo_code, v_price) end where id = v_order
  returning v_price - discount into v_price;
  return v_price; -- المبلغ اللي بيدفعه الزبون للكابتن (بعد الخصم)
end $$;

-- الزبون والكابتن بيشوفوا الخصم
create or replace function my_ride() returns json
language plpgsql security definer set search_path = public as $$
declare r json;
begin
  perform expire_old_orders();
  select json_build_object('order_id', o.id, 'status', coalesce(t.status, o.status),
      'name', d.name, 'phone', d.phone,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'drv_lat', case when t.status in ('coming', 'arrived', 'started') then d.cur_lat end,
      'drv_lng', case when t.status in ('coming', 'arrived', 'started') then d.cur_lng end,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'price', o.price, 'created_at', o.created_at,
      'cancel_reason', o.cancel_reason,
      'promo_code', o.promo_code,
      'discount', case when o.price is null and o.promo_code is not null and t.status = 'started'
                       then promo_calc(o.promo_code, fare_for_km(t.meter_km)) else o.discount end,
      'meter_km', case when t.status = 'started' then t.meter_km end,
      'meter_fare', case when t.status = 'started' and o.price is null then fare_for_km(t.meter_km) end,
      'rating', (select round(avg(stars), 1) from trip_ratings where driver_id = d.id),
      'rating_count', (select count(*) from trip_ratings where driver_id = d.id))
  into r
  from orders o
  left join trips t on t.order_id = o.id
  left join drivers d on d.id = t.driver_id
  left join cars c on c.id = t.car_id
  where o.customer_id = my_customer_id()
    and (t.id is not null or o.created_at > now() - interval '30 minutes')
  order by o.created_at desc
  limit 1;
  return r;
end $$;

create or replace function pending_rating() returns json
language sql security definer set search_path = public as $$
  select json_build_object('trip', t.id, 'name', d.name,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'min', round(extract(epoch from t.updated_at - t.started_at) / 60),
      'a', o.pickup_lng || ',' || o.pickup_lat, 'b', o.dest_lng || ',' || o.dest_lat,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'total', o.price, 'discount', o.discount, 'promo_code', o.promo_code, 'wait_fee', 0)
  from trips t join orders o on o.id = t.order_id join drivers d on d.id = t.driver_id
  left join cars c on c.id = t.car_id
  where o.customer_id = my_customer_id() and t.status = 'finished'
    and t.updated_at > now() - interval '1 day'
    and not exists (select 1 from trip_ratings r where r.trip_id = t.id)
  order by t.updated_at desc limit 1
$$;

create or replace function current_ride() returns json
language sql security definer set search_path = public as $$
  select json_build_object(
    'trip_id', t.id, 'status', t.status, 'name', c.name, 'phone', c.phone,
    'pickup_name', o.pickup_name, 'pickup_lat', o.pickup_lat, 'pickup_lng', o.pickup_lng,
    'dest_name', o.dest_name, 'dest_lat', o.dest_lat, 'dest_lng', o.dest_lng,
    'price', o.price, 'meter_km', t.meter_km, 'discount', o.discount, 'promo_code', o.promo_code)
  from trips t
  join drivers d on d.id = t.driver_id
  join orders o on o.id = t.order_id
  left join customers c on c.id = o.customer_id
  where d.auth_id = auth.uid() and t.status in ('coming','arrived','started')
  limit 1
$$;
