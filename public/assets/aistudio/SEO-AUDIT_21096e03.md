# SEO Audit — Amir Mobile Store

**Target URL:** https://amir-mobile-store.codenameamir.ir/  
**Framework Applied:** ECC `seo` Skill Checklist (Crawlability, Indexability, Performance, Structured Data, On-Page, Internal Linking, Persian Content).

---

## 1. SEO Strengths Observed (Verified Live)
- **Crawlability & Indexability:**
  - `robots.txt` (`HTTP 200`): Properly allows `/` and disallows `/admin`, `/account`, `/cart`, `/checkout`, `/status`, with `Sitemap: https://amir-mobile-store.codenameamir.ir/sitemap.xml`.
  - `sitemap.xml` (`HTTP 200`): Valid XML containing **79 URLs** across core pages, categories, brands, products, and blog posts.
- **Route-Specific Metadata & Canonicals:**
  - Every inspected public route (`/`, `/catalog`, `/category/phones`, `/product/galaxy-s24-ultra`, `/about`, `/contact`, `/faq`, `/terms`, `/privacy`, `/blog`, `/installments`, `/brands`) dynamically sets a unique `<title>`, `<meta name="description">`, and self-referencing `<link rel="canonical">`.
  - `lang="fa"`, `dir="rtl"`, `og:locale="fa_IR"`, Open Graph (`og:title`, `og:description`, `og:image`, `og:type`, `og:url`), and Twitter Card tags are present.
- **Structured Data (JSON-LD):**
  - Homepage includes `Store` schema (`name`, `url`, `logo`, `telephone`, `currenciesAccepted: "IRR"`, `PostalAddress`, `ContactPoint`).
  - PDP (`/product/galaxy-s24-ultra`) includes `Store`, `Product` (`sku`, `mpn`, `Brand`, `Offer` with `IRR` & `InStock`, `AggregateRating`), and `BreadcrumbList`.

---

## 2. Confirmed SEO Issues

### Issue SEO-1: Empty Category `/category/flagship-phones` Indexed in `sitemap.xml`
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/category/flagship-phones`
- **Evidence:** Returns `HTTP 200` with `۰ کالا یافت شد` (0 products).
- **Why It Matters:** Thin/empty category pages in `sitemap.xml` dilute crawl budget and create poor search-landing experiences (soft-404 signal).
- **Severity:** **High**
- **Recommended Solution:** Either populate `flagship-phones` with flagship products immediately or remove it from `sitemap.xml` / `src/data/catalog.ts` and `301` redirect to `/catalog`.
- **Estimated Complexity:** Low

### Issue SEO-2: Duplicate Body Content Across `/terms` and `/privacy`
- **Page URL:** `/terms` and `/privacy`
- **Evidence:** Verified in browser discovery: both pages render the exact same 5-section legal body text, differing only in `<h1>` and `<link rel="canonical">`.
- **Why It Matters:** Near-duplicate pages weaken topical relevance and can cause search engines to treat one as redundant.
- **Severity:** **Medium**
- **Recommended Solution:** Author dedicated, distinct Persian privacy policy content for `/privacy` (covering data collection, cookies, local storage, SMS/OTP, and order data) separate from `/terms` (warranty, returns, Hamta registry).
- **Estimated Complexity:** Low

### Issue SEO-3: Homepage `<h1>` Visual Placement & Hierarchy
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/`
- **Screenshot Evidence:** `website-audit/screenshots/desktop-1440/home-above-fold.png`
- **Explanation:** The sole `<h1>` (`فروشگاه موبایل امیر — خرید گوشی موبایل، تبلت و لوازم جانبی اصل`) is rendered as a small strip above the hero slider, while the hero slider's main headline is `<h2>`.
- **Why It Matters:** Good semantic practice aligns the primary visual headline with `<h1>` for both users and search engines.
- **Severity:** **Low**
- **Recommended Solution:** Style the `<h1>` as a clear, intentional page title or integrate it into the primary hero banner.
- **Estimated Complexity:** Low

### Issue SEO-4: Product Schema `Offer` Currency (`IRR`) vs Displayed Toman Pricing
- **Page URL:** `/product/galaxy-s24-ultra`
- **Evidence:** PDP displays prices in `تومان` (e.g., `399,000,000 تومان`), while JSON-LD `Offer` uses `priceCurrency: "IRR"`.
- **Why It Matters:** If `price` in JSON-LD is in Toman while `priceCurrency` says `IRR` (Rial, 10× smaller), Google Merchant/Rich Results may show a 10× price discrepancy. (Verify that JSON-LD `price` is multiplied by 10 to match `IRR`.)
- **Severity:** **Medium**
- **Recommended Solution:** Audit `src/utils/seo.ts` to ensure `IRR` structured data `price` equals `tomanPrice * 10`.
- **Estimated Complexity:** Low

---

## 3. Potential Improvements
- **Clean Persian/Finglish URL Slugs & Internal Linking:** Current product slugs (`galaxy-s24-ultra`) and blog slugs (`iphone-16-pro-max-vs-s24-ultra-camera`) are clean and descriptive. Adding contextual internal links from blog buying guides directly to filtered catalog/brand pages will strengthen category authority.
- **OG Image Optimization:** `og:image` currently defaults to the store logo (`/assets/aistudio/logo_9d83163d.png`) on the homepage; using a `1200×630` social share banner (and product-specific `og:image` on PDPs) improves click-through rates on Telegram/WhatsApp/X.
