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
      className="md:hidden fixed bottom-0 left-0 right-0 w-full max-w-[100vw] z-40 bg-white/95 dark:bg-[#141A24]/95 backdrop-blur-md border-t border-[#E4E8EE] dark:border-[#242E3E] shadow-[0_-4px_20px_rgba(17,22,30,0.06)] no-print pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-[60px] w-full max-w-lg mx-auto px-1">
        <a
          href={buildHref('/')}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          onClick={(e) => handleLinkClick(e, '/')}
          data-testid="mobile-tab-home"
          className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
            activeTab === 'home'
              ? 'text-[#11161E] dark:text-[#F0F4F8] font-semibold'
              : 'text-[#576071] dark:text-[#8E99AA]'
          }`}
        >
          <span
            className={`w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'home'
                ? 'bg-[#11161E] dark:bg-[#4D88FF] text-white'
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
              ? 'text-[#1453D6] dark:text-[#93B4F5] font-semibold'
              : 'text-[#576071] dark:text-[#8E99AA]'
          }`}
        >
          <span
            className={`w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'categories'
                ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5]'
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
              ? 'text-[#1453D6] dark:text-[#93B4F5] font-semibold'
              : 'text-[#576071] dark:text-[#8E99AA]'
          }`}
        >
          <span
            className={`relative w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'cart'
                ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5]'
                : ''
            }`}
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={activeTab === 'cart' ? 2 : 1.6} />
            {cartSummary.itemCount > 0 && (
              <span
                data-testid="mobile-bottom-cart-badge"
                className="absolute -top-1 -left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#D92D20] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums-fa leading-none border border-white dark:border-[#141A24]"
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
              ? 'text-[#1453D6] dark:text-[#93B4F5] font-semibold'
              : 'text-[#576071] dark:text-[#8E99AA]'
          }`}
        >
          <span
            className={`w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
              activeTab === 'account'
                ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5]'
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
