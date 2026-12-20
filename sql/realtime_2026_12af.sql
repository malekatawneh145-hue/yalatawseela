-- 2026-12-20: التحديث الفوري بقنوات خاصة بدل القناة العامة yl-live (ملاحظة المراقب رقم 2)
-- السيرفر هو اللي بيبعت إشارة "حدّث" (بلا بيانات)، وكل واحد بيستقبل على قناته بس:
--   'drivers'      : الكباتن المقبولين (طلب جديد، طلب انقبل أو انلغى)
--   'u:' || auth_id : الزبون أو الكابتن نفسه (تغيّرت حالة رحلته)
-- التطبيقات ما عاد فيها تبعت. وإذا الإرسال فشل لأي سبب، ما بيوقّف حفظ الطلب أو الرحلة.
-- ما في مسح بيانات. ملف الرجوع: sql/realtime_2026_12af_rollback.sql

create or replace function public.yl_rt_send(p_event text, p_topic text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  perform realtime.send('{}'::jsonb, p_event, p_topic, true);
exception when others then
  null; -- التحديث الفوري تحسين بس؛ التطبيقات بتسأل السيرفر كل كم ثانية كمان
end $function$;
revoke all on function public.yl_rt_send(text, text) from public, anon, authenticated;

-- طلب جديد أو تغيّرت حالته: للكباتن، وللزبون نفسه
create or replace function public.yl_rt_orders()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_cust uuid; v_drv uuid;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status and new.price is not distinct from old.price
     and new.dest_lat is not distinct from old.dest_lat then return null; end if;
  perform yl_rt_send('orders', 'drivers');
  select auth_id into v_cust from customers where id = new.customer_id;
  if v_cust is not null then perform yl_rt_send('ride', 'u:' || v_cust); end if;
  select d.auth_id into v_drv from trips t join drivers d on d.id = t.driver_id where t.order_id = new.id limit 1;
  if v_drv is not null then perform yl_rt_send('ride', 'u:' || v_drv); end if;
  return null;
end $function$;

-- الرحلة تغيّرت حالتها: للزبون والكابتن
create or replace function public.yl_rt_trips()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_cust uuid; v_drv uuid;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  select c.auth_id into v_cust from orders o join customers c on c.id = o.customer_id where o.id = new.order_id;
  select auth_id into v_drv from drivers where id = new.driver_id;
  if v_cust is not null then perform yl_rt_send('ride', 'u:' || v_cust); end if;
  if v_drv is not null then perform yl_rt_send('ride', 'u:' || v_drv); end if;
  perform yl_rt_send('orders', 'drivers'); -- الطلب انقبل: بيختفي من قائمة باقي الكباتن
  return null;
end $function$;

drop trigger if exists yl_rt on public.orders;
create trigger yl_rt after insert or update on public.orders for each row execute function public.yl_rt_orders();
drop trigger if exists yl_rt on public.trips;
create trigger yl_rt after insert or update on public.trips for each row execute function public.yl_rt_trips();

-- مين بيستقبل شو (ما في سياسة إرسال، فما حدا من التطبيقات بيقدر يبعت)
drop policy if exists "yl receive own" on realtime.messages;
create policy "yl receive own" on realtime.messages for select to authenticated
  using ((realtime.topic() = 'drivers' and public.is_driver())
         or realtime.topic() = 'u:' || (select auth.uid())::text);
