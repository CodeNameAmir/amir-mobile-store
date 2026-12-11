# E-Commerce UX & Conversion Rate Optimization (CRO) Audit

**Target:** `https://amir-mobile-store.codenameamir.ir/`  
**Customer Journey Audited:** Landing (`/`) → Product Discovery (`/catalog`, `/category/phones`, Search) → Product Details (`/product/:slug`) → Add to Cart (`/cart`, Quick-Cart Drawer) → Checkout (`/checkout`)

---

## 1. Customer Journey Friction Analysis

### Stage 1: Landing & Product Discovery (`/`, `/catalog`, `/category/:slug`)
- **What Works Well:**
  - Instant live search dropdown in the header with recent search history chips (`Samsung`, `iPhone`, `گوشی`) and "View all results".
  - Rich specialist filter sidebar on `/catalog` (category, brand, price range, storage, RAM, color, and 25+ technical specs) plus 6 sort modes (`جدیدترین`, `پرفروش‌ترین`, `ارزان‌ترین`, `گران‌ترین`, `محبوب‌ترین`, `بیشترین تخفیف`).
  - Dedicated `/compare` (up to 3 phones side-by-side) and `/installments` (20–50% down payment, 6–18 month + trade-in calculator) tools.
- **Conversion Barriers:**
  1. **Missing Product Photos (`Critical`):** 9–12 product cards on `/catalog` fail to load images (`ERR_BLOCKED_BY_ORB` from Digikala CDN), displaying empty phone-outline icons (`screenshots/responsive/768x1024-catalog.png`). Shoppers buying 400M+ Toman smartphones will not trust or click cards without photos.
  2. **Overwhelming 11-Link Top Navigation (`Medium`):** Mixing shopping categories (`فروشگاه`, `برندها`, `پیشنهادات طلایی`) with informational pages (`شرایط گارانتی`, `درباره ما`, `تماس با ما`, `پرسش‌های متداول`) dilutes focus on product discovery.

### Stage 2: Product Detail Page (`/product/:slug`)
- **What Works Well:**
  - Clear variant selectors (color swatches, storage/RAM, region/variant like `ZAA` or `ویتنام`), SKU display, stock count (`۴ عدد` / `۵ عدد`), 18-month warranty + Hamta registry badge, 12-month installment estimate, and 4 structured tabs (Specs, Expert Review, Buyer Reviews, Q&A).
- **Conversion Barriers:**
  1. **Rating vs. Review Count Contradiction (`High`):** On `/product/galaxy-s26-ultra-256-vietnam` (`screenshots/responsive/390x844-pdp.png`), the UI displays **`۴.۷ از ۵ (۰ دیدگاه)`** ("4.7 out of 5 with 0 reviews"), while the page's JSON-LD `AggregateRating` claims `103` reviews. A 4.7 rating with "0 reviews" erodes buyer trust.
  2. **Live Warehouse Loading Skeleton Delay (`Medium`):** `screenshots/desktop-1440/05-pdp-samsung.png` shows the buy-box displaying `در حال استعلام موجودی و قیمت لحظه‌ای از انبار...` while background API calls to `api.codenameamir.ir` fail (`status: 0`), delaying price/CTA certainty.
  3. **Fictional / Future Model Naming (`Medium`):** Featuring `iPhone 18 Pro Max ZAA` with `A20 Pro` and `Galaxy S26 Ultra` in the hero and catalog signals a demo/mockup catalog rather than real-world verifiable inventory if deployed as a live store.

### Stage 3: Cart & Quick-Cart Drawer (`/cart` & Drawer)
- **What Works Well:**
  - Clear 3-step progress stepper (`۱. سبد خرید` → `۲. مشخصات ارسال و تایید نهایی` → `۳. صدور کد رهگیری`).
  - Transparent savings breakdown (`مجموع سود شما از این خرید ۳۷,۱۶۰,۷۰۰ تومان`) and free shipping indicator.
- **Conversion Barriers:**
  1. **Toast Overlaps Quick-Cart Drawer (`High`):** Adding an item opens the drawer *and* fires a toast that covers the top item inside the drawer (`screenshots/desktop-1440/06-quick-cart-drawer.png`).
  2. **Broken Cross-Sell Image & Disconnected Coupon Placeholder (`Medium`):** In `/cart` (`screenshots/desktop-1440/07-cart.png`), the `پاوربانک ۳۳ وات شیائومی` cross-sell has a blank image, and the coupon placeholder `کد تخفیف خود را وارد کنید` has broken Persian letter-spacing.

### Stage 4: Checkout (`/checkout`)
- **Conversion Barriers:**
  1. **Forced Account Login Wall at Checkout (`Critical`):** Guest checkout is disabled (`ثبت سفارش مهمان در تنظیمات فروشگاه غیرفعال است` in `screenshots/desktop-1440/08-checkout.png`). Users are allowed to browse, add to cart, and click "Continue to shipping" before hitting a red login wall that disables the submit button. In e-commerce CRO, forcing registration at checkout is a top driver of cart abandonment.
  2. **Demo/Simulated Labels on Live Domain (`High` for Production):** Checkout buttons and payment methods are explicitly labeled `ثبت سفارش نمایشی و صدور کد رهگیری` and `فقط نمایشی (غیرواقعی)`. (Appropriate if this is a portfolio/staging showcase, but a complete conversion blocker for real commerce.)

---

## 2. Trust, Credibility & Policy Clarity
- **Present:** Dedicated `/about` (18-step inspection protocol), `/terms` (18-month warranty, Hamta registry, 7-day return policy, privacy), `/tracking` (`AMIR` order code tracking), `/faq`, and `/contact` (Tehran Mirdamad address + `021-88889999`).
- **Trust Red Flags:**
  1. **Developer CI Widget in Public Footer (`High`):** The footer embeds a live GitHub Actions commit widget (`کامیت فعال گیت‌هاب` / `CodeNameAmir/amir-mobile-store`). Exposing internal repository names and commit hashes in a customer-facing e-commerce footer looks unfinished and reduces commercial trust.
  2. **Missing Official E-Trust Seals (eNamad / Samandehi):** Iranian mobile shoppers look for verifiable `اینماد` (eNamad) and `ساماندهی` seals with clickable verification links; only custom text/SVG Hamta badges are shown.
  3. **Backend API Failures:** 6 calls to `api.codenameamir.ir` fail with `status: 0`, meaning live inventory/auth/reviews fall back to static data.

---

## 3. Competitive Design Benchmark (Iranian & International)

| Dimension | Amir Mobile Store | Digikala (`digikala.com`) | Technolite (`technolife.ir`) | Apple / Best Buy (`apple.com` / `bestbuy.com`) | Key Takeaway for Amir Mobile Store |
|---|---|---|---|---|---|
| **Homepage & Hero** | Large dark hero + white cutout product card | Compact promo slider + quick category icons above fold | Clean banner + instant "Best Sellers / Offers" strip | Edge-to-edge studio photography, zero cutout boxes | Reduce hero height on desktop; remove white box behind hero phone |
| **Product Cards** | Broken external images on `/catalog`; un-truncated cross-sells | Consistent 1:1 studio thumbnails, 2-line clamp, clear badge | Spec icons (RAM/Storage/Camera) neatly aligned | Clean studio shot + 1-line title + price + color dots | Self-host all product images as WebP; enforce `line-clamp-2` on titles |
| **Product Details** | Strong spec grid & tabs; 4.7 rating vs "0 reviews" bug | Sticky buy-box, verified buyer reviews, seller warranty | Clear Hamta/warranty selector + color/storage pills | High-res studio gallery + clear above-the-fold Buy Box | Fix review count mismatch; eliminate buy-box loading flicker |
| **Navigation** | 11 top-level links (clips at 768px) | Mega-menu categories + 5–6 core links | Focused category mega-menu + offers + installments | Minimal 6–8 top links + clean search | Trim nav to 6 core shopping links; move legal/about to footer |
| **Trust Building** | 18-step inspection copy + GitHub commit widget in footer | Verifiable eNamad, Digiclub, real buyer photos | eNamad + physical store branches + installment clarity | AppleCare+ / Geek Squad clarity, zero dev artifacts | Remove GitHub CI widget from footer; add verifiable eNamad |
| **Mobile UX** | Great bottom nav; breadcrumb overlap & small tap targets | Native-like bottom bar, clean horizontal breadcrumbs | Sticky mobile "Add to Cart" bar + clean breadcrumbs | Smooth 44px+ touch targets, no overlapping gallery icons | Fix breadcrumb wrapping, separate gallery arrows/actions, 44px targets |
| **Checkout UX** | Auth wall disables submit; demo payment labels | Phone OTP login upfront before shipping | Fast mobile-number OTP + clear delivery time slots | True guest checkout + Express Pay | Enable guest checkout or phone-number OTP before `/checkout` |
