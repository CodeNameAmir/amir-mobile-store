import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Award,
  BatteryCharging,
  ChevronLeft,
  ChevronRight,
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
import type { BlogPostItem, BrandId, CategoryId } from '../types/store';
import { resolveHomeSlidesForStorefront } from '../utils/homeSlider';
import { formatOfferCountdownParts, getDailyOfferRemainingSeconds } from '../utils/mobileNav';
import { UI_EASE } from '../utils/motionHelpers';
import {
  extractAvailableBrands,
  filterAndSortProducts,
  formatPersianDate,
  toPersianDigits,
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

export const HomePage: React.FC = () => {
  const {
    products,
    productsLoading,
    categories,
    brands,
    homeSlides,
    buildHref,
    handleLinkClick,
    navigateToCatalog,
  } = useStore();
  const [popularBrand, setPopularBrand] = useState<'ALL' | BrandId>('ALL');
  const [activeSlide, setActiveSlide] = useState(0);
  const [hasInteractedWithSlider, setHasInteractedWithSlider] = useState(false);
  const [sliderPaused, setSliderPaused] = useState(false);
  const [blogPosts, setBlogPosts] = useState<BlogPostItem[]>([]);
  const [offerSecondsLeft, setOfferSecondsLeft] = useState<number>(() =>
    getDailyOfferRemainingSeconds()
  );
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setOfferSecondsLeft(getDailyOfferRemainingSeconds());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const offerCountdown = useMemo(
    () => formatOfferCountdownParts(offerSecondsLeft),
    [offerSecondsLeft]
  );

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
      setHasInteractedWithSlider(true);
      setActiveSlide((prev) => (prev + 1) % promoSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [promoSlides.length, sliderPaused]);

  useEffect(() => {
    if (typeof window === 'undefined' || promoSlides.length <= 1) return;
    const timer = window.setTimeout(() => {
      for (const slide of promoSlides.slice(1)) {
        if (slide.image) {
          const img = new Image();
          img.src = slide.image;
        }
      }
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [promoSlides]);

  const safeSlideIndex = promoSlides.length > 0 ? activeSlide % promoSlides.length : 0;
  const currentSlide = promoSlides[safeSlideIndex] || null;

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

  return (
    <div className="space-y-5 sm:space-y-10 md:space-y-14 pb-4">
      {/* Promotional Banner Slider (Compact Single-Row on Mobile, Full Hero on Desktop) */}
      {currentSlide && (
        <section
          className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 pt-2.5 sm:pt-5 md:pt-7"
          onMouseEnter={() => setSliderPaused(true)}
          onMouseLeave={() => setSliderPaused(false)}
        >
          <div
            data-testid="home-promo-slider"
            onTouchStart={handleSliderTouchStart}
            onTouchEnd={handleSliderTouchEnd}
            className="relative rounded-2xl overflow-hidden bg-[#13171F] border border-[#232936] text-white"
          >
            <div className="flex flex-row items-center justify-between gap-3 px-3.5 py-3 min-h-[144px] sm:min-h-[188px] sm:px-6 sm:py-5 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8 lg:p-12">
              <div className="flex-1 min-w-0 lg:col-span-7 space-y-2 sm:space-y-3.5 lg:space-y-5 z-10">
                <motion.div
                  key={currentSlide.id}
                  initial={hasInteractedWithSlider ? { opacity: 0.01, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: UI_EASE }}
                  className="space-y-1.5 sm:space-y-3 lg:space-y-5"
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
                </motion.div>
              </div>

              <div className="w-[104px] sm:w-[164px] lg:w-full lg:col-span-5 shrink-0 flex flex-col items-center lg:items-end">
                <motion.div
                  key={`${currentSlide.id}-card`}
                  initial={hasInteractedWithSlider ? { opacity: 0.01, scale: 0.97 } : false}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.28, ease: UI_EASE }}
                  className="relative w-[104px] sm:w-[164px] lg:w-full lg:max-w-[440px] rounded-xl overflow-hidden bg-[#1B212C] border border-white/10"
                >
                  <a
                    href={buildHref(currentSlide.ctaHref)}
                    onClick={(e) => handleLinkClick(e, currentSlide.ctaHref)}
                    aria-label={currentSlide.captionTitle}
                    className="block h-[108px] sm:h-[146px] lg:h-auto lg:aspect-[4/3] w-full overflow-hidden"
                  >
                    <SmartImage
                      src={currentSlide.image}
                      alt={currentSlide.title}
                      loading="eager"
                      fetchPriority="high"
                      optimizeWidth={880}
                      sizes="(max-width: 640px) 104px, (max-width: 1024px) 164px, 440px"
                      width={880}
                      height={660}
                      containerClassName={
                        currentSlide.image.includes('dkstatics-public.digikala.com')
                          ? 'w-full h-full bg-white'
                          : 'w-full h-full bg-[#1B212C]'
                      }
                      className={
                        currentSlide.image.includes('dkstatics-public.digikala.com')
                          ? 'w-full h-full object-contain p-1.5 sm:p-2 lg:p-3'
                          : 'w-full h-full object-cover'
                      }
                    />
                  </a>
                  <div className="hidden lg:flex p-3.5 bg-[#161B24] border-t border-white/10 items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{currentSlide.captionTitle}</p>
                      {currentSlide.captionSub && (
                        <p className="text-[11px] text-[#94A3B8] tabular-nums-fa mt-0.5 truncate">
                          {currentSlide.captionSub}
                        </p>
                      )}
                    </div>
                    {currentSlide.discountBadge && (
                      <span className="px-2.5 py-1 rounded-md bg-[#A84500] text-white text-[11px] font-medium tabular-nums-fa shrink-0">
                        {currentSlide.discountBadge}
                      </span>
                    )}
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Single-row Compact Navigation Controls (shared across Mobile & Desktop) */}
            {promoSlides.length > 1 && (
              <div className="px-3.5 py-1.5 sm:px-6 sm:py-2.5 lg:px-12 lg:py-3 border-t border-white/10 bg-[#0F131A]/75 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    data-testid="promo-slider-prev"
                    onClick={() => {
                      setHasInteractedWithSlider(true);
                      setActiveSlide((prev) => (prev - 1 + promoSlides.length) % promoSlides.length);
                    }}
                    aria-label="اسلاید قبلی"
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.6} />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    data-testid="promo-slider-next"
                    onClick={() => {
                      setHasInteractedWithSlider(true);
                      setActiveSlide((prev) => (prev + 1) % promoSlides.length);
                    }}
                    aria-label="اسلاید بعدی"
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.6} />
                  </motion.button>
                  <span
                    dir="ltr"
                    data-testid="promo-slider-counter"
                    className="text-[11px] sm:text-xs font-medium text-[#CBD5E1] mr-1 tabular-nums-fa inline-block"
                  >
                    {toPersianDigits(safeSlideIndex + 1)} / {toPersianDigits(promoSlides.length)}
                  </span>
                </div>

                <div className="flex items-center gap-0.5">
                  {promoSlides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => {
                        setHasInteractedWithSlider(true);
                        setActiveSlide(idx);
                      }}
                      aria-label={`نمایش بنر ${toPersianDigits(idx + 1)}`}
                      className="group h-6 min-w-[20px] px-1 inline-flex items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    >
                      <span
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          idx === safeSlideIndex
                            ? 'w-5 sm:w-6 bg-white opacity-100'
                            : 'w-1.5 bg-white opacity-40 group-hover:opacity-70'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!sliderPaused && promoSlides.length > 1 && (
              <motion.div
                key={`slide-progress-${safeSlideIndex}`}
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 6, ease: 'linear' }}
                style={{ transformOrigin: 'right center' }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#60A5FA]/70"
              />
            )}
          </div>
        </section>
      )}

      {/* Digikala-Style Quick Category & Shortcut Icon Strip (Mobile Only) */}
      <section aria-label="دسترسی سریع دسته‌بندی‌ها" className="md:hidden px-3">
        <div className="flex items-start gap-3 overflow-x-auto no-scrollbar py-1">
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
            <span className="w-12 h-12 rounded-full bg-[#FEF2F2] border-2 border-[#D92D20]/25 text-[#D92D20] flex items-center justify-center">
              <Percent className="w-5 h-5" strokeWidth={1.8} />
            </span>
            <span className="text-[11px] font-medium text-[#11161E] leading-tight line-clamp-2">
              شگفت‌انگیز
            </span>
          </a>

          {activeCategories.map((cat) => (
            <a
              key={`mob-strip-${cat.id}`}
              href={buildHref(`/catalog?cat=${encodeURIComponent(cat.slug)}`)}
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault();
                  navigateToCatalog({ category: cat.slug as CategoryId });
                }
              }}
              className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 text-center"
            >
              {cat.image ? (
                <span className="w-12 h-12 rounded-full bg-white border border-[#E4E8EE] p-1 overflow-hidden flex items-center justify-center shadow-xs">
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
                <span className="w-12 h-12 rounded-full bg-[#F1F3F6] border border-[#E4E8EE] text-[#1453D6] flex items-center justify-center">
                  {CATEGORY_ICONS[cat.slug] ?? <Smartphone className="w-5 h-5" strokeWidth={1.5} />}
                </span>
              )}
              <span className="text-[11px] font-medium text-[#11161E] leading-tight line-clamp-2">
                {cat.label}
              </span>
            </a>
          ))}

          <a
            href={buildHref('/compare')}
            onClick={(e) => handleLinkClick(e, '/compare')}
            className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 text-center"
          >
            <span className="w-12 h-12 rounded-full bg-[#EEF3FC] border border-[#D4E2FA] text-[#1453D6] flex items-center justify-center">
              <Scale className="w-5 h-5" strokeWidth={1.6} />
            </span>
            <span className="text-[11px] font-medium text-[#11161E] leading-tight line-clamp-2">
              مقایسه
            </span>
          </a>
        </div>
      </section>

      {/* Amazing Deals Shelf (Digikala Incredible Offers Horizontal Strip on Mobile, Neutral Grid on Desktop) */}
      <section className="max-w-[1440px] mx-auto px-0 md:px-4 lg:px-8">
        <div
          data-testid="home-amazing-deals-shelf"
          className="bg-[#D92D20] md:bg-[#F1F3F6] md:border md:border-[#E4E8EE] md:rounded-2xl px-3 py-4 sm:p-6 md:p-8 space-y-3.5 md:space-y-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="hidden md:flex w-11 h-11 rounded-xl bg-[#FDF1E8] border border-[#F5D6BE] text-[#A84500] items-center justify-center shrink-0">
                <Tag className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div className="flex items-center gap-2 md:block min-w-0">
                <span className="md:hidden w-7 h-7 rounded-lg bg-white/15 text-white flex items-center justify-center shrink-0">
                  <Percent className="w-4 h-4" strokeWidth={2} />
                </span>
                <div>
                  <h2 className="text-[15px] sm:text-xl md:text-2xl font-bold md:font-semibold text-white md:text-[#11161E] truncate">
                    پیشنهاد شگفت‌انگیز
                  </h2>
                  <p className="hidden md:block text-xs sm:text-sm text-[#4A5464] mt-0.5">
                    تخفیف‌های محدود روی گوشی‌های پرچمدار و تجهیزات جانبی اورجینال
                  </p>
                </div>
              </div>

              {/* Digikala-style live countdown on mobile */}
              <div
                dir="ltr"
                aria-label="زمان باقی‌مانده پیشنهاد شگفت‌انگیز"
                className="flex md:hidden items-center gap-1 text-[11px] font-bold text-[#11161E] tabular-nums-fa shrink-0"
              >
                <span className="bg-white rounded px-1.5 py-0.5 leading-none">{offerCountdown.hours}</span>
                <span className="text-white">:</span>
                <span className="bg-white rounded px-1.5 py-0.5 leading-none">{offerCountdown.minutes}</span>
                <span className="text-white">:</span>
                <span className="bg-white rounded px-1.5 py-0.5 leading-none">{offerCountdown.seconds}</span>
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 md:px-4 md:py-2 rounded-lg bg-white/15 md:bg-white border border-white/25 md:border-[#E4E8EE] md:hover:border-[#1453D6] text-white md:text-[#11161E] md:hover:text-[#1453D6] text-[11px] sm:text-xs md:text-sm font-semibold md:font-medium transition-colors shrink-0 whitespace-nowrap"
            >
              <span className="md:hidden">همه</span>
              <span className="hidden md:inline">مشاهده همه تخفیف‌ها</span>
              <ArrowLeft className="w-3.5 h-3.5 md:w-4 md:h-4" strokeWidth={1.6} />
            </a>
          </div>

          <div
            data-testid={productsLoading ? 'home-deals-skeleton' : undefined}
            aria-busy={productsLoading || undefined}
            className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0"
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
                    className="w-[164px] sm:w-[205px] shrink-0 snap-start md:w-auto border-transparent md:border-[#E4E8EE]"
                  />
                ))}
          </div>
        </div>
      </section>

      {/* Dedicated Special Discounts Strip (Compact on Mobile) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div
          data-testid="special-discounts-banner"
          className="rounded-xl md:rounded-2xl bg-white border border-[#E4E8EE] p-4 sm:p-6 md:p-8 flex flex-row md:flex-row lg:items-center justify-between gap-3 sm:gap-6"
        >
          <div className="space-y-1.5 md:space-y-2 max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 md:px-2.5 md:py-1 rounded-md bg-[#FDF1E8] border border-[#F5D6BE] text-[#A84500] text-[11px] md:text-xs font-medium">
              <Tag className="w-3 h-3 md:w-3.5 md:h-3.5" strokeWidth={1.5} />
              <span>تخفیف‌های فصلی فروشگاه امیر</span>
            </div>
            <h2 className="text-sm sm:text-lg md:text-2xl font-semibold text-[#11161E] leading-snug">
              تا ۱۵٪ تخفیف نقدی روی پرچمداران و تجهیزات جانبی منتخب
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] leading-6">
              تمامی محصولات دارای برچسب پیشنهاد شگفت‌انگیز با ارسال رایگان بالای سقف سفارش، گارانتی ۱۸ ماهه و تضمین اصالت عرضه می‌شوند.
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
              className="h-9 md:h-11 px-3 md:px-5 rounded-lg bg-[#13171F] hover:bg-[#1453D6] text-white font-semibold text-[11px] md:text-sm inline-flex items-center gap-1.5 md:gap-2 transition-colors whitespace-nowrap"
            >
              <span className="sm:hidden">لیست تخفیف‌ها</span>
              <span className="hidden sm:inline">مشاهده لیست تخفیف‌های ویژه</span>
              <ArrowLeft className="w-3.5 h-3.5 md:w-4 md:h-4" strokeWidth={1.5} />
            </a>
          </div>
        </div>
      </section>

      {/* Dynamic Category Grid (Desktop & Tablet — mobile uses compact icon strip above) */}
      <section className="hidden md:block max-w-[1440px] mx-auto px-4 lg:px-8 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#11161E]">
              دسته‌بندی‌های تخصصی فروشگاه
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5464] mt-1">
              دسترسی سریع به اکوسیستم کامل موبایل و گجت‌های هوشمند
            </p>
          </div>
          <a
            href={buildHref('/catalog')}
            onClick={(e) => handleLinkClick(e, '/catalog')}
            className="text-xs sm:text-sm font-medium text-[#1453D6] hover:underline inline-flex items-center gap-1 py-1.5"
          >
            <span>همه محصولات</span>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 sm:gap-4">
          {activeCategories.map((cat) => (
            <a
              key={cat.id}
              href={buildHref(`/catalog?cat=${encodeURIComponent(cat.slug)}`)}
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault();
                  navigateToCatalog({ category: cat.slug as CategoryId });
                }
              }}
              className="group card-lift bg-white rounded-xl border border-[#E4E8EE] hover:border-[#C5CEDB] hover:shadow-sm p-4 text-center flex flex-col items-center gap-3"
            >
              {cat.image ? (
                <div className="w-14 h-14 rounded-lg bg-[#F3F5F8] overflow-hidden border border-[#E4E8EE] shrink-0">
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
                <div className="w-12 h-12 rounded-lg bg-[#F3F5F8] group-hover:bg-[#1453D6] text-[#4A5464] group-hover:text-white flex items-center justify-center transition-colors">
                  {CATEGORY_ICONS[cat.slug] ?? <Smartphone className="w-5 h-5" strokeWidth={1.5} />}
                </div>
              )}
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#11161E] group-hover:text-[#1453D6] transition-colors">{cat.label}</p>
                <p className="text-[11px] text-[#576071] mt-0.5 line-clamp-1">{cat.subtitle}</p>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Popular Brands Strip (Horizontal Scroll on Mobile) */}
      {popularBrandsList.length > 0 && (
        <section
          data-testid="home-popular-brands"
          className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E]">
                برندهای محبوب
              </h2>
              <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] mt-1">
                مرور سریع گوشی‌ها و لوازم جانبی بر اساس برندهای معتبر جهانی با گارانتی رسمی
              </p>
            </div>
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="text-xs sm:text-sm font-medium text-[#1453D6] hover:underline inline-flex items-center gap-1 py-1 shrink-0"
            >
              <span>مشاهده همه</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </a>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-4 lg:grid-cols-8 md:gap-3 md:overflow-visible md:pb-0">
            {popularBrandsList.map((brand) => (
              <a
                key={brand.id}
                href={buildHref(`/catalog?brand=${encodeURIComponent(brand.name)}`)}
                data-testid={`popular-brand-card-${brand.name.toLowerCase()}`}
                onClick={(e) => {
                  if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                    e.preventDefault();
                    navigateToCatalog({ brand: brand.name });
                  }
                }}
                className="group w-[108px] shrink-0 snap-start md:w-auto bg-white rounded-xl border border-[#E4E8EE] hover:border-[#1453D6] hover:shadow-sm p-3 sm:p-4 flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 transition-colors"
              >
                {brand.logoUrl ? (
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#F3F5F8] border border-[#E4E8EE] overflow-hidden flex items-center justify-center shrink-0">
                    <SmartImage
                      src={brand.logoUrl}
                      alt={brand.labelFa || brand.name}
                      optimizeWidth={120}
                      width={44}
                      height={44}
                      className="w-full h-full object-contain p-1.5"
                    />
                  </div>
                ) : (
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#F3F5F8] group-hover:bg-[#EEF3FC] border border-[#E4E8EE] group-hover:border-[#D4E2FC] text-[#11161E] group-hover:text-[#1453D6] flex items-center justify-center font-mono text-xs font-semibold tracking-wide transition-colors shrink-0">
                    {brand.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 w-full space-y-0.5">
                  <p className="text-xs sm:text-sm font-semibold text-[#11161E] group-hover:text-[#1453D6] truncate transition-colors">
                    {brand.labelFa || brand.name}
                  </p>
                  <p className="text-[10px] sm:text-[11px] font-mono text-[#576071] truncate">{brand.name}</p>
                  <p className="text-[10px] sm:text-[11px] text-[#4A5464] tabular-nums-fa">
                    {brand.productCount > 0
                      ? `${toPersianDigits(brand.productCount)} کالا`
                      : 'کاتالوگ رسمی'}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Newest Arrivals Shelf (Horizontal Scroll on Mobile) */}
      {(productsLoading || newestProducts.length > 0) && (
        <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E]">
                جدیدترین محصولات
              </h2>
              <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] mt-1">
                تازه‌ترین کالاهای اضافه‌شده و موجود در انبار با گارانتی رسمی
              </p>
            </div>
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="text-xs sm:text-sm font-medium text-[#1453D6] hover:underline inline-flex items-center gap-1 py-1 shrink-0"
            >
              <span>مشاهده همه</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </a>
          </div>

          <div
            aria-busy={productsLoading || undefined}
            className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0"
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
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E]">
              پرطرفدارترین گوشی‌های هوشمند
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] mt-1">
              پرفروش‌ترین مدل‌های اپل، سامسونگ، شیائومی و هواوی با رجیستری قطعی
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setPopularBrand('ALL')}
              className={`relative px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full md:rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                popularBrand === 'ALL'
                  ? 'text-white'
                  : 'bg-white border border-[#E4E8EE] text-[#4A5464] hover:border-[#C5CEDB] hover:text-[#11161E]'
              }`}
            >
              {popularBrand === 'ALL' && (
                <motion.span
                  layoutId="home-brand-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full md:rounded-lg bg-[#1453D6]"
                />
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
                  onClick={() => setPopularBrand(bName)}
                  className={`relative px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full md:rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white'
                      : 'bg-white border border-[#E4E8EE] text-[#4A5464] hover:border-[#C5CEDB] hover:text-[#11161E]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="home-brand-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full md:rounded-lg bg-[#1453D6]"
                    />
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
          className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0"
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

      {/* Anker GaN Accessories Promo Banner */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-4 sm:p-8 lg:p-10 space-y-2.5 sm:space-y-4 flex flex-col justify-center">
            <div className="self-start inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF3FC] text-[#1453D6] text-[11px] sm:text-xs font-medium">
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
              <span>اکوسیستم انرژی و فست شارژ انکر (Anker GaNPrime)</span>
            </div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E] leading-snug">
              حفاظت از سلامت باتری گوشی پرچمدار با شارژرهای استاندارد
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5464] leading-6 sm:leading-7 max-w-xl">
              مجموعه کامل آداپتورهای ۶۵ وات GaN و پاوربانک‌های ۱۴۰ واتی انکر با گارانتی ۱۸ ماهه تعویض و تاییدیه MFi اپل آماده ارسال است.
            </p>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1 sm:pt-2">
              <a
                href={buildHref('/product/anker-prime-powerbank-24000')}
                onClick={(e) => handleLinkClick(e, '/product/anker-prime-powerbank-24000')}
                className="h-9 sm:h-10 px-4 sm:px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors"
              >
                <span>مشاهده پاوربانک ۲۴۰۰۰ انکر</span>
                <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
              </a>
              <a
                href={buildHref('/catalog?cat=chargers')}
                onClick={(e) => handleLinkClick(e, '/catalog?cat=chargers')}
                className="h-9 sm:h-10 px-4 sm:px-5 rounded-lg bg-[#F1F3F6] hover:bg-[#EAECEF] text-[#11161E] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
              >
                همه شارژرها و پاوربانک‌ها
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 h-44 sm:h-64 lg:h-auto lg:min-h-[280px] bg-[#F3F5F8] border-t lg:border-t-0 lg:border-r border-[#E4E8EE]">
            <SmartImage
              src={STORE_ASSETS.ankerCharger}
              alt="شارژر و پاوربانک انکر سری GaN"
              optimizeWidth={720}
              sizes="(max-width: 1024px) 92vw, 680px"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Installments, Trade-In & Comparison Services Banner */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div className="rounded-2xl bg-[#F1F3F6] border border-[#E4E8EE] p-4 sm:p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-1.5 sm:space-y-2 max-w-2xl">
            <p className="text-[11px] sm:text-xs font-medium text-[#1453D6]">
              ابزارهای برنامه‌ریزی خرید در فروشگاه موبایل امیر
            </p>
            <h2 className="text-base sm:text-lg md:text-2xl font-semibold text-[#11161E]">
              خرید اقساطی منعطف، معاوضه گوشی کارکرده و مقایسه فنی دقیق
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5464] leading-6">
              پیش از انتخاب نهایی، مشخصات فنی تا ۳ محصول را کنار هم مقایسه کنید یا قسط ماهانه و مبلغ کسرشده از طرح تعویض گوشی قبلی خود را آنلاین محاسبه نمایید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            <a
              href={buildHref('/installments')}
              onClick={(e) => handleLinkClick(e, '/installments')}
              className="h-9 sm:h-10 px-4 sm:px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors"
            >
              <span>محاسبه‌گر اقساط و تعویض</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </a>
            <a
              href={buildHref('/compare')}
              onClick={(e) => handleLinkClick(e, '/compare')}
              className="h-9 sm:h-10 px-4 sm:px-5 rounded-lg bg-white hover:bg-[#EEF3FC] border border-[#DCE1E8] text-[#11161E] hover:text-[#1453D6] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
            >
              مقایسه تخصصی موبایل‌ها
            </a>
          </div>
        </div>
      </section>

      {/* Why Amir Mobile (Horizontal Scroll on Mobile) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8">
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-3 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0">
          <div className="w-[258px] shrink-0 snap-start md:w-auto bg-white rounded-xl border border-[#E4E8EE] p-4 sm:p-6 space-y-2 sm:space-y-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#F1F3F6] text-[#4A5464] flex items-center justify-center">
              <ShieldCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[#11161E]">استعلام آنی رجیستری و همتا</h3>
            <p className="text-xs text-[#4A5464] leading-6">
              پیش از تحویل کالا، شناسه IMEI در فاکتور رسمی درج شده و انتقال مالکیت در سامانه همتا به شماره خریدار انجام می‌شود.
            </p>
          </div>

          <div className="w-[258px] shrink-0 snap-start md:w-auto bg-white rounded-xl border border-[#E4E8EE] p-4 sm:p-6 space-y-2 sm:space-y-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#F1F3F6] text-[#4A5464] flex items-center justify-center">
              <Truck className="w-4.5 h-4.5 sm:w-5 sm:h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[#11161E]">ارسال سریع تیپاکس، پست پیشتاز و پیک تهران</h3>
            <p className="text-xs text-[#4A5464] leading-6">
              سفارش‌های شهر تهران با پیک موتوری فوری (بازه ۳ ساعته) و سفارش‌های سایر شهرها با تیپاکس یا پست پیشتاز بیمه‌شده و کد رهگیری آنلاین ارسال می‌شوند.
            </p>
          </div>

          <div className="w-[258px] shrink-0 snap-start md:w-auto bg-white rounded-xl border border-[#E4E8EE] p-4 sm:p-6 space-y-2 sm:space-y-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#F1F3F6] text-[#4A5464] flex items-center justify-center">
              <Award className="w-4.5 h-4.5 sm:w-5 sm:h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[#11161E]">۷ روز مهلت تعویض و پشتیبانی</h3>
            <p className="text-xs text-[#4A5464] leading-6">
              تمامی کالاها با ۷ روز مهلت بررسی و بازگشت در صورت مغایرت فنی، به‌همراه پشتیبانی تخصصی از طریق تیکت حساب کاربری ارائه می‌شوند.
            </p>
          </div>
        </div>
      </section>

      {/* Recently Viewed Products Shelf */}
      <RecentlyViewedHomeStrip />

      {/* Tech Magazine Articles (Horizontal Scroll on Mobile) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E]">مجله تخصصی موبایل امیر</h2>
            <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] mt-1">
              نقد و بررسی پرچمداران و راهنمای خرید دقیق
            </p>
          </div>
          <a
            href={buildHref('/blog')}
            onClick={(e) => handleLinkClick(e, '/blog')}
            className="text-xs sm:text-sm font-medium text-[#1453D6] hover:underline inline-flex items-center gap-1 py-1 shrink-0"
          >
            <span>مشاهده همه</span>
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
          </a>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
          {(blogPosts.length > 0
            ? blogPosts.map((post) => ({
                id: post.id,
                slug: post.slug,
                tag: post.category,
                date: `${formatPersianDate(post.publishedAt)} · زمان مطالعه: ${toPersianDigits(post.readingTimeMinutes)} دقیقه`,
                title: post.title,
                excerpt: post.excerpt,
                image: resolveBlogCoverImage(post.coverImage),
              }))
            : TECH_ARTICLES.map((art) => ({
                id: art.id,
                slug: art.slug,
                tag: art.tag,
                date: art.date,
                title: art.title,
                excerpt: art.excerpt,
                image: art.image,
              }))
          ).map((art) => (
            <article
              key={art.id}
              className="group card-lift w-[264px] shrink-0 snap-start md:w-auto bg-white rounded-xl border border-[#E4E8EE] overflow-hidden flex flex-col hover:border-[#C5CEDB] hover:shadow-md"
            >
              <a
                href={buildHref(`/blog/${art.slug}`)}
                onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                className="aspect-[16/9] bg-[#F3F5F8] overflow-hidden block"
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
                <div className="flex items-center justify-between text-[11px] text-[#576071] gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#EEF3FC] text-[#1453D6] font-medium shrink-0">
                    {art.tag}
                  </span>
                  <span className="truncate">{art.date}</span>
                </div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#11161E] leading-5 sm:leading-6 line-clamp-2">
                  <a
                    href={buildHref(`/blog/${art.slug}`)}
                    onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                    className="hover:text-[#1453D6] transition-colors inline-block py-0.5"
                  >
                    {art.title}
                  </a>
                </h3>
                <p className="text-xs text-[#4A5464] leading-6 flex-1 line-clamp-2 sm:line-clamp-none">{art.excerpt}</p>
                <a
                  href={buildHref(`/blog/${art.slug}`)}
                  onClick={(e) => handleLinkClick(e, `/blog/${art.slug}`)}
                  className="self-start text-xs font-medium text-[#1453D6] hover:underline inline-flex items-center gap-1 py-1 mt-0.5"
                >
                  <span>مطالعه مقاله</span>
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Customer Testimonials (Horizontal Scroll on Mobile) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-6">
        <div>
          <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E]">تجربه خرید مشتریان ما</h2>
          <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] mt-1">
            دیدگاه خریداران واقعی درباره اصالت کالا، سرعت ارسال و پشتیبانی پس از فروش
          </p>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 no-scrollbar md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
          {CUSTOMER_TESTIMONIALS.map((item) => (
            <div
              key={item.id}
              className="w-[268px] shrink-0 snap-start md:w-auto bg-white rounded-xl border border-[#E4E8EE] p-4 sm:p-6 space-y-3 sm:space-y-4 flex flex-col"
            >
              <Quote className="w-4 h-4 sm:w-5 sm:h-5 text-[#576071]" strokeWidth={1.5} />
              <p className="text-xs sm:text-sm text-[#11161E] leading-6 sm:leading-7 flex-1">{item.quote}</p>
              <div className="flex items-center gap-3 pt-2.5 sm:pt-3 border-t border-[#E4E8EE]">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#F1F3F6] text-[#11161E] font-semibold text-xs flex items-center justify-center shrink-0">
                  {item.initials}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#11161E]">{item.name}</p>
                  <p className="text-[11px] text-[#576071]">{item.role}</p>
                </div>
              </div>
            </div>
          ))}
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
    <section className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 space-y-3 sm:space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-xl md:text-2xl font-semibold text-[#11161E]">بازدیدهای اخیر شما</h2>
          <p className="hidden sm:block text-xs sm:text-sm text-[#4A5464] mt-1">
            بازگشت سریع به محصولاتی که اخیراً بررسی کرده‌اید
          </p>
        </div>
      </div>
      <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 lg:gap-5 md:overflow-visible md:pb-0">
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
