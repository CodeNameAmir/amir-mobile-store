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
  Scale,
  Shield,
  ShieldCheck,
  Smartphone,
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
              className="rounded-2xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-5 flex items-center justify-between gap-4 overflow-hidden"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                {banner.badgeText && (
                  <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-[11px] font-medium">
                    {banner.badgeText}
                  </span>
                )}
                <h2 className="text-sm sm:text-base font-semibold text-[#11161E] dark:text-[#F0F4F8] line-clamp-1">
                  {banner.title}
                </h2>
                {banner.subtitle && (
                  <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] line-clamp-2 leading-6">
                    {banner.subtitle}
                  </p>
                )}
                {safeLink && (
                  <a
                    href={isExt ? safeLink : buildHref(safeLink)}
                    target={isExt ? '_blank' : undefined}
                    rel={isExt ? 'noopener noreferrer' : undefined}
                    onClick={isExt ? undefined : (e) => handleLinkClick(e, safeLink)}
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#1453D6] dark:text-[#93B4F5] hover:underline"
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
                <div className="w-24 h-20 sm:w-32 sm:h-24 rounded-xl overflow-hidden bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] shrink-0">
                  <SmartImage
                    src={safeImg}
                    alt={banner.title}
                    optimizeWidth={320}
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
    <div className="space-y-5 sm:space-y-10 md:space-y-14 pb-4">
      {holidayBannerMessage && (
        <div
          data-testid="home-holiday-notice"
          className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 pt-3"
        >
          <div className="rounded-xl bg-[#FDF1E8] dark:bg-[#2C1E10] border border-[#F5D6BE] dark:border-[#6B3A14] px-4 py-2.5 text-xs font-medium text-[#A84500] dark:text-[#FBBF24] flex items-center gap-2">
            <CalendarX2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{holidayBannerMessage}</span>
          </div>
        </div>
      )}

      {topBarBanners.length > 0 && (
        <div className="pt-2.5 sm:pt-4">
          <HomeBannerStrip
            banners={topBarBanners}
            placement="top_bar"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
          />
        </div>
      )}

      {/* Promotional Banner Slider (Compact Single-Row on Mobile, Full Hero on Desktop) */}
      {hp?.showHeroSlider !== false && currentSlide && (
        <section
          aria-roledescription="carousel"
          aria-label="پیشنهادهای ویژه فروشگاه"
          className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 pt-2.5 sm:pt-5 md:pt-7"
          onMouseEnter={() => setSliderPaused(true)}
          onMouseLeave={() => setSliderPaused(false)}
          onFocusCapture={() => setSliderPaused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setSliderPaused(false);
            }
          }}
        >
          <div
            data-testid="home-promo-slider"
            tabIndex={0}
            onKeyDown={handleSliderKeyDown}
            onTouchStart={handleSliderTouchStart}
            onTouchEnd={handleSliderTouchEnd}
            className="relative rounded-2xl overflow-hidden bg-[#13171F] dark:bg-[#141A24] border border-[#232936] dark:border-[#242E3E] text-white focus:outline-none"
          >
            <div className="flex flex-row items-center justify-between gap-3 px-3.5 py-3 min-h-[144px] sm:min-h-[188px] sm:px-6 sm:py-5 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8 lg:p-12">
              <div className="flex-1 min-w-0 lg:col-span-7 space-y-2 sm:space-y-3.5 lg:space-y-5 z-10">
                <div
                  key={currentSlide.id}
                  className={`${hasInteractedWithSlider ? 'ui-enter ' : ''}space-y-1.5 sm:space-y-3 lg:space-y-5`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentSlide.badge && (
                      <span className="inline-flex items-center px-2 sm:px-3 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-white/10 border border-white/10 text-[10px] sm:text-xs font-medium text-[#CBD5E1] truncate max-w-full">
                        {currentSlide.badge}
                      </span>
                    )}
                    {currentSlide.discountBadge && (
                      <span className="lg:hidden inline-flex items-center px-2 py-0.5 rounded-md bg-[#D92D20] text-white text-[10px] font-semibold tabular-nums-fa">
                        {currentSlide.discountBadge}
                      </span>
                    )}
                  </div>

                  <h1 className="text-[15px] sm:text-2xl lg:text-[38px] font-semibold leading-[1.42] line-clamp-2 lg:line-clamp-none">
                    {currentSlide.title}
                  </h1>

                  {currentSlide.subtitle && (
                    <p className="hidden sm:block text-xs sm:text-sm lg:text-base text-[#A3B0C2] max-w-xl leading-6 sm:leading-7 font-normal line-clamp-2 lg:line-clamp-none">
                      {currentSlide.subtitle}
                    </p>
                  )}

                  <div className="flex items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1">
                    <a
                      href={buildHref(currentSlide.ctaHref)}
                      onClick={(e) => handleLinkClick(e, currentSlide.ctaHref)}
                      data-testid="promo-slider-cta"
                      className="h-8 sm:h-10 lg:h-11 px-3 sm:px-5 lg:px-6 rounded-lg bg-white hover:bg-[#F1F3F6] text-[#11161E] font-semibold text-[11px] sm:text-xs lg:text-sm inline-flex items-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap"
                    >
                      <span>{currentSlide.ctaLabel}</span>
                      <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={1.5} />
                    </a>
                    <a
                      href={buildHref(currentSlide.secondaryHref)}
                      onClick={(e) => handleLinkClick(e, currentSlide.secondaryHref)}
                      className="hidden sm:inline-flex h-10 lg:h-11 px-4 lg:px-5 rounded-lg bg-white/5 hover:bg-white/10 text-white font-medium text-xs lg:text-sm border border-white/15 items-center transition-colors whitespace-nowrap"
                    >
                      <span>{currentSlide.secondaryLabel}</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="w-[104px] sm:w-[164px] lg:w-full lg:col-span-5 shrink-0 flex flex-col items-center lg:items-end">
                <div
                  className="relative w-[104px] sm:w-[164px] lg:w-full lg:max-w-[440px] rounded-xl overflow-hidden bg-[#1B212C] border border-white/10"
                >
                  <a
                    href={buildHref(currentSlide.ctaHref)}
                    onClick={(e) => handleLinkClick(e, currentSlide.ctaHref)}
                    aria-label={currentSlide.captionTitle}
                    className="relative block h-[108px] sm:h-[146px] lg:h-auto lg:aspect-[4/3] w-full overflow-hidden"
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
                            alt={slide.title}
                            loading={idx === 0 ? 'eager' : 'lazy'}
                            fetchPriority={idx === 0 ? 'high' : 'auto'}
                            optimizeWidth={640}
                            sizes="(max-width: 640px) 104px, (max-width: 1024px) 164px, 440px"
                            width={640}
                            height={480}
                            containerClassName={
                              slide.image.includes('dkstatics-public.digikala.com')
                                ? 'w-full h-full bg-white'
                                : 'w-full h-full bg-[#1B212C]'
                            }
                            className={
                              slide.image.includes('dkstatics-public.digikala.com')
                                ? 'w-full h-full object-contain p-1.5 sm:p-2 lg:p-3'
                                : 'w-full h-full object-cover'
                            }
                          />
                        </div>
                      );
                    })}
                  </a>
                  <div className="hidden lg:flex p-3.5 bg-[#161B24] border-t border-white/10 items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{currentSlide.captionTitle}</p>
                      {currentSlide.captionSub && (
                        <p className="text-[11px] text-[#94A3B8] tabular-nums-fa mt-0.5 truncate">
                          {formatDigits(currentSlide.captionSub, numeralMode)}
                        </p>
                      )}
                    </div>
                    {currentSlide.discountBadge && (
                      <span className="px-2.5 py-1 rounded-md bg-[#A84500] text-white text-[11px] font-medium tabular-nums-fa shrink-0">
                        {formatDigits(currentSlide.discountBadge, numeralMode)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Single-row Compact Navigation Controls (shared across Mobile & Desktop) */}
            {promoSlides.length > 1 && (
              <div className="px-3.5 py-2 sm:px-6 sm:py-2.5 lg:px-12 lg:py-3 border-t border-white/10 bg-[#0F131A]/75 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    data-testid="promo-slider-prev"
                    onClick={() => {
                      setHasInteractedWithSlider(true);
                      setActiveSlide((prev) => (prev - 1 + promoSlides.length) % promoSlides.length);
                    }}
                    aria-label="اسلاید قبلی"
                    className="btn-tap w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    data-testid="promo-slider-next"
                    onClick={() => {
                      setHasInteractedWithSlider(true);
                      setActiveSlide((prev) => (prev + 1) % promoSlides.length);
                    }}
                    aria-label="اسلاید بعدی"
                    className="btn-tap w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                  <span
                    dir="ltr"
                    data-testid="promo-slider-counter"
                    aria-live="polite"
                    className="text-[11px] sm:text-xs font-medium text-[#CBD5E1] mr-1 tabular-nums-fa inline-block"
                  >
                    {formatDigits(safeSlideIndex + 1, numeralMode)} / {formatDigits(promoSlides.length, numeralMode)}
                  </span>
                </div>

                <div className="flex items-center gap-1" role="tablist" aria-label="انتخاب اسلاید بنر">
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
                      className="group h-8 min-w-[26px] px-1 inline-flex items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    >
                      <span
                        className={`w-5 sm:w-6 h-1.5 rounded-full bg-white origin-center transition-[transform,opacity] duration-200 ${
                          idx === safeSlideIndex
                            ? 'scale-x-100 opacity-100'
                            : 'scale-x-[0.3] opacity-40 group-hover:opacity-70'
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
                className="slide-progress absolute bottom-0 left-0 right-0 h-[2px] bg-[#60A5FA]/70"
              />
            )}
          </div>
        </section>
      )}

      {/* Digikala-Style Quick Category & Shortcut Icon Strip (Mobile Only) */}
      {hp?.showCategoryStrip !== false && (
      <section aria-label="دسترسی سریع دسته‌بندی‌ها" className="md:hidden px-3">
        <div className="relative flex items-start gap-3 overflow-x-auto no-scrollbar py-1">
          <a
            href={buildHref('/catalog?cat=offers')}
            onClick={(e) => {
              if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                navigateToCatalog({ category: 'offers', discountedOnly: true });
              }
            }}
            className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 text-center"
          >
            <span className="w-12 h-12 rounded-full bg-[#FEF2F2] dark:bg-[#2F1517] border-2 border-[#D92D20]/25 dark:border-[#7A271A] text-[#D92D20] dark:text-[#FDA29B] flex items-center justify-center">
              <Percent className="w-5 h-5" strokeWidth={1.8} />
            </span>
            <span className="text-[11px] font-medium text-[#11161E] dark:text-[#F0F4F8] leading-tight line-clamp-2">
              شگفت‌انگیز
            </span>
          </a>

          {activeCategories.map((cat) => (
            <a
              key={`mob-strip-${cat.id}`}
              href={buildHref(`/category/${encodeURIComponent(cat.slug)}`)}
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault();
                  navigateToCatalog({ category: cat.slug as CategoryId });
                }
              }}
              className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 text-center"
            >
              {cat.image ? (
                <span className="w-12 h-12 rounded-full bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] p-1 overflow-hidden flex items-center justify-center shadow-xs">
                  <SmartImage
                    src={cat.image}
                    alt={cat.label}
                    optimizeWidth={120}
                    width={44}
                    height={44}
                    className="w-full h-full object-cover rounded-full"
                  />
                </span>
              ) : (
                <span className="w-12 h-12 rounded-full bg-[#F1F3F6] dark:bg-[#1C2432] border border-[#E4E8EE] dark:border-[#242E3E] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center">
                  {CATEGORY_ICONS[cat.slug] ?? <Smartphone className="w-5 h-5" strokeWidth={1.5} />}
                </span>
              )}
              <span className="text-[11px] font-medium text-[#11161E] dark:text-[#F0F4F8] leading-tight line-clamp-2">
                {cat.label}
              </span>
            </a>
          ))}

          <a
            href={buildHref('/compare')}
            onClick={(e) => handleLinkClick(e, '/compare')}
            className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 text-center"
          >
            <span className="w-12 h-12 rounded-full bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FA] dark:border-[#2C457A] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center">
              <Scale className="w-5 h-5" strokeWidth={1.6} />
            </span>
            <span className="text-[11px] font-medium text-[#11161E] dark:text-[#F0F4F8] leading-tight line-clamp-2">
              مقایسه
            </span>
          </a>
        </div>
      </section>
      )}

      {/* Amazing Deals Shelf */}
      {hp?.showFeaturedDeals !== false && (
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div
          data-testid="home-amazing-deals-shelf"
          className="bg-[#F1F3F6] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] rounded-2xl p-4 sm:p-6 md:p-8 space-y-4 md:space-y-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-[#FDF1E8] dark:bg-[#2C1E10] border border-[#F5D6BE] dark:border-[#6B3A14] text-[#A84500] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
                <Tag className="w-4 h-4 md:w-5 md:h-5" strokeWidth={1.6} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15px] sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8] truncate">
                  {hp?.featuredDealsTitle || 'پیشنهاد شگفت‌انگیز'}
                </h2>
                <p className="hidden md:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-0.5">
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
              className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 md:px-4 md:py-2 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] hover:border-[#1453D6] dark:hover:border-[#60A5FA] text-[#11161E] dark:text-[#F0F4F8] hover:text-[#1453D6] dark:hover:text-[#93B4F5] text-xs md:text-sm font-medium transition-colors shrink-0 whitespace-nowrap"
            >
              <span className="md:hidden">مشاهده همه</span>
              <span className="hidden md:inline">مشاهده همه تخفیف‌ها</span>
              <ArrowLeft className="w-3.5 h-3.5 md:w-4 md:h-4" strokeWidth={1.6} />
            </a>
          </div>

          <div
            data-testid={productsLoading ? 'home-deals-skeleton' : undefined}
            aria-busy={productsLoading || undefined}
            className="relative flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0"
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
          className="rounded-xl md:rounded-2xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-6 md:p-8 flex flex-row md:flex-row lg:items-center justify-between gap-3 sm:gap-6"
        >
          <div className="space-y-1.5 md:space-y-2 max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 md:px-2.5 md:py-1 rounded-md bg-[#FDF1E8] dark:bg-[#2C1E10] border border-[#F5D6BE] dark:border-[#6B3A14] text-[#A84500] dark:text-[#FBBF24] text-[11px] md:text-xs font-medium">
              <Tag className="w-3 h-3 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
              <span>{hp?.specialDiscountBannerBadge || 'تخفیف‌های فصلی فروشگاه امیر'}</span>
            </div>
            <h2 className="text-sm sm:text-lg md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8] leading-snug">
              {hp?.specialDiscountBannerTitle ||
                `تا ${formatDigits('۱۵', numeralMode)}٪ تخفیف نقدی روی پرچمداران و تجهیزات جانبی منتخب`}
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] leading-6">
              {hp?.specialDiscountBannerBody ||
                'تمامی محصولات دارای برچسب پیشنهاد شگفت‌انگیز با ارسال رایگان بالای سقف سفارش، گارانتی ۱۸ ماهه و تضمین اصالت عرضه می‌شوند.'}
            </p>
          </div>
          <div className="flex items-center shrink-0 self-center">
            <a
              href={buildHref('/catalog?cat=offers')}
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault();
                  navigateToCatalog({ category: 'offers', discountedOnly: true });
                }
              }}
              className="h-10 md:h-11 px-3.5 md:px-5 rounded-lg bg-[#13171F] dark:bg-[#1453D6] hover:bg-[#1453D6] dark:hover:bg-[#0F44B5] text-white font-semibold text-xs md:text-sm inline-flex items-center gap-1.5 md:gap-2 transition-colors whitespace-nowrap"
            >
              <span className="sm:hidden">لیست تخفیف‌ها</span>
              <span className="hidden sm:inline">مشاهده لیست تخفیف‌های ویژه</span>
              <ArrowLeft className="w-3.5 h-3.5 md:w-4 md:h-4" strokeWidth={1.5} />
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

      {/* Dynamic Category Grid (Desktop & Tablet — mobile uses compact icon strip above) */}
      {hp?.showCategoryStrip !== false && (
      <section className="hidden md:block max-w-[1440px] mx-auto px-4 lg:px-8 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              دسته‌بندی‌های تخصصی فروشگاه
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-1">
              دسترسی سریع به اکوسیستم کامل موبایل و گجت‌های هوشمند
            </p>
          </div>
          <a
            href={buildHref('/catalog')}
            onClick={(e) => handleLinkClick(e, '/catalog')}
            className="text-xs sm:text-sm font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline inline-flex items-center gap-1 py-1.5"
          >
            <span>همه محصولات</span>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 sm:gap-4">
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
              className="group card-lift bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] hover:border-[#C5CEDB] dark:hover:border-[#3A475E] hover:shadow-sm p-4 text-center flex flex-col items-center gap-3"
            >
              {cat.image ? (
                <div className="w-14 h-14 rounded-lg bg-[#F3F5F8] dark:bg-[#10151E] overflow-hidden border border-[#E4E8EE] dark:border-[#242E3E] shrink-0">
                  <SmartImage
                    src={cat.image}
                    alt={cat.label}
                    optimizeWidth={160}
                    width={56}
                    height={56}
                    className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                  />
                </div>
              ) : (
                <div className="w-12 h-12 rounded-lg bg-[#F3F5F8] dark:bg-[#10151E] group-hover:bg-[#1453D6] text-[#4A5464] dark:text-[#B4BECC] group-hover:text-white flex items-center justify-center transition-colors">
                  {CATEGORY_ICONS[cat.slug] ?? <Smartphone className="w-5 h-5" strokeWidth={1.5} />}
                </div>
              )}
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] group-hover:text-[#1453D6] dark:group-hover:text-[#93B4F5] transition-colors">{cat.label}</p>
                <p className="text-[11px] text-[#576071] dark:text-[#8E99AA] mt-0.5 line-clamp-1">{cat.subtitle}</p>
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
              <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                {hp?.brandsTitle || 'برندهای محبوب'}
              </h2>
              <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-1">
                مرور سریع گوشی‌ها و لوازم جانبی بر اساس برندهای معتبر جهانی با گارانتی رسمی
              </p>
            </div>
            <a
              href={buildHref('/brands')}
              onClick={(e) => handleLinkClick(e, '/brands')}
              className="text-xs sm:text-sm font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline inline-flex items-center gap-1 py-1.5 shrink-0"
            >
              <span>مشاهده همه</span>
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
                className="group w-[112px] shrink-0 snap-start md:w-auto bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] hover:border-[#1453D6] dark:hover:border-[#60A5FA] hover:shadow-sm p-3 sm:p-4 flex flex-col items-center justify-center text-center gap-2 transition-colors"
              >
                <BrandLogo
                  brandName={brand.name}
                  labelFa={brand.labelFa}
                  logoUrl={brand.logoUrl}
                />
                <div className="min-w-0 w-full space-y-0.5">
                  <p className="text-xs sm:text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] group-hover:text-[#1453D6] dark:group-hover:text-[#93B4F5] truncate transition-colors">
                    {brand.labelFa || brand.name}
                  </p>
                  <p className="text-[10px] sm:text-[11px] font-mono text-[#576071] dark:text-[#8E99AA] truncate">{brand.name}</p>
                  <p className="text-[10px] sm:text-[11px] text-[#4A5464] dark:text-[#B4BECC] tabular-nums-fa">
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
              <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                جدیدترین محصولات
              </h2>
              <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-1">
                تازه‌ترین کالاهای اضافه‌شده و موجود در انبار با گارانتی رسمی
              </p>
            </div>
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="text-xs sm:text-sm font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline inline-flex items-center gap-1 py-1.5 shrink-0"
            >
              <span>مشاهده همه</span>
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
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              {hp?.popularProductsTitle || 'پرطرفدارترین گوشی‌های هوشمند'}
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-1">
              پرفروش‌ترین مدل‌های اپل، سامسونگ، شیائومی و هواوی با رجیستری قطعی
            </p>
          </div>

          <div className="relative flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="فیلتر برند گوشی‌ها">
            <button
              type="button"
              aria-pressed={popularBrand === 'ALL'}
              onClick={() => setPopularBrand('ALL')}
              className={`relative px-3.5 py-2 rounded-full md:rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                popularBrand === 'ALL'
                  ? 'text-white'
                  : 'bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC] hover:border-[#C5CEDB] dark:hover:border-[#3A475E] hover:text-[#11161E] dark:hover:text-[#F0F4F8]'
              }`}
            >
              {popularBrand === 'ALL' && (
                <span className="absolute inset-0 rounded-full md:rounded-lg bg-[#1453D6]" />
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
                  className={`relative px-3.5 py-2 rounded-full md:rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                    active
                      ? 'text-white'
                      : 'bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC] hover:border-[#C5CEDB] dark:hover:border-[#3A475E] hover:text-[#11161E] dark:hover:text-[#F0F4F8]'
                  }`}
                >
                  {active && (
                    <span className="absolute inset-0 rounded-full md:rounded-lg bg-[#1453D6]" />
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
        <div className="rounded-2xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-4 sm:p-8 lg:p-10 space-y-2.5 sm:space-y-4 flex flex-col justify-center">
            <div className="self-start inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-[11px] sm:text-xs font-medium">
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
              <span>اکوسیستم انرژی و فست شارژ انکر (Anker GaNPrime)</span>
            </div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8] leading-snug">
              حفاظت از سلامت باتری گوشی پرچمدار با شارژرهای استاندارد
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] leading-6 sm:leading-7 max-w-xl">
              مجموعه کامل آداپتورهای ۶۵ وات GaN و پاوربانک‌های ۱۴۰ واتی انکر با گارانتی ۱۸ ماهه تعویض و تاییدیه MFi اپل آماده ارسال است.
            </p>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1 sm:pt-2">
              <a
                href={buildHref('/product/anker-prime-powerbank-24000')}
                onClick={(e) => handleLinkClick(e, '/product/anker-prime-powerbank-24000')}
                className="h-10 px-4 sm:px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors"
              >
                <span>مشاهده پاوربانک {formatDigits('۲۴۰۰۰', numeralMode)} انکر</span>
                <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
              </a>
              <a
                href={buildHref('/category/chargers')}
                onClick={(e) => handleLinkClick(e, '/category/chargers')}
                className="h-10 px-4 sm:px-5 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#EAECEF] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
              >
                همه شارژرها و پاوربانک‌ها
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 h-44 sm:h-64 lg:h-auto lg:min-h-[280px] bg-[#F3F5F8] dark:bg-[#10151E] border-t lg:border-t-0 lg:border-r border-[#E4E8EE] dark:border-[#242E3E]">
            <SmartImage
              src={STORE_ASSETS.ankerCharger}
              alt="شارژر و پاوربانک انکر سری GaN"
              optimizeWidth={640}
              sizes="(max-width: 1024px) 92vw, 640px"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>
      )}

      {/* Installments, Trade-In & Comparison Services Banner */}
      {hp?.showInstallmentsBanner !== false && (
      <section className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div className="rounded-2xl bg-[#F1F3F6] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-1.5 sm:space-y-2 max-w-2xl">
            <p className="text-[11px] sm:text-xs font-medium text-[#1453D6] dark:text-[#93B4F5]">
              ابزارهای برنامه‌ریزی خرید در فروشگاه موبایل امیر
            </p>
            <h2 className="text-base sm:text-lg md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              خرید اقساطی منعطف، معاوضه گوشی کارکرده و مقایسه فنی دقیق
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] leading-6">
              پیش از انتخاب نهایی، مشخصات فنی تا ۳ محصول را کنار هم مقایسه کنید یا قسط ماهانه و مبلغ کسرشده از طرح تعویض گوشی قبلی خود را آنلاین محاسبه نمایید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            <a
              href={buildHref('/installments')}
              onClick={(e) => handleLinkClick(e, '/installments')}
              className="h-10 px-4 sm:px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors"
            >
              <span>محاسبه‌گر اقساط و تعویض</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </a>
            <a
              href={buildHref('/compare')}
              onClick={(e) => handleLinkClick(e, '/compare')}
              className="h-10 px-4 sm:px-5 rounded-lg bg-white dark:bg-[#141A24] hover:bg-[#EEF3FC] dark:hover:bg-[#1B2B4A] border border-[#DCE1E8] dark:border-[#2A3548] text-[#11161E] dark:text-[#F0F4F8] hover:text-[#1453D6] dark:hover:text-[#93B4F5] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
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
          <div className="w-[258px] shrink-0 snap-start md:w-auto bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-6 space-y-2 sm:space-y-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center">
              <ShieldCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[#11161E] dark:text-[#F0F4F8]">استعلام آنی رجیستری و همتا</h3>
            <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] leading-6">
              پیش از تحویل کالا، شناسه IMEI در فاکتور رسمی درج شده و انتقال مالکیت در سامانه همتا به شماره خریدار انجام می‌شود.
            </p>
          </div>

          <div className="w-[258px] shrink-0 snap-start md:w-auto bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-6 space-y-2 sm:space-y-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center">
              <Truck className="w-4.5 h-4.5 sm:w-5 sm:h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[#11161E] dark:text-[#F0F4F8]">ارسال سریع تیپاکس، پست پیشتاز و پیک تهران</h3>
            <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] leading-6">
              سفارش‌های شهر تهران با پیک موتوری فوری (بازه ۳ ساعته) و سفارش‌های سایر شهرها با تیپاکس یا پست پیشتاز بیمه‌شده و کد رهگیری آنلاین ارسال می‌شوند.
            </p>
          </div>

          <div className="w-[258px] shrink-0 snap-start md:w-auto bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-6 space-y-2 sm:space-y-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center">
              <Award className="w-4.5 h-4.5 sm:w-5 sm:h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[#11161E] dark:text-[#F0F4F8]">۷ روز مهلت تعویض و پشتیبانی</h3>
            <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] leading-6">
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
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              {hp?.blogTitle || 'مجله تخصصی موبایل امیر'}
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-1">
              نقد و بررسی پرچمداران و راهنمای خرید دقیق
            </p>
          </div>
          <a
            href={buildHref('/blog')}
            onClick={(e) => handleLinkClick(e, '/blog')}
            className="text-xs sm:text-sm font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline inline-flex items-center gap-1 py-1.5 shrink-0"
          >
            <span>مشاهده همه</span>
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
              className="group card-lift w-[264px] shrink-0 snap-start md:w-auto bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] overflow-hidden flex flex-col hover:border-[#C5CEDB] dark:hover:border-[#3A475E] hover:shadow-md"
            >
              <a
                href={buildHref(`/blog/${art.slug}`)}
                onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                className="aspect-[16/9] bg-[#F3F5F8] dark:bg-[#10151E] overflow-hidden block"
              >
                <SmartImage
                  src={art.image}
                  alt={art.title}
                  optimizeWidth={640}
                  sizes="(max-width: 768px) 264px, 440px"
                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </a>
              <div className="p-4 sm:p-5 flex-1 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] text-[#576071] dark:text-[#8E99AA] gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] font-medium shrink-0">
                    {art.tag}
                  </span>
                  <span className="truncate tabular-nums-fa">{art.date}</span>
                </div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] leading-5 sm:leading-6 line-clamp-2">
                  <a
                    href={buildHref(`/blog/${art.slug}`)}
                    onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                    className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-block py-0.5"
                  >
                    {art.title}
                  </a>
                </h3>
                <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] leading-6 flex-1 line-clamp-2 sm:line-clamp-none">{art.excerpt}</p>
                <a
                  href={buildHref(`/blog/${art.slug}`)}
                  onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                  className="self-start text-xs font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline inline-flex items-center gap-1 py-1.5 mt-0.5"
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
      <section className="below-fold-auto max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
        <div>
          <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">تجربه خرید مشتریان ما</h2>
          <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-1">
            دیدگاه خریداران واقعی درباره اصالت کالا، سرعت ارسال و پشتیبانی پس از فروش
          </p>
        </div>

        <div className="relative flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
          {CUSTOMER_TESTIMONIALS.map((item) => (
            <div
              key={item.id}
              className="w-[268px] shrink-0 snap-start md:w-auto bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-6 space-y-3 sm:space-y-4 flex flex-col"
            >
              <Quote className="w-4 h-4 sm:w-5 sm:h-5 text-[#576071] dark:text-[#8E99AA]" strokeWidth={1.5} />
              <p className="text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] leading-6 sm:leading-7 flex-1">{item.quote}</p>
              <div className="flex items-center gap-3 pt-2.5 sm:pt-3 border-t border-[#E4E8EE] dark:border-[#242E3E]">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#F1F3F6] dark:bg-[#1C2432] text-[#11161E] dark:text-[#F0F4F8] font-semibold text-xs flex items-center justify-center shrink-0">
                  {item.initials}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">{item.name}</p>
                  <p className="text-[11px] text-[#576071] dark:text-[#8E99AA]">{item.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}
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
          <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">بازدیدهای اخیر شما</h2>
          <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] mt-1">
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
