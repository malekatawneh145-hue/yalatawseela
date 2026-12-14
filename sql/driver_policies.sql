create or replace function public.is_driver()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.drivers where auth_id = auth.uid())
$$;

grant execute on function public.is_driver() to authenticated;

drop policy if exists "driver sees assigned orders" on public.orders;
create policy "driver sees assigned orders"
on public.orders for select to authenticated
using (id in (select public.my_driver_order_ids()));

drop policy if exists "driver sees pending orders" on public.orders;
create policy "driver sees pending orders"
on public.orders for select to authenticated
using (status = 'pending' and public.is_driver());

revoke execute on function public.accept_order(uuid) from public, anon;
grant execute on function public.accept_order(uuid) to authenticated;
