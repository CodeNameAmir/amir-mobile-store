# Page Inventory & Discovered Sitemap — Amir Mobile Store

**Base URL:** `https://amir-mobile-store.codenameamir.ir`  
**Audit Date:** 2026-12-11  
**Sitemap Index (`sitemap.xml`):** 79 `<url>` entries verified (`HTTP 200`).  
**Robots (`robots.txt`):** `Allow: /`, `Disallow: /admin`, `/account`, `/cart`, `/checkout`, `/status`.

---

## 1. Public Core Pages

| Route | Purpose | Direct GET HTTP Status | Client-Side Render | Key Notes |
| :--- | :--- | :---: | :---: | :--- |
| `/` | Homepage | `200` | Pass | Hero slider (4 slides), trust strip, offers, categories, brands, blog, reviews, SEO guide, footer. |
| `/catalog` | Full Product Catalog | `200` | Pass | Nested category filters, stock/discount/express toggles, brand checkboxes, price slider, sorting, pagination. |
| `/catalog?cat=offers` | Golden Offers | `200` | Pass | Filtered view showing 31 discounted products. |
| `/brands` | Official Brands Directory | `200` | Pass | Lists Apple, Samsung, Xiaomi, Anker, Music Apollo, Nothing, QCY, Huawei. |
| `/compare` | Side-by-Side Comparison | `200` | Pass | Supports up to 3 products; product header image renders oversized/cropped. |
| `/installments` | Installments & Trade-in | `200` | Pass | Installment calculator and trade-in information. |
| `/blog` | Tech Magazine / Blog | `200` | Pass | Editorial articles & buying guides. |
| `/faq` | Frequently Asked Questions | `200` | Pass | Accordion FAQ covering warranty, Hamta, shipping, returns. |
| `/about` | About Us | `200` | Pass | Store background and service commitments. |
| `/contact` | Contact & Support | `200` | Pass | Contact details and support ticket form. |
| `/terms` | Warranty & Terms | `200` | Pass | 5-section legal/warranty text. |
| `/privacy` | Privacy Policy | `200` | Pass | Shares identical 5-section body copy with `/terms`, with distinct `<h1>` and canonical. |

---

## 2. Transactional & Utility SPA Routes

| Route | Purpose | Direct GET HTTP Status | Client-Side Render | Key Notes |
| :--- | :--- | :---: | :---: | :--- |
| `/cart` | Shopping Cart | **`403`** | Pass (SPA fallback) | Omitted from `copyIndexTo404Plugin` `routePaths` in `vite.config.ts`. |
| `/checkout` | Checkout Step 2 | **`403`** (expected; same pattern) | Pass (from `/cart`) | Guest checkout disabled; requires login via `/account`. |
| `/tracking` | Order Tracking | **`403`** | Pass (SPA fallback) | Omitted from `copyIndexTo404Plugin` `routePaths`. |
| `/account` | User Account / Login | **`403`** | Pass (SPA fallback) | Omitted from `copyIndexTo404Plugin` `routePaths`. |

---

## 3. Category, Brand, Product & Blog Routes (Sampled)

- **Categories (`/category/:slug`):**
  - `/category/phones` (`200`) — Mobile phones
  - `/category/tablets` (`200`) — Tablets
  - `/category/smartwatches` (`200`) — Smartwatches
  - `/category/audio` (`200`) — Headphones & AirPods
  - `/category/chargers` (`200`) — GaN Chargers & Powerbanks
  - `/category/cases` (`200`) — Cases & Protectors
  - `/category/gaming` (`200`) — Gaming Accessories
  - `/category/flagship-phones` (`200`) — **Empty category (`۰ کالا یافت شد`)**
- **Brands (`/brand/:slug`):**
  - `/brand/apple` (14), `/brand/samsung` (13), `/brand/xiaomi` (11), `/brand/anker` (2), `/brand/music-apollo` (1), `/brand/nothing` (1), `/brand/qcy` (1), `/brand/huawei`.
- **Sampled Product Detail Page:**
  - `/product/galaxy-s24-ultra` (`200`) — Full gallery, variant selector, SKU/stock live update, specs, reviews, Q&A, JSON-LD `Product` + `Offer` + `AggregateRating` + `BreadcrumbList`.
- **Sampled Blog Articles:**
  - `/blog/iphone-16-pro-max-vs-s24-ultra-camera`
  - `/blog/fast-charging-gan-cable-buying-guide`
  - `/blog/best-smartwatches-fitness-health-guide`

---

## 4. Visual Discovery & Screenshot Index (`/website-audit/screenshots/`)

- `desktop-1440/`: `home-above-fold.png`, `home-full.png`, `home-categories-brands.png`, `home-footer.png`, `category-phones.png`, `pdp-galaxy-s24-ultra.png`
- `laptop-1366/`: `home-above-fold.png`
- `tablet-768/`: `home-clipped-nav.png`
- `mobile-390/`: `home-above-fold.png`, `home-mid.png`
- `mobile-360/`: `home-header-overlap.png`, `pdp-tray-overlap.png`, `mobile-drawer.png`, `catalog.png`, `cart.png`
- `flows/`: `search-autocomplete-iphone-fa.png`, `search-results-iphone-fa.png`, `search-results-iphone-en.png`, `cart-desktop.png`, `compare-desktop.png`, `checkout-desktop.png`
