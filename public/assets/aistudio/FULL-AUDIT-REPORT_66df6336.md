# Full Website Audit Report — Amir Mobile Store

**Website:** `https://amir-mobile-store.codenameamir.ir/`  
**Audit Date:** 2026-12-11  
**Audit Team Roles:** Senior UI/UX Designer, E-commerce UX Specialist, CRO Expert, Frontend Architect, Performance Engineer, Accessibility Specialist, SEO Specialist.  
**Activated Skills:** `ui-ux-pro-max` (RTL Design System & UX rules), `ecc` (`frontend-design-direction`, `frontend-patterns`, `make-interfaces-feel-better`, `seo`), `mattpocock-skills` (`codebase-design`), `a11y-debugging`.

---

## 1. Executive Methodology & Scope

- **Live Browser Discovery & Testing:** Inspected 22+ routes at `1440×900`, plus responsive sweeps at `1366×768`, `768×1024`, `390×844`, and `360×800`.
- **Direct HTTP & Metadata Inspection:** Verified `robots.txt`, `sitemap.xml` (57 URLs), HTTP status codes, Open Graph tags, and JSON-LD schemas.
- **Unmodified Production:** Strictly read-only audit; no authentication was bypassed and no checkout/order was submitted.
- **Untested / Unavailable Metrics:** Automated Lighthouse scores and `page.evaluate` Core Web Vitals (LCP/INP/CLS) could not be measured due to missing local Chrome/Lighthouse binaries and Worker sandbox `page.evaluate` restrictions.

---

## 2. Category Scoring & Weighted Methodology

| Category | Weight | Score (0–100) | Weighted Points | Key Evidence Driving Score |
|---|---|---|---|---|
| **UI Design** | 10% | **72** | 7.20 | Clean Vazirmatn typography & dark/light theme; penalized for white-box hero cutout, broken Persian `letter-spacing`, and un-truncated cross-sell titles |
| **UX** | 12% | **70** | 8.40 | Strong search, filters, compare, and mobile bottom nav; penalized for toast-over-drawer collision and 11-item crowded nav |
| **E-commerce Experience** | 12% | **62** | 7.44 | Rich PDP specs, warranty/Hamta info, and installment calculator; penalized heavily for broken Digikala images (`ERR_BLOCKED_BY_ORB`) and failed backend APIs |
| **Conversion Optimization (CRO)** | 12% | **50** | 6.00 | Clear cart stepper and savings summary; penalized for forced login gate at `/checkout`, disabled demo checkout, and `4.7 (0 reviews)` contradiction |
| **Mobile Responsiveness** | 10% | **74** | 7.40 | Zero page-level horizontal overflow and great bottom nav; penalized for mobile PDP breadcrumb overlap, gallery arrow/icon collision, and sub-44px tap targets |
| **Performance** | 10% | **68** | 6.80 | Preloaded swapped Google Fonts (`200`) and Vite bundling; penalized for `400`/`ORB` image failures, missing `width`/`height` attrs on 4–9 images, and `status: 0` API retries (CWV unmeasured) |
| **Accessibility** | 8% | **72** | 5.76 | Proper `lang="fa" dir="rtl"`, `0` missing button/link accessible names, `0` missing `alt`s; penalized for sub-44px touch targets, implicit-only checkboxes, and PDP `h3`-before-`h2` |
| **SEO** | 10% | **38** | 3.80 | Good `robots.txt`, `sitemap.xml`, OG tags, and JSON-LD; **severely penalized because 56/57 URLs return `HTTP 403` on direct request**, plus rotating `<h1>` and schema/UI review mismatch |
| **Technical Quality** | 8% | **58** | 4.64 | Modern React 19 + Vite 8 + Tailwind 4 stack; penalized for ArvanCloud `403` SPA fallback, 6 `status: 0` `api.codenameamir.ir` failures, and Digikala hotlinking |
| **Trust & Credibility** | 8% | **55** | 4.40 | Strong `/about` & `/terms` copy; penalized for public GitHub CI commit widget in footer, demo checkout labels, `4.7 (0 reviews)`, and missing eNamad |
| **TOTAL WEIGHTED SCORE** | **100%** | — | **61.88 / 100** | **Grade: C (Promising Foundation, Blocked by Critical Hosting, Asset & Checkout Issues)** |

---

## 3. Evidence-Based Findings (Confirmed Issues vs. Potential Improvements)

### A. Confirmed Issues

#### [CRITICAL-1] Direct Requests to All Subpages Return `HTTP/2 403`
- **Page URL:** All non-root routes (`/catalog`, `/product/*`, `/category/*`, `/blog/*`, etc.)
- **Evidence:** `curl -sI https://amir-mobile-store.codenameamir.ir/catalog` → `HTTP/2 403` (`server: ArvanCloud`).
- **Explanation:** ArvanCloud Object Storage serves `index.html` as a 403 error document for SPA routes.
- **Why It Matters:** Search engines refuse to index `403 Forbidden` URLs, rendering 56 of 57 `sitemap.xml` pages invisible to Google.
- **Recommended Solution:** Configure ArvanCloud CDN/proxy URL rewrite to return `HTTP 200` for SPA routes, or deploy SSR/SSG pre-rendering.
- **Complexity:** Medium.

#### [CRITICAL-2] External Product Images Fail with `ERR_BLOCKED_BY_ORB` / `HTTP 400`
- **Page URL:** `/catalog`, `/cart` (cross-sells), `/category/*`
- **Evidence:** `screenshots/responsive/768x1024-catalog.png`, `screenshots/desktop-1440/07-cart.png`, browser network logs showing 9–12 failures on `dkstatics-public.digikala.com`.
- **Explanation:** Hotlinked Digikala CDN images are blocked by Cross-Origin Read Blocking or return HTTP 400, leaving blank boxes or generic SVG icons.
- **Why It Matters:** Shoppers will not buy high-ticket smartphones when product cards lack photos.
- **Recommended Solution:** Self-host all product images as WebP on ArvanCloud CDN with explicit `width` and `height`.
- **Complexity:** Medium.

#### [CRITICAL-3] Forced Login Wall at `/checkout` Blocks Guest Conversion
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/checkout`
- **Evidence:** `screenshots/desktop-1440/08-checkout.png` (`ثبت سفارش مهمان در تنظیمات فروشگاه غیرفعال است` + disabled submit button).
- **Explanation:** Users can add to cart and proceed from `/cart`, only to be blocked at `/checkout` by a mandatory login banner.
- **Why It Matters:** Unexpected account walls at checkout are the #1 driver of e-commerce cart abandonment.
- **Recommended Solution:** Enable guest checkout or prompt for fast phone-number OTP before entering `/checkout`.
- **Complexity:** Medium.

#### [HIGH-1] Broken Persian Letter Joining (`letter-spacing`) in Coupon Input
- **Page URL:** `/cart`, `/checkout`
- **Evidence:** `screenshots/desktop-1440/07-cart.png` and `08-checkout.png` (`ک د   ت خ ف ی ف...`).
- **Explanation:** CSS `letter-spacing` disconnects cursive Persian characters into isolated glyphs.
- **Why It Matters:** Looks broken and amateurish to native Persian users.
- **Recommended Solution:** Remove `tracking-*` / `letter-spacing` from all Persian text inputs and placeholders.
- **Complexity:** Very Low.

#### [HIGH-2] Toast Notification Overlaps Open Quick-Cart Drawer
- **Page URL:** Any product/catalog page when clicking Add to Cart
- **Evidence:** `screenshots/desktop-1440/06-quick-cart-drawer.png`.
- **Explanation:** The toast notification renders at a higher z-index directly over the top item inside the Quick-Cart Drawer.
- **Why It Matters:** Obscures cart item details and close button immediately after adding to cart.
- **Recommended Solution:** Suppress the add-to-cart toast when the Quick-Cart Drawer opens, or anchor toasts away from the drawer.
- **Complexity:** Low.

#### [HIGH-3] Mobile PDP Breadcrumb Overlap & Gallery Arrow Collision (`390×844` & `360×800`)
- **Page URL:** `/product/galaxy-s26-ultra-256-vietnam`
- **Evidence:** `screenshots/responsive/390x844-pdp.png`, `boundingBox()` audit (`68.91px` `<li>` vs `95.23px` `<a>`).
- **Explanation:** Breadcrumb items overlap horizontally without separators, and the gallery `<` arrow collides with the floating share icon.
- **Why It Matters:** Broken above-the-fold layout on the most important conversion page on mobile.
- **Recommended Solution:** Add `flex-wrap` + chevron separators to breadcrumbs; reposition gallery arrows or move floating actions outside the image frame.
- **Complexity:** Low.

#### [HIGH-4] Public GitHub CI Commit Widget in Storefront Footer
- **Page URL:** Global Footer (all pages)
- **Evidence:** Observed in live footer (`کامیت فعال گیت‌هاب` / `CodeNameAmir/amir-mobile-store`).
- **Explanation:** Exposes internal repo name and commit hash to shoppers.
- **Why It Matters:** Signals an unfinished staging/dev site rather than a trustworthy retail store.
- **Recommended Solution:** Hide behind `import.meta.env.DEV` or remove from production build.
- **Complexity:** Very Low.

#### [HIGH-5] Rating vs. Review Count Contradiction (`4.7` with `۰ دیدگاه` vs. JSON-LD `103`)
- **Page URL:** `/product/galaxy-s26-ultra-256-vietnam`
- **Evidence:** `screenshots/responsive/390x844-pdp.png` (`۴.۷ از ۵ (۰ دیدگاه)`) vs. JSON-LD (`"reviewCount": 103`).
- **Explanation:** Hardcoded/mocked rating conflicts with 0 visible reviews.
- **Why It Matters:** Undermines buyer trust and violates Google Product structured data guidelines.
- **Recommended Solution:** Derive `ratingValue` and `reviewCount` from the same real review source; omit `AggregateRating` when count is 0.
- **Complexity:** Low.

#### [HIGH-6] Backend API Calls (`api.codenameamir.ir`) Fail with `status: 0`
- **Page URL:** Global (`/api/blog`, `/api/auth/status`, `/api/categories`, `/api/brands`, `/api/store/config`, `/api/products`)
- **Evidence:** Browser network logs (`status: 0`) and PDP skeleton (`screenshots/desktop-1440/05-pdp-samsung.png`).
- **Explanation:** CORS or backend availability failure forces static fallback and stalls PDP stock lookup.
- **Why It Matters:** Prevents live inventory, auth, and checkout functionality.
- **Recommended Solution:** Fix CORS headers / backend uptime and set shorter timeout/immediate fallback.
- **Complexity:** Medium.

#### [HIGH-7] Sub-44px Mobile Touch Targets
- **Page URL:** Global, `/catalog`, `/product/*` at `390×844` and `360×800`
- **Evidence:** DOM `boundingBox()` audit (`28×40px` account link, `36×36px` wishlist/compare/gallery arrows, `26×24px` chip delete).
- **Why It Matters:** Increases mis-taps on mobile phones and fails WCAG 2.5.5 tap-target guidance.
- **Recommended Solution:** Increase button/link padding or pseudo-element hit areas to `>= 44×44px`.
- **Complexity:** Low–Medium.

#### [MEDIUM-1] Top-Bar Support Phone Reversed by RTL BiDi (`88889999-021`)
- **Page URL:** Global Header (`1440×900`, `1366×768`, `768×1024`)
- **Evidence:** `screenshots/desktop-1440/01-homepage.png`, `screenshots/responsive/1366x768-homepage.png`.
- **Recommended Solution:** Wrap phone number in `<span dir="ltr">۰۲۱-۸۸۸۸۹۹۹۹</span>`.
- **Complexity:** Very Low.

#### [MEDIUM-2] Dynamic Rotating `<h1>` on Homepage
- **Page URL:** `/`
- **Evidence:** DOM inspection showed `<h1>` changing per hero slide.
- **Recommended Solution:** Use a static store `<h1>` and `<h2>` for carousel slides.
- **Complexity:** Low.

#### [MEDIUM-3] Un-truncated 9-Line Complementary Product Title & Tablet Nav Clipping
- **Page URL:** `/product/galaxy-s26-ultra-256-vietnam` (`05-pdp-samsung.png`), `/catalog` at `768×1024` (`768x1024-catalog.png`)
- **Recommended Solution:** Add `line-clamp-2` to complementary cards and trim primary nav from 11 to 6 links.
- **Complexity:** Low.

---

### B. Potential Improvements (Non-Defect Enhancements)
1. **Compact Desktop Hero + Seamless Studio Product Shots:** Reduce hero height on `1440×900` so `پیشنهادات شگفت‌انگیز امروز` sits clearly above the fold, and remove the stark white box behind hero phones.
2. **Replace Baked-In Digikala Spec Overlays on Product Photos:** Use clean studio shots so Amir Mobile Store's own UI badges stand out cleanly.
3. **Add `category/*` and `brand/*` URLs to `sitemap.xml`:** Currently missing from `vite.config.ts` `staticRoutes`.
4. **Shorten PDP `<title>` Tags:** Keep under 65 characters before `| موبایل امیر` to avoid SERP truncation.
5. **Add Verifiable eNamad / Samandehi Seals & Real Payment Gateway:** Essential before commercial launch.

---

## 4. Deliverable Index
- [EXECUTIVE-SUMMARY.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/EXECUTIVE-SUMMARY.md)
- [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md)
- [ECOMMERCE-CRO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/ECOMMERCE-CRO-AUDIT.md)
- [TECHNICAL-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/TECHNICAL-AUDIT.md)
- [SEO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/SEO-AUDIT.md)
- [IMPROVEMENT-ROADMAP.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/IMPROVEMENT-ROADMAP.md)
- [PAGE-INVENTORY.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/PAGE-INVENTORY.md)
