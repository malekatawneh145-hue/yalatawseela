-- حد أقصى 50,000 ل.س جديدة لكل عملية شحن (قابل للتعديل من دالة _topup_max_amount)
create or replace function public._topup_max_amount() returns numeric
language sql immutable as $$ select 50000::numeric $$;
revoke all on function public._topup_max_amount() from public;
grant execute on function public._topup_max_amount() to authenticated;
-- وتحديث charge_captain و issue_topup_code لاستعمال _topup_max_amount() بدل 10,000,000 (شوف الدوال كاملة بـtopup_app_2026_12aq بعد التعديل)
