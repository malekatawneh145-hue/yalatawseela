-- 🧪 مُجهّز على staging فقط — لا يُنفّذ على القاعدة الحقيقية إلا بموافقة صاحب المشروع
--
-- المشكلة: admin_wallet_add بلا operation_id. لو قطع النت وعاد الضغط على "اشحن"،
--   يصير شحن مرتين على المحفظة.
--
-- الحل:
--   ١) ضفنا عمود operation_id uuid فريد على wallet_transactions.
--   ٢) admin_wallet_add الجديدة تاخد p_operation_id وتعمل insert ... on conflict do nothing.
--   ٣) ترجّع json فيها duplicate بوضوح، لحتى الواجهة تعرف لو الشحنة كانت سابقة.
--
-- الاتجاه: من كودنا نحن، مش منسوخ من أي تطبيق تاني.

begin;

-- ١) عمود operation_id على wallet_transactions (idempotent)
alter table public.wallet_transactions add column if not exists operation_id uuid;
create unique index if not exists wallet_transactions_operation_id_uniq
  on public.wallet_transactions (operation_id) where operation_id is not null;

-- ٢) النسخة الجديدة من admin_wallet_add
create or replace function public.admin_wallet_add(p_operation_id uuid, p_captain uuid, p_amount numeric, p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_existing wallet_transactions; v_inserted boolean := false;
begin
  if not is_owner() then raise exception 'owner_only'; end if;
  if p_operation_id is null then raise exception 'operation_id_required'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 10000000 then raise exception 'bad_amount'; end if;
  if not exists (select 1 from captains where id = p_captain) then raise exception 'no_captain'; end if;

  -- فحص سابق
  select * into v_existing from wallet_transactions where operation_id = p_operation_id;
  if v_existing.id is not null then
    -- نفس العملية: لازم الرقم والكابتن نفسه
    if v_existing.captain_id <> p_captain or v_existing.amount <> p_amount then
      raise exception 'operation_mismatch';
    end if;
    return json_build_object('ok', true, 'duplicate', true);
  end if;

  perform _ensure_wallet(p_captain);

  insert into wallet_transactions (captain_id, amount, type, note, operation_id)
  values (p_captain, p_amount,
          case when p_amount > 0 then 'topup' else 'adjust' end,
          left(coalesce(nullif(trim(p_note), ''), case when p_amount > 0 then 'شحن رصيد' else 'تصحيح' end), 120),
          p_operation_id)
  on conflict (operation_id) where operation_id is not null do nothing;
  get diagnostics v_inserted = row_count;

  return json_build_object('ok', true, 'duplicate', not v_inserted);
end $$;

-- ٣) حافظنا على النسخة القديمة بـvoid للـcompatibility — لكن ننبّه للـupgrade
-- (التطبيق الحالي للإدارة بينادي النسخة القديمة: لازم ينتقل للنسخة الجديدة.)
-- النسخة القديمة بتضل موجودة بالبصمة (p_captain uuid, p_amount numeric, p_note text)؛ ما نحذفها هون لأنه ما في مبرر لتخريب نداء قديم.

revoke all on function public.admin_wallet_add(uuid, uuid, numeric, text) from public, anon;
grant execute on function public.admin_wallet_add(uuid, uuid, numeric, text) to authenticated;

commit;
