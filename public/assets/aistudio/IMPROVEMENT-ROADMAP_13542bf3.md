# Prioritized Improvement Roadmap — Amir Mobile Store

Prioritized by **Business Impact**, **User Experience Impact**, **Implementation Cost**, and **Risk**.

---

## Phase 1: Quick Wins (High Impact, Low Cost — 1–3 Days)

| # | Action Item | Area | Business / UX Impact | Cost | Risk |
|---|---|---|---|---|---|
| 1 | **Remove `letter-spacing` from Persian inputs/placeholders** (coupon input on `/cart` & `/checkout`) | UI / RTL | Fixes broken/disconnected Persian letters immediately | Very Low | None |
| 2 | **Wrap phone numbers (`021-88889999`), SKUs, and signed prices (`−۳۷,۱۶۰,۷۰۰`) in `dir="ltr"` + `tabular-nums`** | UI / RTL | Fixes `88889999-021` BiDi reversal and minus-sign placement | Very Low | None |
| 3 | **Remove or gate the GitHub Actions CI commit widget in the public footer** behind a dev/staging flag | Trust / CRO | Eliminates unfinished/developer appearance on live storefront | Very Low | None |
| 4 | **Suppress or reposition add-to-cart toast when Quick-Cart Drawer is open** | UI / CRO | Prevents toast from covering the item inside the drawer | Low | None |
| 5 | **Fix PDP mobile breadcrumb overlap** (`flex-wrap` or horizontal scroll container with proper gap & separator) | Mobile UI | Fixes colliding breadcrumb text at `390px` & `360px` | Low | None |
| 6 | **Separate PDP gallery arrows from floating action stack on mobile** | Mobile UI | Eliminates arrow/share-icon collision at `390px` & `360px` | Low | None |
| 7 | **Clamp complementary product titles (`line-clamp-2`) & fix broken cross-sell image** | UI / CRO | Aligns 4-column accessory grid on PDP and `/cart` | Low | None |
| 8 | **Sync PDP review count UI (`۰ دیدگاه`) with JSON-LD `reviewCount` (`103`)** (only render `AggregateRating` when real visible reviews > 0) | Trust / SEO | Removes `4.7 (0 reviews)` contradiction and Google schema risk | Low | None |
| 9 | **Make Homepage `<h1>` static** and demote hero slide headings to `<h2>` | SEO / A11y | Stabilizes primary SEO keyword and screen-reader landmark | Low | None |

---

## Phase 2: Important Improvements (High UX & Conversion Impact — 1–2 Weeks)

| # | Action Item | Area | Business / UX Impact | Cost | Risk |
|---|---|---|---|---|---|
| 1 | **Migrate all product images off `dkstatics-public.digikala.com` to first-party ArvanCloud CDN (WebP + `width`/`height`)** | CRO / Tech | Eliminates `ERR_BLOCKED_BY_ORB` broken cards & baked-in Digikala badges | Medium | Low |
| 2 | **Fix ArvanCloud SPA routing to return `HTTP 200` (not `HTTP 403`) for all subpages** | SEO / Tech | Unblocks Googlebot indexing for 56/57 sitemap URLs | Medium | Medium |
| 3 | **Enable Guest Checkout or upfront Phone OTP login before `/checkout`** | CRO | Removes the #1 checkout abandonment wall (`ثبت سفارش مهمان غیرفعال است`) | Medium | Medium |
| 4 | **Resolve `api.codenameamir.ir` CORS / availability issues** | Tech / UX | Eliminates 6 failed `status: 0` API calls and PDP stock skeleton delays | Medium | Medium |
| 5 | **Trim primary desktop navigation from 11 links to 6 core shopping links** (move legal/about/FAQ to footer & clean 768px tablet layout) | UI / Nav | Prevents nav clipping at `768×1024` and focuses user flow | Low-Med | Low |
| 6 | **Increase mobile touch targets to `>= 44×44px`** (header icons, card wishlist/compare, gallery arrows, sort chips) | A11y / Mobile | Meets WCAG 2.5.5 tap-target standards across `390px` & `360px` | Low-Med | Low |
| 7 | **Add explicit `id`/`for` on catalog sidebar checkboxes & fix PDP `<h2>`→`<h3>` heading order** | A11y / SEO | Full form-control & landmark compliance | Low | None |

---

## Phase 3: Long-Term Improvements (Architectural & Brand Scale — 1–2 Months)

| # | Action Item | Area | Business / UX Impact | Cost | Risk |
|---|---|---|---|---|---|
| 1 | **Adopt SSR / Pre-rendering (or Vite SSG) for `/`, `/catalog`, `/category/*`, `/brand/*`, `/product/*`, `/blog/*`** | SEO / Perf | Instant HTML content for crawlers, faster FCP/LCP, accurate `og:image` previews | High | Medium |
| 2 | **Redesign Homepage Hero & Studio Product Presentation** (compact height so offers appear above the fold; transparent/studio product shots without white box) | UI / Brand | Elevates visual polish to match Apple / Technolite tier | Medium | Low |
| 3 | **Integrate real Iranian payment gateway (Zarinpal / Shaparak) & verifiable eNamad / Samandehi seals** (replace demo checkout labels when going live) | CRO / Trust | Enables real revenue conversion and legal buyer confidence | High | Medium |
| 4 | **Expand `sitemap.xml` dynamically to include `/category/*`, `/brand/*`, and all active products/blogs** | SEO | Complete organic search discovery across long-tail queries | Low-Med | Low |
| 5 | **Implement automated Lighthouse CI & `web-vitals` telemetry** (using the already-installed `web-vitals` package) | Perf / QA | Continuous regression protection for LCP, INP, and CLS | Medium | Low |
