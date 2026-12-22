-- تحقّق مُدخلات شامل (defense in depth): حدود الطول + صيغة الأرقام والإيميلات، على مستوى الـDB
-- NOT VALID لمَنع البيانات الجديدة الغلط، بدون ما نكسر الصفوف القديمة
-- بالـRPC كمان بنعمل trim + left() قبل الإدراج لحتى الخطأ ما يوصل للمستخدم كـconstraint violation

-- دوال مساعدة
create or replace function public._v_phone_sy(p text) returns boolean
language sql immutable as $$
  select p is null or p ~ '^09[0-9]{8}$'
$$;

create or replace function public._v_email(p text) returns boolean
language sql immutable as $$
  select p is null or (length(p) between 5 and 254 and p ~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$')
$$;

create or replace function public._v_plate_syr(p text) returns boolean
language sql immutable as $$
  -- لوحة سيارة: أرقام ولاتيني/عربي ومسافات/شُرَط، 2-15 حرف
  select p is null or (length(trim(p)) between 2 and 15 and trim(p) !~ '[<>"'';\\]')
$$;

create or replace function public._v_name(p text) returns boolean
language sql immutable as $$
  -- اسم: 1-100 حرف، بلا رموز HTML، بلا أسطر متعددة
  select p is null or (length(trim(p)) between 1 and 100 and p !~ '[<>]' and p !~ E'[\\n\\r]{2,}')
$$;

create or replace function public._v_body(p text, max_len int default 2000) returns boolean
language sql immutable as $$
  select p is null or (length(p) between 1 and max_len and p !~ '<\s*script')
$$;

-- captains: الإيميل والاسم والهاتف واللوحة
alter table public.captains drop constraint if exists captains_phone_chk;
alter table public.captains add constraint captains_phone_chk check (public._v_phone_sy(phone)) not valid;
alter table public.captains drop constraint if exists captains_email_chk;
alter table public.captains add constraint captains_email_chk check (public._v_email(email)) not valid;
alter table public.captains drop constraint if exists captains_name_chk;
alter table public.captains add constraint captains_name_chk check (public._v_name(full_name)) not valid;
alter table public.captains drop constraint if exists captains_plate_chk;
alter table public.captains add constraint captains_plate_chk check (public._v_plate_syr(plate)) not valid;
alter table public.captains drop constraint if exists captains_reject_chk;
alter table public.captains add constraint captains_reject_chk check (reject_reason is null or length(reject_reason) between 1 and 500) not valid;

-- drivers
alter table public.drivers drop constraint if exists drivers_phone_chk;
alter table public.drivers add constraint drivers_phone_chk check (public._v_phone_sy(phone)) not valid;
alter table public.drivers drop constraint if exists drivers_first_name_chk;
alter table public.drivers add constraint drivers_first_name_chk check (public._v_name(first_name)) not valid;
alter table public.drivers drop constraint if exists drivers_last_name_chk;
alter table public.drivers add constraint drivers_last_name_chk check (public._v_name(last_name)) not valid;
alter table public.drivers drop constraint if exists drivers_name_chk;
alter table public.drivers add constraint drivers_name_chk check (public._v_name(name)) not valid;
alter table public.drivers drop constraint if exists drivers_plate_chk;
alter table public.drivers add constraint drivers_plate_chk check (public._v_plate_syr(plate)) not valid;
alter table public.drivers drop constraint if exists drivers_car_type_chk;
alter table public.drivers add constraint drivers_car_type_chk check (car_type is null or length(trim(car_type)) between 1 and 60) not valid;
alter table public.drivers drop constraint if exists drivers_reject_chk;
alter table public.drivers add constraint drivers_reject_chk check (reject_reason is null or length(reject_reason) between 1 and 500) not valid;

-- customers
alter table public.customers drop constraint if exists customers_phone_chk;
alter table public.customers add constraint customers_phone_chk check (public._v_phone_sy(phone)) not valid;
alter table public.customers drop constraint if exists customers_name_chk;
alter table public.customers add constraint customers_name_chk check (public._v_name(name)) not valid;

-- orders
alter table public.orders drop constraint if exists orders_pickup_name_chk;
alter table public.orders add constraint orders_pickup_name_chk check (pickup_name is null or length(pickup_name) between 1 and 200) not valid;
alter table public.orders drop constraint if exists orders_dest_name_chk;
alter table public.orders add constraint orders_dest_name_chk check (dest_name is null or length(dest_name) between 1 and 200) not valid;
alter table public.orders drop constraint if exists orders_note_chk;
alter table public.orders add constraint orders_note_chk check (note is null or (length(note) between 1 and 500 and note !~ '<\s*script')) not valid;
alter table public.orders drop constraint if exists orders_rider_phone_chk;
alter table public.orders add constraint orders_rider_phone_chk check (public._v_phone_sy(rider_phone)) not valid;
alter table public.orders drop constraint if exists orders_rider_name_chk;
alter table public.orders add constraint orders_rider_name_chk check (public._v_name(rider_name)) not valid;
alter table public.orders drop constraint if exists orders_promo_code_chk;
alter table public.orders add constraint orders_promo_code_chk check (promo_code is null or (promo_code = upper(promo_code) and length(promo_code) between 3 and 30 and promo_code ~ '^[A-Z0-9_]+$')) not valid;

-- messages (chat): مسج أقصى 500 حرف، بدون سكربت
alter table public.messages drop constraint if exists messages_body_chk;
alter table public.messages add constraint messages_body_chk check (length(body) between 1 and 500 and body !~ '<\s*script') not valid;

-- complaints
alter table public.complaints drop constraint if exists complaints_body_chk;
alter table public.complaints add constraint complaints_body_chk check (length(body) between 1 and 2000 and body !~ '<\s*script') not valid;

-- notifications
alter table public.notifications drop constraint if exists notifications_body_chk;
alter table public.notifications add constraint notifications_body_chk check (length(body) between 1 and 1000) not valid;

-- announcements
alter table public.announcements drop constraint if exists announcements_body_chk;
alter table public.announcements add constraint announcements_body_chk check (length(body) between 1 and 2000) not valid;

-- cars
alter table public.cars drop constraint if exists cars_plate_chk;
alter table public.cars add constraint cars_plate_chk check (public._v_plate_syr(plate)) not valid;
alter table public.cars drop constraint if exists cars_color_chk;
alter table public.cars add constraint cars_color_chk check (color is null or length(color) between 1 and 30) not valid;

-- saved_places
alter table public.saved_places drop constraint if exists saved_places_name_chk;
alter table public.saved_places add constraint saved_places_name_chk check (name is null or length(name) between 1 and 100) not valid;

-- trip_ratings / captain_ratings / ratings: الملاحظة
alter table public.trip_ratings drop constraint if exists trip_ratings_note_chk;
alter table public.trip_ratings add constraint trip_ratings_note_chk check (note is null or length(note) between 1 and 500) not valid;

alter table public.captain_ratings drop constraint if exists captain_ratings_note_chk;
alter table public.captain_ratings add constraint captain_ratings_note_chk check (note is null or length(note) between 1 and 500) not valid;

-- wallet_transactions
alter table public.wallet_transactions drop constraint if exists wallet_transactions_note_chk;
alter table public.wallet_transactions add constraint wallet_transactions_note_chk check (note is null or length(note) between 1 and 300) not valid;

alter table public.customer_wallet_transactions drop constraint if exists customer_wallet_note_chk;
alter table public.customer_wallet_transactions add constraint customer_wallet_note_chk check (note is null or length(note) between 1 and 300) not valid;

-- promo_codes.note
alter table public.promo_codes drop constraint if exists promo_codes_note_chk;
alter table public.promo_codes add constraint promo_codes_note_chk check (note is null or length(note) between 1 and 200) not valid;

-- دالة دخلية لتنظيف النصوص: trim + حذف السيطرة
create or replace function public._clean_text(p text, p_max int default 500) returns text
language sql immutable as $$
  select nullif(left(regexp_replace(trim(coalesce(p, '')), E'[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f]', '', 'g'), p_max), '')
$$;

-- تصليح send_chat: يستعمل _clean_text وبيحدّد الطول 500
create or replace function public.send_chat(p_trip uuid, p_body text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_side boolean := chat_side(p_trip); v_body text := public._clean_text(p_body, 500);
begin
  if v_side is null then raise exception 'not_your_trip'; end if;
  if v_body is null then return; end if;
  if not exists (select 1 from trips where id = p_trip and (status in ('coming','arrived','started') or updated_at > now() - interval '30 minutes')) then
    raise exception 'trip_closed';
  end if;
  if (select count(*) from messages where trip_id = p_trip and from_driver = v_side and at > now() - interval '10 minutes') >= 40 then
    raise exception 'too_many_messages';
  end if;
  insert into messages (trip_id, from_driver, body) values (p_trip, v_side, v_body);
end $$;
