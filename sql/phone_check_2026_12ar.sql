-- (مطبّق 22-12-2026) 🔴 قيد رقم الموبايل السوري (input_validation_2026_12ao) كان CHECK NOT VALID. هاد ما بيفحص الصفوف القديمة وقت إضافته،
-- بس بيفحصها عند **أي** تعديل عليها. فالكابتن اللي رقمه قديم مش 09 ما عاد يقدر يتصل ولا يبعت موقعه (الدالتين بيعدّلوا صفه).
-- الحل: نفس القاعدة، بس لما الرقم نفسه ينكتب أو يتغيّر. الرجوع: رجّع الـ CHECK الثلاثة من ملف 12ao.
create or replace function public._phone_guard()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if (tg_op = 'INSERT' or new.phone is distinct from old.phone) and not _v_phone_sy(new.phone) then
    raise exception 'bad_phone' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public._phone_guard() from public, anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['drivers', 'captains', 'customers'] loop
    execute format('drop trigger if exists phone_guard on public.%I', t);
    execute format('create trigger phone_guard before insert or update on public.%I for each row execute function public._phone_guard()', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_phone_chk');
  end loop;
end $$;
