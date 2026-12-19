-- أسباب إلغاء الطلب + معلومات أكثر لشاشة "عم ندوّر على كابتن"
-- آمن للتشغيل أكثر من مرة. ما بيمسح أي بيانات.

-- 1) عمود جديد لسبب الإلغاء (فاضي للطلبات القديمة)
alter table public.orders add column if not exists cancel_reason text;

-- 2) الإلغاء صار ياخد السبب (اختياري، أقصاه 200 حرف)
--    بنشيل النسخة القديمة اللي بدون سبب مشان ما يصير تضارب بالأسماء
drop function if exists public.cancel_my_order();
create or replace function public.cancel_my_order(p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_trip uuid;
begin
  select o.id, t.id into v_order, v_trip
  from orders o left join trips t on t.order_id = o.id
  where o.customer_id = my_customer_id()
    and ((o.status = 'pending' and t.id is null) or t.status in ('coming', 'arrived'))
  order by o.created_at desc limit 1;

  if v_order is null then raise exception 'nothing_to_cancel'; end if;

  update orders set status = 'cancelled',
         cancel_reason = left(nullif(trim(p_reason), ''), 200)
  where id = v_order;
  if v_trip is not null then
    update trips set status = 'cancelled', updated_at = now() where id = v_trip;
  end if;
end $$;

revoke execute on function public.cancel_my_order(text) from public, anon;
grant execute on function public.cancel_my_order(text) to authenticated;

-- 3) my_ride بيرجّع كمان: من وين، لوين، السعر، وقت الطلب
create or replace function public.my_ride()
returns json language sql security definer set search_path = public as $$
  select json_build_object('order_id', o.id, 'status', coalesce(t.status, o.status),
      'name', d.name, 'phone', d.phone,
      'car', concat_ws(' ', c.type, c.color, c.plate),
      'drv_lat', case when t.status in ('coming', 'arrived', 'started') then d.cur_lat end,
      'drv_lng', case when t.status in ('coming', 'arrived', 'started') then d.cur_lng end,
      'pickup_name', o.pickup_name, 'dest_name', o.dest_name,
      'price', o.price, 'created_at', o.created_at)
  from orders o
  left join trips t on t.order_id = o.id
  left join drivers d on d.id = t.driver_id
  left join cars c on c.id = t.car_id
  where o.customer_id = my_customer_id()
    and (t.id is not null or o.created_at > now() - interval '30 minutes')
  order by o.created_at desc
  limit 1
$$;
