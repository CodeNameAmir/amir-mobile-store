# UI/UX & Responsive Design Audit — Amir Mobile Store

**Skills Applied:** `ui-ux-pro-max` (`--design-system --direction rtl --lang fa`, `--domain product --rtl`, `--domain ux`), `make-interfaces-feel-better`, `frontend-design-direction`  
**Viewports Tested:** `1440×900`, `1366×768`, `768×1024`, `390×844`, `360×800`

---

## 1. Visual UI & Persian RTL Evaluation

### 1.1 Visual Hierarchy & Layout Composition
- **Strengths:** Clean light/dark theme architecture (`#F7F8FA` surface, `#1453D6` primary action blue, `#11161E` text), clear 3-step cart/checkout stepper (`cart`), and a well-structured mobile bottom navigation bar (`خانه`, `دسته‌بندی`, `سبد خرید`, `امیر من` at `91.7×60px` each).
- **Weaknesses:**
  1. **Oversized Homepage Hero (`1440×900`):** In `screenshots/desktop-1440/01-homepage.png`, the dark `#111827` hero carousel consumes almost the entire `900px` desktop fold, pushing `پیشنهادات شگفت‌انگیز امروز` to the very bottom edge.
  2. **Harsh "Cutout Sticker" Product Box in Hero:** Placing a stark white rectangular card (`#FFFFFF`) containing the product photo inside the dark `#111827` hero banner creates jarring contrast rather than a seamless studio presentation.
  3. **Crowded Primary Navigation (`1440×900` & `768×1024`):** The primary `<nav>` has 11 top-level links (`صفحه اصلی`, `فروشگاه`, `برندها`, `پیشنهادات طلایی`, `مقایسه`, `مجله تخصصی`, `پیگیری سفارش`, `پرسش‌های متداول`, `شرایط گارانتی`, `درباره ما`, `تماس با ما`). At `768×1024` (`screenshots/responsive/768x1024-catalog.png`), the last 3 links drop/clip out of the nav bar, and the search placeholder truncates mid-phrase (`جستجوی مدل،`).

### 1.2 Persian Typography & RTL BiDi Issues
- **Font Stack:** Uses `Vazirmatn, system-ui, Tahoma, sans-serif` (loaded via Google Fonts `wght@400;500;600`) and `JetBrains Mono` for codes/SKUs. Base rendering is clean and legible.
- **Confirmed RTL & Persian Script Bugs:**
  1. **Broken Cursive Joining via `letter-spacing` (`High`):** On `/cart` and `/checkout` (`screenshots/desktop-1440/07-cart.png` and `08-checkout.png`), the discount code input placeholder `کد تخفیف خود را وارد کنید` has wide `letter-spacing` applied, which **disconnects Persian/Arabic letters into isolated glyphs** (`ک د   ت خ ف ی ف...`). Per `ui-ux-pro-max` and Persian typography standards, `letter-spacing` must never be applied to Persian/Arabic text.
  2. **Reversed Support Phone Number in Top Bar (`Medium`):** In `screenshots/desktop-1440/01-homepage.png` and `screenshots/responsive/1366x768-homepage.png`, `پشتیبانی: ۰۲۱-۸۸۸۸۹۹۹۹` renders as `۸۸۸۸۹۹۹۹-۰۲۱` because the phone number lacks `dir="ltr"` / `unicode-bidi: isolate`, whereas the mobile drawer footer (`screenshots/responsive/390x844-mobile-menu.png`) renders `۰۲۱-۸۸۸۸۹۹۹۹` correctly.
  3. **Minus Sign BiDi Placement on Discount Totals (`Low`):** In `/cart` and `/checkout` billing summaries, the discount renders as `۳۷,۱۶۰,۷۰۰- تومان` (trailing hyphen on the right) instead of `−۳۷,۱۶۰,۷۰۰ تومان`.
  4. **Brand Name & Section Heading Truncation on Mobile (`Medium`):** At `390×844` (`screenshots/responsive/390x844-homepage.png`), the header brand title truncates to `فروشگاه موبایل ا...` and the section header truncates to `پیشنهادات شگفت‌ا...`.

### 1.3 Product Cards & Images
- **Broken External Product Images (`Critical`):** On `/catalog` and `/cart` cross-sells (`screenshots/responsive/768x1024-catalog.png`, `screenshots/desktop-1440/07-cart.png`), 9–12 product images hosted on `dkstatics-public.digikala.com` fail with `HTTP 400` / `net::ERR_BLOCKED_BY_ORB`, falling back to generic phone outline SVGs or blank boxes.
- **Baked-in Promotional Spec Overlays (`Medium`):** Loaded product photos contain Digikala-style overlaid spec badges (`Wi-Fi`, `8 GB`, `256 GB`, `NOT ACTIVE ZAA`), which clash with Amir Mobile Store's own UI badges.
- **Un-truncated Complementary Product Titles (`Medium`):** On `/product/galaxy-s26-ultra-256-vietnam` (`screenshots/desktop-1440/05-pdp-samsung.png`), the Galaxy Watch Ultra complementary card displays an un-clamped 9-line title, breaking card height alignment across the 4-column row.

### 1.4 Overlays, Modals & Z-Index Collisions
- **Toast Notification Covers Quick-Cart Drawer (`High`):** In `screenshots/desktop-1440/06-quick-cart-drawer.png`, adding a product triggers a dark toast notification (`«گوشی موبایل سامسونگ...» به سبد خرید اضافه شد.`) that renders **directly over the top of the open Quick-Cart Drawer**, obscuring the newly added item's title and thumbnail.

---

## 2. Responsive Design Audit (5 Viewports)

| Viewport | Pages Tested | Horizontal Page Overflow | Confirmed Visual / Layout Issues |
|---|---|---|---|
| **Desktop (`1440×900`)** | `/`, `/catalog`, `/category/phones`, `/product/...`, `/cart`, `/checkout` | None (`0`) | Oversized hero; toast overlaps quick-cart drawer; 11-item crowded nav; broken Digikala images |
| **Laptop (`1366×768`)** | `/` | None (`0`) | Hero + top bars fill 100% of fold; phone number BiDi reversal `88889999-021` |
| **Tablet (`768×1024`)** | `/`, `/catalog` | None (`0`) | Top nav drops/clips trailing items; search placeholder truncates (`جستجوی مدل،`); broken product images |
| **Mobile (`390×844`)** | `/`, `/catalog`, `/product/...` | None (`0`) | **Breadcrumb text overlap** (`فروشگاه موبایل امیرگوشی موبایل...`); **gallery `<` arrow collides with floating share icon**; brand title truncated (`فروشگاه موبایل ا...`); sub-44px touch targets |
| **Small Mobile (`360×800`)** | `/`, `/product/...` | None (`0`) | Same **breadcrumb horizontal overlap** (`62.66px`/`53.78px` `<li>` clipping failure); **gallery next button vs. floating action stack collision** (`y=380.17` vs `40×40` stack) |

### Touch Target Audit (`390×844` & `360×800`)
Applying `ui-ux-pro-max` Priority 2 (minimum `44×44px` tap target) and `make-interfaces-feel-better` Hit Areas:
- **Passing (`>= 44px`):** Mobile hamburger button (`44×44px`), mobile bottom nav items (`91.7×60px`), newsletter submit (`69.2×44px`), drawer store links (`295.2×44px`).
- **Failing (`< 44px`):**
  - Header controls: Theme toggle (`40×40px`), Account icon (`28×40px`), Cart button (`76×38px`), Brand logo link (`136.7×28px` / `106.7×28px`).
  - Product cards: Wishlist & Compare icon buttons (`36×36px`), `افزودن به سبد` CTA (`h=40px`).
  - Catalog controls: Sort tabs (`h=38px`), Recent search chips (`h=28.5px`), Remove chip `×` (`26×24px`), Pagination (`40×40px`).
  - PDP controls: Gallery arrows (`36×36px`), floating action buttons (`40×40px`), complementary `افزودن` (`75.9×36px`), inline `حذف از سبد` (`71.8×14.7px`).
  - Quick nav pills (`h=28.5px`) & Footer links (`h=24px`).

---

## 3. UI/UX Recommendations (From `ui-ux-pro-max` & `make-interfaces-feel-better`)
1. Remove `letter-spacing` from all Persian text inputs/placeholders (specifically coupon input).
2. Wrap all phone numbers, prices with signs, and SKUs in `dir="ltr"` + `tabular-nums` (`font-variant-numeric: tabular-nums`).
3. Fix mobile PDP breadcrumb with `flex-wrap: wrap` or `overflow-x: auto; white-space: nowrap` with proper `gap-2` and chevron separators, and move the PDP floating action stack outside or above the gallery arrows.
4. Suppress or reposition add-to-cart toasts when the Quick-Cart Drawer is open.
5. Expand mobile interactive controls (especially `36×36px` wishlist/compare/arrow buttons and `28×40px` account icon) to at least `44×44px` hit areas.
