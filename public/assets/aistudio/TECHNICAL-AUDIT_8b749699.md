# Technical, Performance & Accessibility Audit — Amir Mobile Store

**Target:** `https://amir-mobile-store.codenameamir.ir/`  
**Skills Applied:** `ecc` (`frontend-patterns`), `mattpocock-skills` (`codebase-design`), `a11y-debugging`  
**Stack Observed:** React `19.0.1`, Vite `8.3.0`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), `motion` `12.23.24`, `lucide-react`, `web-vitals` `6.2.3`, hosted on ArvanCloud Object Storage (frontend) + `api.codenameamir.ir` (backend API).

> [!IMPORTANT]
> **Measurement Limitations:** `lighthouse` and `google-chrome` CLI tools are not installed in the audit environment, and `page.evaluate` is blocked in the `webview_browser` isolated Worker sandbox. Consequently, **automated Lighthouse 0–100 scores and exact LCP/INP/CLS millisecond/unit readings could not be measured** and are not fabricated here. All technical, network, asset, and accessibility findings below are directly observed from live browser network logs, DOM inspections, HTTP headers, and screenshots.

---

## 1. Infrastructure, Network & API Reliability

### 1.1 Direct-Route `HTTP 403` on ArvanCloud SPA Hosting (`Critical`)
- **Observed:** `curl -sI https://amir-mobile-store.codenameamir.ir/catalog` and `/product/galaxy-s26-ultra-256-vietnam` return **`HTTP/2 403`** (`server: ArvanCloud`, `x-rgw-object-type: Normal`, `cache-control: no-cache, must-revalidate`).
- **Mechanism:** `vite.config.ts` copies `dist/index.html` to `dist/404.html`, and ArvanCloud Object Storage serves `index.html` as a 403 error fallback for sub-routes.
- **Impact:** Breaks crawler indexing (SEO) and causes browser DevTools to log `403 Forbidden` document errors on every direct navigation or hard reload.

### 1.2 Backend API Failures (`https://api.codenameamir.ir/api/*`) (`High`)
- **Observed:** 6 background `fetch` requests failed with `status: 0` (CORS/network unreachable) during live browsing:
  - `/api/blog?page=1&limit=3`
  - `/api/auth/status`
  - `/api/categories`
  - `/api/brands`
  - `/api/store/config`
  - `/api/products`
- **Additional Transient Errors:** `net::ERR_ABORTED` on rapid route transitions and `net::ERR_HTTP2_PING_FAILED` on `/api/products?category=offers&discounted=true&sort=newest&page=1&limit=12`.
- **Impact:** The frontend gracefully falls back to bundled static/local data, **but** live warehouse stock/price queries on PDPs stall in a loading skeleton (`در حال استعلام موجودی و قیمت لحظه‌ای از انبار...` in `screenshots/desktop-1440/05-pdp-samsung.png`) and authenticated features cannot reach the backend.

### 1.3 Third-Party Product Image Failures (`ERR_BLOCKED_BY_ORB`) (`Critical`)
- **Observed:** 9–12 product images on `/catalog` hosted on `https://dkstatics-public.digikala.com/digikala-products/...` failed with **`HTTP 400` / `net::ERR_BLOCKED_BY_ORB`**.
- **Root Cause:** Hotlinking Digikala CDN images triggers Cross-Origin Read Blocking (ORB) / upstream 400 rejections.
- **Fix:** Mirror and self-host all product images on ArvanCloud Object Storage / CDN in WebP/AVIF format with explicit `width` and `height` attributes.

---

## 2. Performance & Asset Observations

- **Caching Headers:** `/` HTML has `cache-control: no-cache, must-revalidate` (good for SPA entry).
- **Web Fonts:** `Vazirmatn` (`wght@400;500;600`) and `JetBrains Mono` load via `<link rel="preload" as="style" onload="...">` with `display=swap` (`HTTP 200` from `fonts.gstatic.com`), preventing render-blocking font CSS.
- **Missing Image Dimensions (CLS Risk):** On `/`, `4` images at `1440×900` and `9` images at `390×844` lacked explicit HTML `width` and `height` attributes (e.g., `/assets/product_anker_gan_charger_1794773026989-CA-FHGJp.webp`, `/assets/iphone_camera_detail_1795034366827-BTiI83mb.webp`), increasing risk of layout shift during load.
- **Empty `<img>` Elements:** `3` `<img>` tags on `/` (`1440×900`) and `6` (`390×844`) had `src=""` and `alt=""` (lazy/placeholder carousel images).
- **External `<link rel="preconnect">` Waste:** `index.html` includes `<link rel="preconnect" href="https://dkstatics-public.digikala.com" crossorigin />`, which wastes a TLS handshake if images are migrated to first-party CDN.

---

## 3. Accessibility (a11y) Audit

### 3.1 Semantic & Document-Level Checks (Passing)
- `<html lang="fa" dir="rtl">` is properly set.
- `0` missing `alt` attributes on rendered product/editorial `<img>` elements.
- `0` missing accessible names across `68` visible `<button>`s and `126` visible `<a>` links on `/`, and `0` on `/product/...`.
- Mobile navigation drawer (`role="dialog"`, `aria-expanded="true"`) opens cleanly and exposes a visible close button.

### 3.2 Accessibility Issues Found
1. **Sub-44px Touch Targets on Mobile (`High`):** At `390×844` and `360×800`, dozens of interactive elements fall below the WCAG 2.5.5 / web.dev `44×44px` minimum:
   - Header account link (`28×40px`), theme toggle (`40×40px`), cart link (`76×38px`), brand logo (`106.7×28px`).
   - Product card wishlist & compare buttons (`36×36px`).
   - PDP gallery arrows (`36×36px`), inline `حذف از سبد` (`71.8×14.7px`), catalog remove-history `×` (`26×24px`), sort tabs (`h=38px`), quick-nav pills (`h=28.5px`), footer links (`h=24px`).
2. **Sidebar Filter Checkboxes Lack Explicit `id`/`for` or `aria-label` (`Medium`):** On `/catalog`, `12`–`14` `aside input[type="checkbox"]` inputs rely solely on implicit `<label>` wrapping without `id`/`for` or `aria-label`.
3. **PDP Heading Hierarchy Skip (`Low`):** `<h3>` (`جدول ویژگی‌های فنی استاندارد`) appears before any `<h2>` in the main product detail content.
4. **Dynamic Carousel `<h1>` (`Medium`):** Auto-rotating the homepage `<h1>` every few seconds creates unstable document landmark announcements for screen-reader users.
5. **Faint Strikethrough Price Contrast (`Low`):** In `screenshots/desktop-1440/05-pdp-samsung.png`, tiny gray strikethrough original prices (`7,500,000`) have low visual legibility.
