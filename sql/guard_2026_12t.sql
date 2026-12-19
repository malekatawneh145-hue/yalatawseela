-- 2026-12-19: حماية إضافية للأعمدة
-- الكابتن ما بيقدر يغيّر تاريخ انتهاء رخصته/أوراقه ولا سبب الرفض بنفسه (كان ممكن يأجّل الإيقاف التلقائي)
-- الزبون ما بيقدر يغيّر كود الدعوة تبعه (بينولد من my_invite بالسيرفر)
create or replace function public.guard_driver_row()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval := 'pending';
      new.auth_id := auth.uid();
      new.id := auth.uid();
      new.license_expires := null;
      new.papers_expires := null;
      new.reject_reason := null;
    else
      new.approval := old.approval;
      new.auth_id := old.auth_id;
      new.id := old.id;
      new.license_expires := old.license_expires;
      new.papers_expires := old.papers_expires;
      new.reject_reason := old.reject_reason;
      if old.approval = 'rejected' and (
           new.id_url is distinct from old.id_url or
           new.license_url is distinct from old.license_url or
           new.vehicle_url is distinct from old.vehicle_url) then
        new.approval := 'pending';
      end if;
    end if;
  end if;
  return new;
end $function$;

create or replace function public.guard_customer_row()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if current_user in ('authenticated', 'anon') and not is_admin() then
    if tg_op = 'INSERT' then new.blocked := false; new.invite_code := null;
    else new.blocked := old.blocked; new.invite_code := old.invite_code; end if;
  end if;
  return new;
end $function$;
