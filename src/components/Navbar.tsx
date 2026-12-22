import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calculator,
  CheckCheck,
  Clock,
  Layers,
  Menu,
  Moon,
  PackageSearch,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Tag,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { hydrateProduct, resolveFallbackProductImage } from '../data/catalog';
import { storeApi } from '../lib/authApi';
import type { CategoryId, Product } from '../types/store';
import { getBrandSlug } from '../utils/seo';
import {
  buildSearchSuggestions,
  formatDigits,
  formatPersianDate,
  formatStorePrice,
  isExternalHttpUrl,
  sanitizeAssetUrl,
  sanitizeLinkUrl,
} from '../utils/storeLogic';
import { SmartImage } from './SmartImage';

interface NavEntry {
  key: string;
  label: string;
  href: string;
  category?: CategoryId;
  accent?: boolean;
  openInNewTab?: boolean;
  icon?: 'compare' | 'installments';
}

export const Navbar: React.FC = () => {
  const {
    route,
    buildHref,
    handleLinkClick,
    navigate,
    navigateToCatalog,
    products,
    categories,
    brands,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    cartSummary,
    cartPulseTick,
    compareIds,
    storeSettings,
    user,
    filters,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    resolvedTheme,
    toggleTheme,
    numeralMode,
    toggleNumeralMode,
    mobileMenuOpen,
    setMobileMenuOpen,
    setCartDrawerOpen,
  } = useStore();
  const [searchValue, setSearchValue] = useState(filters.searchQuery || '');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchFocused, setMobileSearchFocused] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [cartPulsing, setCartPulsing] = useState(false);
  const [remoteSearchState, setRemoteSearchState] = useState<{
    query: string;
    items: Product[];
    loading: boolean;
    failed: boolean;
  }>({ query: '', items: [], loading: false, failed: false });
  const blurTimerRef = useRef<number | null>(null);
  const mobileBlurTimerRef = useRef<number | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifPopoverOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifPopoverOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [notifPopoverOpen]);

  useEffect(() => {
    setSearchValue(filters.searchQuery || '');
  }, [filters.searchQuery]);

  useEffect(() => {
    if (cartPulseTick <= 0) return;
    setCartPulsing(true);
    const timer = window.setTimeout(() => setCartPulsing(false), 450);
    return () => window.clearTimeout(timer);
  }, [cartPulseTick]);

  // Close mobile search dropdown on Escape
  useEffect(() => {
    if (!mobileSearchFocused) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSearchFocused(false);
        mobileSearchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileSearchFocused]);

  // Debounced server-side quick search query
  useEffect(() => {
    const trimmed = searchValue.trim();
    if ((!searchFocused && !mobileSearchFocused) || trimmed.length < 2) {
      return;
    }
    let active = true;
    setRemoteSearchState((prev) => ({
      query: trimmed,
      items: prev.query === trimmed ? prev.items : [],
      loading: true,
      failed: false,
    }));
    const timer = window.setTimeout(() => {
      storeApi
        .getProductsPaginated({ q: trimmed, limit: 6, page: 1 })
        .then((res) => {
          if (!active) return;
          setRemoteSearchState({
            query: trimmed,
            items: res.products.map(hydrateProduct),
            loading: false,
            failed: false,
          });
        })
        .catch(() => {
          if (!active) return;
          setRemoteSearchState({
            query: trimmed,
            items: [],
            loading: false,
            failed: true,
          });
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchFocused, mobileSearchFocused, searchValue]);

  const storeName = storeSettings.identity?.storeName || 'فروشگاه موبایل امیر';
  const storeTagline = storeSettings.identity?.tagline || 'تخصصی موبایل و تجهیزات شارژ';
  const storeLogoUrl = sanitizeAssetUrl(
    storeSettings.identity?.logoUrl,
    '/assets/logo-nobg-96.webp'
  );
  const supportPhoneDisplay = storeSettings.contact?.phone || storeSettings.supportPhone;
  const announcementActive = storeSettings.messages?.announcementActive !== false;
  const announcementText =
    storeSettings.messages?.announcementText || storeSettings.announcementText;
  const announcementLink = sanitizeLinkUrl(storeSettings.messages?.announcementLink);
  const securityBadgeText =
    storeSettings.messages?.topSecurityBadgeText || 'ضمانت اصالت ۱۰۰٪ و کد رجیستری همتا';

  const navLinks = useMemo<NavEntry[]>(() => {
    const configured = storeSettings.menus?.headerLinks;
    if (Array.isArray(configured) && configured.length > 0) {
      return [...configured]
        .filter((item) => item.isActive !== false && sanitizeLinkUrl(item.href))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((item) => {
          const safeHref = sanitizeLinkUrl(item.href) || '/';
          const isOffer =
            item.categoryId === 'offers' ||
            safeHref.includes('cat=offers') ||
            safeHref.includes('category=offers');
          const icon: NavEntry['icon'] =
            safeHref === '/compare'
              ? 'compare'
              : safeHref === '/installments'
              ? 'installments'
              : undefined;
          return {
            key: item.id,
            label: item.label,
            href: safeHref,
            category: ((item.categoryId || (isOffer ? 'offers' : undefined)) as
              | CategoryId
              | undefined),
            accent: Boolean(item.accent),
            openInNewTab: Boolean(item.openInNewTab),
            icon,
          };
        });
    }
    return [
      {
        key: 'shop',
        label: 'فروشگاه',
        href: '/catalog',
        category: 'all' as CategoryId,
      },
      { key: 'brands', label: 'برندها', href: '/brands' },
      {
        key: 'offers',
        label: 'پیشنهادات طلایی',
        href: '/catalog?cat=offers',
        category: 'offers' as CategoryId,
        accent: true,
      },
      { key: 'installments', label: 'خرید اقساطی', href: '/installments', icon: 'installments' },
      { key: 'compare', label: 'مقایسه', href: '/compare', icon: 'compare' },
      { key: 'blog', label: 'مجله تخصصی', href: '/blog' },
    ];
  }, [storeSettings.menus?.headerLinks]);

  const suggestions = useMemo(() => {
    const q = searchValue.trim();
    if (q.length < 2) {
      return { products: [], brands: [], categories: [] };
    }
    return buildSearchSuggestions(q, products, categories, brands);
  }, [brands, categories, products, searchValue]);

  const trimmedQuery = searchValue.trim();
  const isRemoteSearchCurrent = remoteSearchState.query === trimmedQuery;
  const searchDropdownProducts =
    isRemoteSearchCurrent && !remoteSearchState.failed
      ? remoteSearchState.items.length > 0 || !remoteSearchState.loading
        ? remoteSearchState.items
        : suggestions.products
      : suggestions.products;
  const searchDropdownLoading = isRemoteSearchCurrent && remoteSearchState.loading;

  const hasSuggestionResults =
    searchDropdownProducts.length > 0 ||
    suggestions.brands.length > 0 ||
    suggestions.categories.length > 0;

  const showRecentPanel = searchFocused && trimmedQuery.length < 2;
  const showSuggestionsPanel = searchFocused && trimmedQuery.length >= 2;

  const POPULAR_SEARCHES = ['آیفون ۱۶', 'هواوی', 'سامسونگ', 'پاوربانک انکر'];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed.length >= 2) {
      addRecentSearch(trimmed);
    }
    setSearchFocused(false);
    setMobileSearchFocused(false);
    navigateToCatalog({ category: 'all', searchQuery: trimmed });
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, item: NavEntry) => {
    if (isExternalHttpUrl(item.href) || item.openInNewTab) {
      setMobileSearchFocused(false);
      return;
    }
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
    setMobileSearchFocused(false);
    if (item.category) {
      navigateToCatalog({
        category: item.category,
        discountedOnly: item.category === 'offers',
      });
      return;
    }
    navigate(item.href);
  };

  const isNavItemActive = (item: NavEntry) => {
    if (item.href === '/' && route.page === 'home') return true;
    if (item.href === '/brands' && (route.page === 'brands' || route.page === 'brand')) return true;
    if (item.href === '/installments' && route.page === 'installments') return true;
    if (item.href === '/compare' && route.page === 'compare') return true;
    if (item.href === '/blog' && (route.page === 'blog' || route.page === 'blog-detail')) return true;
    if (item.href === '/tracking' && route.page === 'tracking') return true;
    if (item.href === '/faq' && route.page === 'faq') return true;
    if (
      (item.key === 'shop' || item.href === '/catalog') &&
      (route.page === 'catalog' || route.page === 'category')
    ) {
      return filters.category !== 'offers' && !filters.discountedOnly;
    }
    if (item.category === 'offers' && route.page === 'catalog') {
      return filters.category === 'offers' || filters.discountedOnly;
    }
    return false;
  };

  return (
    <>
      {/* Top flagship announcement strip */}
      <div className="bg-[#0B0F17] dark:bg-[#05070B] border-b border-white/10 text-[#CBD5E1] text-xs py-2 hidden lg:block no-print">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 whitespace-nowrap min-w-0">
            {announcementActive && announcementText ? (
              announcementLink ? (
                <a
                  href={isExternalHttpUrl(announcementLink) ? announcementLink : buildHref(announcementLink)}
                  target={isExternalHttpUrl(announcementLink) ? '_blank' : undefined}
                  rel={isExternalHttpUrl(announcementLink) ? 'noopener noreferrer' : undefined}
                  onClick={
                    isExternalHttpUrl(announcementLink)
                      ? undefined
                      : (e) => handleLinkClick(e, announcementLink)
                  }
                  className="inline-flex items-center gap-2 hover:text-white transition-colors truncate"
                >
                  <Truck className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" strokeWidth={1.75} />
                  <span className="truncate font-medium">{announcementText}</span>
                </a>
              ) : (
                <span className="inline-flex items-center gap-2 truncate">
                  <Truck className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" strokeWidth={1.75} />
                  <span className="truncate font-medium">{announcementText}</span>
                </span>
              )
            ) : null}
          </div>
          <div className="flex items-center gap-5 whitespace-nowrap shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[#E2E8F0]">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-bright)]" strokeWidth={1.75} />
              {securityBadgeText}
            </span>
            <a
              href={buildHref('/contact')}
              onClick={(e) => handleLinkClick(e, '/contact')}
              className="min-h-[44px] -my-2 inline-flex items-center hover:text-white transition-colors tabular-nums-fa"
            >
              پشتیبانی:{' '}
              <span dir="ltr" className="inline-block tabular-nums-fa">
                {formatDigits(supportPhoneDisplay, numeralMode)}
              </span>
            </a>
            <button
              type="button"
              onClick={toggleNumeralMode}
              data-testid="desktop-numeral-toggle"
              aria-label={
                numeralMode === 'fa'
                  ? 'تغییر نمایش اعداد به انگلیسی'
                  : 'تغییر نمایش اعداد به فارسی'
              }
              title={numeralMode === 'fa' ? 'نمایش اعداد انگلیسی' : 'نمایش اعداد فارسی'}
              className="min-h-[44px] -my-2 px-2 text-[11px] font-medium text-[#94A3B8] hover:text-white inline-flex items-center transition-colors tabular-nums-fa"
            >
              {numeralMode === 'fa' ? 'اعداد: فارسی' : 'اعداد: English'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Sticky Glass Header */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#0B0E16]/85 backdrop-blur-xl backdrop-saturate-[180%] border-b border-[#111114]/[0.08] dark:border-white/[0.08] shadow-[0_1px_16px_-8px_rgba(14,19,27,0.12)] dark:shadow-[0_1px_20px_-8px_rgba(0,0,0,0.65)] no-print">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 h-14 lg:h-[72px] flex items-center justify-between gap-1.5 sm:gap-3 lg:gap-6">
          {/* Right side: Mobile Menu Button + Brand */}
          <div className="flex flex-1 lg:flex-initial items-center gap-1 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="باز کردن منوی ناوبری"
              aria-expanded={mobileMenuOpen}
              data-testid="mobile-menu-open-btn"
              className="lg:hidden min-w-[44px] min-h-[44px] -mr-1 rounded-xl text-[#111114] dark:text-[#F8F9FA] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] inline-flex items-center justify-center transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>

            <a
              href={buildHref('/')}
              onClick={(e) => handleLinkClick(e, '/', () => setMobileSearchFocused(false))}
              className="flex items-center gap-1.5 sm:gap-2.5 min-h-[44px] lg:min-h-0 min-w-0 max-w-full"
            >
              <img
                src={storeLogoUrl}
                alt={`لوگوی ${storeName}`}
                width={44}
                height={44}
                decoding="async"
                fetchPriority="high"
                className="w-7 h-7 lg:w-11 lg:h-11 object-contain shrink-0"
              />
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-[12px] sm:text-[13px] lg:text-base font-semibold text-[#111114] dark:text-[#F8F9FA] truncate lg:whitespace-nowrap">
                  {storeName}
                </span>
                <span className="text-[11px] font-normal text-[#63666E] dark:text-[#8C919C] hidden sm:block truncate max-w-[210px]">
                  {storeTagline}
                </span>
              </div>
            </a>
          </div>

          {/* Center: Search bar with smart autocomplete & recent searches */}
          <div className="hidden lg:block flex-1 max-w-xl relative">
            <form onSubmit={handleSearchSubmit} role="search">
              <input
                type="search"
                value={searchValue}
                onFocus={() => {
                  if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
                  setSearchFocused(true);
                }}
                onBlur={() => {
                  blurTimerRef.current = window.setTimeout(() => setSearchFocused(false), 180);
                }}
                onChange={(e) => {
                  setSearchValue(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchFocused(false);
                  }
                }}
                placeholder="جستجوی مدل یا برند"
                aria-label="جستجوی محصولات"
                data-testid="navbar-search-input"
                className="w-full h-11 pr-11 pl-10 rounded-full bg-[#EBEDF1]/90 dark:bg-[#141B27]/90 text-sm text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] border border-[#111114]/[0.07] dark:border-white/[0.08] focus:border-[var(--accent)] dark:focus:border-[var(--accent)] focus:bg-white dark:focus:bg-[#0F131C] focus:ring-4 focus:ring-[var(--accent)]/10 dark:focus:ring-[#34D399]/15 focus:outline-none transition-all"
              />
              <button
                type="submit"
                aria-label="جستجو"
                className="w-9 h-9 rounded-md flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-[#63666E] dark:text-[#8C919C] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors"
              >
                <Search className="w-4 h-4" strokeWidth={1.5} />
              </button>
              {searchValue.trim().length > 0 && (
                <button
                  type="button"
                  aria-label="پاک کردن متن جستجو"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchValue('');
                    setSearchFocused(true);
                  }}
                  className="w-8 h-8 rounded-md flex items-center justify-center absolute left-1.5 top-1/2 -translate-y-1/2 text-[#63666E] dark:text-[#8C919C] hover:text-[#B42318] dark:hover:text-[#FDA29B] transition-colors"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}
            </form>

            {showRecentPanel && (
              <div
                data-testid="recent-searches-dropdown"
                className="ui-pop absolute top-12 right-0 left-0 surface-card rounded-2xl shadow-md overflow-hidden z-50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]">
                  <span className="inline-flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                    تاریخچه جستجوهای اخیر
                  </span>
                  {recentSearches.length > 0 && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={clearRecentSearches}
                      className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B] hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      پاک کردن همه
                    </button>
                  )}
                </div>

                {recentSearches.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((q) => (
                      <div
                        key={q}
                        className="inline-flex items-center rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden"
                      >
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setSearchValue(q);
                            setSearchFocused(false);
                            navigateToCatalog({ category: 'all', searchQuery: q });
                          }}
                          className="px-3 py-1.5 hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] transition-colors"
                        >
                          {q}
                        </button>
                        <button
                          type="button"
                          aria-label={`حذف ${q} از تاریخچه`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => removeRecentSearch(q)}
                          className="w-7 h-7 flex items-center justify-center text-[#63666E] dark:text-[#8C919C] hover:text-[#B42318] dark:hover:text-[#FDA29B] transition-colors"
                        >
                          <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#63666E] dark:text-[#8C919C]">
                    پس از اولین جستجو، عبارت‌های اخیر در این بخش نمایش داده می‌شوند.
                  </p>
                )}

                <div className="pt-2.5 border-t border-[#E4E6EB] dark:border-[#27272A] space-y-2">
                  <p className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2]">جستجوهای پرکاربرد</p>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          addRecentSearch(term);
                          setSearchValue(term);
                          setSearchFocused(false);
                          navigateToCatalog({ category: 'all', searchQuery: term });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] hover:bg-[var(--accent-soft)] dark:hover:bg-[#062C22] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] transition-colors"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {showSuggestionsPanel && (
              <div
                data-testid="live-search-dropdown"
                className="ui-pop absolute top-12 right-0 left-0 surface-card rounded-2xl shadow-md overflow-hidden z-50"
              >
                {(suggestions.brands.length > 0 || suggestions.categories.length > 0) && (
                  <div className="p-2.5 bg-[#F6F7F9] dark:bg-[#0E0E11] border-b border-[#E4E6EB] dark:border-[#27272A] flex flex-wrap gap-2">
                    {suggestions.brands.map((brand) => (
                      <a
                        key={`brand-${brand.id}`}
                        href={buildHref(`/brand/${encodeURIComponent(getBrandSlug(brand))}`)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          addRecentSearch(searchValue.trim() || brand.labelFa || brand.name);
                          if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                            e.preventDefault();
                            setSearchFocused(false);
                            navigateToCatalog({ brand: brand.name });
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:bg-[#27272A] hover:text-white dark:hover:bg-[#27272A] dark:hover:text-white inline-flex items-center gap-1 transition-colors"
                      >
                        <Tag className="w-3.5 h-3.5" strokeWidth={1.5} />
                        برند {brand.labelFa || brand.name}
                      </a>
                    ))}
                    {suggestions.categories.map((cat) => (
                      <a
                        key={`cat-${cat.id}`}
                        href={buildHref(`/category/${encodeURIComponent(cat.slug)}`)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          addRecentSearch(searchValue.trim() || cat.label);
                          if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                            e.preventDefault();
                            setSearchFocused(false);
                            navigateToCatalog({ category: cat.slug as CategoryId });
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-medium text-[#111114] dark:text-[#F8F9FA] hover:border-[var(--accent)] dark:hover:border-[var(--accent)] inline-flex items-center gap-1 transition-colors"
                      >
                        <Layers className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                        دسته {cat.label}
                      </a>
                    ))}
                  </div>
                )}

                {searchDropdownLoading && searchDropdownProducts.length === 0 ? (
                  <p className="p-3 text-xs text-[#3F3F46] dark:text-[#B4B8C2]" data-testid="live-search-loading">
                    در حال جستجو در کاتالوگ فروشگاه...
                  </p>
                ) : hasSuggestionResults ? (
                  searchDropdownProducts.length > 0 && (
                    <div className="divide-y divide-[#E2E5EB] dark:divide-[#1E2638]">
                      {searchDropdownProducts.map((item) => (
                        <a
                          key={item.id}
                          href={buildHref(`/product/${item.slug}`)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            addRecentSearch(searchValue.trim() || item.nameFa);
                            handleLinkClick(e, `/product/${item.slug}`, () => setSearchFocused(false));
                          }}
                          className="w-full p-3 flex items-center gap-3 hover:bg-[#F6F7F9] dark:hover:bg-[#151B28] text-right transition-colors"
                        >
                          <div className="w-11 h-11 rounded-lg bg-white border border-[#E4E6EB] overflow-hidden shrink-0">
                            <SmartImage
                              src={item.image}
                              fallbackSrc={resolveFallbackProductImage(item.brand, item.category)}
                              alt={item.nameFa}
                              loading="eager"
                              optimizeWidth={160}
                              sizes="44px"
                              width={44}
                              height={44}
                              containerClassName="w-full h-full bg-white"
                              className="w-full h-full object-contain p-0.5"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] truncate">{item.nameFa}</p>
                            <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] mt-0.5">
                              {item.brand} · {item.specs.storageDefault}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent)] tabular-nums-fa shrink-0">
                            {item.inStock
                              ? formatStorePrice(item.price, storeSettings, numeralMode).formatted
                              : 'ناموجود'}
                          </span>
                        </a>
                      ))}
                    </div>
                  )
                ) : (
                  <p className="p-3 text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
                    پیشنهاد مستقیمی یافت نشد؛ برای جستجوی کامل روی دکمه زیر کلیک کنید.
                  </p>
                )}

                {recentSearches.length > 0 && (
                  <div className="px-3 py-2 bg-[#F6F7F9] dark:bg-[#0E0E11] border-t border-[#E4E6EB] dark:border-[#27272A] flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                      اخیر
                    </span>
                    {recentSearches.slice(0, 4).map((q) => (
                      <button
                        key={`live-recent-${q}`}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSearchValue(q);
                          setSearchFocused(false);
                          navigateToCatalog({ category: 'all', searchQuery: q });
                        }}
                        className="px-2 py-0.5 rounded-md bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-medium text-[#111114] dark:text-[#F8F9FA] hover:border-[var(--accent)] dark:hover:border-[var(--accent)]"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const trimmed = searchValue.trim();
                    if (trimmed.length >= 2) addRecentSearch(trimmed);
                    setSearchFocused(false);
                    navigateToCatalog({ category: 'all', searchQuery: trimmed });
                  }}
                  className="w-full py-2.5 bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent)] transition-colors"
                >
                  مشاهده همه نتایج برای «{searchValue}»
                </button>
              </div>
            )}
          </div>

          {/* Left side: Admin Link, Tracking, Mobile Search, Account & Cart CTA */}
          <div className="flex items-center gap-1 sm:gap-2 lg:gap-2.5 shrink-0">
            {user?.role === 'admin' && (
              <a
                href="https://admin-panel-ams.codenameamir.ir/#/"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="nav-admin-link"
                className="hidden md:inline-flex items-center gap-1.5 min-h-[44px] px-2 text-[var(--accent)] hover:underline underline-offset-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Settings className="w-4 h-4" strokeWidth={1.5} />
                <span>پنل مدیریت</span>
              </a>
            )}

            <a
              href={buildHref('/tracking')}
              onClick={(e) => handleLinkClick(e, '/tracking')}
              className="hidden xl:inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              <PackageSearch className="w-4 h-4" strokeWidth={1.5} />
              پیگیری مرسوله
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              data-testid="navbar-theme-toggle"
              aria-label={resolvedTheme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک'}
              title={resolvedTheme === 'dark' ? 'تم روشن' : 'تم تاریک'}
              className="hidden sm:inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-[#63666E] dark:text-[#8C919C] hover:text-[#111114] dark:hover:text-[#F4F6FB] transition-colors shrink-0"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
              ) : (
                <Moon className="w-4 h-4 text-[#3F3F46]" strokeWidth={1.75} />
              )}
            </button>

            {user && (
              <div ref={notifContainerRef} className="relative shrink-0">
                <button
                  type="button"
                  data-testid="navbar-notifications-btn"
                  aria-label="اعلان‌ها و پیام‌ها"
                  aria-expanded={notifPopoverOpen}
                  onClick={() => setNotifPopoverOpen((prev) => !prev)}
                  className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] md:min-w-[40px] md:min-h-[40px] rounded-lg text-[#63666E] dark:text-[#8C919C] hover:text-[#111114] dark:hover:text-[#F4F6FB] transition-colors shrink-0"
                >
                  <Bell className="w-4 h-4 text-[#3F3F46] dark:text-[#B4B8C2]" strokeWidth={1.5} />
                  {unreadNotificationCount > 0 && (
                    <span
                      data-testid="navbar-notifications-badge"
                      className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#111114] text-white text-[10px] font-semibold inline-flex items-center justify-center tabular-nums-fa"
                    >
                      {formatDigits(Math.min(unreadNotificationCount, 99), numeralMode)}
                    </span>
                  )}
                </button>

                {notifPopoverOpen && (
                  <div
                    data-testid="navbar-notifications-popover"
                    className="ui-pop absolute top-11 md:top-12 left-0 w-80 sm:w-96 max-w-[calc(100vw-24px)] surface-card rounded-2xl shadow-md overflow-hidden z-50"
                  >
                      <div className="px-4 py-3 bg-[#F6F7F9] dark:bg-[#0E0E11] border-b border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
                          اعلان‌ها ({formatDigits(unreadNotificationCount, numeralMode)} خوانده‌نشده)
                        </span>
                        {unreadNotificationCount > 0 && (
                          <button
                            type="button"
                            data-testid="popover-mark-all-read-btn"
                            onClick={() => void markAllNotificationsRead()}
                            className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>خواندن همه</span>
                          </button>
                        )}
                      </div>

                      {notifications.length === 0 ? (
                        <div className="p-6 text-center space-y-1">
                          <p className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA]">صندوق اعلان‌ها خالی است</p>
                          <p className="text-[11px] text-[#63666E] dark:text-[#8C919C]">
                            وضعیت سفارش‌ها، کاهش قیمت و پاسخ کارشناسان اینجا نمایش داده می‌شوند.
                          </p>
                        </div>
                      ) : (
                        <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E5EB] dark:divide-[#1E2638]">
                          {notifications.slice(0, 6).map((notif) => {
                            const safeLink =
                              typeof notif.link === 'string' && notif.link.startsWith('/')
                                ? notif.link
                                : '/account?tab=notifications';
                            return (
                              <div
                                key={notif.id}
                                className={`p-3.5 space-y-1.5 transition-colors ${
                                  notif.isRead ? 'bg-white dark:bg-[#111114]' : 'bg-[var(--accent-soft)]/55 dark:bg-[var(--accent-soft)]/50'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!notif.isRead) void markNotificationRead(notif.id);
                                      setNotifPopoverOpen(false);
                                      navigate(safeLink);
                                    }}
                                    className="flex-1 text-right space-y-1 min-w-0"
                                  >
                                    <div className="flex items-center gap-1.5">
                                      {!notif.isRead && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#111114] dark:bg-[#6EE7B7] shrink-0" />
                                      )}
                                      <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] truncate">
                                        {notif.title}
                                      </p>
                                    </div>
                                    <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] line-clamp-2 leading-5">
                                      {notif.message}
                                    </p>
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`حذف اعلان ${notif.title}`}
                                    onClick={() => void deleteNotification(notif.id)}
                                    className="p-1.5 rounded text-[#63666E] dark:text-[#8C919C] hover:text-[#B42318] dark:hover:text-[#FDA29B] shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between text-[10px] text-[#63666E] dark:text-[#8C919C] tabular-nums-fa">
                                  <span>{formatPersianDate(notif.createdAt, numeralMode)}</span>
                                  {!notif.isRead && (
                                    <button
                                      type="button"
                                      onClick={() => void markNotificationRead(notif.id)}
                                      className="text-[var(--accent)] dark:text-[var(--accent)] font-medium hover:underline"
                                    >
                                      خوانده شد
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="p-2.5 bg-[#F6F7F9] dark:bg-[#0E0E11] border-t border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          data-testid="popover-open-center-btn"
                          onClick={() => {
                            setNotifPopoverOpen(false);
                            navigate('/account?tab=notifications');
                          }}
                          className="flex-1 h-9 rounded-full btn-primary text-xs font-semibold transition-all"
                        >
                          مرکز اعلان‌ها
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifPopoverOpen(false);
                            navigate('/account?tab=notifications&sub=preferences');
                          }}
                          className="h-9 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] dark:hover:border-[var(--accent)] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] transition-colors"
                        >
                          تنظیمات
                        </button>
                      </div>
                    </div>
                  )}
                </div>
            )}

            <a
              href={buildHref('/account')}
              onClick={(e) => handleLinkClick(e, '/account', () => setMobileSearchFocused(false))}
              data-testid="navbar-account-link"
              aria-label={user ? user.fullName : 'حساب کاربری'}
              className="inline-flex items-center justify-center sm:justify-start gap-1.5 min-w-[44px] min-h-[44px] px-1.5 sm:px-2 text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB] hover:underline underline-offset-4 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="w-5 h-5 lg:w-6 lg:h-6 rounded-full object-cover border border-[#D8DBE2] dark:border-[#323238]"
                />
              ) : (
                <User className="w-4 h-4 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
              )}
              <span className="hidden sm:inline">{user ? user.fullName : 'حساب کاربری'}</span>
              {user?.username && (
                <span
                  dir="ltr"
                  data-testid="navbar-username-badge"
                  className="hidden lg:inline text-[#63666E] dark:text-[#8C919C] font-mono text-[11px]"
                >
                  @{user.username}
                </span>
              )}
            </a>

            <a
              href={buildHref('/cart')}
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
                setMobileSearchFocused(false);
                if (route.page === 'cart' || route.page === 'checkout') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                  setCartDrawerOpen(true);
                }
              }}
              data-testid="nav-cart-btn"
              aria-label={`سبد خرید (${formatDigits(cartSummary.itemCount, numeralMode)} کالا)`}
              className={`btn-tap relative inline-flex items-center justify-center gap-2 min-h-[44px] px-3 sm:px-5 py-2 rounded-full btn-primary text-xs lg:text-[13px] font-bold leading-none whitespace-nowrap shrink-0 transition-all ${
                cartPulsing ? 'cart-bump ring-2 ring-[var(--accent)]/40' : ''
              }`}
            >
              <span
                className={`inline-flex items-center justify-center ${
                  cartPulsing ? 'cart-bag-tilt' : ''
                }`}
              >
                <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
              </span>
              <span className="hidden sm:inline">سبد خرید</span>
              <span
                data-testid="cart-badge-count"
                className={`min-w-[20px] h-[20px] px-1.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center tabular-nums-fa overflow-hidden ${
                  cartSummary.itemCount > 0
                    ? 'bg-[var(--accent-bright)] text-white dark:bg-[var(--accent-bright)] dark:text-white'
                    : 'bg-white/15 text-white dark:bg-black/10 dark:text-[#09090B]'
                }`}
              >
                <span key={cartSummary.itemCount} className="ui-pop inline-block">
                  {formatDigits(cartSummary.itemCount, numeralMode)}
                </span>
              </span>
            </a>
          </div>
        </div>

        {/* Desktop Category Strip */}
        <nav
          aria-label="دسته‌بندی محصولات"
          className="hidden lg:block border-t border-[#111114]/[0.06] dark:border-white/[0.06] bg-transparent"
        >
          <div className="max-w-[1440px] mx-auto px-4 lg:px-8 h-11 flex items-center justify-between gap-3">
            <ul className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
              {navLinks.map((item) => {
                const active = isNavItemActive(item);
                const isExternal = isExternalHttpUrl(item.href);
                const hrefAttr = isExternal ? item.href : buildHref(item.href);
                return (
                  <li key={item.key} className="shrink-0 relative">
                    <a
                      href={hrefAttr}
                      target={item.openInNewTab || isExternal ? '_blank' : undefined}
                      rel={item.openInNewTab || isExternal ? 'noopener noreferrer' : undefined}
                      aria-current={active ? 'page' : undefined}
                      onClick={(e) => handleNavClick(e, item)}
                      className={`relative min-h-[38px] my-1 px-3.5 rounded-full text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                        active
                          ? 'text-white dark:text-[#111114]'
                          : item.accent
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)] hover:opacity-85'
                          : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28]'
                      }`}
                    >
                      {active && (
                        <span className="absolute inset-0 rounded-full bg-[#111114] dark:bg-[#F8F9FA] shadow-xs -z-0" />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        {item.icon === 'compare' && <Scale className="w-4 h-4" strokeWidth={1.5} />}
                        {item.icon === 'installments' && <Calculator className="w-4 h-4" strokeWidth={1.5} />}
                        <span>{item.label}</span>
                        {item.icon === 'compare' && compareIds.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-[10px] font-medium tabular-nums-fa">
                            {formatDigits(compareIds.length, numeralMode)}
                          </span>
                        )}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>

            <div className="hidden lg:flex items-center gap-3 text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] shrink-0">
              <a
                href={buildHref('/terms')}
                onClick={(e) => handleLinkClick(e, '/terms')}
                className={`min-h-[44px] px-1.5 inline-flex items-center transition-colors whitespace-nowrap ${
                  route.page === 'terms'
                    ? 'text-[var(--accent)] dark:text-[var(--accent)] font-semibold'
                    : 'hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                شرایط گارانتی
              </a>
              <a
                href={buildHref('/about')}
                onClick={(e) => handleLinkClick(e, '/about')}
                className={`min-h-[44px] px-1.5 inline-flex items-center transition-colors whitespace-nowrap ${
                  route.page === 'about'
                    ? 'text-[var(--accent)] dark:text-[var(--accent)] font-semibold'
                    : 'hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                درباره ما
              </a>
              <a
                href={buildHref('/contact')}
                onClick={(e) => handleLinkClick(e, '/contact')}
                className={`min-h-[44px] px-1.5 inline-flex items-center transition-colors whitespace-nowrap ${
                  route.page === 'contact'
                    ? 'text-[var(--accent)] dark:text-[var(--accent)] font-semibold'
                    : 'hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                تماس با ما
              </a>
            </div>
          </div>
        </nav>
      </header>

      {/* Mobile & Tablet Dedicated Search & Quick Navigation Strip */}
      <div
        data-testid="mobile-search-quick-strip"
        className="lg:hidden bg-white/95 dark:bg-[#0E0E11]/95 backdrop-blur-md border-b border-[#111114]/[0.07] dark:border-white/[0.07] px-3 py-2.5 space-y-2 relative z-30 no-print"
      >
        <div className="relative">
          <form onSubmit={handleSearchSubmit} role="search" className="relative">
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={searchValue}
              onFocus={() => {
                if (mobileBlurTimerRef.current) window.clearTimeout(mobileBlurTimerRef.current);
                setMobileSearchFocused(true);
              }}
              onBlur={() => {
                mobileBlurTimerRef.current = window.setTimeout(() => setMobileSearchFocused(false), 180);
              }}
              onChange={(e) => {
                setSearchValue(e.target.value);
                setMobileSearchFocused(true);
              }}
                placeholder={`جستجو در ${storeName}...`}
                aria-label="جستجوی محصولات در موبایل"
                data-testid="mobile-navbar-search-input"
                className="w-full h-11 pr-10 pl-10 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] text-[13px] text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] border border-[#E4E6EB] dark:border-[#27272A] focus:border-[var(--accent)] dark:focus:border-[var(--accent)] focus:bg-white dark:focus:bg-[#0F131C] focus:outline-none transition-colors"
              />
            <button
              type="submit"
              aria-label="اجرای جستجو"
              className="w-9 h-9 rounded-lg flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 text-[#63666E] dark:text-[#8C919C] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors"
            >
              <Search className="w-4 h-4" strokeWidth={1.75} />
            </button>
            {searchValue.trim().length > 0 && (
              <button
                type="button"
                aria-label="پاک کردن متن جستجو"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setSearchValue('');
                  setMobileSearchFocused(true);
                  mobileSearchInputRef.current?.focus();
                }}
                className="w-8 h-8 rounded-md flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 text-[#63666E] dark:text-[#8C919C] hover:text-[#B42318] dark:hover:text-[#FDA29B] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </form>

          {mobileSearchFocused && (
            <div
              data-testid="mobile-header-search-panel"
              className="ui-pop absolute top-11 right-0 left-0 surface-card rounded-2xl shadow-lg p-3 space-y-3 z-50 max-h-[65vh] overflow-y-auto"
            >
                {trimmedQuery.length < 2 ? (
                  <div className="space-y-3">
                    {recentSearches.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                            جستجوهای اخیر
                          </span>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={clearRecentSearches}
                            className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B] hover:underline inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            پاک کردن
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {recentSearches.map((q) => (
                            <div
                              key={`mob-recent-${q}`}
                              className="inline-flex items-center rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden"
                            >
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setSearchValue(q);
                                  setMobileSearchFocused(false);
                                  navigateToCatalog({ category: 'all', searchQuery: q });
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-[#111114] dark:text-[#F8F9FA]"
                              >
                                {q}
                              </button>
                              <button
                                type="button"
                                aria-label={`حذف ${q} از تاریخچه`}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => removeRecentSearch(q)}
                                className="w-7 h-7 flex items-center justify-center text-[#63666E] dark:text-[#8C919C] hover:text-[#B42318] dark:hover:text-[#FDA29B]"
                              >
                                <X className="w-3 h-3" strokeWidth={1.5} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2]">جستجوهای پرکاربرد</p>
                      <div className="flex flex-wrap gap-1.5">
                        {POPULAR_SEARCHES.map((term) => (
                          <button
                            key={`mob-pop-${term}`}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              addRecentSearch(term);
                              setSearchValue(term);
                              setMobileSearchFocused(false);
                              navigateToCatalog({ category: 'all', searchQuery: term });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] hover:bg-[var(--accent-soft)] dark:hover:bg-[#062C22] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)]"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden bg-white dark:bg-[#111114]">
                    {(suggestions.brands.length > 0 || suggestions.categories.length > 0) && (
                      <div className="p-2.5 bg-[#F6F7F9] dark:bg-[#0E0E11] border-b border-[#E4E6EB] dark:border-[#27272A] flex flex-wrap gap-1.5">
                        {suggestions.brands.map((brand) => (
                          <a
                            key={`mob-brand-${brand.id}`}
                            href={buildHref(`/brand/${encodeURIComponent(getBrandSlug(brand))}`)}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={(e) => {
                              addRecentSearch(searchValue.trim() || brand.labelFa || brand.name);
                              if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                                e.preventDefault();
                                setMobileSearchFocused(false);
                                navigateToCatalog({ brand: brand.name });
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] inline-flex items-center gap-1"
                          >
                            <Tag className="w-3.5 h-3.5" strokeWidth={1.5} />
                            برند {brand.labelFa || brand.name}
                          </a>
                        ))}
                        {suggestions.categories.map((cat) => (
                          <a
                            key={`mob-cat-${cat.id}`}
                            href={buildHref(`/category/${encodeURIComponent(cat.slug)}`)}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={(e) => {
                              addRecentSearch(searchValue.trim() || cat.label);
                              if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                                e.preventDefault();
                                setMobileSearchFocused(false);
                                navigateToCatalog({ category: cat.slug as CategoryId });
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-medium text-[#111114] dark:text-[#F8F9FA] inline-flex items-center gap-1"
                          >
                            <Layers className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                            دسته {cat.label}
                          </a>
                        ))}
                      </div>
                    )}

                    {searchDropdownLoading && searchDropdownProducts.length === 0 ? (
                      <p className="p-3 text-xs text-[#3F3F46] dark:text-[#B4B8C2]">در حال جستجو در کاتالوگ فروشگاه...</p>
                    ) : hasSuggestionResults ? (
                      searchDropdownProducts.length > 0 && (
                        <div className="divide-y divide-[#E2E5EB] dark:divide-[#1E2638]">
                          {searchDropdownProducts.map((item) => (
                            <a
                              key={`mob-prod-${item.id}`}
                              href={buildHref(`/product/${item.slug}`)}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={(e) => {
                                addRecentSearch(searchValue.trim() || item.nameFa);
                                handleLinkClick(e, `/product/${item.slug}`, () =>
                                  setMobileSearchFocused(false)
                                );
                              }}
                              className="w-full p-2.5 flex items-center gap-2.5 hover:bg-[#F6F7F9] dark:hover:bg-[#151B28] text-right transition-colors"
                            >
                              <div className="w-10 h-10 rounded-lg bg-white border border-[#E4E6EB] overflow-hidden shrink-0">
                                <SmartImage
                                  src={item.image}
                                  fallbackSrc={resolveFallbackProductImage(item.brand, item.category)}
                                  alt={item.nameFa}
                                  loading="eager"
                                  optimizeWidth={160}
                                  sizes="40px"
                                  width={40}
                                  height={40}
                                  containerClassName="w-full h-full bg-white"
                                  className="w-full h-full object-contain p-0.5"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] truncate">
                                  {item.nameFa}
                                </p>
                                <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] mt-0.5">
                                  {item.brand} · {item.specs.storageDefault}
                                </p>
                              </div>
                              <span className="text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent)] tabular-nums-fa shrink-0">
                                {item.inStock
                                  ? formatStorePrice(item.price, storeSettings, numeralMode).formatted
                                  : 'ناموجود'}
                              </span>
                            </a>
                          ))}
                        </div>
                      )
                    ) : (
                      <p className="p-3 text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
                        پیشنهاد مستقیمی یافت نشد؛ برای جستجوی کامل روی دکمه زیر کلیک کنید.
                      </p>
                    )}

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const trimmed = searchValue.trim();
                        if (trimmed.length >= 2) addRecentSearch(trimmed);
                        setMobileSearchFocused(false);
                        navigateToCatalog({ category: 'all', searchQuery: trimmed });
                      }}
                      className="w-full py-2.5 bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent)] transition-colors"
                    >
                      مشاهده همه نتایج برای «{searchValue}»
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

        {/* Scrollable Quick Links Bar */}
        <nav aria-label="دسترسی سریع موبایل" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <a
            href={buildHref('/category/phones')}
            onClick={(e) => {
              if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                navigateToCatalog({ category: 'phones' });
              }
            }}
            className={`min-h-[44px] inline-flex items-center px-3 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              (route.page === 'catalog' || route.page === 'category') && filters.category === 'phones'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
            }`}
          >
            گوشی موبایل
          </a>
          <a
            href={buildHref('/brands')}
            onClick={(e) => handleLinkClick(e, '/brands')}
            className={`min-h-[44px] inline-flex items-center px-3 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              route.page === 'brands' || route.page === 'brand'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
            }`}
          >
            برندها
          </a>
          <a
            href={buildHref('/catalog?cat=offers')}
            onClick={(e) => {
              if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                navigateToCatalog({ category: 'offers', discountedOnly: true });
              }
            }}
            className="min-h-[44px] inline-flex items-center px-3 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 bg-[#FEF2F2] dark:bg-[#2F1517] text-[#B42318] dark:text-[#FDA29B] transition-colors"
          >
            شگفت‌انگیزها
          </a>
          <a
            href={buildHref('/installments')}
            onClick={(e) => handleLinkClick(e, '/installments')}
            className={`min-h-[44px] inline-flex items-center px-3 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              route.page === 'installments'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
            }`}
          >
            خرید اقساطی
          </a>
          <a
            href={buildHref('/compare')}
            onClick={(e) => handleLinkClick(e, '/compare')}
            className={`min-h-[44px] px-3 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors ${
              route.page === 'compare'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
            }`}
          >
            <span>مقایسه</span>
            {compareIds.length > 0 && (
              <span className="px-1 rounded bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-[10px] tabular-nums-fa">
                {formatDigits(compareIds.length, numeralMode)}
              </span>
            )}
          </a>
          <a
            href={buildHref('/tracking')}
            onClick={(e) => handleLinkClick(e, '/tracking')}
            className={`min-h-[44px] inline-flex items-center px-3 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              route.page === 'tracking'
                ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
            }`}
          >
            پیگیری سفارش
          </a>
        </nav>
      </div>
    </>
  );
};
