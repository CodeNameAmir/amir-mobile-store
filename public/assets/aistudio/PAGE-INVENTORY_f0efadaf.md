# Page Inventory & Sitemap — Amir Mobile Store

**Target:** `https://amir-mobile-store.codenameamir.ir/`  
**Audit Date:** 2026-12-11  
**Inspection Method:** Live browser automation (`1440×900` desktop + `1366×768`, `768×1024`, `390×844`, `360×800` viewports) and direct HTTP header inspection.

> [!NOTE]
> During the live audit session, CI deployments updated the site from commit `a200202` (build `#74`) to `f23be07` (build `#75`) and `271d801` (build `#76`).

---

## 1. Visual Sitemap

```mermaid
flowchart TD
    Home["/ (Homepage)"]
    Catalog["/catalog (All Products)"]
    Offers["/catalog?cat=offers (Golden Offers)"]
    Search["/catalog?q=... (Search Results)"]
    Categories["/category/:slug (7 Categories)"]
    Brands["/brands (Brands Directory)"]
    BrandDetail["/brand/:slug (Brand Pages)"]
    PDP["/product/:slug (Product Detail Pages)"]
    Compare["/compare (Side-by-Side Compare)"]
    Installments["/installments (Installments & Trade-in)"]
    Blog["/blog (Blog Index)"]
    BlogPost["/blog/:slug (Blog Articles)"]
    Cart["/cart (Shopping Cart)"]
    Checkout["/checkout (Checkout - Auth Gated)"]
    Account["/account (Login / Register / Orders)"]
    Tracking["/tracking (Order Tracking)"]
    FAQ["/faq (FAQ)"]
    Terms["/terms (Warranty, Return & Privacy)"]
    About["/about (About Us)"]
    Contact["/contact (Contact & Support Ticket)"]

    Home --> Catalog
    Home --> Offers
    Home --> Search
    Home --> Categories
    Home --> Brands
    Brands --> BrandDetail
    Catalog --> PDP
    Categories --> PDP
    BrandDetail --> PDP
    PDP --> Cart
    Cart --> Checkout
    Checkout --> Account
    Home --> Compare
    Home --> Installments
    Home --> Blog
    Blog --> BlogPost
    Home --> Tracking
    Home --> FAQ
    Home --> Terms
    Home --> About
    Home --> Contact
```

---

## 2. Discovered Public Pages & Routes

| # | Page Type | Exact URL | `<title>` | Main `<h1>` | Direct HTTP Status | Key Observed UI Elements |
|---|---|---|---|---|---|---|
| 1 | **Homepage** | `https://amir-mobile-store.codenameamir.ir/` | `فروشگاه موبایل امیر \| خرید گوشی موبایل، تبلت و لوازم جانبی اصل` | Dynamic per active hero slide (e.g., `آیفون ۱۸ پرو مکس ZAA با تراشه A20 Pro و نمایشگر ۶.۹ اینچی`) | `HTTP/2 200` | Top utility bar, live search, 11-item nav, 4-slide hero, 4-card offers, 7 categories, 8 brands, newest, popular phones, Anker promo, tools promo, 3 trust badges, 3 blog posts, testimonials, footer |
| 2 | **Catalog (Shop)** | `https://amir-mobile-store.codenameamir.ir/catalog` | `کاتالوگ محصولات موبایل و لوازم جانبی \| موبایل امیر` | `همه محصولات فروشگاه امیر` | `HTTP/2 403` (SPA fallback) | 45 products (12/page, 4 pages), sidebar filters (category, brand, price, storage, RAM, color, 25+ specs), 6 sort options, in-list search, recent search chips, FAQ snippet |
| 3 | **Golden Offers** | `https://amir-mobile-store.codenameamir.ir/catalog?cat=offers` | `پیشنهادات طلایی و تخفیف‌های ویژه \| موبایل امیر` | `پیشنهادات طلایی و تخفیف‌دار` | `HTTP/2 403` (SPA fallback) | 31 discounted products, active offer filter, clear-all button |
| 4 | **Search Results** | `https://amir-mobile-store.codenameamir.ir/catalog?q=%DA%AF%D9%88%D8%B4%DB%8C` | `نتایج جستجو: گوشی \| موبایل امیر` | `همه محصولات فروشگاه امیر` | `HTTP/2 403` (SPA fallback) | Query filter chip (`عبارت: گوشی`), 19 matching items, recent search history chips |
| 5 | **Category (Phones)** | `https://amir-mobile-store.codenameamir.ir/category/phones` | `خرید گوشی موبایل اصل با رجیستری همتا \| فروشگاه موبایل امیر` | `گوشی موبایل` | `HTTP/2 403` (SPA fallback) | Breadcrumb, 15 items, product cards with discount badges & quick-add. Also linked: `/category/tablets`, `/category/smartwatches`, `/category/audio`, `/category/chargers`, `/category/cases`, `/category/gaming` |
| 6 | **Brands Directory** | `https://amir-mobile-store.codenameamir.ir/brands` | `برندهای رسمی گوشی موبایل و لوازم جانبی \| موبایل امیر` | `برندهای رسمی فروشگاه موبایل امیر` | `HTTP/2 403` (SPA fallback) | 13 brand cards with item counts (Apple 14, Samsung 13, Xiaomi 11, Huawei, Anker 2, etc.) |
| 7 | **Brand Detail** | `https://amir-mobile-store.codenameamir.ir/brand/apple` | `خرید محصولات اپل (Apple) اصل با گارانتی \| موبایل امیر` | `خرید محصولات اپل (Apple)` | `HTTP/2 403` (SPA fallback) | 14 Apple products, 5 sort tabs, inline category filter pills |
| 8 | **Product Detail #1** | `https://amir-mobile-store.codenameamir.ir/product/iphone-18-pro-max-zaa-256` | `گوشی موبایل اپل مدل iPhone 18 Pro Max ZAA... \| موبایل امیر` | `گوشی موبایل اپل مدل iPhone 18 Pro Max ZAA دو سیم کارت ظرفیت 256 گیگابایت و رم 12 گیگابایت - نات اکتیو بدون کد رجیستری` | `HTTP/2 403` (SPA fallback) | 7-image zoomable gallery, color/storage selectors, SKU, price (`414,999,000` Toman), stock (`4`), wishlist/price-alert/share, complementary accessories, 4 tabs (Specs, Review, Reviews, Q&A) |
| 9 | **Product Detail #2** | `https://amir-mobile-store.codenameamir.ir/product/galaxy-s26-ultra-256-vietnam` | `گوشی موبایل سامسونگ مدل Galaxy S26 Ultra... \| موبایل امیر` | `گوشی موبایل سامسونگ مدل Galaxy S26 Ultra دو سیم‌کارت ظرفیت 256 گیگابایت و رم 12 گیگابایت - ویتنام` | `HTTP/2 403` (SPA fallback) | 7-image gallery, 4 colors, 256GB/12GB, SKU `DKP-21462684-PURPLE`, `410,599,000` Toman (5 in stock), 12-mo installment estimate, spec cards, complementary accessories |
| 10 | **Shopping Cart** | `https://amir-mobile-store.codenameamir.ir/cart` | `سبد خرید و تکمیل سفارش \| موبایل امیر` | `اقلام سبد خرید شما` | `HTTP/2 403` (SPA fallback) | 3-step checkout stepper, qty/remove controls, accessory cross-sells, coupon input, billing summary, `ادامه و ثبت مشخصات ارسال` CTA |
| 11 | **Checkout** | `https://amir-mobile-store.codenameamir.ir/checkout` | `سبد خرید و تکمیل سفارش \| موبایل امیر` | `اطلاعات تحویل‌گیرنده و تکمیل سفارش` | `HTTP/2 403` (SPA fallback) | Auth gate (`ثبت سفارش مهمان در تنظیمات فروشگاه غیرفعال است`), recipient/address form, 3 shipping methods, 3 demo/simulated payment options, disabled submit button |
| 12 | **Compare** | `https://amir-mobile-store.codenameamir.ir/compare` | `مقایسه تخصصی مشخصات گوشی‌ها \| موبایل امیر` | `مقایسه کنار هم محصولات (۰ از ۳)` | `HTTP/2 403` (SPA fallback) | 3 side-by-side product comparison slots |
| 13 | **Installments** | `https://amir-mobile-store.codenameamir.ir/installments` | `محاسبه‌گر خرید اقساطی موبایل \| موبایل امیر` | `محاسبه‌گر هوشمند خرید اقساطی و طرح تعویض` | `HTTP/2 403` (SPA fallback) | Product selector, 20–50% down payment, 6–18 month installment & trade-in calculator |
| 14 | **Blog Index** | `https://amir-mobile-store.codenameamir.ir/blog` | `مجله تخصصی موبایل امیر \| نقد، بررسی و راهنمای خرید` | `مجله تخصصی موبایل امیر` | `HTTP/2 403` (SPA fallback) | 12 articles, blog search, category filters |
| 15 | **Blog Article** | `https://amir-mobile-store.codenameamir.ir/blog/iphone-16-pro-max-vs-s24-ultra-camera` | `مقایسه دوربین پرچمداران... \| مجله تخصصی موبایل امیر` | `مقایسه دوربین پرچمداران: آیفون ۱۶ پرو مکس در برابر گلکسی S24 اولترا` | `HTTP/2 403` (SPA fallback) | Author, date, 7-min read badge, copy link, body, tags, 3 related articles |
| 16 | **Order Tracking** | `https://amir-mobile-store.codenameamir.ir/tracking` | `پیگیری وضعیت سفارش \| موبایل امیر` | `پیگیری لحظه‌ای وضعیت سفارش` | `HTTP/2 403` (SPA fallback) | Order code search (`AMIR` prefix) + status display |
| 17 | **FAQ** | `https://amir-mobile-store.codenameamir.ir/faq` | `پرسش‌های متداول (FAQ) \| موبایل امیر` | `پرسش‌های متداول فروشگاه موبایل امیر` | `HTTP/2 403` (SPA fallback) | FAQ search, 5 category filters, expandable accordions |
| 18 | **Terms & Warranty** | `https://amir-mobile-store.codenameamir.ir/terms` | `شرایط گارانتی، رویه بازگشت و حریم خصوصی \| موبایل امیر` | `قوانین و مقررات، شرایط گارانتی و حریم خصوصی` | `HTTP/2 403` (SPA fallback) | 5-section TOC (terms, 18-mo warranty/Hamta, 7-day return, privacy, IP) |
| 19 | **Privacy Alias** | `https://amir-mobile-store.codenameamir.ir/privacy` | Resolves to `/terms` | Same as `/terms` | `HTTP/2 403` (SPA fallback) | Redirects/resolves to `/terms` |
| 20 | **About Us** | `https://amir-mobile-store.codenameamir.ir/about` | `درباره فروشگاه موبایل امیر \| تضمین اصالت و خدمات پس از فروش` | `تعریف دوباره خرید مطمئن موبایل و تکنولوژی در ایران` | `HTTP/2 403` (SPA fallback) | Brand story, 4 metric highlights, 18-step inspection protocol |
| 21 | **Contact & Support** | `https://amir-mobile-store.codenameamir.ir/contact` | `تماس و ثبت تیکت پشتیبانی \| موبایل امیر` | `همیشه در دسترس برای مشاوره خرید و پیگیری سفارش شما` | `HTTP/2 403` (SPA fallback) | Support ticket form + phone (`021-88889999`) & Tehran Mirdamad address |
| 22 | **Account** | `https://amir-mobile-store.codenameamir.ir/account` | `حساب کاربری \| موبایل امیر` | `حساب کاربری فروشگاه موبایل امیر` | `HTTP/2 403` (SPA fallback) | Password login, email-code login, registration, Google login button, guest browser orders & wishlist |

---

## 3. Sitemap Coverage (`sitemap.xml`)

- `https://amir-mobile-store.codenameamir.ir/sitemap.xml` lists **57 `<loc>` URLs** (9 static routes + product/blog routes).
- **Important discrepancy:** Direct HTTP `GET` requests to 56 of those 57 URLs (every route except `/`) return **`HTTP/2 403`** from ArvanCloud Object Storage.
- **Unreachable / Not Tested:** Authenticated `/account` dashboard views, `/admin` panel, and post-submission `/checkout` order confirmation (intentionally not bypassed/submitted).
