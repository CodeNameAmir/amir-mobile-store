import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BatteryCharging,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gamepad2,
  Headphones,
  Percent,
  Quote,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
  Tablet,
  Tag,
  Truck,
  Watch,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { DEFAULT_FILTERS, useStore } from '../context/StoreContext';
import { STORE_ASSETS } from '../data/assets';
import {
  CUSTOMER_TESTIMONIALS,
  resolveBlogCoverImage,
  resolveProductImage,
  TECH_ARTICLES,
} from '../data/catalog';
import { storeApi } from '../lib/authApi';
import type { BlogPostItem, BrandId, CategoryId, StoreBannerItem } from '../types/store';
import { resolveHomeSlidesForStorefront } from '../utils/homeSlider';
import { getBrandSlug } from '../utils/seo';
import {
  extractAvailableBrands,
  filterAndSortProducts,
  formatDigits,
  formatPersianDate,
  isExternalHttpUrl,
  sanitizeAssetUrl,
  sanitizeLinkUrl,
} from '../utils/storeLogic';

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  phones: <Smartphone className="w-5 h-5" strokeWidth={1.5} />,
  tablets: <Tablet className="w-5 h-5" strokeWidth={1.5} />,
  smartwatches: <Watch className="w-5 h-5" strokeWidth={1.5} />,
  audio: <Headphones className="w-5 h-5" strokeWidth={1.5} />,
  chargers: <BatteryCharging className="w-5 h-5" strokeWidth={1.5} />,
  cases: <Shield className="w-5 h-5" strokeWidth={1.5} />,
  gaming: <Gamepad2 className="w-5 h-5" strokeWidth={1.5} />,
};

interface HomeBannerStripProps {
  banners: StoreBannerItem[];
  placement: StoreBannerItem['placement'];
  buildHref: (to: string) => string;
  handleLinkClick: (e: React.MouseEvent<HTMLAnchorElement>, to: string) => void;
}

const HomeBannerStrip: React.FC<HomeBannerStripProps> = ({
  banners,
  placement,
  buildHref,
  handleLinkClick,
}) => {
  if (banners.length === 0) return null;
  return (
    <section
      data-testid={`home-banners-${placement}`}
      className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8"
    >
      <div className={`grid gap-3 sm:gap-4 ${banners.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        {banners.map((banner) => {
          const safeImg = sanitizeAssetUrl(banner.imageUrl);
          const safeLink = sanitizeLinkUrl(banner.linkUrl);
          const isExt = safeLink ? isExternalHttpUrl(safeLink) : false;
          return (
            <div
              key={banner.id}
              className="rounded-2xl bg-white dark:bg-[#0F131C] border border-[#E2E5EB] dark:border-[#1E2638] p-4 sm:p-5 flex items-center justify-between gap-4 overflow-hidden"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                {banner.badgeText && (
                  <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] text-[11px] font-medium">
                    {banner.badgeText}
                  </span>
                )}
                <h2 className="text-sm sm:text-base font-semibold text-[#0A0D14] dark:text-[#F4F6FB] line-clamp-1">
                  {banner.title}
                </h2>
                {banner.subtitle && (
                  <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] line-clamp-2 leading-6">
                    {banner.subtitle}
                  </p>
                )}
                {safeLink && (
                  <a
                    href={isExt ? safeLink : buildHref(safeLink)}
                    target={isExt ? '_blank' : undefined}
                    rel={isExt ? 'noopener noreferrer' : undefined}
                    onClick={isExt ? undefined : (e) => handleLinkClick(e, safeLink)}
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#4F46E5] dark:text-[#A5B4FC] hover:underline"
                  >
                    <span>{banner.ctaLabel || 'مشاهده'}</span>
                    {isExt ? (
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                    ) : (
                      <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    )}
                  </a>
                )}
              </div>
              {safeImg && (
                <div className="w-24 h-20 sm:w-32 sm:h-24 rounded-xl overflow-hidden bg-[#F4F5F7] dark:bg-[#0D111A] border border-[#E2E5EB] dark:border-[#1E2638] shrink-0">
                  <SmartImage
                    src={safeImg}
                    fallbackSrc={STORE_ASSETS.promoShowcase}
                    alt={banner.title}
                    optimizeWidth={320}
                    sizes="128px"
                    width={128}
                    height={96}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const HomePage: React.FC = () => {
  const {
    products,
    productsLoading,
    categories,
    brands,
    homeSlides,
    storeSettings,
    buildHref,
    handleLinkClick,
    navigateToCatalog,
    numeralMode,
  } = useStore();
  const [popularBrand, setPopularBrand] = useState<'ALL' | BrandId>('ALL');
  const [activeSlide, setActiveSlide] = useState(0);
  const [hasInteractedWithSlider, setHasInteractedWithSlider] = useState(false);
  const [sliderPaused, setSliderPaused] = useState(false);
  const [mountedSlideIds, setMountedSlideIds] = useState<string[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPostItem[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const hp = storeSettings.homepage;
  const heroAutoplayMs = Math.max(2, Number(hp?.heroAutoplaySeconds ?? 6)) * 1000;
  const holidayBannerMessage = storeSettings.messages?.holidayBannerMessage?.trim() || '';

  const { topBarBanners, homeMiddleBanners, homeBottomBanners } = useMemo(() => {
    const active = (storeSettings.banners || [])
      .filter((b) => b.isActive !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    return {
      topBarBanners: active.filter((b) => b.placement === 'top_bar'),
      homeMiddleBanners: active.filter((b) => b.placement === 'home_middle'),
      homeBottomBanners: active.filter((b) => b.placement === 'home_bottom'),
    };
  }, [storeSettings.banners]);

  useEffect(() => {
    let active = true;
    storeApi
      .getBlogPosts({ limit: 3, page: 1 })
      .then((res) => {
        if (!active || !Array.isArray(res.posts)) return;
        setBlogPosts(res.posts);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const promoSlides = useMemo(
    () =>
      resolveHomeSlidesForStorefront(homeSlides, products, (linked, slide) =>
        resolveProductImage(
          linked?.image,
          linked?.id || slide?.productId || '',
          linked?.brand,
          linked?.category
        )
      ),
    [homeSlides, products]
  );

  useEffect(() => {
    if (promoSlides.length > 0 && activeSlide >= promoSlides.length) {
      setActiveSlide(0);
    }
  }, [activeSlide, promoSlides.length]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || sliderPaused || promoSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setHasInteractedWithSlider(true);
      setActiveSlide((prev) => (prev + 1) % promoSlides.length);
    }, heroAutoplayMs);
    return () => window.clearInterval(timer);
  }, [promoSlides.length, sliderPaused, heroAutoplayMs]);

  const safeSlideIndex = promoSlides.length > 0 ? activeSlide % promoSlides.length : 0;
  const currentSlide = promoSlides[safeSlideIndex] || null;

  useEffect(() => {
    if (!currentSlide?.id) return;
    setMountedSlideIds((prev) => (prev.includes(currentSlide.id) ? prev : [...prev, currentSlide.id]));
  }, [currentSlide?.id]);

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.isActive !== false && !c.parentId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const phoneBrands = useMemo(() => {
    const phones = products.filter((p) => p.category === 'phones' && p.inStock);
    return extractAvailableBrands(phones, brands).slice(0, 6);
  }, [brands, products]);

  const amazingDeals = useMemo(
    () => products.filter((p) => (p.isFeaturedDeal || (p.discountPercent ?? 0) > 0) && p.inStock).slice(0, 4),
    [products]
  );

  const newestProducts = useMemo(
    () =>
      filterAndSortProducts(
        products,
        {
          ...DEFAULT_FILTERS,
          inStockOnly: true,
          sortBy: 'newest',
        },
        categories
      ).slice(0, 4),
    [categories, products]
  );

  const popularPhones = useMemo(() => {
    const phones = [...products.filter((p) => p.category === 'phones' && p.inStock)].sort(
      (a, b) => (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0) || a.salesRank - b.salesRank
    );
    if (popularBrand === 'ALL') return phones.slice(0, 4);
    return phones.filter((p) => p.brand === popularBrand).slice(0, 4);
  }, [products, popularBrand]);

  const popularBrandsList = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const p of products) {
      const key = p.brand.toLowerCase();
      countMap.set(key, (countMap.get(key) || 0) + 1);
    }
    return brands
      .filter((b) => b.isActive !== false)
      .map((b) => ({
        ...b,
        productCount: countMap.get(b.name.toLowerCase()) || 0,
      }))
      .sort((a, b) => {
        if ((b.isFeatured ? 1 : 0) !== (a.isFeatured ? 1 : 0)) {
          return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
        }
        if ((b.productCount > 0 ? 1 : 0) !== (a.productCount > 0 ? 1 : 0)) {
          return (b.productCount > 0 ? 1 : 0) - (a.productCount > 0 ? 1 : 0);
        }
        return b.productCount - a.productCount || a.name.localeCompare(b.name);
      })
      .slice(0, 8);
  }, [brands, products]);

  const handleSliderTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    setSliderPaused(true);
  };

  const handleSliderTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setSliderPaused(false);
    if (!start || promoSlides.length <= 1 || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy)) return;
    setHasInteractedWithSlider(true);
    if (dx > 0) {
      setActiveSlide((prev) => (prev + 1) % promoSlides.length);
    } else {
      setActiveSlide((prev) => (prev - 1 + promoSlides.length) % promoSlides.length);
    }
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (promoSlides.length <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setHasInteractedWithSlider(true);
      setActiveSlide((prev) => (prev + 1) % promoSlides.length);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setHasInteractedWithSlider(true);
      setActiveSlide((prev) => (prev - 1 + promoSlides.length) % promoSlides.length);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-8 md:space-y-10 pb-4">
      {holidayBannerMessage && (
        <div
          data-testid="home-holiday-notice"
          className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 pt-2.5"
        >
          <div className="rounded-xl bg-[#FFF7ED] dark:bg-[#2C1810] border border-[#F5D6BE] dark:border-[#6B3A14] px-4 py-2 text-xs font-medium text-[#EA580C] dark:text-[#FBBF24] flex items-center gap-2">
            <CalendarX2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{holidayBannerMessage}</span>
          </div>
        </div>
      )}

      {topBarBanners.length > 0 && (
        <div className="pt-2 sm:pt-3">
          <HomeBannerStrip
            banners={topBarBanners}
            placement="top_bar"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
          />
        </div>
      )}

      {/* Bento Flagship Hero Section (Integrated H1 + Guaranteed Dark Mesh Stage + Side Bento Cards) */}
      {hp?.showHeroSlider !== false && currentSlide && (
        <section
          aria-roledescription="carousel"
          aria-label="پیشنهادهای ویژه فروشگاه"
          className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 pt-3 sm:pt-5"
          onMouseEnter={() => setSliderPaused(true)}
          onMouseLeave={() => setSliderPaused(false)}
          onFocusCapture={() => setSliderPaused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setSliderPaused(false);
            }
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 lg:gap-5 items-stretch">
            {/* Main Obsidian-Indigo Mesh Showcase Card */}
            <div
              data-testid="home-promo-slider"
              tabIndex={0}
              onKeyDown={handleSliderKeyDown}
              onTouchStart={handleSliderTouchStart}
              onTouchEnd={handleSliderTouchEnd}
              className="lg:col-span-8 xl:col-span-9 relative rounded-[28px] overflow-hidden bg-[#090C14] hero-stage border border-white/10 shadow-[0_24px_64px_-24px_rgba(9,12,20,0.65)] dark:shadow-[0_28px_72px_-20px_rgba(0,0,0,0.9)] text-white flex flex-col justify-between focus:outline-none"
            >
              {/* Separate grid texture overlay so it NEVER overrides .hero-stage gradient */}
              <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
              {/* Ambient luminous orbs */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#6366F1]/25 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 right-10 w-64 h-64 rounded-full bg-[#EC4899]/15 blur-3xl"
              />

              <div className="relative z-10 flex flex-row items-center justify-between gap-4 sm:gap-7 lg:gap-10 px-5 py-6 sm:px-9 sm:py-9 lg:px-12 lg:py-10 flex-1">
                <div className="flex-1 min-w-0">
                  <p className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-[#A5B4FC] mb-2 sm:mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" aria-hidden="true" />
                    <span className="truncate">فروشگاه موبایل امیر — خرید گوشی موبایل، تبلت و لوازم جانبی اصل</span>
                  </p>

                  <div
                    key={currentSlide.id}
                    className={`${hasInteractedWithSlider ? 'ui-enter ' : ''}space-y-3 sm:space-y-4`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {currentSlide.badge && (
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] sm:text-xs font-medium text-[#E2E8F0] truncate max-w-full">
                          {currentSlide.badge}
                        </span>
                      )}
                      {currentSlide.discountBadge && (
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EA580C] text-white text-[11px] font-bold shadow-sm tabular-nums-fa">
                          {formatDigits(currentSlide.discountBadge, numeralMode)}
                        </span>
                      )}
                    </div>

                    <h1 className="text-[19px] sm:text-3xl lg:text-[36px] font-extrabold leading-[1.32] line-clamp-2 max-w-2xl text-white text-balance">
                      {currentSlide.title}
                    </h1>

                    {currentSlide.subtitle && (
                      <p className="hidden sm:block text-xs lg:text-[15px] text-[#CBD5E1] max-w-xl leading-6 lg:leading-7 line-clamp-2">
                        {currentSlide.subtitle}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1.5">
                      <a
                        href={buildHref(currentSlide.ctaHref)}
                        onClick={(e) => handleLinkClick(e, currentSlide.ctaHref)}
                        data-testid="promo-slider-cta"
                        className="btn-tap inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[48px] px-5 sm:px-7 py-2 rounded-full bg-white hover:bg-[#EEF2FF] text-[#090C14] text-xs sm:text-sm font-extrabold shadow-[0_10px_28px_-8px_rgba(255,255,255,0.45)] transition-all whitespace-nowrap shrink-0"
                      >
                        <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2} />
                        <span>{currentSlide.ctaLabel}</span>
                      </a>

                      {currentSlide.secondaryLabel && currentSlide.secondaryHref && (
                        <a
                          href={buildHref(currentSlide.secondaryHref)}
                          onClick={(e) => handleLinkClick(e, currentSlide.secondaryHref)}
                          className="hidden sm:inline-flex items-center gap-1.5 min-h-[48px] px-5 py-2 rounded-full border border-white/20 bg-white/10 hover:bg-white/15 backdrop-blur-md text-xs sm:text-sm font-semibold text-white transition-all whitespace-nowrap shrink-0"
                        >
                          <span>{currentSlide.secondaryLabel}</span>
                          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Floating Glass Product Pedestal */}
                <div className="w-[116px] sm:w-[196px] lg:w-[244px] shrink-0 flex flex-col items-end">
                  <div className="relative w-full rounded-[22px] overflow-hidden bg-white/[0.08] backdrop-blur-xl border border-white/20 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.75)]">
                    <a
                      href={buildHref(currentSlide.ctaHref)}
                      onClick={(e) => handleLinkClick(e, currentSlide.ctaHref)}
                      aria-label={`مشاهده تصویر و مشخصات ${currentSlide.captionTitle}`}
                      className="relative block aspect-square w-full overflow-hidden bg-white"
                    >
                      {promoSlides.map((slide, idx) => {
                        const isActive = idx === safeSlideIndex;
                        const isMounted = isActive || mountedSlideIds.includes(slide.id);
                        if (!isMounted) return null;
                        return (
                          <div
                            key={slide.id}
                            aria-hidden={!isActive}
                            className={`absolute inset-0 transition-opacity duration-300 ${
                              isActive ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
                            }`}
                          >
                            <SmartImage
                              src={slide.image}
                              fallbackSrc={STORE_ASSETS.heroIphone}
                              alt={slide.title}
                              loading={idx === 0 ? 'eager' : 'lazy'}
                              fetchPriority={idx === 0 ? 'high' : 'auto'}
                              optimizeWidth={420}
                              sizes="(max-width: 640px) 116px, (max-width: 1024px) 196px, 244px"
                              width={320}
                              height={320}
                              containerClassName="w-full h-full bg-white"
                              className="w-full h-full object-contain p-2"
                            />
                          </div>
                        );
                      })}
                    </a>
                    <div className="hidden lg:block px-3.5 py-2.5 bg-[#0A0E17]/95 backdrop-blur-md border-t border-white/10 space-y-0.5">
                      <p dir="auto" className="text-xs font-bold text-white truncate">
                        {currentSlide.captionTitle}
                      </p>
                      {currentSlide.captionSub && (
                        <p className="text-[11px] text-[#A5B4FC] font-medium tabular-nums-fa truncate">
                          {formatDigits(currentSlide.captionSub, numeralMode)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Sleek Navigation Bar */}
              {promoSlides.length > 1 && (
                <div className="relative z-10 px-5 py-2 sm:px-9 lg:px-12 border-t border-white/10 bg-black/30 backdrop-blur-md flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button
                      type="button"
                      data-testid="promo-slider-prev"
                      onClick={() => {
                        setHasInteractedWithSlider(true);
                        setActiveSlide((prev) => (prev - 1 + promoSlides.length) % promoSlides.length);
                      }}
                      aria-label="اسلاید قبلی"
                      className="btn-tap min-w-[44px] min-h-[44px] rounded-full text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      data-testid="promo-slider-next"
                      onClick={() => {
                        setHasInteractedWithSlider(true);
                        setActiveSlide((prev) => (prev + 1) % promoSlides.length);
                      }}
                      aria-label="اسلاید بعدی"
                      className="btn-tap min-w-[44px] min-h-[44px] rounded-full text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <span
                      dir="ltr"
                      data-testid="promo-slider-counter"
                      aria-live="polite"
                      className="text-[11px] sm:text-xs font-semibold text-[#CBD5E1] mr-1 tabular-nums-fa inline-block"
                    >
                      {formatDigits(safeSlideIndex + 1, numeralMode)} / {formatDigits(promoSlides.length, numeralMode)}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-1" role="tablist" aria-label="انتخاب اسلاید بنر">
                    {promoSlides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === safeSlideIndex}
                        onClick={() => {
                          setHasInteractedWithSlider(true);
                          setActiveSlide(idx);
                        }}
                        aria-label={`نمایش بنر ${formatDigits(idx + 1, numeralMode)}`}
                        className="group min-h-[44px] min-w-[44px] px-1 inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                      >
                        <span
                          className={`w-6 h-1.5 rounded-full origin-center transition-[transform,opacity,background-color] duration-200 ${
                            idx === safeSlideIndex
                              ? 'scale-x-100 opacity-100 bg-[#818CF8]'
                              : 'scale-x-[0.3] opacity-40 bg-white group-hover:opacity-75'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!sliderPaused && promoSlides.length > 1 && (
                <div
                  key={`slide-progress-${safeSlideIndex}`}
                  aria-hidden="true"
                  className="slide-progress absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-l from-[#818CF8] via-[#A855F7] to-[#38BDF8] z-20"
                />
              )}
            </div>

            {/* Right-to-Left Side Bento Highlight Stack */}
            <div className="lg:col-span-4 xl:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-3.5 sm:gap-4 lg:gap-5">
              {/* Vibrant Coral Flash Deals Tile */}
              <a
                href={buildHref('/catalog?cat=offers')}
                onClick={(e) => {
                  if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                    e.preventDefault();
                    navigateToCatalog({ category: 'offers', discountedOnly: true });
                  }
                }}
                className="group bento-coral relative rounded-[26px] p-4 sm:p-5 lg:p-6 text-white overflow-hidden flex flex-col justify-between gap-4 shadow-[0_18px_36px_-14px_rgba(234,88,12,0.5)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="space-y-1.5 sm:space-y-2 relative z-10">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[10px] sm:text-[11px] font-bold">
                    <Zap className="w-3 h-3" strokeWidth={2} />
                    <span>تخفیف‌های امروز</span>
                  </span>
                  <h2 className="text-sm sm:text-lg lg:text-xl font-extrabold leading-snug">
                    پیشنهادات طلایی و شگفت‌انگیز
                  </h2>
                  <p className="hidden sm:block text-xs text-white/85 leading-5">
                    پرچمداران و لوازم جانبی با قیمت محدود و ارسال فوری
                  </p>
                </div>
                <span className="relative z-10 inline-flex items-center justify-between w-full px-3.5 py-2 rounded-full bg-white text-[#C2410C] text-[11px] sm:text-xs font-extrabold group-hover:bg-[#FFF7ED] transition-colors">
                  <span>مشاهده تخفیف‌ها</span>
                  <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" strokeWidth={2.2} />
                </span>
              </a>

              {/* Vibrant Electric Indigo Installments Tile */}
              <a
                href={buildHref('/installments')}
                onClick={(e) => handleLinkClick(e, '/installments')}
                className="group bento-indigo relative rounded-[26px] p-4 sm:p-5 lg:p-6 text-white overflow-hidden flex flex-col justify-between gap-4 shadow-[0_18px_36px_-14px_rgba(79,70,229,0.55)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="space-y-1.5 sm:space-y-2 relative z-10">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[10px] sm:text-[11px] font-bold">
                    <ShieldCheck className="w-3 h-3" strokeWidth={2} />
                    <span>اقساط آسان</span>
                  </span>
                  <h2 className="text-sm sm:text-lg lg:text-xl font-extrabold leading-snug">
                    خرید اقساطی و تعویض گوشی
                  </h2>
                  <p className="hidden sm:block text-xs text-indigo-100 leading-5">
                    محاسبه آنلاین اقساط {formatDigits('۶', numeralMode)} تا {formatDigits('۱۸', numeralMode)} ماهه با پیش‌پرداخت منعطف
                  </p>
                </div>
                <span className="relative z-10 inline-flex items-center justify-between w-full px-3.5 py-2 rounded-full bg-white text-[#3730A3] text-[11px] sm:text-xs font-extrabold group-hover:bg-[#EEF2FF] transition-colors">
                  <span>محاسبه‌گر اقساط</span>
                  <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" strokeWidth={2.2} />
                </span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Trust Proof Strip Directly Under Hero (Review Strip, Warranty Badge, Delivery Promise) */}
      <section
        data-testid="hero-trust-strip"
        aria-label="امتیاز خریداران، ضمانت‌نامه رسمی و شرایط ارسال"
        className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3.5">
          {/* Review Strip */}
          <div className="bento-card px-4 py-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF7ED] dark:bg-[#2C1810] text-[#EA580C] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 fill-current" strokeWidth={1.7} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-extrabold text-[#0A0D14] dark:text-[#F4F6FB] tabular-nums-fa">
                  امتیاز {formatDigits('۴.۹', numeralMode)} از {formatDigits('۵', numeralMode)} ({formatDigits('۱,۲۴۰', numeralMode)}+ نظر)
                </p>
                <a
                  href="#customer-reviews"
                  className="min-h-[44px] -my-3 px-2 inline-flex items-center text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] hover:underline whitespace-nowrap shrink-0"
                >
                  دیدگاه‌ها
                </a>
              </div>
              <p className="text-[11px] sm:text-xs text-[#3E4756] dark:text-[#A8B2C5] line-clamp-1">
                «تحویل {formatDigits('۲', numeralMode)} ساعته در تهران با پلمپ اصلی شرکتی»
              </p>
            </div>
          </div>

          {/* Warranty Badge */}
          <div className="bento-card px-4 py-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#ECFDF3] dark:bg-[#092B1E] text-[#067647] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs sm:text-sm font-extrabold text-[#0A0D14] dark:text-[#F4F6FB] tabular-nums-fa">
                گارانتی {formatDigits('۱۸', numeralMode)} ماهه و رجیستری همتا
              </p>
              <p className="text-[11px] sm:text-xs text-[#3E4756] dark:text-[#A8B2C5] line-clamp-1 tabular-nums-fa">
                درج شناسه IMEI در فاکتور رسمی + {formatDigits('۷', numeralMode)} روز مهلت بازگشت
              </p>
            </div>
          </div>

          {/* Delivery Promise */}
          <div className="bento-card px-4 py-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs sm:text-sm font-extrabold text-[#0A0D14] dark:text-[#F4F6FB] tabular-nums-fa">
                ارسال اکسپرس {formatDigits('۳', numeralMode)} ساعته در تهران
              </p>
              <p className="text-[11px] sm:text-xs text-[#3E4756] dark:text-[#A8B2C5] line-clamp-1 tabular-nums-fa">
                تحویل بیمه‌شده {formatDigits('۱', numeralMode)} تا {formatDigits('۲', numeralMode)} روز کاری به سراسر کشور
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile Compact Offers Shortcut */}
      {hp?.showCategoryStrip !== false && (
      <section aria-label="پیشنهادهای شگفت‌انگیز موبایل" className="md:hidden px-3">
        <a
          href={buildHref('/catalog?cat=offers')}
          onClick={(e) => {
            if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
              e.preventDefault();
              navigateToCatalog({ category: 'offers', discountedOnly: true });
            }
          }}
          className="rounded-xl bg-[#FEF2F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#B42318] dark:text-[#FDA29B]"
        >
          <span className="inline-flex items-center gap-2">
            <Percent className="w-4 h-4 shrink-0" strokeWidth={1.8} />
            <span>مشاهده کالاهای شگفت‌انگیز و تخفیف‌های روز</span>
          </span>
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.6} />
        </a>
      </section>
      )}

      {/* Amazing Deals Shelf */}
      {hp?.showFeaturedDeals !== false && (
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div
          data-testid="home-amazing-deals-shelf"
          className="bento-obsidian relative overflow-hidden border border-white/10 rounded-[28px] p-5 sm:p-7 md:p-9 space-y-5 md:space-y-7 shadow-[0_24px_60px_-24px_rgba(9,12,20,0.65)]"
        >
          <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-2xl bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white shadow-[0_8px_20px_-6px_rgba(234,88,12,0.7)] flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5" strokeWidth={1.85} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl md:text-2xl font-extrabold text-white leading-snug">
                  {hp?.featuredDealsTitle || 'پیشنهاد شگفت‌انگیز'}
                </h2>
                <p className="hidden md:block text-xs sm:text-sm text-[#A8B2C5] mt-0.5">
                  {hp?.featuredDealsSubtitle || 'تخفیف‌های محدود روی گوشی‌های پرچمدار و تجهیزات جانبی اورجینال'}
                </p>
              </div>
            </div>

            <a
              href={buildHref('/catalog?cat=offers')}
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault();
                  navigateToCatalog({ category: 'offers', discountedOnly: true });
                }
              }}
              aria-label="مشاهده همه تخفیف‌های شگفت‌انگیز"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs md:text-sm font-semibold transition-all shrink-0 whitespace-nowrap"
            >
              <span>مشاهده همه تخفیف‌ها</span>
              <ArrowLeft className="w-3.5 h-3.5 md:w-4 md:h-4" strokeWidth={1.75} />
            </a>
          </div>

          <div
            data-testid={productsLoading ? 'home-deals-skeleton' : undefined}
            aria-busy={productsLoading || undefined}
            className="relative z-10 flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0"
          >
            {productsLoading
              ? Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="w-[164px] shrink-0 snap-start md:w-auto">
                    <ProductCardSkeleton compact />
                  </div>
                ))
              : amazingDeals.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    compact
                    className="w-[164px] sm:w-[205px] shrink-0 snap-start md:w-auto"
                  />
                ))}
          </div>
        </div>
      </section>
      )}

      {/* Dedicated Special Discounts Strip (Compact on Mobile) */}
      {hp?.showSpecialDiscountBanner !== false && (
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div
          data-testid="special-discounts-banner"
          className="bento-card p-5 sm:p-7 md:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 border-[#EA580C]/20 dark:border-[#F59E0B]/20"
        >
          <div className="space-y-2 max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF7ED] dark:bg-[#2C1810] border border-[#FDBA74]/50 dark:border-[#6B3A14] text-[#EA580C] dark:text-[#FBBF24] text-[11px] md:text-xs font-bold">
              <Tag className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span>{hp?.specialDiscountBannerBadge || 'تخفیف‌های فصلی فروشگاه امیر'}</span>
            </div>
            <h2 className="text-base sm:text-xl md:text-2xl font-extrabold text-[#0A0D14] dark:text-[#F4F6FB] leading-snug">
              {hp?.specialDiscountBannerTitle ||
                `تا ${formatDigits('۱۵', numeralMode)}٪ تخفیف نقدی روی پرچمداران و تجهیزات جانبی منتخب`}
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] leading-6">
              {hp?.specialDiscountBannerBody ||
                'تمامی محصولات دارای برچسب پیشنهاد شگفت‌انگیز با ارسال رایگان بالای سقف سفارش، گارانتی ۱۸ ماهه و تضمین اصالت عرضه می‌شوند.'}
            </p>
          </div>
          <div className="flex items-center shrink-0">
            <a
              href={buildHref('/catalog?cat=offers')}
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault();
                  navigateToCatalog({ category: 'offers', discountedOnly: true });
                }
              }}
              className="btn-primary min-h-[44px] px-5 rounded-full text-xs md:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span className="sm:hidden">لیست تخفیف‌ها</span>
              <span className="hidden sm:inline">مشاهده لیست تخفیف‌های ویژه</span>
              <ArrowLeft className="w-4 h-4" strokeWidth={1.85} />
            </a>
          </div>
        </div>
      </section>
      )}

      <HomeBannerStrip
        banners={homeMiddleBanners}
        placement="home_middle"
        buildHref={buildHref}
        handleLinkClick={handleLinkClick}
      />

      {/* Dynamic Category Grid (Visible on Mobile & Desktop for SEO Structure + Navigation) */}
      {hp?.showCategoryStrip !== false && (
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-4 sm:space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
              دسته‌بندی‌های تخصصی فروشگاه
            </h2>
            <p className="text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] mt-1">
              دسترسی سریع به اکوسیستم کامل موبایل و گجت‌های هوشمند
            </p>
          </div>
          <a
            href={buildHref('/catalog')}
            onClick={(e) => handleLinkClick(e, '/catalog')}
            className="min-h-[44px] px-1 text-xs sm:text-sm font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <span>همه محصولات</span>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 sm:gap-4">
          {activeCategories.map((cat) => (
            <a
              key={cat.id}
              href={buildHref(`/category/${encodeURIComponent(cat.slug)}`)}
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault();
                  navigateToCatalog({ category: cat.slug as CategoryId });
                }
              }}
              className="group card-lift bento-card hover:border-[#4F46E5]/40 dark:hover:border-[#818CF8]/45 p-4 sm:p-5 text-center flex flex-col items-center gap-2.5 sm:gap-3"
            >
              {cat.image ? (
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-[#F3F5F8] dark:bg-[#0D111A] overflow-hidden border border-[#E2E5EB] dark:border-[#1E2638] shrink-0">
                  <SmartImage
                    src={cat.image}
                    fallbackSrc={STORE_ASSETS.heroIphone}
                    alt={cat.label}
                    optimizeWidth={160}
                    sizes="56px"
                    width={56}
                    height={56}
                    className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                  />
                </div>
              ) : (
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-[#F3F5F8] dark:bg-[#0D111A] group-hover:bg-[#E2E5EB] dark:group-hover:bg-[#1E2638] text-[#3E4756] dark:text-[#A8B2C5] group-hover:text-[#0A0D14] dark:group-hover:text-[#F4F6FB] flex items-center justify-center transition-colors">
                  {CATEGORY_ICONS[cat.slug] ?? <Smartphone className="w-5 h-5" strokeWidth={1.5} />}
                </div>
              )}
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB] group-hover:text-[#4F46E5] dark:group-hover:text-[#A5B4FC] transition-colors">
                  {cat.label}
                </h3>
                <p className="text-[11px] text-[#5C6678] dark:text-[#828FA6] mt-0.5 line-clamp-1">{cat.subtitle}</p>
              </div>
            </a>
          ))}
        </div>
      </section>
      )}

      {/* Popular Brands Strip (Horizontal Scroll on Mobile) */}
      {hp?.showBrandsSection !== false && popularBrandsList.length > 0 && (
        <section
          data-testid="home-popular-brands"
          className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                {hp?.brandsTitle || 'برندهای محبوب'}
              </h2>
              <p className="hidden sm:block text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] mt-1">
                مرور سریع گوشی‌ها و لوازم جانبی بر اساس برندهای معتبر جهانی با گارانتی رسمی
              </p>
            </div>
            <a
              href={buildHref('/brands')}
              onClick={(e) => handleLinkClick(e, '/brands')}
              className="min-h-[44px] px-1 text-xs sm:text-sm font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>مشاهده همه برندها</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </a>
          </div>

          <div className="relative flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-4 lg:grid-cols-8 md:gap-3 md:overflow-visible md:pb-0">
            {popularBrandsList.map((brand) => {
              const brandSlug = getBrandSlug(brand);
              const brandUrl = `/brand/${encodeURIComponent(brandSlug)}`;
              return (
              <a
                key={brand.id}
                href={buildHref(brandUrl)}
                data-testid={`popular-brand-card-${brand.name.toLowerCase()}`}
                onClick={(e) => handleLinkClick(e, brandUrl)}
                className="group card-lift w-[118px] shrink-0 snap-start md:w-auto bento-card hover:border-[#4F46E5]/45 dark:hover:border-[#818CF8]/50 p-3.5 sm:p-4 flex flex-col items-center justify-center text-center gap-2.5"
              >
                <BrandLogo
                  brandName={brand.name}
                  labelFa={brand.labelFa}
                  logoUrl={brand.logoUrl}
                />
                <div className="min-w-0 w-full space-y-0.5">
                  <p className="text-xs sm:text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB] group-hover:text-[#4F46E5] dark:group-hover:text-[#A5B4FC] truncate transition-colors">
                    {brand.labelFa || brand.name}
                  </p>
                  <p className="text-[10px] sm:text-[11px] font-mono text-[#5C6678] dark:text-[#828FA6] truncate">{brand.name}</p>
                  <p className="text-[10px] sm:text-[11px] text-[#3E4756] dark:text-[#A8B2C5] tabular-nums-fa">
                    {brand.productCount > 0
                      ? `${formatDigits(brand.productCount, numeralMode)} کالا`
                      : 'کاتالوگ رسمی'}
                  </p>
                </div>
              </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Newest Arrivals Shelf (Horizontal Scroll on Mobile) */}
      {(productsLoading || newestProducts.length > 0) && (
        <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                جدیدترین محصولات
              </h2>
              <p className="hidden sm:block text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] mt-1">
                تازه‌ترین کالاهای اضافه‌شده و موجود در انبار با گارانتی رسمی
              </p>
            </div>
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="min-h-[44px] px-1 text-xs sm:text-sm font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>مشاهده همه محصولات</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </a>
          </div>

          <div
            aria-busy={productsLoading || undefined}
            className="relative flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0"
          >
            {productsLoading
              ? Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="w-[168px] shrink-0 snap-start md:w-auto">
                    <ProductCardSkeleton compact />
                  </div>
                ))
              : newestProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    compact
                    className="w-[168px] sm:w-[210px] shrink-0 snap-start md:w-auto"
                  />
                ))}
          </div>
        </section>
      )}

      {/* Popular Smartphones with dynamic Brand Filter */}
      {hp?.showPopularProducts !== false && (
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
              {hp?.popularProductsTitle || 'پرطرفدارترین گوشی‌های هوشمند'}
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] mt-1">
              پرفروش‌ترین مدل‌های اپل، سامسونگ، شیائومی و هواوی با رجیستری قطعی
            </p>
          </div>

          <div className="relative flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="فیلتر برند گوشی‌ها">
            <button
              type="button"
              aria-pressed={popularBrand === 'ALL'}
              onClick={() => setPopularBrand('ALL')}
              className={`relative px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap shrink-0 min-h-[44px] sm:min-h-[40px] ${
                popularBrand === 'ALL'
                  ? 'text-white dark:text-[#0A0D14]'
                  : 'bg-white dark:bg-[#0F131C] border border-[#E2E5EB] dark:border-[#1E2638] text-[#3E4756] dark:text-[#A8B2C5] hover:border-[#4F46E5]/40 dark:hover:border-[#818CF8]/40 hover:text-[#0A0D14] dark:hover:text-[#F4F6FB]'
              }`}
            >
              {popularBrand === 'ALL' && (
                <span className="absolute inset-0 rounded-full bg-[#0A0D14] dark:bg-white shadow-xs" />
              )}
              <span className="relative z-10">همه برندها</span>
            </button>
            {phoneBrands.map((bName) => {
              const bObj = brands.find((b) => b.name.toLowerCase() === bName.toLowerCase());
              const active = popularBrand === bName;
              return (
                <button
                  key={bName}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPopularBrand(bName)}
                  className={`relative px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap shrink-0 min-h-[44px] sm:min-h-[40px] ${
                    active
                      ? 'text-white dark:text-[#0A0D14]'
                      : 'bg-white dark:bg-[#0F131C] border border-[#E2E5EB] dark:border-[#1E2638] text-[#3E4756] dark:text-[#A8B2C5] hover:border-[#4F46E5]/40 dark:hover:border-[#818CF8]/40 hover:text-[#0A0D14] dark:hover:text-[#F4F6FB]'
                  }`}
                >
                  {active && (
                    <span className="absolute inset-0 rounded-full bg-[#0A0D14] dark:bg-white shadow-xs" />
                  )}
                  <span className="relative z-10">
                    {bObj?.labelFa ? `${bObj.labelFa} (${bName})` : bName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          aria-busy={productsLoading || undefined}
          className="relative flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0"
        >
          {productsLoading
            ? Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="w-[168px] shrink-0 snap-start md:w-auto">
                  <ProductCardSkeleton compact />
                </div>
              ))
            : popularPhones.map((phone) => (
                <ProductCard
                  key={phone.id}
                  product={phone}
                  compact
                  className="w-[168px] sm:w-[210px] shrink-0 snap-start md:w-auto"
                />
              ))}
        </div>
      </section>
      )}

      {/* Anker GaN Accessories Promo Banner */}
      {hp?.showAnkerBanner !== false && (
      <section className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div className="bento-obsidian relative rounded-[28px] border border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-[0_24px_56px_-22px_rgba(9,12,20,0.65)] text-white">
          <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
          <div className="relative z-10 lg:col-span-6 p-6 sm:p-9 lg:p-12 space-y-3 sm:space-y-4 flex flex-col justify-center">
            <div className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#4F46E5]/25 border border-[#818CF8]/30 text-[#C7D2FE] text-[11px] sm:text-xs font-bold">
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#A5B4FC]" strokeWidth={1.85} />
              <span>اکوسیستم انرژی و فست شارژ انکر (Anker GaNPrime)</span>
            </div>
            <h2 className="text-lg sm:text-2xl md:text-3xl font-extrabold text-white leading-snug text-balance">
              حفاظت از سلامت باتری گوشی پرچمدار با شارژرهای استاندارد
            </h2>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-6 sm:leading-7 max-w-xl">
              مجموعه کامل آداپتورهای ۶۵ وات GaN و پاوربانک‌های ۱۴۰ واتی انکر با گارانتی ۱۸ ماهه تعویض و تاییدیه MFi اپل آماده ارسال است.
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
              <a
                href={buildHref('/product/anker-prime-powerbank-24000')}
                onClick={(e) => handleLinkClick(e, '/product/anker-prime-powerbank-24000')}
                className="btn-tap min-h-[44px] px-5 rounded-full bg-white hover:bg-[#EEF2FF] text-[#0A0D14] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all shadow-lg"
              >
                <span>مشاهده پاوربانک {formatDigits('۲۴۰۰۰', numeralMode)} انکر</span>
                <ArrowLeft className="w-4 h-4" strokeWidth={1.85} />
              </a>
              <a
                href={buildHref('/category/chargers')}
                onClick={(e) => handleLinkClick(e, '/category/chargers')}
                className="min-h-[44px] px-4 rounded-full border border-white/20 bg-white/10 hover:bg-white/15 text-xs sm:text-sm font-semibold text-white inline-flex items-center transition-all"
              >
                همه شارژرها و پاوربانک‌ها
              </a>
            </div>
          </div>

          <div className="relative z-10 lg:col-span-6 h-52 sm:h-72 lg:h-auto lg:min-h-[300px] bg-black/20 border-t lg:border-t-0 lg:border-r border-white/10">
            <SmartImage
              src={STORE_ASSETS.ankerCharger}
              fallbackSrc={STORE_ASSETS.ankerCharger}
              alt="شارژر و پاوربانک انکر سری GaN"
              optimizeWidth={640}
              sizes="(max-width: 1024px) 92vw, 640px"
              width={640}
              height={360}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>
      )}

      {/* Installments, Trade-In & Comparison Services Banner */}
      {hp?.showInstallmentsBanner !== false && (
      <section className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div className="bento-indigo relative overflow-hidden rounded-[28px] border border-white/15 text-white p-6 sm:p-9 md:p-11 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-8 shadow-[0_24px_56px_-20px_rgba(79,70,229,0.5)]">
          <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
          <div className="relative z-10 space-y-2 max-w-2xl">
            <p className="text-[11px] sm:text-xs font-bold text-indigo-200">
              ابزارهای برنامه‌ریزی خرید در فروشگاه موبایل امیر
            </p>
            <h2 className="text-base sm:text-xl md:text-2xl font-extrabold text-white text-balance">
              خرید اقساطی منعطف، معاوضه گوشی کارکرده و مقایسه فنی دقیق
            </h2>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-6 sm:leading-7">
              پیش از انتخاب نهایی، مشخصات فنی تا ۳ محصول را کنار هم مقایسه کنید یا قسط ماهانه و مبلغ کسرشده از طرح تعویض گوشی قبلی خود را آنلاین محاسبه نمایید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
            <a
              href={buildHref('/installments')}
              onClick={(e) => handleLinkClick(e, '/installments')}
              className="btn-tap min-h-[44px] px-5 rounded-xl bg-white hover:bg-[#EEF2F7] text-[#0A0D14] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-lg transition-all"
            >
              <span>محاسبه‌گر اقساط و تعویض</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.75} />
            </a>
            <a
              href={buildHref('/compare')}
              onClick={(e) => handleLinkClick(e, '/compare')}
              className="min-h-[44px] px-4 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 backdrop-blur-md text-xs sm:text-sm font-medium text-white inline-flex items-center transition-all"
            >
              مقایسه تخصصی موبایل‌ها
            </a>
          </div>
        </div>
      </section>
      )}

      {/* Why Amir Mobile (Horizontal Scroll on Mobile) */}
      {hp?.showWhyUsSection !== false && (
      <section className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div className="relative flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-3 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0">
          <div className="relative overflow-hidden w-[264px] shrink-0 snap-start md:w-auto bento-card p-5 sm:p-7 space-y-3">
            <span aria-hidden="true" className="absolute -bottom-3 left-3 text-6xl font-extrabold text-[#0A0D14]/[0.04] dark:text-white/[0.04] select-none pointer-events-none tabular-nums">۰۱</span>
            <div className="w-11 h-11 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">استعلام آنی رجیستری و همتا</h3>
            <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] leading-6 relative z-10">
              پیش از تحویل کالا، شناسه IMEI در فاکتور رسمی درج شده و انتقال مالکیت در سامانه همتا به شماره خریدار انجام می‌شود.
            </p>
          </div>

          <div className="relative overflow-hidden w-[264px] shrink-0 snap-start md:w-auto bento-card p-5 sm:p-7 space-y-3">
            <span aria-hidden="true" className="absolute -bottom-3 left-3 text-6xl font-extrabold text-[#0A0D14]/[0.04] dark:text-white/[0.04] select-none pointer-events-none tabular-nums">۰۲</span>
            <div className="w-11 h-11 rounded-2xl bg-[#ECFDF3] dark:bg-[#092B1E] text-[#067647] dark:text-[#34D399] flex items-center justify-center">
              <Truck className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">ارسال سریع تیپاکس، پست پیشتاز و پیک تهران</h3>
            <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] leading-6 relative z-10">
              سفارش‌های شهر تهران با پیک موتوری فوری (بازه ۳ ساعته) و سفارش‌های سایر شهرها با تیپاکس یا پست پیشتاز بیمه‌شده و کد رهگیری آنلاین ارسال می‌شوند.
            </p>
          </div>

          <div className="relative overflow-hidden w-[264px] shrink-0 snap-start md:w-auto bento-card p-5 sm:p-7 space-y-3">
            <span aria-hidden="true" className="absolute -bottom-3 left-3 text-6xl font-extrabold text-[#0A0D14]/[0.04] dark:text-white/[0.04] select-none pointer-events-none tabular-nums">۰۳</span>
            <div className="w-11 h-11 rounded-2xl bg-[#FFF7ED] dark:bg-[#2C1810] text-[#EA580C] dark:text-[#FBBF24] flex items-center justify-center">
              <Award className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">۷ روز مهلت تعویض و پشتیبانی</h3>
            <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] leading-6 relative z-10">
              تمامی کالاها با ۷ روز مهلت بررسی و بازگشت در صورت مغایرت فنی، به‌همراه پشتیبانی تخصصی از طریق تیکت حساب کاربری ارائه می‌شوند.
            </p>
          </div>
        </div>
      </section>
      )}

      {/* Recently Viewed Products Shelf */}
      {hp?.showRecentlyViewed !== false && <RecentlyViewedHomeStrip />}

      {/* Tech Magazine Articles (Horizontal Scroll on Mobile) */}
      {hp?.showBlogSection !== false && (
      <section className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
              {hp?.blogTitle || 'مجله تخصصی موبایل امیر'}
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] mt-1">
              نقد و بررسی پرچمداران و راهنمای خرید دقیق
            </p>
          </div>
          <a
            href={buildHref('/blog')}
            onClick={(e) => handleLinkClick(e, '/blog')}
            className="min-h-[44px] px-1 text-xs sm:text-sm font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>مشاهده همه مقالات</span>
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
          </a>
        </div>

        <div className="relative flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
          {(blogPosts.length > 0
            ? blogPosts.map((post) => ({
                id: post.id,
                slug: post.slug,
                tag: post.category,
                date: `${formatPersianDate(post.publishedAt, numeralMode)} · زمان مطالعه: ${formatDigits(post.readingTimeMinutes, numeralMode)} دقیقه`,
                title: post.title,
                excerpt: post.excerpt,
                image: resolveBlogCoverImage(post.coverImage),
              }))
            : TECH_ARTICLES.map((art) => ({
                id: art.id,
                slug: art.slug,
                tag: art.tag,
                date: formatDigits(art.date, numeralMode),
                title: art.title,
                excerpt: art.excerpt,
                image: art.image,
              }))
          ).map((art) => (
            <article
              key={art.id}
              className="group card-lift w-[272px] shrink-0 snap-start md:w-auto bento-card overflow-hidden flex flex-col hover:border-[#4F46E5]/35 dark:hover:border-[#818CF8]/40"
            >
              <a
                href={buildHref(`/blog/${art.slug}`)}
                onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                className="aspect-[16/9] bg-[#F3F5F8] dark:bg-[#0D111A] overflow-hidden block"
              >
                <SmartImage
                  src={art.image}
                  fallbackSrc={STORE_ASSETS.aboutLab}
                  alt={art.title}
                  optimizeWidth={640}
                  sizes="(max-width: 768px) 264px, 440px"
                  width={440}
                  height={248}
                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </a>
              <div className="p-4 sm:p-5 flex-1 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] text-[#5C6678] dark:text-[#828FA6] gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] font-medium shrink-0">
                    {art.tag}
                  </span>
                  <span className="truncate tabular-nums-fa">{art.date}</span>
                </div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB] leading-5 sm:leading-6 line-clamp-2">
                  <a
                    href={buildHref(`/blog/${art.slug}`)}
                    onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors inline-block py-0.5"
                  >
                    {art.title}
                  </a>
                </h3>
                <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] leading-6 flex-1 line-clamp-2 sm:line-clamp-none">{art.excerpt}</p>
                <a
                  href={buildHref(`/blog/${art.slug}`)}
                  onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                  className="self-start min-h-[44px] text-xs font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-1 mt-0.5"
                >
                  <span>مطالعه مقاله</span>
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
      )}

      <HomeBannerStrip
        banners={homeBottomBanners}
        placement="home_bottom"
        buildHref={buildHref}
        handleLinkClick={handleLinkClick}
      />

      {/* Customer Testimonials (Horizontal Scroll on Mobile) */}
      {hp?.showTestimonials !== false && (
      <section
        id="customer-reviews"
        className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6 scroll-mt-24"
      >
        <div>
          <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">تجربه خرید مشتریان ما</h2>
          <p className="hidden sm:block text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] mt-1">
            دیدگاه خریداران واقعی درباره اصالت کالا، سرعت ارسال و پشتیبانی پس از فروش
          </p>
        </div>

        <div className="relative flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
          {CUSTOMER_TESTIMONIALS.map((item) => (
            <div
              key={item.id}
              className="w-[268px] shrink-0 snap-start md:w-auto surface-card rounded-2xl p-4 sm:p-6 space-y-3 sm:space-y-4 flex flex-col"
            >
              <Quote className="w-4 h-4 sm:w-5 sm:h-5 text-[#5C6678] dark:text-[#828FA6]" strokeWidth={1.5} />
              <p className="text-xs sm:text-sm text-[#0A0D14] dark:text-[#F4F6FB] leading-6 sm:leading-7 flex-1">{item.quote}</p>
              <div className="flex items-center gap-3 pt-2.5 sm:pt-3 border-t border-[#E2E5EB] dark:border-[#1E2638]">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#EBEDF1] dark:bg-[#151B28] text-[#0A0D14] dark:text-[#F4F6FB] font-semibold text-xs flex items-center justify-center shrink-0">
                  {item.initials}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">{item.name}</p>
                  <p className="text-[11px] text-[#5C6678] dark:text-[#828FA6]">{item.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* SEO Structured Directory, Buying Guide & Internal Category Links */}
      <section
        data-testid="home-seo-overview"
        aria-labelledby="home-seo-heading"
        className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8"
      >
        <div className="rounded-2xl bg-white dark:bg-[#0F131C] border border-[#E2E5EB] dark:border-[#1E2638] p-5 sm:p-8 space-y-5">
          <div className="space-y-2.5 max-w-4xl">
            <h2
              id="home-seo-heading"
              className="text-base sm:text-lg md:text-xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]"
            >
              خرید گوشی هوشمند، تبلت و لوازم جانبی اورجینال از فروشگاه موبایل امیر
            </h2>
            <p className="text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] leading-6 sm:leading-7">
              فروشگاه تخصصی موبایل امیر مرجع فروش گوشی‌های هوشمند اپل، سامسونگ، شیائومی و هواوی،
              تبلت‌های حرفه‌ای، ساعت‌های هوشمند، هدفون‌های بی‌سیم و تجهیزات شارژ سریع GaN با تضمین اصالت
              پلمپ و گارانتی ۱۸ ماهه شرکتی است. تمامی گوشی‌ها با شفافیت کامل درباره پارت‌نامبر،
              وضعیت کد رجیستری سامانه همتا و فاکتور رسمی عرضه می‌شوند.
            </p>
            <p className="text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] leading-6 sm:leading-7">
              پیش از ثبت سفارش می‌توانید قیمت به‌روز گوشی‌ها را مقایسه کنید، شرایط خرید اقساطی یا تعویض
              گوشی کارکرده را محاسبه نمایید و از ارسال اکسپرس ۳ ساعته در تهران یا ارسال بیمه‌شده ۱ تا ۲
              روزه در سراسر کشور بهره‌مند شوید.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-4 border-t border-[#E2E5EB] dark:border-[#1E2638]">
            <nav aria-label="لینک دسته‌بندی‌های فروشگاه" className="space-y-2">
              <h3 className="text-xs sm:text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                دسته‌بندی‌های تخصصی محصولات
              </h3>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#3E4756] dark:text-[#A8B2C5]">
                {activeCategories.map((cat) => (
                  <li key={`seo-cat-${cat.id}`}>
                    <a
                      href={buildHref(`/category/${encodeURIComponent(cat.slug)}`)}
                      onClick={(e) => {
                        if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                          e.preventDefault();
                          navigateToCatalog({ category: cat.slug as CategoryId });
                        }
                      }}
                      className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                    >
                      {cat.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="ابزارها و خدمات خرید موبایل" className="space-y-2">
              <h3 className="text-xs sm:text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                خدمات خرید، اقساط و مقایسه
              </h3>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#3E4756] dark:text-[#A8B2C5]">
                <li>
                  <a
                    href={buildHref('/catalog')}
                    onClick={(e) => handleLinkClick(e, '/catalog')}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    کاتالوگ کامل کالاها
                  </a>
                </li>
                <li>
                  <a
                    href={buildHref('/catalog?cat=offers')}
                    onClick={(e) => {
                      if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                        e.preventDefault();
                        navigateToCatalog({ category: 'offers', discountedOnly: true });
                      }
                    }}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    فروش ویژه و تخفیف‌ها
                  </a>
                </li>
                <li>
                  <a
                    href={buildHref('/installments')}
                    onClick={(e) => handleLinkClick(e, '/installments')}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    خرید اقساطی و تعویض
                  </a>
                </li>
                <li>
                  <a
                    href={buildHref('/compare')}
                    onClick={(e) => handleLinkClick(e, '/compare')}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    مقایسه مشخصات فنی
                  </a>
                </li>
              </ul>
            </nav>

            <nav aria-label="برندها و راهنمای مشتریان" className="space-y-2">
              <h3 className="text-xs sm:text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                برندها، مجله و پشتیبانی
              </h3>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#3E4756] dark:text-[#A8B2C5]">
                <li>
                  <a
                    href={buildHref('/brands')}
                    onClick={(e) => handleLinkClick(e, '/brands')}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    فهرست برندهای رسمی
                  </a>
                </li>
                <li>
                  <a
                    href={buildHref('/blog')}
                    onClick={(e) => handleLinkClick(e, '/blog')}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    مجله و بررسی تخصصی
                  </a>
                </li>
                <li>
                  <a
                    href={buildHref('/tracking')}
                    onClick={(e) => handleLinkClick(e, '/tracking')}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    پیگیری وضعیت سفارش
                  </a>
                </li>
                <li>
                  <a
                    href={buildHref('/terms')}
                    onClick={(e) => handleLinkClick(e, '/terms')}
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] hover:underline py-1 inline-block"
                  >
                    شرایط گارانتی ۱۸ ماهه
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </section>
    </div>
  );
};

const RecentlyViewedHomeStrip: React.FC = () => {
  const { recentlyViewedIds, products } = useStore();
  const recentProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, products]
  );

  if (recentProducts.length === 0) return null;

  return (
    <section className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">بازدیدهای اخیر شما</h2>
          <p className="hidden sm:block text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] mt-1">
            بازگشت سریع به محصولاتی که اخیراً بررسی کرده‌اید
          </p>
        </div>
      </div>
      <div className="relative flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0">
        {recentProducts.map((item) => (
          <ProductCard
            key={item.id}
            product={item}
            compact
            className="w-[168px] sm:w-[210px] shrink-0 snap-start md:w-auto"
          />
        ))}
      </div>
    </section>
  );
};
