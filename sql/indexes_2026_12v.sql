-- 2026-12-19: فهارس للجداول اللي بتنقرا لكل كابتن (سرعة لما تكبر البيانات). ما بتغيّر بيانات.
create index if not exists cars_driver_id_idx on public.cars (driver_id);
create index if not exists wallet_transactions_captain_id_idx on public.wallet_transactions (captain_id);
create index if not exists notifications_captain_id_idx on public.notifications (captain_id);
create index if not exists trips_car_id_idx on public.trips (car_id);
