# Improvement Roadmap — Amir Mobile Store

Prioritized by **Business Impact**, **User Experience Impact**, **Implementation Cost**, and **Risk**.

---

## Phase 1: QUICK WINS (High Impact, Low Cost — 1 to 3 Days)

| Priority | Action Item | Business Impact | UX Impact | Cost | Risk | Reference |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **1** | **Fix `360px` Mobile Header Overlap & `768px` Tablet Breakpoint:** Truncate/compact mobile brand title so moon icon never overlaps `امیر`, and switch desktop nav collapse to `lg` (`1024px`). | High | Critical | Low | Low | UI-1, UI-2 |
| **2** | **Hide `CompareTray` on `/cart`, `/checkout`, `/account`:** Update `CompareTray.tsx` visibility check and adjust mobile PDP bottom offset. | High | High | Low | Low | UI-3 |
| **3** | **Sync Cart Item Title with Selected Variant:** Remove hardcoded `256 گیگابایت` in cart title or dynamically reflect selected storage (`512GB`). | High | High | Low | Low | CRO-3 |
| **4** | **Add `/cart`, `/checkout`, `/tracking`, `/account` to `vite.config.ts` `routePaths`:** Fix HTTP `403` on direct GET / hard refresh. | Medium | High | Low | Low | TECH-1 |
| **5** | **Fix `/category/flagship-phones` Empty Category:** Populate with flagship SKUs or remove from `sitemap.xml` and redirect. | Medium | Medium | Low | Low | CRO-4, SEO-1 |
| **6** | **Constrain `/compare` Product Image Size & Fix Empty `<img>` Tags:** Set `max-w-[180px] h-40 object-contain` on `/compare` and avoid `src=""` on homepage. | Low | Medium | Low | Low | UI-4, TECH-2 |

---

## Phase 2: IMPORTANT IMPROVEMENTS (Significant UX & Conversion Lift — 1 to 2 Weeks)

| Priority | Action Item | Business Impact | UX Impact | Cost | Risk | Reference |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **7** | **Overhaul Persian/English Search Relevance:** Fix `آیفون` matching `هدفون` (`فون` substring) using token/word-boundary matching, Persian-English synonyms (`آیفون` ↔ `iPhone`), and title/brand weighting. | Critical | Critical | Medium | Low | CRO-1 |
| **8** | **Enable Guest Checkout or Inline Mobile-OTP in `/checkout`:** Remove the forced redirect to `/account` so buyers can complete orders in one linear flow. | Critical | Critical | Medium | Medium | CRO-2 |
| **9** | **Fix Missing Autocomplete Thumbnails & Touch Targets (`>=44px`):** Ensure `SmartImage` fallbacks for Anker/QCY and expand tap areas on carousel dots & utility links. | Medium | High | Low | Low | CRO-5, UI-6 |
| **10** | **Write Dedicated `/privacy` Policy & Verify `IRR` Schema Pricing:** Separate `/privacy` from `/terms` and confirm JSON-LD `IRR` price = `Toman × 10`. | Medium | Medium | Low | Low | SEO-2, SEO-4 |

---

## Phase 3: LONG-TERM IMPROVEMENTS (Architectural, Visual & Performance — 3 to 6 Weeks)

| Priority | Action Item | Business Impact | UX Impact | Cost | Risk | Reference |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **11** | **Modularize Monolithic Pages (`codebase-design` Refactor):** Split `ProductDetailPage.tsx` (2,278 lines), `CatalogPage.tsx` (1,806), `HomePage.tsx` (1,461), `Navbar.tsx` (1,379), and `CartCheckoutPage.tsx` (1,237) into deep, testable modules. | Medium | Medium | High | Medium | TECH-3 |
| **12** | **First-Party CDN Image Optimization (WebP/AVIF):** Mirror/cache product images on ArvanCloud CDN instead of relying on third-party `dkstatics-public.digikala.com` to improve LCP and initial `load` time. | High | High | Medium | Low | Technical |
| **13** | **Automated Visual, A11y & Lighthouse CI Gate:** Add Playwright viewport regression tests (`360×800`, `768×1024`, `1440×900`) and `axe-core` / Lighthouse CI checks to prevent future regressions. | Medium | High | Medium | Low | Technical |
