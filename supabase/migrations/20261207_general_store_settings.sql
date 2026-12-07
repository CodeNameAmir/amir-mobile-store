-- ============================================================================
-- General Store Settings (26. تنظیمات عمومی فروشگاه), Tax, Shipping & Banners
-- ============================================================================

-- Ensure tax_amount column exists on public.orders for VAT/tax transparency
alter table if exists public.orders
  add column if not exists tax_amount bigint not null default 0;

-- Ensure cms_banners table exists for promotional storefront banners
create table if not exists public.cms_banners (
  id uuid primary key default gen_random_uuid(),
  title_fa text not null,
  subtitle_fa text,
  image_url text not null default '',
  link_url text,
  cta_label text,
  placement text not null default 'home_middle',
  sort_order integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists public.cms_banners enable row level security;
revoke insert, update, delete on table public.cms_banners from public, anon;

drop policy if exists "Public can view active cms banners" on public.cms_banners;
create policy "Public can view active cms banners"
  on public.cms_banners for select
  to anon
  using (coalesce(is_active, true) = true);

drop policy if exists "Authenticated admin full access cms banners" on public.cms_banners;
create policy "Authenticated admin full access cms banners"
  on public.cms_banners for all
  to authenticated
  using (true)
  with check (true);

-- Ensure shipping_methods table exists for carrier configuration
create table if not exists public.shipping_methods (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name_fa text not null,
  carrier text not null,
  description_fa text not null default '',
  base_cost_toman bigint not null default 0,
  free_above_toman bigint,
  estimated_days text not null default '۱ تا ۳ روز کاری',
  supported_cities jsonb not null default '[]'::jsonb,
  is_express boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 10,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists public.shipping_methods enable row level security;
revoke insert, update, delete on table public.shipping_methods from public, anon;

drop policy if exists "Public can view active shipping methods" on public.shipping_methods;
create policy "Public can view active shipping methods"
  on public.shipping_methods for select
  to anon
  using (coalesce(is_active, true) = true);

drop policy if exists "Authenticated admin full access shipping methods" on public.shipping_methods;
create policy "Authenticated admin full access shipping methods"
  on public.shipping_methods for all
  to authenticated
  using (true)
  with check (true);

-- Restrict anon read access on public.store_settings to non-internal storefront keys only
drop policy if exists "Public can view store settings" on public.store_settings;
create policy "Public can view store settings"
  on public.store_settings for select
  using (key not in ('admin_notification_settings', 'cwv_samples'));

-- Seed default general_settings JSON key idempotently
insert into public.store_settings (key, value)
values (
  'general_settings',
  '{
    "announcementText": "ارسال رایگان برای خریدهای بالای ۱ میلیون تومان به سراسر ایران",
    "freeShippingThreshold": 1000000,
    "supportPhone": "۰۲۱-۸۸۸۸۹۹۹۹",
    "identity": {
      "storeName": "فروشگاه موبایل امیر",
      "storeNameEn": "Amir Mobile Store",
      "tagline": "تخصصی موبایل و تجهیزات شارژ",
      "logoUrl": "/assets/logo-nobg-96.webp",
      "faviconUrl": "/assets/aistudio/logo_9d83163d.png"
    },
    "contact": {
      "phone": "۰۲۱-۸۸۸۸۹۹۹۹",
      "secondaryPhone": "",
      "email": "info@amirmobile.ir",
      "supportEmail": "support@codenameamir.ir",
      "addressFa": "تهران، خیابان میرداماد، مجتمع کامپیوتر پایتخت، طبقه همکف، واحد ۱۰۴",
      "postalCode": "",
      "mapUrl": "",
      "socialLinks": {
        "instagram": "",
        "telegram": "",
        "whatsapp": "",
        "aparat": "",
        "youtube": "",
        "linkedin": "",
        "twitter": "",
        "website": ""
      }
    },
    "currencyAndTax": {
      "currencyCode": "IRT",
      "currencyLabel": "تومان",
      "priceDisplayUnit": "toman",
      "priceDisplaySuffix": "تومان",
      "defaultNumeralMode": "fa",
      "tax": {
        "enabled": false,
        "ratePercent": 9,
        "labelFa": "مالیات بر ارزش افزوده",
        "includedInPrices": true
      }
    },
    "checkout": {
      "minOrderAmount": 0,
      "freeShippingThreshold": 1000000,
      "allowGuestCheckout": true
    },
    "maintenance": {
      "enabled": false,
      "title": "فروشگاه در حال به‌روزرسانی است",
      "message": "در حال ارتقای سیستم و به‌روزرسانی اطلاعات قیمت و موجودی هستیم. لطفاً ساعاتی دیگر دوباره سر بزنید.",
      "expectedReturnLabel": "بازگشت در کوتاه‌ترین زمان",
      "allowAdminBypass": true
    }
  }'::jsonb
)
on conflict (key) do nothing;
