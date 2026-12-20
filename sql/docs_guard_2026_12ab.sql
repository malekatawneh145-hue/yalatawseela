-- 2026-12-20: الكابتن ما بيقدر يحط رابط ورقة من مجلد كابتن تاني (ملاحظة المراقب)
-- ما في مسح بيانات. الرجوع: إعادة تطبيق guard_driver_row من sql/security_2026_12y.sql

CREATE OR REPLACE FUNCTION public.guard_driver_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval := 'pending';
      new.auth_id := auth.uid();
      new.id := auth.uid();
      new.license_expires := null;
      new.papers_expires := null;
      new.reject_reason := null;
      if new.id_url not like auth.uid()::text || '/%' or position('..' in new.id_url) > 0 then new.id_url := null; end if;
      if new.license_url not like auth.uid()::text || '/%' or position('..' in new.license_url) > 0 then new.license_url := null; end if;
      if new.vehicle_url not like auth.uid()::text || '/%' or position('..' in new.vehicle_url) > 0 then new.vehicle_url := null; end if;
      new.status := 'offline';
      new.cur_lat := null; new.cur_lng := null; new.loc_updated_at := null;
      new.home_lat := null; new.home_lng := null; new.home_until := null;
    else
      new.approval := old.approval;
      new.auth_id := old.auth_id;
      new.id := old.id;
      new.license_expires := old.license_expires;
      new.papers_expires := old.papers_expires;
      new.reject_reason := old.reject_reason;
      -- روابط الأوراق لازم تكون بمجلد الكابتن نفسه (ما يحط ورقة كابتن تاني)
      if new.id_url is distinct from old.id_url and new.id_url is not null and (new.id_url not like old.auth_id::text || '/%' or position('..' in new.id_url) > 0) then new.id_url := old.id_url; end if;
      if new.license_url is distinct from old.license_url and new.license_url is not null and (new.license_url not like old.auth_id::text || '/%' or position('..' in new.license_url) > 0) then new.license_url := old.license_url; end if;
      if new.vehicle_url is distinct from old.vehicle_url and new.vehicle_url is not null and (new.vehicle_url not like old.auth_id::text || '/%' or position('..' in new.vehicle_url) > 0) then new.vehicle_url := old.vehicle_url; end if;
      -- الموقع والحالة و"رايح عالبيت": بس عن طريق update_my_location / set_my_online / set_going_home
      new.status := old.status;
      new.cur_lat := old.cur_lat; new.cur_lng := old.cur_lng; new.loc_updated_at := old.loc_updated_at;
      new.home_lat := old.home_lat; new.home_lng := old.home_lng; new.home_until := old.home_until;
      if old.approval = 'rejected' and (
           new.id_url is distinct from old.id_url or
           new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
      end if;
      if old.approval = 'approved' and (
           new.plate is distinct from old.plate or new.car_type is distinct from old.car_type or
           new.name is distinct from old.name or new.first_name is distinct from old.first_name or
           new.last_name is distinct from old.last_name or new.phone is distinct from old.phone or
           new.id_url is distinct from old.id_url or new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
        new.status := 'offline';
        new.reject_reason := 'عدّلت بياناتك، ورجعت للمراجعة. الإدارة بتوافق بأقرب وقت';
      end if;
    end if;
  end if;
  return new;
end $function$;
