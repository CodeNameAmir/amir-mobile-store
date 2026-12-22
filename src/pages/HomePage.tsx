import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BatteryCharging,
  Calculator,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  Gamepad2,
  Headphones,
  Quote,
  Scale,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
  Tablet,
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
  phones: <Smartphone className="w-5 h-5" strokeWidth={1.6} />,
  tablets: <Tablet className="w-5 h-5" strokeWidth={1.6} />,
  smartwatches: <Watch className="w-5 h-5" strokeWidth={1.6} />,
  audio: <Headphones className="w-5 h-5" strokeWidth={1.6} />,
  chargers: <BatteryCharging className="w-5 h-5" strokeWidth={1.6} />,
  cases: <Shield className="w-5 h-5" strokeWidth={1.6} />,
  gaming: <Gamepad2 className="w-5 h-5" strokeWidth={1.6} />,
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
      className="max-w-[1440px] mx-auto px-4 lg:px-8"
    >
      <div className={`grid gap-4 ${banners.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        {banners.map((banner) => {
          const safeImg = sanitizeAssetUrl(banner.imageUrl);
          const safeLink = sanitizeLinkUrl(banner.linkUrl);
          const isExt = safeLink ? isExternalHttpUrl(safeLink) : false;
          return (
            <div
              key={banner.id}
              className="rounded-2xl bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] p-5 flex items-center justify-between gap-4 overflow-hidden transition-shadow hover:shadow-md"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                {banner.badgeText && (
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-[11px] font-semibold">
                    {banner.badgeText}
                  </span>
                )}
                <h2 className="text-sm sm:text-base font-bold text-[#111114] dark:text-[#F8F9FA] line-clamp-1">
                  {banner.title}
                </h2>
                {banner.subtitle && (
                  <p className="text-xs text-[#63666E] dark:text-[#8C919C] line-clamp-2 leading-6">
                    {banner.subtitle}
                  </p>
                )}
                {safeLink && (
                  <a
                    href={isExt ? safeLink : buildHref(safeLink)}
                    target={isExt ? '_blank' : undefined}
                    rel={isExt ? 'noopener noreferrer' : undefined}
                    onClick={isExt ? undefined : (e) => handleLinkClick(e, safeLink)}
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                  >
                    <span>{banner.ctaLabel || 'مشاهده'}</span>
                    {isExt ? (
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} />
                    ) : (
                      <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
                    )}
                  </a>
                )}
              </div>
              {safeImg && (
                <div className="w-24 h-20 sm:w-32 sm:h-24 rounded-xl overflow-hidden bg-[#F6F7F9] dark:bg-[#18181B] border border-[#E4E6EB] dark:border-[#27272A] shrink-0">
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

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  buildHref: (to: string) => string;
  handleLinkClick: (e: React.MouseEvent<HTMLAnchorElement>, to: string) => void;
  accent?: 'emerald' | 'coral' | 'neutral';
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  eyebrow,
  actionLabel,
  actionHref,
  onAction,
  buildHref,
  handleLinkClick,
  accent = 'neutral',
}) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
    <div className="space-y-1">
      {eyebrow && (
        <p
          className={`text-[11px] font-bold tracking-wide ${
            accent === 'coral'
              ? 'text-[#E11D48] dark:text-[#FB7185]'
              : accent === 'emerald'
              ? 'text-[var(--accent)] dark:text-[var(--accent)]'
              : 'text-[#63666E] dark:text-[#8C919C]'
          }`}
        >
          {eyebrow}
        </p>
      )}
      <h2 className="text-lg sm:text-2xl font-extrabold text-[#111114] dark:text-[#F8F9FA] tracking-tight">
        {title}
      </h2>
      {subtitle && (
        <p className="text-xs sm:text-sm text-[#63666E] dark:text-[#8C919C]">{subtitle}</p>
      )}
    </div>
    {actionLabel && actionHref ? (
      <a
        href={buildHref(actionHref)}
        onClick={(e) => handleLinkClick(e, actionHref)}
        className="self-start sm:self-auto inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent)] transition-colors whitespace-nowrap"
      >
        <span>{actionLabel}</span>
        <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
      </a>
    ) : actionLabel && onAction ? (
      <button
        type="button"
        onClick={onAction}
        className="self-start sm:self-auto inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent)] transition-colors whitespace-nowrap"
      >
        <span>{actionLabel}</span>
        <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
      </button>
    ) : null}
  </div>
);

export const HomePage: React.FC = () => {
  const {
    products,
    productsLoading,
    categories,
    brands,
    homeSlides,
    storeSettings,
    recentlyViewedIds,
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
    () =>
      products
        .filter((p) => (p.isFeaturedDeal || (p.discountPercent ?? 0) > 0) && p.inStock)
        .slice(0, 4),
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

  const recentlyViewedProducts = useMemo(() => {
    if (!Array.isArray(recentlyViewedIds) || recentlyViewedIds.length === 0) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return recentlyViewedIds
      .map((id) => byId.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 4);
  }, [products, recentlyViewedIds]);

  const displayedArticles = useMemo(() => {
    if (blogPosts.length > 0) {
      return blogPosts.map((post) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt || '',
        category: post.category || 'مجله تخصصی',
        date: post.publishedAt ? formatPersianDate(post.publishedAt, numeralMode) : '',
        image: resolveBlogCoverImage(post.coverImage),
      }));
    }
    return TECH_ARTICLES.slice(0, 3).map((article) => ({
      id: article.id,
      slug: article.slug,
      title: article.title,
      excerpt: article.excerpt,
      category: article.tag,
      date: article.date,
      image: resolveBlogCoverImage(article.image),
    }));
  }, [blogPosts, numeralMode]);

  const handleSliderTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleSliderTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1 || promoSlides.length <= 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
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

  const goPrevSlide = () => {
    setHasInteractedWithSlider(true);
    setActiveSlide((prev) => (prev - 1 + promoSlides.length) % promoSlides.length);
  };

  const goNextSlide = () => {
    setHasInteractedWithSlider(true);
    setActiveSlide((prev) => (prev + 1) % promoSlides.length);
  };

  const trustItems = [
    {
      icon: ShieldCheck,
      title: 'ضمانت اصالت و رجیستری',
      desc: 'ثبت قانونی همتا و درج IMEI در فاکتور',
    },
    {
      icon: Truck,
      title: 'ارسال اکسپرس بیمه‌شده',
      desc: '۳ ساعته در تهران و پست پیشتاز سراسر کشور',
    },
    {
      icon: Award,
      title: 'گارانتی ۱۸ ماهه معتبر',
      desc: 'پشتیبانی واقعی و مهلت تست ۷ روزه',
    },
    {
      icon: Zap,
      title: 'مشاوره تخصصی خرید',
      desc: 'پاسخگویی سریع قبل و بعد از ثبت سفارش',
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-16 lg:space-y-20 pb-16 sm:pb-24">
      {/* Optional Holiday Notice */}
      {holidayBannerMessage && (
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 pt-4">
          <div
            data-testid="home-holiday-notice"
            role="status"
            className="rounded-2xl bg-[#FFF7ED] dark:bg-[#2C1810]/70 border border-[#FED7AA] dark:border-[#7C2D12] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#9A3412] dark:text-[#FDBA74]"
          >
            <CalendarX2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{holidayBannerMessage}</span>
          </div>
        </div>
      )}

      {/* Optional Top Banners */}
      {topBarBanners.length > 0 && (
        <div className="pt-4">
          <HomeBannerStrip
            banners={topBarBanners}
            placement="top_bar"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
          />
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          1. HERO — Clean Architectural Split Showcase + Integrated Trust Bar
          ───────────────────────────────────────────────────────────────── */}
      {hp?.showHeroSlider !== false && currentSlide && (
        <section
          aria-roledescription="carousel"
          aria-label="پیشنهادهای ویژه فروشگاه"
          className="max-w-[1440px] mx-auto px-4 lg:px-8 pt-4 sm:pt-6"
          onMouseEnter={() => setSliderPaused(true)}
          onMouseLeave={() => setSliderPaused(false)}
          onFocusCapture={() => setSliderPaused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setSliderPaused(false);
            }
          }}
        >
          <div className="rounded-[28px] sm:rounded-[32px] overflow-hidden border border-[#E4E6EB] dark:border-[#27272A] bg-white dark:bg-[#111114] shadow-[0_20px_60px_-28px_rgba(9,9,11,0.18)] dark:shadow-[0_28px_72px_-24px_rgba(0,0,0,0.85)]">
            <div
              data-testid="home-promo-slider"
              tabIndex={0}
              onKeyDown={handleSliderKeyDown}
              onTouchStart={handleSliderTouchStart}
              onTouchEnd={handleSliderTouchEnd}
              className="relative hero-stage text-white focus:outline-none overflow-hidden"
            >
              <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full bg-[var(--accent-bright)]/18 blur-3xl"
              />

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-6 md:gap-8 lg:gap-12 px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 min-h-[460px] md:min-h-[430px] lg:min-h-[450px]">
                {/* Text Column */}
                <div className="md:col-span-7 flex flex-col justify-center space-y-4 sm:space-y-5 order-2 md:order-1 md:h-[310px] lg:h-[330px]">
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] sm:text-xs font-medium text-[#E4E4E7] backdrop-blur-md">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-bright)]" aria-hidden="true" />
                      <span>{currentSlide.badge || 'فروشگاه تخصصی موبایل امیر'}</span>
                    </span>
                    {currentSlide.discountBadge && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E11D48] text-white text-[11px] font-bold tabular-nums-fa">
                        {formatDigits(currentSlide.discountBadge, numeralMode)}
                      </span>
                    )}
                  </div>

                  <div
                    key={currentSlide.id}
                    className={`${hasInteractedWithSlider ? 'ui-enter ' : ''}flex-1 flex flex-col justify-center space-y-3 sm:space-y-4`}
                  >
                    <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.28] tracking-tight text-white text-balance line-clamp-2 min-h-[2.56em]">
                      {currentSlide.title}
                    </h1>

                    <p className="text-xs sm:text-[15px] text-[#B4B8C2] max-w-xl leading-7 line-clamp-2 min-h-[3.5em]">
                      {currentSlide.subtitle || '\u00A0'}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href={buildHref(currentSlide.ctaHref)}
                        onClick={(e) => handleLinkClick(e, currentSlide.ctaHref)}
                        data-testid="promo-slider-cta"
                        className="btn-tap inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[50px] px-6 sm:px-8 rounded-full bg-white hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-extrabold shadow-lg transition-all whitespace-nowrap"
                      >
                        <ShoppingBag className="w-4 h-4" strokeWidth={2} />
                        <span>{currentSlide.ctaLabel}</span>
                      </a>

                      {currentSlide.secondaryLabel && currentSlide.secondaryHref && (
                        <a
                          href={buildHref(currentSlide.secondaryHref)}
                          onClick={(e) => handleLinkClick(e, currentSlide.secondaryHref)}
                          className="inline-flex items-center gap-1.5 min-h-[46px] sm:min-h-[50px] px-5 sm:px-6 rounded-full border border-white/20 bg-white/5 hover:bg-white/12 text-white text-xs sm:text-sm font-semibold backdrop-blur-md transition-all whitespace-nowrap"
                        >
                          <span>{currentSlide.secondaryLabel}</span>
                          <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Minimal Slider Controls */}
                  {promoSlides.length > 1 && (
                    <div className="flex items-center gap-4 pt-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={goPrevSlide}
                          data-testid="promo-slider-prev"
                          aria-label="اسلاید قبلی"
                          className="w-9 h-9 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={goNextSlide}
                          data-testid="promo-slider-next"
                          aria-label="اسلاید بعدی"
                          className="w-9 h-9 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {promoSlides.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            aria-label={`رفتن به اسلاید ${idx + 1}`}
                            onClick={() => {
                              setHasInteractedWithSlider(true);
                              setActiveSlide(idx);
                            }}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              idx === safeSlideIndex
                                ? 'w-7 bg-[var(--accent-bright)]'
                                : 'w-2 bg-white/25 hover:bg-white/45'
                            }`}
                          />
                        ))}
                      </div>

                      <span
                        data-testid="promo-slider-counter"
                        className="text-[11px] font-mono text-[#A1A1AA] tabular-nums-fa mr-auto md:mr-2"
                      >
                        {formatDigits(String(safeSlideIndex + 1).padStart(2, '0'), numeralMode)} /{' '}
                        {formatDigits(String(promoSlides.length).padStart(2, '0'), numeralMode)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Clean Product Showcase Stage (matte studio frame + mix-blend-multiply) */}
                <div className="md:col-span-5 flex justify-center md:justify-end order-1 md:order-2">
                  <div className="p-2 sm:p-2.5 rounded-[30px] bg-white/[0.08] border border-white/15 backdrop-blur-md shadow-[0_28px_60px_-16px_rgba(0,0,0,0.68)]">
                    <a
                      href={buildHref(currentSlide.ctaHref)}
                      onClick={(e) => handleLinkClick(e, currentSlide.ctaHref)}
                      aria-label={`مشاهده ${currentSlide.captionTitle}`}
                      className="group relative block w-[196px] sm:w-[254px] lg:w-[300px] aspect-square rounded-[22px] bg-[#E8EAEF] dark:bg-[#DFE2E8] overflow-hidden p-4 transition-transform duration-300 hover:scale-[1.02]"
                    >
                      {promoSlides.map((slide, idx) => {
                        const isActive = idx === safeSlideIndex;
                        const isMounted = isActive || mountedSlideIds.includes(slide.id);
                        if (!isMounted) return null;
                        return (
                          <div
                            key={slide.id}
                            aria-hidden={!isActive}
                            className={`absolute inset-0 p-4 transition-opacity duration-300 ${
                              isActive ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
                            }`}
                          >
                            <SmartImage
                              src={slide.image}
                              fallbackSrc={STORE_ASSETS.heroIphone}
                              alt={slide.title}
                              loading={idx === 0 ? 'eager' : 'lazy'}
                              fetchPriority={idx === 0 ? 'high' : 'auto'}
                              optimizeWidth={480}
                              sizes="(max-width: 640px) 196px, (max-width: 1024px) 254px, 300px"
                              width={360}
                              height={360}
                              containerClassName="w-full h-full bg-transparent"
                              className="w-full h-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                            />
                          </div>
                        );
                      })}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Integrated Minimal Trust Dock */}
            <div
              data-testid="hero-trust-strip"
              className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E4E6EB] dark:divide-[#27272A] bg-white dark:bg-[#111114]"
            >
              {trustItems.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="flex items-center gap-3 px-4 py-4 sm:px-6 sm:py-5"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F6F7F9] dark:bg-[#18181B] border border-[#E4E6EB] dark:border-[#27272A] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" strokeWidth={1.7} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-[13px] font-bold text-[#111114] dark:text-[#F8F9FA] truncate">
                      {title}
                    </p>
                    <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] line-clamp-1">
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          2. CATEGORIES — Modern Horizontal Bento Strip
          ───────────────────────────────────────────────────────────────── */}
      {activeCategories.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 lg:px-8 space-y-5">
          <SectionHeader
            eyebrow="کاوش سریع"
            title="دسته‌بندی محصولات"
            actionLabel="همه محصولات"
            actionHref="/catalog"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
            accent="emerald"
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
            {activeCategories.slice(0, 7).map((cat) => {
              const catHref = `/category/${cat.slug}`;
              return (
                <a
                  key={cat.id}
                  href={buildHref(catHref)}
                  onClick={(e) => handleLinkClick(e, catHref)}
                  className="group relative flex items-center xl:flex-col xl:items-start justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] hover:shadow-[0_12px_28px_-14px_color-mix(in_srgb,var(--accent)_35%,transparent)] transition-all duration-200 overflow-hidden"
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-on)] flex items-center justify-center transition-colors shrink-0">
                      {CATEGORY_ICONS[cat.slug] || <Smartphone className="w-5 h-5" strokeWidth={1.7} />}
                    </span>
                    <ArrowLeft
                      className="hidden xl:block w-4 h-4 text-[#A1A1AA] group-hover:text-[var(--accent)] group-hover:-translate-x-1 transition-all"
                      strokeWidth={1.75}
                    />
                  </div>
                  <div className="min-w-0 flex-1 xl:flex-none xl:w-full space-y-0.5 text-right">
                    <p className="text-xs sm:text-[13px] font-bold text-[#111114] dark:text-[#F8F9FA] group-hover:text-[var(--accent)] transition-colors line-clamp-1">
                      {cat.label}
                    </p>
                    <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] line-clamp-1">
                      مشاهده مدل‌ها
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          3. AMAZING DEALS — Crisp Framed Editorial Shelf (no heavy red wall)
          ───────────────────────────────────────────────────────────────── */}
      {(productsLoading || amazingDeals.length > 0) && (
        <section className="max-w-[1440px] mx-auto px-4 lg:px-8">
          <div
            data-testid="home-amazing-deals-shelf"
            className="rounded-[28px] bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] p-5 sm:p-7 lg:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E4E6EB] dark:border-[#27272A]">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" strokeWidth={1.9} />
                </div>
                <div>
                  <h2 className="text-lg sm:text-2xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
                    پیشنهادهای شگفت‌انگیز
                  </h2>
                  <p className="text-xs text-[#63666E] dark:text-[#8C919C]">
                    تخفیف‌های محدود روی محبوب‌ترین مدل‌های موجود در انبار
                  </p>
                </div>
              </div>
              <a
                href={buildHref('/catalog?cat=offers')}
                onClick={(e) => handleLinkClick(e, '/catalog?cat=offers')}
                className="btn-tap self-start sm:self-auto inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full btn-primary text-xs sm:text-sm font-bold transition-all whitespace-nowrap"
              >
                <span>مشاهده همه تخفیف‌ها</span>
                <ArrowLeft className="w-4 h-4" strokeWidth={1.8} />
              </a>
            </div>

            <div
              data-testid={productsLoading ? 'home-deals-skeleton' : undefined}
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5"
            >
              {productsLoading
                ? Array.from({ length: 4 }).map((_, idx) => <ProductCardSkeleton key={idx} />)
                : amazingDeals.map((p) => <ProductCard key={p.id} product={p} compact />)}
            </div>
          </div>
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          4. DUAL FEATURE CARDS — Installments & Compare (50/50 Editorial Split)
          ───────────────────────────────────────────────────────────────── */}
      <section className="max-w-[1440px] mx-auto px-4 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <a
            href={buildHref('/installments')}
            onClick={(e) => handleLinkClick(e, '/installments')}
            data-testid="special-discounts-banner"
            className="group relative rounded-[28px] overflow-hidden bento-obsidian border border-white/10 p-7 sm:p-9 text-white flex flex-col justify-between min-h-[210px] transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div className="space-y-3 relative z-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-[var(--accent-bright)]">
                <Calculator className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>محاسبه‌گر هوشمند</span>
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">
                خرید اقساطی بدون ضامن
              </h2>
              <p className="text-xs sm:text-sm text-[#B4B8C2] max-w-md leading-6">
                مبلغ پیش‌پرداخت و تعداد اقساط دلخواه خود را تنظیم کنید و سفارش را آنلاین ثبت نمایید.
              </p>
            </div>
            <span className="relative z-10 inline-flex items-center gap-2 pt-5 text-xs sm:text-sm font-bold text-white group-hover:text-[var(--accent-bright)] transition-colors">
              <span>محاسبه اقساط</span>
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" strokeWidth={1.8} />
            </span>
          </a>

          <a
            href={buildHref('/compare')}
            onClick={(e) => handleLinkClick(e, '/compare')}
            className="group relative rounded-[28px] overflow-hidden bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[#111114] dark:hover:border-[var(--accent)] p-7 sm:p-9 flex flex-col justify-between min-h-[210px] transition-all duration-200 hover:-translate-y-0.5"
          >
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent)]">
                <Scale className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>انتخاب دقیق‌تر</span>
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#111114] dark:text-[#F8F9FA] leading-snug">
                مقایسه فنی کنار هم
              </h2>
              <p className="text-xs sm:text-sm text-[#63666E] dark:text-[#8C919C] max-w-md leading-6">
                پردازنده، دوربین، باتری و قیمت گوشی‌های مدنظرتان را در یک جدول دقیق مقایسه کنید.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 pt-5 text-xs sm:text-sm font-bold text-[#111114] dark:text-[#F8F9FA] group-hover:text-[var(--accent)] dark:group-hover:text-[var(--accent-bright)] transition-colors">
              <span>شروع مقایسه</span>
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" strokeWidth={1.8} />
            </span>
          </a>
        </div>
      </section>

      {/* Optional Middle Banners */}
      <HomeBannerStrip
        banners={homeMiddleBanners}
        placement="home_middle"
        buildHref={buildHref}
        handleLinkClick={handleLinkClick}
      />

      {/* ─────────────────────────────────────────────────────────────────
          5. POPULAR PHONES WITH BRAND PILL SWITCHER (above Newest)
          ───────────────────────────────────────────────────────────────── */}
      {(productsLoading || popularPhones.length > 0) && (
        <section className="max-w-[1440px] mx-auto px-4 lg:px-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-[var(--accent)]">پرفروش‌ترین‌ها</p>
              <h2 className="text-lg sm:text-2xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
                محبوب‌ترین گوشی‌های موبایل
              </h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setPopularBrand('ALL')}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap border ${
                  popularBrand === 'ALL'
                    ? 'bg-[#111114] dark:bg-white text-white dark:text-[#09090B] border-transparent'
                    : 'bg-white dark:bg-[#111114] text-[#3F3F46] dark:text-[#B4B8C2] border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)]'
                }`}
              >
                همه برندها
              </button>
              {phoneBrands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setPopularBrand(brand as BrandId)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap border ${
                    popularBrand === brand
                      ? 'bg-[#111114] dark:bg-white text-white dark:text-[#09090B] border-transparent'
                      : 'bg-white dark:bg-[#111114] text-[#3F3F46] dark:text-[#B4B8C2] border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)]'
                  }`}
                >
                  {brand}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {productsLoading
              ? Array.from({ length: 4 }).map((_, idx) => <ProductCardSkeleton key={idx} />)
              : popularPhones.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          6. NEWEST ARRIVALS
          ───────────────────────────────────────────────────────────────── */}
      {(productsLoading || newestProducts.length > 0) && (
        <section className="max-w-[1440px] mx-auto px-4 lg:px-8 space-y-6">
          <SectionHeader
            eyebrow="تازه‌واردها"
            title="جدیدترین محصولات"
            subtitle="به‌روزترین پرچمداران و لوازم جانبی اورجینال اضافه‌شده به فروشگاه"
            actionLabel="مشاهده همه"
            actionHref="/catalog?sort=newest"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
            accent="emerald"
          />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {productsLoading
              ? Array.from({ length: 4 }).map((_, idx) => <ProductCardSkeleton key={idx} />)
              : newestProducts.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          7. OFFICIAL BRANDS — Standalone 4×2 Cards (matching Categories)
          ───────────────────────────────────────────────────────────────── */}
      {popularBrandsList.length > 0 && (
        <section
          data-testid="home-popular-brands"
          className="max-w-[1440px] mx-auto px-4 lg:px-8 space-y-5"
        >
          <SectionHeader
            eyebrow="نمایندگی و اصالت"
            title="برندهای رسمی"
            actionLabel="همه برندها"
            actionHref="/brands"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
            accent="emerald"
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {popularBrandsList.map((brand) => {
              const slug = getBrandSlug(brand);
              const href = `/brand/${slug}`;
              return (
                <a
                  key={brand.id}
                  href={buildHref(href)}
                  onClick={(e) => handleLinkClick(e, href)}
                  data-testid={`popular-brand-card-${brand.name.toLowerCase()}`}
                  className="group relative flex items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] hover:shadow-[0_12px_28px_-14px_color-mix(in_srgb,var(--accent)_35%,transparent)] transition-all duration-200 overflow-hidden"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <BrandLogo
                      brandName={brand.name}
                      labelFa={brand.labelFa}
                      logoUrl={brand.logoUrl}
                      className="w-16 h-16 rounded-2xl shrink-0"
                    />
                    <div className="min-w-0 space-y-0.5 text-right">
                      <p className="text-sm font-bold text-[#111114] dark:text-[#F8F9FA] group-hover:text-[var(--accent)] transition-colors truncate">
                        {brand.labelFa || brand.name}
                      </p>
                      <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] tabular-nums-fa">
                        {formatDigits(brand.productCount, numeralMode)} محصول موجود
                      </p>
                    </div>
                  </div>
                  <ArrowLeft
                    className="w-4 h-4 text-[#A1A1AA] group-hover:text-[var(--accent)] group-hover:-translate-x-1 transition-all shrink-0"
                    strokeWidth={1.75}
                  />
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional Bottom Banners */}
      <HomeBannerStrip
        banners={homeBottomBanners}
        placement="home_bottom"
        buildHref={buildHref}
        handleLinkClick={handleLinkClick}
      />

      {/* ─────────────────────────────────────────────────────────────────
          8. TECH JOURNAL / BLOG — Asymmetric Editorial Magazine Layout
          ───────────────────────────────────────────────────────────────── */}
      {displayedArticles.length > 0 && (
        <section className="below-fold-auto max-w-[1440px] mx-auto px-4 lg:px-8 space-y-6">
          <SectionHeader
            eyebrow="مجله و بررسی"
            title="جدیدترین مقالات تخصصی"
            actionLabel="مشاهده مجله"
            actionHref="/blog"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
            accent="emerald"
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch lg:min-h-[420px]">
            {/* Lead Featured Article */}
            {displayedArticles[0] && (() => {
              const lead = displayedArticles[0];
              const leadHref = `/blog/${lead.slug}`;
              return (
                <a
                  href={buildHref(leadHref)}
                  onClick={(e) => handleLinkClick(e, leadHref)}
                  className="lg:col-span-6 group relative rounded-[28px] overflow-hidden bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] min-h-[320px] sm:min-h-[380px] flex flex-col justify-end"
                >
                  <SmartImage
                    src={lead.image}
                    fallbackSrc={STORE_ASSETS.aboutLab}
                    alt={lead.title}
                    optimizeWidth={720}
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    width={720}
                    height={450}
                    containerClassName="absolute inset-0 w-full h-full"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/92 via-[#09090B]/45 to-transparent" />
                  <div className="relative z-10 p-6 sm:p-8 space-y-3 text-white">
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="px-3 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-on)] font-bold">
                        {lead.category}
                      </span>
                      {lead.date && <span className="text-white/80">{lead.date}</span>}
                    </div>
                    <h3 className="text-lg sm:text-2xl font-extrabold leading-snug line-clamp-2">
                      {lead.title}
                    </h3>
                    {lead.excerpt && (
                      <p className="text-xs sm:text-sm text-[#D4D4D8] leading-6 line-clamp-2 max-w-xl">
                        {lead.excerpt}
                      </p>
                    )}
                    <span className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-white group-hover:text-[var(--accent-bright)] transition-colors">
                      <span>مطالعه مقاله</span>
                      <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" strokeWidth={1.8} />
                    </span>
                  </div>
                </a>
              );
            })()}

            {/* Side Stacked Editorial Articles */}
            {displayedArticles.length > 1 && (
              <div className="lg:col-span-6 flex flex-col gap-5">
                {displayedArticles.slice(1, 3).map((article) => {
                  const articleHref = `/blog/${article.slug}`;
                  return (
                    <a
                      key={article.id}
                      href={buildHref(articleHref)}
                      onClick={(e) => handleLinkClick(e, articleHref)}
                      className="flex-1 group rounded-[24px] overflow-hidden bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] p-5 sm:p-6 flex items-center gap-5 transition-all"
                    >
                      <div className="w-32 sm:w-44 aspect-[4/3] rounded-2xl overflow-hidden bg-[#EDEEF2] dark:bg-[#18181B] shrink-0">
                        <SmartImage
                          src={article.image}
                          fallbackSrc={STORE_ASSETS.aboutLab}
                          alt={article.title}
                          optimizeWidth={360}
                          sizes="180px"
                          width={360}
                          height={270}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2.5 self-stretch py-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
                            {article.category}
                          </span>
                          {article.date && (
                            <span className="text-[#63666E] dark:text-[#8C919C]">{article.date}</span>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-[#111114] dark:text-[#F8F9FA] leading-7 line-clamp-2 group-hover:text-[var(--accent)] transition-colors">
                          {article.title}
                        </h3>
                        {article.excerpt && (
                          <p className="hidden sm:block text-xs text-[#63666E] dark:text-[#8C919C] leading-6 line-clamp-2">
                            {article.excerpt}
                          </p>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#63666E] dark:text-[#8C919C] group-hover:text-[var(--accent)] transition-colors">
                          <span>ادامه مطلب</span>
                          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" strokeWidth={1.8} />
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          9. CUSTOMER TESTIMONIALS
          ───────────────────────────────────────────────────────────────── */}
      <section className="below-fold-auto max-w-[1440px] mx-auto px-4 lg:px-8 space-y-6">
        <SectionHeader
          eyebrow="نظرات واقعی"
          title="تجربه خرید مشتریان ما"
          buildHref={buildHref}
          handleLinkClick={handleLinkClick}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {CUSTOMER_TESTIMONIALS.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-0.5 text-[var(--accent)] dark:text-[var(--accent)]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="w-4 h-4 fill-current"
                      strokeWidth={1.5}
                    />
                  ))}
                </div>
                <Quote className="w-5 h-5 text-[#E4E6EB] dark:text-[#27272A]" strokeWidth={1.75} />
              </div>
              <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-7 flex-1">
                «{item.quote}»
              </p>
              <div className="pt-3 border-t border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between text-xs">
                <span className="font-bold text-[#111114] dark:text-[#F8F9FA]">{item.name}</span>
                <span className="text-[#63666E] dark:text-[#8C919C]">{item.role}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────────
          10. RECENTLY VIEWED
          ───────────────────────────────────────────────────────────────── */}
      {recentlyViewedProducts.length > 0 && (
        <section className="below-fold-auto max-w-[1440px] mx-auto px-4 lg:px-8 space-y-5">
          <SectionHeader
            title="بازدیدهای اخیر شما"
            buildHref={buildHref}
            handleLinkClick={handleLinkClick}
          />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {recentlyViewedProducts.map((p) => (
              <ProductCard key={p.id} product={p} compact />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
