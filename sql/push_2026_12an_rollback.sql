-- رجوع عن sql/push_2026_12an.sql (الجداول بتنمسح: بس موبايلات الإشعارات وسجل الإرسال)
select cron.unschedule('push-tick');
drop trigger if exists push_event on public.orders;
drop trigger if exists push_event on public.trips;
drop trigger if exists push_event on public.messages;
drop trigger if exists push_forget on public.deletion_requests;
drop function if exists push_tick(), _push_on_event(), _push_on_delete_request(), _push_fire(text, text), push_result(text, text, int, int, bigint[]),
  push_job(text, text), admin_push_start(text, text, text, text, text), admin_push_count(text, text), _push_audience(text, text),
  push_duty(boolean), push_drop(text), push_save(text, text, text, text, text, boolean);
drop table if exists public.push_sent, public.push_log, public.push_subs;
