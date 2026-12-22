-- 🧪 rollback للملف _staging_change_destination_optA.sql
-- يرجّع change_destination للنسخة الأصلية (قبل الخيار A).

create or replace function public.change_destination(p_name text, p_lat double precision, p_lng double precision, p_price numeric default null)
returns numeric language plpgsql security definer set search_path to 'public' as $$
declare v_order uuid; v_plat float8; v_plng float8; v_floor numeric; v_price numeric;
begin
  select o.id, o.pickup_lat, o.pickup_lng into v_order, v_plat, v_plng
  from orders o join trips t on t.order_id = o.id
  where o.customer_id = my_customer_id() and t.status in ('coming', 'arrived', 'started')
  limit 1;
  if v_order is null then raise exception 'no_active_trip'; end if;
  if p_lat is null or p_lng is null then raise exception 'bad_destination'; end if;
  v_floor := fare_for_km(km_between(v_plat, v_plng, p_lat, p_lng));
  v_price := least(greatest(coalesce(p_price, v_floor), v_floor), round(v_floor * 2.5));
  update orders set dest_name = left(coalesce(nullif(trim(p_name), ''), 'وجهة جديدة'), 150),
         dest_lat = p_lat, dest_lng = p_lng, price = v_price, est_price = v_price
  where id = v_order;
  return v_price;
end $$;

-- ============================================================
-- تأكد الـrollback نجح:
-- select pg_get_functiondef('public.change_destination'::regproc);
-- (لا يحتوي "خيار A" ولا "est_price")
-- ============================================================
