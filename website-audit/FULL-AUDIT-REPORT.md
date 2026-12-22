# Full Website Audit Report — Amir Mobile Store

**Website:** https://amir-mobile-store.codenameamir.ir/  
**Audit Date:** 2026-12-11  
**Overall Score:** **72 / 100** (Exact weighted score: `71.70 / 100`)

---

## 1. Executive Overview & Methodology

This audit was conducted as a **read-only, evidence-based evaluation** of the live Amir Mobile Store web application across desktop (`1440×900`, `1366×768`), tablet (`768×1024`), and mobile (`390×844`, `360×800`) viewports, supported by HTTP/SEO inspection and read-only frontend architecture review.

### Integrated Skill Frameworks
- **UI/UX Pro Max:** Applied RTL e-commerce design-system rules (`--direction rtl --lang fa`), accessibility-first priority (`4.5:1` contrast, `44×44px` tap targets), and visual consistency checks.
- **ECC (Everything Claude Code):** Applied structured SEO verification (`robots.txt`, `sitemap.xml`, canonicals, JSON-LD) and evidence-contract discipline (distinguishing verified observations from untested states).
- **Matt Pocock Skills (`codebase-design` & `code-review`):** Evaluated frontend module depth, seam placement, and maintainability across `src/pages/` and `src/components/`.

---

## 2. Consolidated Scoring Breakdown

| Category | Weight | Score | Weighted | Primary Justification |
| :--- | :---: | :---: | :---: | :--- |
| UI Design | 10% | 76 | 7.60 | Clean `Vazirmatn` typography & palette; docked by `360px` overlap & `/compare` image crop. |
| UX | 12% | 68 | 8.16 | Strong PDP variant UX; docked by `آیفون` search returning headphones & tray occlusion. |
| E-commerce Experience | 15% | 74 | 11.10 | Rich specs, stock, Hamta badges; docked by `256GB`/`512GB` cart title mismatch & empty category. |
| Conversion Optimization | 15% | 64 | 9.60 | Express shipping & SnappPay shown; docked by disabled guest checkout & occluded upsell CTA. |
| Mobile Responsiveness | 12% | 65 | 7.80 | Zero horizontal scroll (`scrollWidth <= innerWidth`); docked by `360px` header overlap & `768px` nav clip. |
| Performance | 10% | 72 | 7.20 | HTTP/2 + ArvanCloud + lazy routes; docked by >10s initial `load` & large page modules. |
| Accessibility | 8% | 74 | 5.92 | `focus-visible` & `skip-link` present; docked by sub-44px tap targets & 3 empty `<img>` tags. |
| SEO | 10% | 82 | 8.20 | 79-URL sitemap, canonicals, JSON-LD; docked by HTTP `403` on SPA utility routes & duplicate `/privacy`. |
| Technical Quality | 4% | 70 | 2.80 | 0 console errors; docked by 1,237–2,278-line monolithic components & missing static route entries. |
| Trust & Credibility | 4% | 83 | 3.32 | Strong warranty/Hamta/sealed signals; docked by cart capacity title discrepancy. |
| **Total** | **100%** | — | **71.70** | **Rounded Overall Score: 72 / 100** |

---

## 3. Master Register of Confirmed Issues

| ID | Issue Title | Page(s) | Severity | Complexity | Detailed File |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **UI-1** | Dark-mode toggle overlaps brand title at `360px` | `/`, `/catalog`, `/cart`, PDP | **Critical** | Low | [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md) |
| **CRO-1** | Searching `آیفون` returns headphones (`هدفون`) | `/`, `/catalog?q=آیفون` | **Critical** | Medium | [ECOMMERCE-CRO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/ECOMMERCE-CRO-AUDIT.md) |
| **CRO-2** | Guest checkout disabled at final step | `/checkout` | **Critical** | Medium | [ECOMMERCE-CRO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/ECOMMERCE-CRO-AUDIT.md) |
| **UI-2** | Desktop nav stays active and clips at `768px` tablet | `/` (global header) | **High** | Low | [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md) |
| **UI-3** | Floating `CompareTray` occludes cart upsell, checkout, & PDP badges | `/cart`, `/checkout`, PDP | **High** | Low | [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md) |
| **CRO-3** | Cart title stays `256GB` when `512GB` variant is selected | `/cart` | **High** | Low | [ECOMMERCE-CRO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/ECOMMERCE-CRO-AUDIT.md) |
| **TECH-1** | Direct GET to `/cart`, `/tracking`, `/account` returns HTTP `403` | `/cart`, `/tracking`, `/account` | **High** | Low | [TECHNICAL-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/TECHNICAL-AUDIT.md) |
| **SEO-1** | Empty category `/category/flagship-phones` in sitemap | `/category/flagship-phones` | **High** | Low | [SEO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/SEO-AUDIT.md) |
| **UI-4** | Oversized / cropped product image on `/compare` | `/compare` | **Medium** | Low | [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md) |
| **UI-6** | Sub-44px interactive touch targets on desktop & mobile | `/`, global | **Medium** | Low | [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md) |
| **CRO-5** | Grey placeholder thumbnails in search autocomplete | `/` (search dropdown) | **Medium** | Low | [ECOMMERCE-CRO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/ECOMMERCE-CRO-AUDIT.md) |
| **TECH-2** | 3 empty `<img>` elements (`src=""`) on homepage | `/` | **Medium** | Low | [TECHNICAL-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/TECHNICAL-AUDIT.md) |
| **TECH-3** | Monolithic page components (`1,237–2,278` lines) | `src/pages/`, `Navbar.tsx` | **Medium** | High | [TECHNICAL-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/TECHNICAL-AUDIT.md) |
| **SEO-2** | Identical body text on `/terms` and `/privacy` | `/terms`, `/privacy` | **Medium** | Low | [SEO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/SEO-AUDIT.md) |
| **SEO-4** | Verify JSON-LD `Offer` `IRR` price vs Toman display | `/product/*` | **Medium** | Low | [SEO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/SEO-AUDIT.md) |
| **UI-5** | Add-to-cart toast overlaps nav; Back-to-top overlaps footer | PDP, `/` | **Low** | Low | [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md) |
| **SEO-3** | Homepage `<h1>` sits as small strip above hero `<h2>` | `/` | **Low** | Low | [SEO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/SEO-AUDIT.md) |

---

## 4. Detailed Deliverable Links
- [EXECUTIVE-SUMMARY.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/EXECUTIVE-SUMMARY.md)
- [PAGE-INVENTORY.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/PAGE-INVENTORY.md)
- [UI-UX-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/UI-UX-AUDIT.md)
- [ECOMMERCE-CRO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/ECOMMERCE-CRO-AUDIT.md)
- [TECHNICAL-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/TECHNICAL-AUDIT.md)
- [SEO-AUDIT.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/SEO-AUDIT.md)
- [IMPROVEMENT-ROADMAP.md](file:///home/amirtx/Desktop/amir-mobile-store/website-audit/IMPROVEMENT-ROADMAP.md)
- Screenshots directory: `/home/amirtx/Desktop/amir-mobile-store/website-audit/screenshots/`
