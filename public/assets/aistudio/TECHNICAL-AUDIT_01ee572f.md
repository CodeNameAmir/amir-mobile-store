# Technical, Performance, Accessibility & Architecture Audit — Amir Mobile Store

**Target URL:** https://amir-mobile-store.codenameamir.ir/  
**Stack:** React 19, Vite 8, Tailwind CSS v4, TypeScript, Express/Supabase API (`api.codenameamir.ir`), ArvanCloud CDN/Object Storage.  
**Frameworks Applied:** ECC (`frontend-patterns`), Matt Pocock Skills (`codebase-design` / `code-review`), Chrome DevTools `a11y-debugging`.

---

## 1. Environment & Testing Scope Disclosure
- **Lighthouse CLI / Chrome DevTools MCP:** Neither `lighthouse`, `chromium`, nor `chrome-devtools` MCP was available in this environment. Accordingly, **no synthetic or fabricated Lighthouse scores** are reported.
- **Verified Measurements Used Instead:** Live Playwright/browser console & network monitoring, HTTP/2 header inspection via `curl`, DOM bounding-box & image audits, and static/architectural inspection of the local repository.

---

## 2. Live Technical & Network Observations
- **Console Errors:** `0` console errors across all inspected routes (`/`, `/catalog`, `/category/phones`, `/product/galaxy-s24-ultra`, `/cart`, `/checkout`, `/compare`, `/about`, `/contact`, `/faq`, `/terms`, `/privacy`, `/blog`, `/installments`, `/brands`, `/tracking`, `/account`).
- **HTTP & Caching Headers (`curl -sI`):**
  - Served over **HTTP/2** via **ArvanCloud** (`server: ArvanCloud`, `vary: Accept-Encoding`, `server-timing: total;dur=16`).
  - `index.html` returns `cache-control: no-cache, must-revalidate` (good for SPA entry freshness).
- **API Endpoints (`https://api.codenameamir.ir/api/*`):** `/blog`, `/auth/status`, `/categories`, `/brands`, `/store/config`, `/products`, `/cart/sync`, and `/seo/vitals` all returned `200`/`202`/`204` after settle.
- **Initial Load Timing:** Full `load` event on `/` exceeded `10,000ms` during initial Playwright navigation while waiting on external subresources (Digikala image CDN / fonts / API hydration), though `domcontentloaded` and interactive rendering completed cleanly.

---

## 3. Confirmed Technical, Accessibility & Architecture Issues

### Issue TECH-1: Direct GET Requests to `/cart`, `/tracking`, `/account` Return HTTP 403
- **Page URL:** `/cart`, `/tracking`, `/account`, `/checkout`
- **Evidence:** Verified via `curl -s -o /dev/null -w "%{http_code}"`: `/cart -> 403`, `/tracking -> 403`, `/account -> 403` (while `/` and `/catalog` return `200`). Confirmed in `vite.config.ts` lines 21–32: `copyIndexTo404Plugin` omits `cart`, `checkout`, `tracking`, and `account` from `routePaths`.
- **Why It Matters:** Hard-refreshing or sharing a direct link to `/cart`, `/tracking`, or `/account` triggers an HTTP `403` from ArvanCloud S3 object storage before the client-side error document boots the SPA.
- **Severity:** **High**
- **Recommended Solution:** Add `'cart'`, `'checkout'`, `'tracking'`, and `'account'` to `routePaths` in `vite.config.ts` `copyIndexTo404Plugin`.
- **Estimated Complexity:** Low

### Issue TECH-2: 3 Empty `<img>` Elements (`src=""`, `width: 0`, `height: 0`) on Homepage
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/`
- **Evidence:** Browser DOM audit found 3 `<img>` elements on `/` with `src=""`, `alt=""`, and `0×0` dimensions.
- **Why It Matters:** Empty `src=""` attributes can trigger redundant browser requests or accessibility/HTML validation warnings.
- **Severity:** **Medium**
- **Recommended Solution:** Conditionally render `<img>` only when a valid non-empty `src` (or `fallbackSrc`) exists, or render a skeleton/placeholder `<div>` instead.
- **Estimated Complexity:** Low

### Issue TECH-3: Monolithic Page & Header Modules ("God Components")
- **Page URL:** Global / Codebase (`src/pages/`, `src/components/`)
- **Evidence:** Line counts observed: `ProductDetailPage.tsx` (2,278 lines), `CatalogPage.tsx` (1,806 lines), `HomePage.tsx` (1,461 lines), `Navbar.tsx` (1,379 lines), `CartCheckoutPage.tsx` (1,237 lines).
- **Why It Matters (Matt Pocock `codebase-design`):** Shallow modularity with massive files mixes state management, filtering/search logic, and UI rendering, increasing bundle size, regression risk (e.g., `CompareTray` / cart title bugs), and maintenance cost.
- **Severity:** **Medium**
- **Recommended Solution:** Extract deep, single-purpose modules with clean seams: e.g., `useCatalogFilters`, `ProductGallery`, `VariantSelector`, `CheckoutForm`, `SearchAutocomplete`.
- **Estimated Complexity:** High

### Issue TECH-4: Accessibility — Sub-44px Tap Targets & Visual-Semantic `H1` Mismatch
- **Page URL:** `/` (and global)
- **Evidence:** 12 desktop interactive elements and 7 mobile (`390px`) interactive elements measure under `44px` (`32×44` carousel dots, `38×17` `دیدگاه‌ها` link, `131×28` `مشاهده همه تخفیف‌های شگفت‌انگیز`). On `/`, `<h1>` is a small bar above the hero while the primary hero headline is `<h2>`.
- **Why It Matters:** Fails WCAG 2.5.8 / web.dev tap-target guidance and weakens screen-reader landmark hierarchy.
- **Severity:** **Medium**
- **Recommended Solution:** Enforce `min-h-[44px]` hit areas on interactive controls and align `<h1>` with the primary hero/page heading.
- **Estimated Complexity:** Low

---

## 4. Potential Improvements
- **Local/First-Party Image Caching:** Product images rely heavily on `dkstatics-public.digikala.com` (and `/api/image-proxy`). Hosting optimized WebP/AVIF assets on the store's own ArvanCloud CDN would reduce third-party latency and improve LCP.
- **Automated Lighthouse CI Gate:** Add a CI check (`lighthouse-ci` or Playwright + `axe-core`) to catch regressions in tap targets, contrast, and Core Web Vitals before deployment.
