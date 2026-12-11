# E-Commerce UX, CRO & Competitive Benchmark Audit — Amir Mobile Store

**Target URL:** https://amir-mobile-store.codenameamir.ir/  
**Customer Journey Audited:** Landing → Product Discovery (Search/Category) → Product Details → Add to Cart → Comparison → Checkout

---

## 1. Customer Journey & E-Commerce UX Evaluation

| Journey Stage | Current Experience | Friction / Gaps Observed |
| :--- | :--- | :--- |
| **1. Landing (`/`)** | Strong trust strip (18-month warranty, Hamta code, 3h Tehran express, 4.9/5 rating) and clear category/brand entry points. | Homepage `H1` is a small text strip above the hero; floating Compare Tray can obscure cards. |
| **2. Discovery (Search & Catalog)** | Catalog (`/catalog`, `/category/phones`) has rich nested filters, price range slider, stock/discount/express toggles, and sorting. | **Critical:** Searching `آیفون` returns 5 headphones (`هدفون`) in autocomplete and 12 headphones/earbuds at the top of `/catalog?q=آیفون`. `/category/flagship-phones` is empty (`۰ کالا`). |
| **3. Product Details (`/product/galaxy-s24-ultra`)** | Excellent PDP: 15-image gallery, color/capacity swatches, live SKU/price/stock updates (`256GB` → `512GB` updates SKU & stock), installment estimate, specs, Q&A. | Toast overlaps header; on mobile `360px`, Compare Tray covers trust badges. |
| **4. Cart (`/cart`)** | Clear 3-step progress bar, quantity `-`/`+` respecting stock limits (`max=1`), coupon box, upsells, and itemized discount summary. | **Bug:** Cart item title stays `256 گیگابایت` even when `۵۱۲ گیگابایت` variant is selected. Compare Tray covers upsell `افزودن` button. Direct GET returns HTTP `403`. |
| **5. Checkout (`/checkout`)** | Clean recipient form, 3 shipping options (Tehran 3h, Tipax, Pishtaz), 3 payment methods (Gateway, SnappPay 4-installment, COD). | **Major CRO Blocker:** Guest checkout is disabled (`ثبت سفارش مهمان در تنظیمات فروشگاه غیرفعال است`), forcing users to leave `/checkout` to `/account` before submitting. |

---

## 2. Confirmed E-Commerce & CRO Issues

### Issue CRO-1: Persian Search Query `آیفون` Returns Headphones (`هدفون`) Instead of iPhones
- **Page URL:** `/`, `/catalog?q=%D8%A2%DB%8C%D9%81%D9%88%D9%86`
- **Screenshot Evidence:** `website-audit/screenshots/flows/search-autocomplete-iphone-fa.png`, `website-audit/screenshots/flows/search-results-iphone-fa.png`
- **Explanation:** Typing `آیفون` in the search bar returns 5 headphones (`هدفون بلوتوثی اپل مدل AirPods 4`, `AirPods 5`, `موزیک آپولو`, `انکر`, `کیو سی وای`) in autocomplete and 12 headphones/earbuds on `/catalog`, while `iPhone` (`/catalog?q=iPhone`) mixes Apple iPhones with Samsung Galaxy models.
- **Why It Matters:** Persian mobile buyers overwhelmingly search `آیفون`. Returning headphones destroys search trust and causes immediate bounce.
- **Severity:** **Critical**
- **Recommended Solution:** Implement token/word-boundary matching (so `آیفون` does not match `فون` inside `هدفون`/`میکروفون`), add Persian-English synonym mapping (`آیفون` ↔ `iPhone`, `سامسونگ` ↔ `Samsung`), and weight `title` + `brand` + `category` far above `description`.
- **Estimated Complexity:** Medium

### Issue CRO-2: Guest Checkout Disabled at Final Checkout Step
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/checkout`
- **Screenshot Evidence:** `website-audit/screenshots/flows/checkout-desktop.png`
- **Explanation:** After filling out the cart and proceeding to `/checkout`, users see a red alert (`ثبت سفارش مهمان در تنظیمات فروشگاه غیرفعال است`) and a disabled submit button, forcing them to navigate to `/account` to log in.
- **Why It Matters:** Forced account creation before checkout is one of the top drivers of cart abandonment in e-commerce (often >25–35% drop-off at checkout).
- **Severity:** **Critical**
- **Recommended Solution:** Enable frictionless guest checkout (or inline mobile-OTP verification directly inside `/checkout` without leaving the page or losing form state).
- **Estimated Complexity:** Medium

### Issue CRO-3: Cart Line-Item Title Shows Hardcoded `256GB` When `512GB` Variant Is Selected
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/cart`
- **Screenshot Evidence:** `website-audit/screenshots/flows/cart-desktop.png`
- **Explanation:** Selecting the `512GB` variant on `Galaxy S24 Ultra` updates the variant badge (`۵۱۲ گیگابایت`) and price (`423,000,000` Toman), but the cart item title still reads `...ظرفیت 256 گیگابایت...`.
- **Why It Matters:** High-ticket mobile buyers (~423M Toman) will abandon or contact support if the cart title contradicts the selected storage capacity.
- **Severity:** **High**
- **Recommended Solution:** Dynamically strip/replace capacity in the displayed cart title or render the canonical base model name + selected variant attributes cleanly.
- **Estimated Complexity:** Low

### Issue CRO-4: Empty Category Page `/category/flagship-phones`
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/category/flagship-phones`
- **Screenshot Evidence:** Verified live (`۰ کالا یافت شد`).
- **Explanation:** The `flagship-phones` category exists in `src/data/catalog.ts` and `sitemap.xml` and resolves `200`, but contains zero products.
- **Why It Matters:** Dead-end category pages waste crawl budget and frustrate users who land on them.
- **Severity:** **Medium**
- **Recommended Solution:** Populate `flagship-phones` with flagship SKUs (iPhone 17/18 Pro Max, Galaxy S24/S25/S26 Ultra) or redirect/remove it from `sitemap.xml` and `catalog.ts`.
- **Estimated Complexity:** Low

### Issue CRO-5: Missing Thumbnail Images in Search Autocomplete Dropdown
- **Page URL:** `/` (Search Autocomplete)
- **Screenshot Evidence:** `website-audit/screenshots/flows/search-autocomplete-iphone-fa.png`
- **Explanation:** Anker and QCY items in the live search dropdown show solid grey placeholder squares instead of product photos.
- **Why It Matters:** Reduces visual scannability and makes those products look broken or unavailable.
- **Severity:** **Medium**
- **Recommended Solution:** Ensure `SmartImage` with `fallbackSrc` is used for search dropdown thumbnails and verify image URLs for Anker/QCY products.
- **Estimated Complexity:** Low

---

## 3. Competitive Design Benchmark (Phase 8)

| Dimension | Amir Mobile Store | Digikala (دیجی‌کالا) | Technolife (تکنولایف) | Mobit (مبیت) | Key Takeaway (Without Blind Copying) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Homepage Design** | Dark hero + trust strip + clean cards | Dense marketplace banners & widgets | Clean, tech-focused single-seller layout | Promo/discount-centric digital storefront | Keep Amir's clean Technolife-like focus; avoid Digikala's ad clutter, but refine hero `H1` hierarchy. |
| **Product Discovery & Search** | Rich catalog filters, but broken `آیفون` search | Ultra-granular spec filters & smart Persian search | Spec-oriented filters + clear buying guides | Simple filters, price-focused | Fix Persian tokenization & synonym search (`آیفون` → Apple iPhones) immediately. |
| **Product Cards** | Good badges/ratings, some title truncation | Dense multi-seller price/badge info | Clear stock, warranty & installment badges | Strong discount tags | Add color swatch dots on cards for instant variant preview. |
| **Product Details (PDP)** | Very strong: 15 images, live SKU/stock, Hamta | High review volume, noisy seller box | Clear single-seller warranty & installment flow | Fast spec summary | Keep single-seller clarity; fix cart title/variant sync and mobile tray overlap. |
| **Checkout UX** | Disabled guest checkout + tray occlusion | Multi-step, requires login | Linear single-seller checkout | Fast checkout with installment options | Add inline OTP / guest checkout in `/checkout` to beat marketplace friction. |
| **Mobile Experience** | Zero horizontal scroll, good bottom nav, **360px overlap** | Mature native-like PWA | Responsive, clean mobile PDP | Mobile-friendly | Fix `360px` header overlap and `768px` tablet breakpoint. |
