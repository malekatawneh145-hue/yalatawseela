-- رجوع عن sql/realtime_2026_12af.sql (ما بيمسح بيانات). التطبيقات بترجع على تحديث كل كم ثانية.
drop trigger if exists yl_rt on public.orders;
drop trigger if exists yl_rt on public.trips;
drop function if exists public.yl_rt_orders();
drop function if exists public.yl_rt_trips();
drop function if exists public.yl_rt_send(text, text);
drop policy if exists "yl receive own" on realtime.messages;
