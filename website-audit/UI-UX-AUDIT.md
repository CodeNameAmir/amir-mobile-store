# UI/UX & Responsive Design Audit — Amir Mobile Store

**Target URL:** https://amir-mobile-store.codenameamir.ir/  
**Frameworks Applied:** UI/UX Pro Max (`--design-system --direction rtl --lang fa`, `--domain product --rtl`, UX priority rules) & ECC `frontend-design-direction`.

---

## 1. Visual UI Evaluation (12 Dimensions)

1. **Visual Hierarchy:** Strong overall separation between the dark hero banner (`#13171F`), light surface (`#F7F8FA`), and primary CTA blue (`#1453D6`). However, the homepage `<h1>` sits as a small single-line bar above the hero card rather than inside the hero, making the `<h2>` slide headline visually dominant over the `<h1>`.
2. **Typography & Font Selection:** Uses `Vazirmatn` (400/500/600) for Persian UI and `JetBrains Mono` for technical/SKU identifiers (`index.html`), with `letter-spacing: 0` enforced for `[lang="fa"], [dir="rtl"]` (`src/index.css`). Clean and legible.
3. **Persian Typography & RTL Layout:** `dir="rtl"` and `lang="fa"` are properly set on `<html>`. Numerals support Persian/English switching (`اعداد: فارسی` in top bar). Breadcrumbs, price formatting (`تومان`), and card alignment follow RTL conventions well.
4. **Color Palette & Contrast:** Coherent light/dark token system (`--surface`, `--primary: #1453D6`, `--tertiary: #A84500`). Primary buttons and body text (`#11161E` on `#F7F8FA`) have high contrast.
5. **Spacing & Alignment:** Desktop (`1440×900`, `1366×768`) spacing is balanced, with zero horizontal overflow (`scrollWidth <= innerWidth`) across all 5 tested viewports.
6. **Button Design & Consistency:** Primary, secondary, and icon buttons share consistent rounded corners and `focus-visible` outlines (`2px solid var(--primary)`). However, 12 desktop header/utility links and 7 mobile `390px` interactive targets measure under `44px` height/width.
7. **Product Cards:** Clear discount badges, ratings, brand labels, and wishlist/compare actions. Some card titles and subtitle specs truncate with ellipses (`...`) tightly.
8. **Product Images:** PDP has rich 15-image galleries, but 2 search autocomplete thumbnails (Anker, QCY) rendered as empty grey boxes, and `/compare` renders product header images oversized/cropped.
9. **Navigation Design:** Desktop 3-tier header (promo bar, search/brand/cart bar, category/page nav) works well at `1440px` and `1366px`, **but breaks at `768px` tablet** where it fails to collapse to the mobile drawer.
10. **Header & Footer:** Mobile `360px` header suffers a critical overlap between the dark-mode moon button and the brand title (`فروشگاه موبایل امیر`). Bottom-left `بازگشت به بالا` button slightly overlaps footer text on desktop.
11. **Design Consistency:** Consistent tokens and Lucide icons across pages. Minor inconsistency: `/terms` and `/privacy` render identical 5-section legal body content.
12. **Modernity & Visual Appeal:** Feels modern and credible for an Iranian electronics store, comparable to specialized retailers like Technolife, though floating overlays (Compare Tray & Add-to-Cart Toast) disrupt visual polish.

---

## 2. Confirmed UI & Responsive Issues

### Issue UI-1: Dark-Mode Toggle Overlaps Brand Title at 360px Mobile
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/` (and `/catalog`, `/cart`, `/product/galaxy-s24-ultra`)
- **Screenshot Evidence:** `website-audit/screenshots/mobile-360/home-header-overlap.png`, `website-audit/screenshots/mobile-360/pdp-tray-overlap.png`
- **Explanation:** At `360×800` viewport width (especially when the cart badge shows `۲`), the mobile header's dark-mode toggle button (`تغییر به تم تاریک`) sits directly on top of the `فروشگاه موبایل امیر` brand text.
- **Why It Matters:** Immediate first-impression defect on standard small Android screens (`360px`); degrades readability, tap accuracy, and perceived professionalism.
- **Severity:** **Critical**
- **Recommended Solution:** Add `min-w-0 flex-1` and `truncate` (or hide the secondary subtitle / compact the brand title) on mobile `< 400px`, or move the theme toggle exclusively into `MobileMenuDrawer` on `< sm` screens.
- **Estimated Complexity:** Low

### Issue UI-2: Desktop Navigation Remains Active and Clipped at 768px Tablet
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/`
- **Screenshot Evidence:** `website-audit/screenshots/tablet-768/home-clipped-nav.png`
- **Explanation:** At `768×1024`, the desktop header does not collapse to the mobile hamburger layout. As a result, `شرایط گارانتی`, `درباره ما`, and `تماس با ما` are pushed off-screen, `پرسش‌های متداول` is clipped mid-word (`پرسش‌های متداو`), and the search placeholder (`جستجوی مدل ی`) and top promo bar are truncated.
- **Why It Matters:** Tablet users lose access to warranty, about, and contact navigation links and see a broken header layout.
- **Severity:** **High**
- **Recommended Solution:** Switch the desktop-to-mobile header breakpoint from `md` (`768px`) to `lg` (`1024px`) so `768px` tablets use the clean mobile header + `MobileMenuDrawer`.
- **Estimated Complexity:** Low

### Issue UI-3: Floating Compare Tray Occludes Cart Upsell, Checkout Form, and Mobile PDP Trust Badges
- **Page URL:** `/cart`, `/checkout`, `/product/galaxy-s24-ultra`
- **Screenshot Evidence:** `website-audit/screenshots/flows/cart-desktop.png`, `website-audit/screenshots/flows/checkout-desktop.png`, `website-audit/screenshots/mobile-360/pdp-tray-overlap.png`
- **Explanation:** `CompareTray.tsx` renders whenever `compareIds.length > 0 && route.page !== 'compare'`. On `/cart` it covers the accessory upsell `افزودن` button; on `/checkout` it covers the address field; on `360px` PDP it covers the Hamta & sealed-packaging trust badges.
- **Why It Matters:** Directly blocks interactive conversion elements (`افزودن`, checkout inputs) and hides trust signals.
- **Severity:** **High**
- **Recommended Solution:** Exclude `cart`, `checkout`, `account`, and `order-confirmation` from `showTray` in `CompareTray.tsx`, and make the tray collapsible or docked cleanly above sticky PDP bars with `pointer-events` clearance.
- **Estimated Complexity:** Low

### Issue UI-4: Oversized / Cropped Product Image on `/compare`
- **Page URL:** `https://amir-mobile-store.codenameamir.ir/compare`
- **Screenshot Evidence:** `website-audit/screenshots/flows/compare-desktop.png`
- **Explanation:** The product thumbnail in the `/compare` column header expands to fill the wide column container, cropping the phone image awkwardly.
- **Why It Matters:** Makes side-by-side comparison harder to scan and looks unpolished.
- **Severity:** **Medium**
- **Recommended Solution:** Constrain the comparison card image container (e.g., `h-40 w-full max-w-[180px] mx-auto object-contain`).
- **Estimated Complexity:** Low

### Issue UI-5: Add-to-Cart Toast Overlaps Top Navigation & Back-to-Top Overlaps Footer
- **Page URL:** `/product/galaxy-s24-ultra`, `/`
- **Screenshot Evidence:** Verified in browser inspection (`desktop-1440` PDP toast & footer).
- **Explanation:** Adding an item to cart displays a top toast that covers top nav links; the bottom-left `بازگشت به بالا` floating button overlaps footer text at scroll bottom.
- **Why It Matters:** Minor visual clutter and temporary obstruction of navigation/footer links.
- **Severity:** **Low**
- **Recommended Solution:** Position the toast below the sticky header (`top-24` or `bottom-6` when tray is absent) and add bottom padding or hide `BackToTopButton` when overlapping footer links.
- **Estimated Complexity:** Low

### Issue UI-6: Sub-44px Interactive Touch Targets on Desktop & Mobile
- **Page URL:** `/` (and global header/cards)
- **Screenshot Evidence:** Verified via DOM bounding-box audit at `1440×900` (12 elements `<44px`) and `390×844` (7 elements `<44px`, e.g., `32×44` carousel dots, `38×17` `دیدگاه‌ها` link, `131×28` `مشاهده همه تخفیف‌های شگفت‌انگیز`).
- **Why It Matters:** Violates UI/UX Pro Max Priority 2 (Touch & Interaction: minimum `44×44px` tap target) and increases mobile mis-taps.
- **Severity:** **Medium**
- **Recommended Solution:** Increase vertical padding/hit-area (`min-h-[44px] min-w-[44px]` or invisible hit-target pseudo-elements) on carousel dots, header utility links, and `دیدگاه‌ها` / `مشاهده همه` links.
- **Estimated Complexity:** Low

---

## 3. Potential Improvements
- **Move Homepage `<h1>` Inside Hero or Integrate Typographically:** Promote the hero value proposition to `<h1>` (or style the top `<h1>` cleanly) so visual and semantic hierarchy align.
- **Reduce Truncation on Mobile Quick Pills & Drawer Labels:** In `MobileMenuDrawer`, `قاب و محافظ ...` truncates; slightly shorter labels (`قاب و گلس`) avoid ellipsis truncation.
