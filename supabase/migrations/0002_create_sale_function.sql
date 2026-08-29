-- ============================================================================
-- create_sale: 会計（売上・明細・ポイント・回数券消化・クーポン利用）を
-- まとめて登録するためのRPC関数。複数テーブルへの書き込みを1トランザクションで
-- 行い、途中失敗による不整合（売上だけ登録されてポイントが付かない等）を防ぐ。
-- ============================================================================
create or replace function create_sale(
  p_salon_id uuid,
  p_customer_id uuid,
  p_reservation_id uuid,
  p_staff_id uuid,
  p_items jsonb,
  p_payment_method text,
  p_discount_amount integer,
  p_points_used integer,
  p_points_earned integer,
  p_coupon_id uuid,
  p_ticket_usage jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_subtotal integer;
  v_total integer;
  v_item jsonb;
  v_ticket jsonb;
begin
  if not exists (
    select 1 from staff where user_id = auth.uid() and salon_id = p_salon_id and active = true
  ) then
    raise exception 'not authorized for this salon';
  end if;

  select coalesce(sum((i ->> 'amount')::integer), 0)
    into v_subtotal
    from jsonb_array_elements(p_items) i;

  v_total := greatest(v_subtotal - coalesce(p_discount_amount, 0) - coalesce(p_points_used, 0), 0);

  insert into sales (
    salon_id, customer_id, reservation_id, staff_id, subtotal, discount_amount,
    tax_amount, total_amount, payment_method, points_earned, points_used, coupon_id
  ) values (
    p_salon_id, p_customer_id, p_reservation_id, p_staff_id, v_subtotal,
    coalesce(p_discount_amount, 0) + coalesce(p_points_used, 0), 0, v_total,
    p_payment_method, coalesce(p_points_earned, 0), coalesce(p_points_used, 0), p_coupon_id
  ) returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into sale_items (salon_id, sale_id, item_type, reference_id, name, unit_price, quantity, amount)
    values (
      p_salon_id, v_sale_id, v_item ->> 'item_type',
      nullif(v_item ->> 'reference_id', '')::uuid, v_item ->> 'name',
      (v_item ->> 'unit_price')::integer, (v_item ->> 'quantity')::integer, (v_item ->> 'amount')::integer
    );
  end loop;

  for v_ticket in select * from jsonb_array_elements(coalesce(p_ticket_usage, '[]'::jsonb)) loop
    insert into ticket_usage_logs (salon_id, customer_ticket_id, sale_id, used_count)
    values (
      p_salon_id, (v_ticket ->> 'customer_ticket_id')::uuid, v_sale_id,
      coalesce((v_ticket ->> 'used_count')::integer, 1)
    );
  end loop;

  if coalesce(p_points_used, 0) > 0 and p_customer_id is not null then
    insert into point_transactions (salon_id, customer_id, sale_id, points_change, reason)
    values (p_salon_id, p_customer_id, v_sale_id, -p_points_used, 'ポイント利用');
  end if;

  if coalesce(p_points_earned, 0) > 0 and p_customer_id is not null then
    insert into point_transactions (salon_id, customer_id, sale_id, points_change, reason)
    values (p_salon_id, p_customer_id, v_sale_id, p_points_earned, 'ポイント獲得');
  end if;

  if p_coupon_id is not null then
    update coupons set used_count = used_count + 1 where id = p_coupon_id;
  end if;

  if p_customer_id is not null then
    update customers set last_visit_at = now() where id = p_customer_id;
  end if;

  return v_sale_id;
end;
$$;

grant execute on function create_sale(
  uuid, uuid, uuid, uuid, jsonb, text, integer, integer, integer, uuid, jsonb
) to authenticated;
