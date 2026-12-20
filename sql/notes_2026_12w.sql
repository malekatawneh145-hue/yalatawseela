-- 2026-12-20: حد لطول ملاحظات التقييم (500 حرف) من السيرفر نفسه. بيأثر على الجديد بس.
create or replace function public.trim_rating_note()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  new.note := left(nullif(trim(new.note), ''), 500);
  return new;
end $function$;
drop trigger if exists trim_note on public.trip_ratings;
create trigger trim_note before insert or update of note on public.trip_ratings for each row execute function public.trim_rating_note();
drop trigger if exists trim_note on public.captain_ratings;
create trigger trim_note before insert or update of note on public.captain_ratings for each row execute function public.trim_rating_note();
