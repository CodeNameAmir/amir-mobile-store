-- ============================================================================
-- Migration: 20261205_security_rls_hardening.sql
-- Purpose:
--   1. Add user suspension & admin internal note columns to public.app_users
--   2. Ensure Row Level Security (RLS) is enabled on EVERY table in public schema
--   3. Revoke all direct privileges from public/anon on PII, auth, orders,
--      audit logs, inventory, coupons, notifications, payments, and support tables
--   4. Retain read-only anon SELECT policies strictly for active/published
--      public catalog & storefront content tables
-- Idempotent: Safe to run multiple times in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. User status & moderation metadata
alter table if exists public.app_users
  add column if not exists is_blocked boolean not null default false,
  add column if not exists is_active boolean not null default true,
  add column if not exists internal_note text;

-- 2. Enforce RLS on every table currently existing in public schema
do $$
declare
  tbl record;
begin
  for tbl in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', tbl.tablename);
  end loop;
end $$;

-- 3. Default-deny direct anon/public access to all sensitive tables (backend service_role only)
do $$
declare
  t text;
  sensitive_tables text[] := array[
    'app_users',
    'auth_otp_challenges',
    'auth_roles',
    'auth_user_roles',
    'auth_role_permissions',
    'admin_audit_logs',
    'admin_notifications',
    'orders',
    'order_items',
    'order_returns',
    'cart_items',
    'coupon_redemptions',
    'payment_transactions',
    'payment_refunds',
    'support_tickets',
    'newsletter_subscribers',
    'notification_preferences',
    'notification_delivery_logs',
    'notification_dispatch_logs',
    'user_notifications',
    'push_subscriptions',
    'price_alerts',
    'stock_alerts',
    'product_stock_notifications',
    'warehouses',
    'warehouse_stock',
    'stock_movements',
    'product_devices',
    'product_reviews',
    'product_questions'
  ];
begin
  foreach t in array sensitive_tables
  loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on table public.%I from public, anon', t);
    end if;
  end loop;
end $$;

-- 4. Drop any overly permissive legacy anon/public policies on sensitive tables
drop policy if exists "Anyone can create demo orders" on public.orders;
drop policy if exists "Anyone can view orders by code" on public.orders;
drop policy if exists "Anyone can create support tickets" on public.support_tickets;
drop policy if exists "Anyone can subscribe to newsletter" on public.newsletter_subscribers;
drop policy if exists "Public can view approved reviews" on public.product_reviews;
drop policy if exists "Anyone can submit product review" on public.product_reviews;
drop policy if exists "Public can view approved questions" on public.product_questions;
drop policy if exists "Public can view published blog posts" on public.blog_posts;
drop policy if exists "Public can view published products" on public.products;
drop policy if exists "Public can view products" on public.products;

-- 5. Restrict public catalog SELECT policies to published/active storefront records only
create policy "Public can view published products"
  on public.products for select
  to anon
  using (coalesce(is_published, true) = true);

do $$
begin
  if to_regclass('public.blog_posts') is not null then
    execute 'drop policy if exists "Public can view published blog posts" on public.blog_posts';
    execute 'create policy "Public can view published blog posts" on public.blog_posts for select to anon using (is_published = true)';
  end if;

  if to_regclass('public.cms_faqs') is not null then
    execute 'revoke insert, update, delete on table public.cms_faqs from public, anon';
    execute 'drop policy if exists "Public can view published cms faqs" on public.cms_faqs';
    execute 'create policy "Public can view published cms faqs" on public.cms_faqs for select to anon using (coalesce(is_active, true) = true)';
  end if;

  if to_regclass('public.cms_banners') is not null then
    execute 'revoke insert, update, delete on table public.cms_banners from public, anon';
    execute 'drop policy if exists "Public can view active cms banners" on public.cms_banners';
    execute 'create policy "Public can view active cms banners" on public.cms_banners for select to anon using (coalesce(is_active, true) = true)';
  end if;

  if to_regclass('public.cms_posts') is not null then
    execute 'revoke insert, update, delete on table public.cms_posts from public, anon';
    execute 'drop policy if exists "Public can view published cms posts" on public.cms_posts';
    execute 'create policy "Public can view published cms posts" on public.cms_posts for select to anon using (coalesce(is_published, true) = true)';
  end if;
end $$;
