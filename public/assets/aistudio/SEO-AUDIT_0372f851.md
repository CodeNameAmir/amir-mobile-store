# SEO Audit — Amir Mobile Store

**Target:** `https://amir-mobile-store.codenameamir.ir/`  
**Skill Applied:** `ecc` (`seo`)  
**Methodology:** Live DOM metadata & JSON-LD extraction on `/`, `/catalog`, and `/product/galaxy-s26-ultra-256-vietnam`, plus direct HTTP `curl -sI` checks on `/`, `/catalog`, `/product/...`, `/robots.txt`, and `/sitemap.xml`.

---

## 1. Crawlability & Indexability (CRITICAL BLOCKER)

### Confirmed Critical Issue: All Subpages Return `HTTP/2 403` on Direct Request
- **Observed Evidence (`curl -sI`):**
  - `GET https://amir-mobile-store.codenameamir.ir/` → **`HTTP/2 200`**
  - `GET https://amir-mobile-store.codenameamir.ir/catalog` → **`HTTP/2 403`** (`content-type: text/html`, `server: ArvanCloud`)
  - `GET https://amir-mobile-store.codenameamir.ir/product/galaxy-s26-ultra-256-vietnam` → **`HTTP/2 403`**
- **Root Cause:** The static SPA (`dist/index.html` copied to `404.html`) is hosted on ArvanCloud Object Storage, which serves the SPA `index.html` as a **403 error document** for any non-root path. While human browsers still execute the React bundle and render the page, **search engine crawlers (Googlebot, Bingbot) treat `HTTP 403` as Forbidden and drop the URLs from the search index**.
- **Impact:** 56 of the 57 URLs listed in `sitemap.xml` return `403` to crawlers. Organic search traffic to `/catalog`, `/category/*`, `/brand/*`, `/product/*`, and `/blog/*` is effectively blocked.
- **Fix:** Configure ArvanCloud CDN / reverse proxy (or an SSR/prerender worker) to rewrite SPA routes to `/index.html` with **`HTTP 200 OK`**, or pre-render static HTML snapshots for each route in `sitemap.xml`.

### `robots.txt` & `sitemap.xml`
- **`/robots.txt` (`HTTP 200`):** Properly allows `/` and disallows `/admin`, `/account`, `/cart`, `/checkout`, `/status`, with `Sitemap: https://amir-mobile-store.codenameamir.ir/sitemap.xml`.
- **`/sitemap.xml` (`HTTP 200`):** Contains **57 `<loc>` URLs** (9 static pages + product & blog pages) with valid `<lastmod>`, `<changefreq>`, and `<priority>`.
  - *Gap:* Category routes (`/category/phones`, `/category/tablets`, etc.) and Brand routes (`/brands`, `/brand/apple`, etc.) are **missing** from `sitemap.xml` (seen in `vite.config.ts` `staticRoutes` array).

---

## 2. On-Page SEO & Metadata Evaluation

| Check | Homepage (`/`) | Catalog (`/catalog`) | PDP (`/product/galaxy-s26-ultra-256-vietnam`) |
|---|---|---|---|
| **`<title>`** | `فروشگاه موبایل امیر \| خرید گوشی موبایل، تبلت و لوازم جانبی اصل` (62 chars) — Good | `کاتالوگ محصولات موبایل و لوازم جانبی \| فروشگاه موبایل امیر` (59 chars) — Good | `گوشی موبایل سامسونگ مدل Galaxy S26 Ultra دو سیم‌کارت ظرفیت 256 گیگابایت و رم 12 گیگابایت - ویتنام \| موبایل امیر` (112 chars) — Too long (truncates in SERPs) |
| **`<meta name="description">`** | Present (155 chars) — Well-written Persian value prop | Present (114 chars) — Good | Present (161 chars) — Good |
| **`<link rel="canonical">`** | Self-referencing (`.../`) | Self-referencing (`.../catalog`) | Self-referencing (`.../product/galaxy-s26-ultra-256-vietnam`) |
| **`<meta name="robots">`** | `index, follow` | `index, follow` | `index, follow` |
| **Open Graph / Twitter** | Complete (`og:site_name`, `og:title`, `og:description`, `og:type: website`, `og:url`, `og:image`, `og:locale: fa_IR`, `twitter:card`) | Complete | Complete (`og:type: product`, product image URL) |
| **Heading Hierarchy** | 1 `<h1>` (changes dynamically with hero slide!), 13 `<h2>`, 20 `<h3>` | 1 `<h1>`, 3 `<h2>`, 4 `<h3>` | 1 `<h1>`, 1–4 `<h2>`, 6 `<h3>` (**`<h3>` appears before `<h2>` in spec section**) |

### On-Page Issues Found
1. **Dynamic Carousel `<h1>` on Homepage (`High`):** The homepage `<h1>` changes automatically every few seconds as the hero carousel rotates (e.g., from iPhone 18 Pro Max to Galaxy S26 Ultra to Watch Series 12). A homepage's `<h1>` should be static and target the store's primary keyword (`فروشگاه موبایل امیر — خرید گوشی موبایل و لوازم جانبی اصل`), while carousel slide titles use `<h2>`.
2. **Oversized Product `<title>` Tags (`Low`):** PDP titles exceed 100 characters (e.g., 112 chars), causing truncation in Google SERPs (aim for 50–65 chars before `| موبایل امیر`).
3. **PDP Heading Order (`Low`):** `<h3>` (`جدول ویژگی‌های فنی استاندارد`) appears in the DOM before any `<h2>` in the main content area.
4. **PDP `og:image` Points to Failing External CDN (`Medium`):** `og:image` on `/product/galaxy-s26-ultra-256-vietnam` points to `dkstatics-public.digikala.com`, which is returning `400` / `ERR_BLOCKED_BY_ORB` for several products—risking broken social share previews.

---

## 3. Structured Data (JSON-LD) Audit

- **Homepage (`/`):** `Store` schema present with name, URL, logo, telephone, `priceRange: "IRR"`, `currenciesAccepted: "IRR"`, email, address, `contactPoint`.
- **Catalog (`/catalog`):** `Store` + `CollectionPage` + `BreadcrumbList` (added in build `#76`).
- **PDP (`/product/galaxy-s26-ultra-256-vietnam`):** `Store` + `Product` + `BreadcrumbList`.
  - **Confirmed Schema vs. UI Mismatch (`High`):** The `Product` JSON-LD declares `"aggregateRating": { "ratingValue": 4.7, "reviewCount": 103 }`, while the visible UI on the same page displays `۴.۷ از ۵ (۰ دیدگاه)` ("0 reviews"). Google's structured data guidelines require `reviewCount` in JSON-LD to match visible, real reviews on the page.
  - **Currency Unit Verification:** JSON-LD `price` is `4105990000` with `priceCurrency: "IRR"` (Rials), matching `410,599,000` Toman (`×10`), which is technically accurate for `IRR`.

---

## 4. Image Alt Text & Internal Linking
- **Alt Text:** `0` images had missing `alt` attributes across `/`, `/catalog`, and `/product/...` (3–6 hidden/lazy placeholder `<img>` tags on `/` had `alt=""` with empty `src=""`).
- **Internal Linking:** Strong internal linking via header nav, 7 category cards, 8 brand cards, complementary/similar product carousels, blog cross-links, and 3-column SEO footer links.
