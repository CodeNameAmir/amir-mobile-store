-- ============================================================================
-- Migration: 20261129_fix_cancel_order_idempotency_key.sql
-- Purpose:
--   1. Widen public.stock_movements.idempotency_key from varchar(160) to text
--      so long composite keys never fail with SQLSTATE 22001.
--   2. Update public.cancel_order_atomic so its return-movement idempotency_key
--      uses a bounded md5 hash of the item key (always <= 160 chars) and checks
--      both hashed and legacy unhashed keys for idempotency.
-- Idempotent: Safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

alter table public.stock_movements
  alter column idempotency_key type text;

create or replace function public.cancel_order_atomic(
  p_order_code text,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(both '#' from coalesce(p_order_code, '')));
  v_order public.orders%rowtype;
  v_updated public.orders%rowtype;
  v_prod public.products%rowtype;
  v_items_array jsonb;
  v_item jsonb;
  v_product_id text;
  v_variant_id uuid;
  v_qty integer;
  v_mov public.stock_movements%rowtype;
  v_ws public.warehouse_stock%rowtype;
  v_new_balance integer;
  v_total_var_avail integer;
  v_redemp_count integer := 0;
  v_return_exists boolean := false;
  v_item_key_seed text;
  v_legacy_cancel_key text;
  v_hashed_cancel_key text;
begin
  select * into v_order
  from public.orders
  where upper(order_code) = v_code
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_order.status not in ('pending_payment', 'paid', 'preparing') then
    raise exception 'ORDER_NOT_CANCELLABLE:%', v_order.status using errcode = 'P0003';
  end if;

  if not coalesce(v_order.stock_restored, false) then
    v_items_array := case
      when jsonb_typeof(v_order.items) = 'array' then v_order.items
      else '[]'::jsonb
    end;

    for v_item in
      select elem
      from jsonb_array_elements(v_items_array) as elem
      order by coalesce(elem->>'productId', ''), coalesce(elem->>'variantId', ''), coalesce(elem->>'key', '')
    loop
      v_product_id := trim(coalesce(v_item->>'productId', ''));
      v_qty := greatest(0, coalesce((v_item->>'qty')::integer, 0));
      v_variant_id := case
        when nullif(trim(coalesce(v_item->>'variantId', '')), '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (v_item->>'variantId')::uuid
        else null
      end;

      if v_qty <= 0 or v_product_id = '' then
        continue;
      end if;

      -- Lock parent product first (same order as place_order_atomic to prevent deadlocks)
      select * into v_prod from public.products where id = v_product_id for update;

      if v_variant_id is not null then
        select * into v_mov
        from public.stock_movements
        where reference_type = 'order'
          and reference_id = v_order.order_code
          and variant_id = v_variant_id
          and movement_type = 'order_sale'
        limit 1;

        if found then
          select * into v_ws
          from public.warehouse_stock
          where warehouse_id = v_mov.warehouse_id
            and variant_id = v_variant_id
          for update;

          if found then
            v_item_key_seed := coalesce(nullif(trim(coalesce(v_item->>'key', '')), ''), v_qty::text);
            v_legacy_cancel_key := 'order-cancel:' || v_order.order_code || ':' || v_variant_id::text || ':' || v_item_key_seed;
            v_hashed_cancel_key := 'order-cancel:' || v_order.order_code || ':' || v_variant_id::text || ':' || md5(v_item_key_seed);

            select exists(
              select 1
              from public.stock_movements
              where reference_type = 'order'
                and reference_id = v_order.order_code
                and variant_id = v_variant_id
                and movement_type = 'customer_return'
                and idempotency_key in (v_hashed_cancel_key, v_legacy_cancel_key)
            ) into v_return_exists;

            if not v_return_exists then
              v_new_balance := v_ws.quantity_on_hand + v_qty;
              update public.warehouse_stock
                set quantity_on_hand = v_new_balance, updated_at = now()
                where id = v_ws.id;

              insert into public.stock_movements (
                warehouse_id,
                variant_id,
                quantity_change,
                balance_after,
                movement_type,
                reference_type,
                reference_id,
                note_fa,
                idempotency_key
              ) values (
                v_ws.warehouse_id,
                v_variant_id,
                v_qty,
                v_new_balance,
                'customer_return',
                'order',
                v_order.order_code,
                'بازگشت موجودی بابت لغو سفارش ' || v_order.order_code,
                v_hashed_cancel_key
              ) on conflict (idempotency_key) do nothing;
            end if;

            select coalesce(sum(greatest(0, ws.quantity_on_hand - ws.reserved_qty)), 0)::integer
              into v_total_var_avail
              from public.warehouse_stock ws
              join public.product_variants pv on pv.id = ws.variant_id
              where pv.product_id = v_product_id;

            if v_prod.id is not null then
              update public.products
                set stock_count = greatest(0, coalesce(v_total_var_avail, 0)),
                    in_stock = coalesce(v_total_var_avail, 0) > 0,
                    updated_at = now()
                where id = v_product_id;
            end if;
            continue;
          end if;
        end if;
      end if;

      if v_prod.id is not null then
        update public.products
          set stock_count = stock_count + v_qty,
              in_stock = true,
              updated_at = now()
          where id = v_product_id;
      end if;
    end loop;

    if v_order.coupon_code is not null then
      update public.coupon_redemptions
        set status = 'cancelled'
        where order_code = v_order.order_code
          and status = 'applied';
      get diagnostics v_redemp_count = row_count;
      if v_redemp_count > 0 then
        update public.coupons
          set used_count = greatest(0, coalesce(used_count, 0) - 1)
          where upper(code) = upper(v_order.coupon_code);
      end if;
    end if;
  end if;

  update public.orders
    set status = 'cancelled',
        stock_restored = true,
        admin_note = coalesce(p_admin_note, admin_note),
        updated_at = now()
    where id = v_order.id
    returning * into v_updated;

  return jsonb_build_object(
    'ok', true,
    'order', to_jsonb(v_updated)
  );
end;
$$;

revoke all on function public.cancel_order_atomic(text, text) from public, anon, authenticated;
grant execute on function public.cancel_order_atomic(text, text) to service_role;
