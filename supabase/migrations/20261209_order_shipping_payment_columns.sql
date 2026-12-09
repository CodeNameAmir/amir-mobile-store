-- ============================================================================
-- Migration: 20261209_order_shipping_payment_columns.sql
-- Purpose:
--   1. Ensure public.orders stores payment_method, shipping_carrier,
--      shipping_method, and tax_amount columns explicitly.
--   2. Update public.place_order_atomic(p_payload jsonb) so atomic order
--      creation persists shipping_carrier, shipping_method, payment_method,
--      and tax_amount inside the database row.
--   3. Backfill shipping_carrier/shipping_method/payment_method for existing
--      historical rows where empty without overwriting valid data.
-- Idempotent: Safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

alter table if exists public.orders
  add column if not exists payment_method text,
  add column if not exists shipping_carrier text,
  add column if not exists shipping_method text,
  add column if not exists tax_amount bigint not null default 0;

create index if not exists idx_orders_payment_method
  on public.orders (payment_method);

create index if not exists idx_orders_shipping_carrier
  on public.orders (shipping_carrier);

update public.orders
set
  shipping_carrier = coalesce(
    nullif(trim(shipping_carrier), ''),
    nullif(trim(shipping_method), ''),
    case when delivery_slot = 'standard' then 'pishtaz' else 'tehran_courier' end
  ),
  shipping_method = coalesce(
    nullif(trim(shipping_method), ''),
    nullif(trim(shipping_carrier), ''),
    case when delivery_slot = 'standard' then 'pishtaz' else 'tehran_courier' end
  ),
  payment_method = coalesce(
    nullif(trim(payment_method), ''),
    'online_demo'
  )
where
  nullif(trim(coalesce(shipping_carrier, '')), '') is null
  or nullif(trim(coalesce(shipping_method, '')), '') is null
  or nullif(trim(coalesce(payment_method, '')), '') is null;

create or replace function public.place_order_atomic(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_idemp_key text := nullif(trim(coalesce(p_payload->>'idempotency_key', '')), '');
  v_order_code text := upper(trim(both '#' from coalesce(p_payload->>'order_code', '')));
  v_user_id uuid := case
    when nullif(trim(coalesce(p_payload->>'user_id', '')), '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then (p_payload->>'user_id')::uuid
    else null
  end;
  v_customer_phone text := coalesce(p_payload->>'customer_phone', '');
  v_coupon_code text := nullif(upper(trim(coalesce(p_payload->>'coupon_code', ''))), '');
  v_status text := coalesce(nullif(trim(coalesce(p_payload->>'status', '')), ''), 'pending_payment');
  v_payment_status text := coalesce(nullif(trim(coalesce(p_payload->>'payment_status', '')), ''), 'unpaid');
  v_delivery_slot text := case when p_payload->>'delivery_slot' = 'standard' then 'standard' else 'express' end;
  v_shipping_carrier text := nullif(trim(coalesce(p_payload->>'shipping_carrier', p_payload->>'shipping_method', '')), '');
  v_shipping_method text := coalesce(
    nullif(trim(coalesce(p_payload->>'shipping_method', p_payload->>'shipping_carrier', '')), ''),
    case when v_delivery_slot = 'standard' then 'pishtaz' else 'tehran_courier' end
  );
  v_payment_method text := coalesce(nullif(trim(coalesce(p_payload->>'payment_method', '')), ''), 'online_demo');
  v_tax_amount bigint := greatest(0, coalesce((p_payload->>'tax_amount')::bigint, 0));
  v_now timestamptz := now();
  v_expires_at timestamptz := null;
  v_existing public.orders%rowtype;
  v_inserted public.orders%rowtype;
  v_coupon public.coupons%rowtype;
  v_user_redemptions integer := 0;
  v_dec jsonb;
  v_prod public.products%rowtype;
  v_ws public.warehouse_stock%rowtype;
  v_item jsonb;
  v_variant_id uuid;
  v_product_id text;
  v_qty integer;
  v_new_balance integer;
  v_total_var_avail integer;
  v_user_items jsonb := coalesce(p_payload->'items', '[]'::jsonb);
begin
  if v_shipping_carrier is null then
    v_shipping_carrier := v_shipping_method;
  end if;

  if v_idemp_key is not null then
    perform pg_advisory_xact_lock(hashtext('order-idemp:' || v_idemp_key));
    select * into v_existing from public.orders where idempotency_key = v_idemp_key limit 1;
    if found then
      return jsonb_build_object(
        'ok', true,
        'deduplicated', true,
        'order', to_jsonb(v_existing)
      );
    end if;
  end if;

  if v_order_code = '' then
    raise exception 'INVALID_ORDER_CODE' using errcode = 'P0001';
  end if;

  -- Lock & decrement stock deterministically sorted by product_id, variant_id to avoid deadlocks
  for v_dec in
    select elem
    from jsonb_array_elements(coalesce(p_payload->'stock_decrements', '[]'::jsonb)) as elem
    order by coalesce(elem->>'productId', ''), coalesce(elem->>'variantId', '')
  loop
    v_product_id := trim(coalesce(v_dec->>'productId', ''));
    v_qty := greatest(0, coalesce((v_dec->>'qty')::integer, 0));
    if v_product_id = '' or v_qty <= 0 then
      continue;
    end if;

    v_variant_id := case
      when nullif(trim(coalesce(v_dec->>'variantId', '')), '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (v_dec->>'variantId')::uuid
      else null
    end;

    -- Always lock parent product row first
    select * into v_prod from public.products where id = v_product_id for update;
    if not found then
      raise exception 'PRODUCT_NOT_FOUND:%', v_product_id using errcode = 'P0001';
    end if;

    if v_variant_id is not null then
      select * into v_ws
      from public.warehouse_stock
      where variant_id = v_variant_id
      order by (quantity_on_hand - reserved_qty) desc
      limit 1
      for update;

      if found then
        if (v_ws.quantity_on_hand - v_ws.reserved_qty) < v_qty then
          raise exception 'INSUFFICIENT_VARIANT_STOCK:%', v_variant_id using errcode = 'P0001';
        end if;
        v_new_balance := v_ws.quantity_on_hand - v_qty;
        update public.warehouse_stock
          set quantity_on_hand = v_new_balance, updated_at = v_now
          where id = v_ws.id;

        insert into public.stock_movements (
          warehouse_id,
          variant_id,
          quantity_change,
          balance_after,
          movement_type,
          reference_type,
          reference_id,
          created_by,
          note_fa,
          idempotency_key
        ) values (
          v_ws.warehouse_id,
          v_variant_id,
          -v_qty,
          v_new_balance,
          'order_sale',
          'order',
          v_order_code,
          v_user_id,
          'کسر موجودی بابت سفارش ' || v_order_code,
          'order-sale:' || v_order_code || ':' || v_variant_id::text
        ) on conflict (idempotency_key) do nothing;

        select coalesce(sum(greatest(0, ws.quantity_on_hand - ws.reserved_qty)), 0)::integer
          into v_total_var_avail
          from public.warehouse_stock ws
          join public.product_variants pv on pv.id = ws.variant_id
          where pv.product_id = v_product_id;

        update public.products
          set stock_count = greatest(0, coalesce(v_total_var_avail, 0)),
              in_stock = coalesce(v_total_var_avail, 0) > 0,
              updated_at = v_now
          where id = v_product_id;
        continue;
      end if;
    end if;

    -- Product-level stock when variant has no warehouse_stock row
    if not coalesce(v_prod.in_stock, false) or coalesce(v_prod.stock_count, 0) < v_qty then
      raise exception 'INSUFFICIENT_PRODUCT_STOCK:%', v_prod.name_fa using errcode = 'P0001';
    end if;

    update public.products
      set stock_count = greatest(0, stock_count - v_qty),
          in_stock = (stock_count - v_qty) > 0,
          updated_at = v_now
      where id = v_product_id;
  end loop;

  -- Lock & validate coupon limits
  if v_coupon_code is not null then
    select * into v_coupon from public.coupons where upper(code) = v_coupon_code for update;
    if not found or not coalesce(v_coupon.is_active, true) then
      raise exception 'COUPON_INVALID' using errcode = 'P0001';
    end if;
    if v_coupon.starts_at is not null and v_now < v_coupon.starts_at then
      raise exception 'COUPON_NOT_STARTED' using errcode = 'P0001';
    end if;
    if v_coupon.expires_at is not null and v_now > v_coupon.expires_at then
      raise exception 'COUPON_EXPIRED' using errcode = 'P0001';
    end if;
    if v_coupon.usage_limit is not null and coalesce(v_coupon.used_count, 0) >= v_coupon.usage_limit then
      raise exception 'COUPON_USAGE_LIMIT' using errcode = 'P0001';
    end if;
    if v_coupon.per_user_limit is not null then
      select count(*)::integer into v_user_redemptions
      from public.coupon_redemptions
      where upper(coupon_code) = upper(v_coupon.code)
        and status = 'applied'
        and (
          (v_user_id is not null and user_id = v_user_id)
          or (v_customer_phone <> '' and customer_phone = v_customer_phone)
        );
      if v_user_redemptions >= v_coupon.per_user_limit then
        raise exception 'COUPON_USER_LIMIT' using errcode = 'P0001';
      end if;
    end if;

    update public.coupons
      set used_count = coalesce(used_count, 0) + 1
      where code = v_coupon.code;

    insert into public.coupon_redemptions (
      coupon_code,
      order_code,
      user_id,
      customer_phone,
      status
    ) values (
      v_coupon.code,
      v_order_code,
      v_user_id,
      nullif(v_customer_phone, ''),
      'applied'
    ) on conflict (coupon_code, order_code) do nothing;
  end if;

  insert into public.orders (
    order_code,
    user_id,
    customer_name,
    customer_phone,
    customer_email,
    city,
    shipping_address,
    postal_code,
    delivery_slot,
    shipping_carrier,
    shipping_method,
    payment_method,
    shaparak_ref,
    coupon_code,
    subtotal,
    discount_total,
    product_discount,
    coupon_discount,
    shipping_cost,
    tax_amount,
    total_amount,
    status,
    payment_status,
    delivery_pin,
    imei_sample,
    idempotency_key,
    stock_restored,
    expires_at,
    expired_at,
    created_at,
    updated_at,
    items
  ) values (
    v_order_code,
    v_user_id,
    coalesce(p_payload->>'customer_name', ''),
    v_customer_phone,
    nullif(trim(coalesce(p_payload->>'customer_email', '')), ''),
    coalesce(p_payload->>'city', 'تهران'),
    coalesce(p_payload->>'shipping_address', ''),
    coalesce(p_payload->>'postal_code', ''),
    v_delivery_slot,
    v_shipping_carrier,
    v_shipping_method,
    v_payment_method,
    coalesce(p_payload->>'shaparak_ref', ''),
    v_coupon_code,
    coalesce((p_payload->>'subtotal')::bigint, 0),
    coalesce((p_payload->>'discount_total')::bigint, 0),
    coalesce((p_payload->>'product_discount')::bigint, 0),
    coalesce((p_payload->>'coupon_discount')::bigint, 0),
    coalesce((p_payload->>'shipping_cost')::bigint, 0),
    v_tax_amount,
    coalesce((p_payload->>'total_amount')::bigint, 0),
    v_status,
    v_payment_status,
    coalesce(p_payload->>'delivery_pin', ''),
    coalesce(p_payload->>'imei_sample', ''),
    v_idemp_key,
    false,
    v_expires_at,
    null,
    v_now,
    v_now,
    v_user_items
  )
  returning * into v_inserted;

  for v_item in select * from jsonb_array_elements(v_user_items)
  loop
    insert into public.order_items (
      order_id,
      product_id,
      variant_id,
      sku,
      part_number,
      product_title_fa,
      color_name_fa,
      storage,
      warranty_title,
      quantity,
      unit_price_toman,
      original_unit_price_toman,
      line_total_toman
    ) values (
      v_inserted.id,
      v_item->>'productId',
      case
        when nullif(trim(coalesce(v_item->>'variantId', '')), '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (v_item->>'variantId')::uuid
        else null
      end,
      nullif(v_item->>'sku', ''),
      nullif(v_item->>'partNumber', ''),
      coalesce(v_item->>'nameFa', ''),
      nullif(v_item->>'colorName', ''),
      nullif(v_item->>'storageLabel', ''),
      nullif(v_item->>'warranty', ''),
      greatest(1, coalesce((v_item->>'qty')::integer, 1)),
      greatest(0, coalesce((v_item->>'unitPrice')::bigint, 0)),
      greatest(0, coalesce((v_item->>'originalUnitPrice')::bigint, 0)),
      greatest(0, coalesce((v_item->>'unitPrice')::bigint, 0)) * greatest(1, coalesce((v_item->>'qty')::integer, 1))
    );
  end loop;

  return jsonb_build_object(
    'ok', true,
    'deduplicated', false,
    'order', to_jsonb(v_inserted)
  );
end;
$$;

revoke all on function public.place_order_atomic(jsonb) from public, anon, authenticated;
grant execute on function public.place_order_atomic(jsonb) to service_role;
