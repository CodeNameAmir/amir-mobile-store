import React, { useRef } from 'react';
import {
  BookOpen,
  Calculator,
  ChevronLeft,
  ExternalLink,
  HelpCircle,
  Home,
  Info,
  Layers,
  Monitor,
  Moon,
  PackageSearch,
  Percent,
  Phone,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Tag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  formatDigits,
  isExternalHttpUrl,
  sanitizeAssetUrl,
  sanitizeLinkUrl,
} from '../utils/storeLogic';
import { useDialogA11y } from '../utils/useDialogA11y';
import type { CategoryId } from '../types/store';

function resolveDrawerIcon(href: string, categoryId?: string) {
  if (href === '/') return Home;
  if (categoryId === 'offers' || href.includes('offers')) return Percent;
  if (href === '/catalog' || href.startsWith('/catalog')) return Store;
  if (href === '/brands') return Tag;
  if (href === '/installments') return Calculator;
  if (href === '/compare') return Scale;
  if (href === '/tracking') return PackageSearch;
  if (href === '/blog') return BookOpen;
  if (href === '/faq') return HelpCircle;
  if (href === '/terms' || href === '/privacy') return ShieldCheck;
  if (href === '/about') return Info;
  if (href === '/contact') return Phone;
  if (/^https?:\/\//i.test(href)) return ExternalLink;
  return Store;
}

export const MobileMenuDrawer: React.FC = () => {
  const {
    mobileMenuOpen,
    setMobileMenuOpen,
    buildHref,
    handleLinkClick,
    navigateToCatalog,
    categories,
    compareIds,
    cartSummary,
    user,
    themePreference,
    setThemePreference,
    numeralMode,
    setNumeralMode,
    route,
    storeSettings,
  } = useStore();

  const drawerRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(mobileMenuOpen, () => setMobileMenuOpen(false), drawerRef);

  if (!mobileMenuOpen) return null;

  const storeName = storeSettings.identity?.storeName || 'فروشگاه موبایل امیر';
  const logoSrc = sanitizeAssetUrl(storeSettings.identity?.logoUrl, '/assets/logo-nobg-96.webp');
  const supportPhone = storeSettings.contact?.phone || storeSettings.supportPhone;

  const rootCategories = categories
    .filter((c) => c.isActive !== false && !c.parentId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const configuredHeaderLinks = storeSettings.menus?.headerLinks;
  const dynamicPrimaryLinks =
    Array.isArray(configuredHeaderLinks) && configuredHeaderLinks.length > 0
      ? [...configuredHeaderLinks]
          .filter((item) => item.isActive !== false && sanitizeLinkUrl(item.href))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
          .map((item) => {
            const safeHref = sanitizeLinkUrl(item.href) || '/';
            const isOffer = item.categoryId === 'offers' || safeHref.includes('cat=offers') || safeHref.includes('category=offers');
            const Icon = resolveDrawerIcon(safeHref, item.categoryId);
            const active =
              (safeHref === '/' && route.page === 'home') ||
              (safeHref === '/catalog' && (route.page === 'catalog' || route.page === 'category')) ||
              (safeHref === '/brands' && (route.page === 'brands' || route.page === 'brand')) ||
              (safeHref === '/installments' && route.page === 'installments') ||
              (safeHref === '/compare' && route.page === 'compare') ||
              (safeHref === '/tracking' && route.page === 'tracking') ||
              (safeHref === '/blog' && (route.page === 'blog' || route.page === 'blog-detail')) ||
              (safeHref === '/faq' && route.page === 'faq');
            return {
              key: item.id,
              label: item.label,
              href: safeHref,
              icon: Icon,
              active,
              openInNewTab: Boolean(item.openInNewTab),
              badge:
                safeHref === '/compare' && compareIds.length > 0
                  ? formatDigits(compareIds.length, numeralMode)
                  : undefined,
              onClick:
                item.categoryId || isOffer
                  ? () => {
                      setMobileMenuOpen(false);
                      navigateToCatalog({
                        category: (item.categoryId || (isOffer ? 'offers' : 'all')) as CategoryId,
                        discountedOnly: isOffer,
                      });
                    }
                  : undefined,
            };
          })
      : [];

  const staticFallbackLinks = [
    { key: 'home', label: 'صفحه اصلی', href: '/', icon: Home, active: route.page === 'home' },
    {
      key: 'catalog',
      label: 'فروشگاه و کاتالوگ',
      href: '/catalog',
      icon: Store,
      active: route.page === 'catalog' || route.page === 'category',
    },
    {
      key: 'offers',
      label: 'پیشنهادات طلایی',
      href: '/catalog?cat=offers',
      icon: Percent,
      active: false,
      onClick: () => {
        setMobileMenuOpen(false);
        navigateToCatalog({ category: 'offers', discountedOnly: true });
      },
    },
    {
      key: 'brands',
      label: 'برندهای رسمی',
      href: '/brands',
      icon: Tag,
      active: route.page === 'brands' || route.page === 'brand',
    },
    {
      key: 'installments',
      label: 'خرید اقساطی',
      href: '/installments',
      icon: Calculator,
      active: route.page === 'installments',
    },
    {
      key: 'compare',
      label: 'مقایسه محصولات',
      href: '/compare',
      icon: Scale,
      active: route.page === 'compare',
      badge: compareIds.length > 0 ? formatDigits(compareIds.length, numeralMode) : undefined,
    },
    {
      key: 'tracking',
      label: 'پیگیری سفارش',
      href: '/tracking',
      icon: PackageSearch,
      active: route.page === 'tracking',
    },
    {
      key: 'blog',
      label: 'مجله تخصصی',
      href: '/blog',
      icon: BookOpen,
      active: route.page === 'blog' || route.page === 'blog-detail',
    },
    {
      key: 'faq',
      label: 'پرسش‌های متداول',
      href: '/faq',
      icon: HelpCircle,
      active: route.page === 'faq',
    },
  ];

  const utilityLinks = [
    {
      key: 'terms',
      label: 'شرایط گارانتی و قوانین',
      href: '/terms',
      icon: ShieldCheck,
      active: route.page === 'terms',
    },
    {
      key: 'about',
      label: `درباره ${storeName}`,
      href: '/about',
      icon: Info,
      active: route.page === 'about',
    },
    {
      key: 'contact',
      label: 'تماس با ما',
      href: '/contact',
      icon: Phone,
      active: route.page === 'contact',
    },
  ];

  const baseLinks = dynamicPrimaryLinks.length > 0 ? dynamicPrimaryLinks : staticFallbackLinks;
  const existingHrefs = new Set(baseLinks.map((l) => l.href));
  const primaryLinks: Array<{
    key: string;
    label: string;
    href: string;
    icon: typeof Home;
    active: boolean;
    badge?: string;
    openInNewTab?: boolean;
    onClick?: () => void;
  }> = [
    ...baseLinks,
    ...utilityLinks.filter((u) => !existingHrefs.has(u.href)),
  ];

  return (
    <div
      className="fixed inset-0 z-50 no-print flex justify-start"
      role="dialog"
      aria-modal="true"
      aria-label="منوی ناوبری فروشگاه"
      data-testid="mobile-menu-drawer"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] ui-fade"
        aria-hidden="true"
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* RTL Right-side Drawer Panel */}
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="ui-drawer-rtl relative z-10 w-[min(88vw,360px)] h-full bg-white dark:bg-[#0E0E11] border-l border-[#111114]/[0.08] dark:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={logoSrc}
              alt={`لوگوی ${storeName}`}
              width={36}
              height={36}
              className="w-9 h-9 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] truncate">
                {storeName}
              </p>
              <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] truncate">
                منوی دسترسی سریع
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="بستن منو"
            data-testid="mobile-menu-close-btn"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Quick Account + Cart actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={buildHref('/account')}
              onClick={(e) => handleLinkClick(e, '/account', () => setMobileMenuOpen(false))}
              className="min-h-[40px] px-3 rounded-[8px] border border-[#E4E6EB] dark:border-[#27272A] hover:bg-[#F6F7F9] dark:hover:bg-[#151B28] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <User className="w-4 h-4 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
              <span className="truncate">{user ? user.fullName : 'ورود / حساب'}</span>
            </a>
            <a
              href={buildHref('/cart')}
              onClick={(e) => handleLinkClick(e, '/cart', () => setMobileMenuOpen(false))}
              className="btn-primary px-[18px] py-[10px] rounded-xl text-white text-xs font-semibold leading-none inline-flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4 text-white" strokeWidth={1.75} />
              <span className="tabular-nums-fa">
                سبد خرید ({formatDigits(cartSummary.itemCount, numeralMode)})
              </span>
            </a>
          </div>

          {/* Display Preferences: Theme & Numeral Mode */}
          <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-3.5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
                حالت نمایش (تم)
              </p>
              <div
                role="group"
                aria-label="انتخاب تم صفحه"
                className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#E2E5EB] dark:bg-[#1A2230]"
              >
                {[
                  { id: 'light' as const, label: 'روشن', icon: Sun },
                  { id: 'dark' as const, label: 'تاریک', icon: Moon },
                  { id: 'system' as const, label: 'سیستم', icon: Monitor },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = themePreference === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`drawer-theme-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => setThemePreference(opt.id)}
                      className={`min-h-[40px] px-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-white dark:bg-[#273244] text-[var(--accent)] dark:text-[var(--accent)] shadow-xs'
                          : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E4E6EB] dark:border-[#27272A]">
              <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
                نمایش اعداد
              </p>
              <div
                role="group"
                aria-label="انتخاب فرمت اعداد"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#E2E5EB] dark:bg-[#1A2230]"
              >
                <button
                  type="button"
                  data-testid="drawer-numeral-fa"
                  aria-pressed={numeralMode === 'fa'}
                  onClick={() => setNumeralMode('fa')}
                  className={`min-h-[40px] px-2 rounded-md text-xs font-medium transition-colors ${
                    numeralMode === 'fa'
                      ? 'bg-white dark:bg-[#273244] text-[var(--accent)] dark:text-[var(--accent)] shadow-xs'
                      : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-white'
                  }`}
                >
                  اعداد فارسی (۱۲۳)
                </button>
                <button
                  type="button"
                  data-testid="drawer-numeral-en"
                  aria-pressed={numeralMode === 'en'}
                  onClick={() => setNumeralMode('en')}
                  className={`min-h-[40px] px-2 rounded-md text-xs font-medium transition-colors ${
                    numeralMode === 'en'
                      ? 'bg-white dark:bg-[#273244] text-[var(--accent)] dark:text-[var(--accent)] shadow-xs'
                      : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-white'
                  }`}
                >
                  اعداد انگلیسی (123)
                </button>
              </div>
            </div>
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#63666E] dark:text-[#8C919C] px-1">
              دسته‌بندی محصولات
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {rootCategories.map((cat) => (
                <a
                  key={cat.id}
                  href={buildHref(`/category/${encodeURIComponent(cat.slug)}`)}
                  onClick={(e) => {
                    if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                      e.preventDefault();
                      setMobileMenuOpen(false);
                      navigateToCatalog({ category: cat.slug as CategoryId });
                    }
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] dark:hover:border-[var(--accent)] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2 transition-colors"
                >
                  <Layers className="w-4 h-4 text-[var(--accent)] dark:text-[#609BFF] shrink-0" strokeWidth={1.5} />
                  <span className="line-clamp-2 leading-4">{cat.label}</span>
                </a>
              ))}
            </div>
          </div>

          {/* Storefront Pages */}
          <nav aria-label="لینک‌های منوی موبایل" className="space-y-1">
            <h3 className="text-xs font-semibold text-[#63666E] dark:text-[#8C919C] px-1 pb-1">
              صفحات فروشگاه
            </h3>
            {primaryLinks.map((item) => {
              const Icon = item.icon;
              const external = isExternalHttpUrl(item.href);
              const openNewTab = Boolean(item.openInNewTab || external);
              return (
                <a
                  key={item.key}
                  href={external ? item.href : buildHref(item.href)}
                  target={openNewTab ? '_blank' : undefined}
                  rel={openNewTab ? 'noopener noreferrer' : undefined}
                  aria-current={item.active ? 'page' : undefined}
                  onClick={(e) => {
                    if (external) {
                      setMobileMenuOpen(false);
                      return;
                    }
                    if (item.onClick) {
                      if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                        e.preventDefault();
                        item.onClick();
                      }
                      return;
                    }
                    if (openNewTab) {
                      setMobileMenuOpen(false);
                      return;
                    }
                    handleLinkClick(e, item.href, () => setMobileMenuOpen(false));
                  }}
                  className={`min-h-[44px] px-3 rounded-xl flex items-center justify-between gap-2 text-xs font-medium transition-colors ${
                    item.active
                      ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                      : 'text-[#111114] dark:text-[#E2E8F0] hover:bg-[#F6F7F9] dark:hover:bg-[#151B28]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-[10px] font-semibold tabular-nums-fa">
                        {item.badge}
                      </span>
                    )}
                    <ChevronLeft className="w-4 h-4 text-[#8A94A6]" strokeWidth={1.5} />
                  </span>
                </a>
              );
            })}
          </nav>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[#E4E6EB] dark:border-[#27272A] bg-[#F6F7F9] dark:bg-[#0E0E11] text-xs text-[#3F3F46] dark:text-[#B4B8C2] flex items-center justify-between shrink-0 tabular-nums-fa">
          <span>پشتیبانی تلفنی:</span>
          <a
            href={`tel:${supportPhone.replace(/[^0-9+]/g, '')}`}
            className="font-semibold text-[var(--accent)] dark:text-[var(--accent)]"
          >
            <span dir="ltr" className="inline-block tabular-nums-fa">
              {formatDigits(supportPhone, numeralMode)}
            </span>
          </a>
        </div>
      </div>
    </div>
  );
};
