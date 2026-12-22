import React from 'react';
import { Home, LayoutGrid, ShoppingBag, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveActiveMobileTab } from '../utils/mobileNav';
import { formatDigits } from '../utils/storeLogic';

export const MobileBottomNav: React.FC = () => {
  const {
    route,
    cartSummary,
    numeralMode,
    buildHref,
    handleLinkClick,
    navigateToCatalog,
    setCartDrawerOpen,
  } = useStore();

  // On product detail page, the sticky mobile purchase bar occupies the bottom dock
  // so total sticky mobile chrome stays within <= 15% of viewport height.
  if (route.page === 'product') {
    return null;
  }

  const activeTab = resolveActiveMobileTab(route);

  return (
    <nav
      aria-label="ناوبری پایین موبایل"
      data-testid="mobile-bottom-nav"
      className="md:hidden fixed bottom-0 left-0 right-0 w-full max-w-[100vw] z-40 glass-bar border-t border-[#111114]/[0.08] dark:border-white/[0.08] shadow-[0_-8px_28px_-8px_rgba(14,19,27,0.12)] dark:shadow-[0_-8px_28px_-8px_rgba(0,0,0,0.6)] no-print pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-[60px] w-full max-w-lg mx-auto px-1">
        <a
          href={buildHref('/')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          onClick={(e) => handleLinkClick(e, '/')}
          data-testid="mobile-tab-home"
          className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
            activeTab === 'home'
              ? 'text-[#111114] dark:text-[#F8F9FA] font-semibold'
              : 'text-[#63666E] dark:text-[#8C919C]'
          }`}
        >
          <span
            className={`w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'home'
                ? 'bg-[#111114] dark:bg-[var(--accent-bright)] text-white dark:text-[#111114]'
                : ''
            }`}
          >
            <Home className="w-[18px] h-[18px]" strokeWidth={activeTab === 'home' ? 2 : 1.6} />
          </span>
          <span className="text-[10px] leading-none">خانه</span>
        </a>

        <a
          href={buildHref('/catalog')}
          aria-current={activeTab === 'categories' ? 'page' : undefined}
          onClick={(e) => {
            if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
              e.preventDefault();
              navigateToCatalog({ category: 'all' });
            }
          }}
          data-testid="mobile-tab-categories"
          className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
            activeTab === 'categories'
              ? 'text-[var(--accent)] dark:text-[var(--accent)] font-semibold'
              : 'text-[#63666E] dark:text-[#8C919C]'
          }`}
        >
          <span
            className={`w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'categories'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : ''
            }`}
          >
            <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={activeTab === 'categories' ? 2 : 1.6} />
          </span>
          <span className="text-[10px] leading-none">دسته‌بندی</span>
        </a>

        <a
          href={buildHref('/cart')}
          aria-current={activeTab === 'cart' ? 'page' : undefined}
          onClick={(e) => {
            if (
              e.defaultPrevented ||
              e.button !== 0 ||
              e.metaKey ||
              e.ctrlKey ||
              e.shiftKey ||
              e.altKey
            ) {
              return;
            }
            e.preventDefault();
            if (route.page === 'cart' || route.page === 'checkout') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              setCartDrawerOpen(true);
            }
          }}
          data-testid="mobile-tab-cart"
          className={`relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
            activeTab === 'cart'
              ? 'text-[var(--accent)] dark:text-[var(--accent)] font-semibold'
              : 'text-[#63666E] dark:text-[#8C919C]'
          }`}
        >
          <span
            className={`relative w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'cart'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : ''
            }`}
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={activeTab === 'cart' ? 2 : 1.6} />
            {cartSummary.itemCount > 0 && (
              <span
                data-testid="mobile-bottom-cart-badge"
                className="absolute -top-1 -left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#D92D20] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums-fa leading-none border border-white dark:border-[#0F131C]"
              >
                {formatDigits(cartSummary.itemCount, numeralMode)}
              </span>
            )}
          </span>
          <span className="text-[10px] leading-none">سبد خرید</span>
        </a>

        <a
          href={buildHref('/account')}
          aria-current={activeTab === 'account' ? 'page' : undefined}
          onClick={(e) => handleLinkClick(e, '/account')}
          data-testid="mobile-tab-account"
          className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
            activeTab === 'account'
              ? 'text-[var(--accent)] dark:text-[var(--accent)] font-semibold'
              : 'text-[#63666E] dark:text-[#8C919C]'
          }`}
        >
          <span
            className={`w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'account'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : ''
            }`}
          >
            <User className="w-[18px] h-[18px]" strokeWidth={activeTab === 'account' ? 2 : 1.6} />
          </span>
          <span className="text-[10px] leading-none">امیر من</span>
        </a>
      </div>
    </nav>
  );
};
