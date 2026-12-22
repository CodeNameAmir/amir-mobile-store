import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Layers, ShieldCheck, Smartphone } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Breadcrumb } from '../components/Breadcrumb';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import type { SortOption } from '../types/store';
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  findBrandBySlugOrName,
  getBrandSlug,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { filterAndSortProducts, formatDigits } from '../utils/storeLogic';

type BrandPageProps =
  | { mode: 'directory' }
  | { mode: 'detail'; slug: string };

const BRAND_COLLECTION_JSONLD_ID = 'brand-collection-jsonld';
const BRAND_BREADCRUMB_JSONLD_ID = 'brand-breadcrumb-jsonld';

const BRAND_SORT_OPTIONS: Array<{ id: SortOption; label: string }> = [
  { id: 'popular', label: 'محبوب‌ترین' },
  { id: 'newest', label: 'جدیدترین' },
  { id: 'bestselling', label: 'پرفروش‌ترین' },
  { id: 'cheapest', label: 'ارزان‌ترین' },
  { id: 'expensive', label: 'گران‌ترین' },
];

export const BrandPage: React.FC<BrandPageProps> = (props) => {
  const {
    brands,
    categories,
    products,
    productsLoading,
    buildHref,
    handleLinkClick,
    numeralMode,
  } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const activeBrands = useMemo(
    () => brands.filter((b) => b.isActive !== false),
    [brands]
  );

  const brandProductCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      if (p.isPublished === false) continue;
      const key = p.brand.toLowerCase();
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [products]);

  const currentBrand = useMemo(() => {
    if (props.mode !== 'detail') return undefined;
    return findBrandBySlugOrName(brands, props.slug);
  }, [brands, props]);

  useEffect(() => {
    setSelectedCategory('all');
    setSortBy('popular');
  }, [props.mode === 'detail' ? props.slug : 'directory']);

  const brandProducts = useMemo(() => {
    if (props.mode !== 'detail' || !currentBrand) return [];
    return filterAndSortProducts(
      products,
      {
        category: selectedCategory === 'all' ? 'all' : selectedCategory,
        searchQuery: '',
        brands: [currentBrand.name],
        inStockOnly: false,
        discountedOnly: false,
        expressOnly: false,
        minPrice: 0,
        maxPrice: Infinity,
        storage: null,
        ram: null,
        colorId: null,
        attributeFilters: {},
        sortBy,
      },
      categories
    );
  }, [categories, currentBrand, products, props.mode, selectedCategory, sortBy]);

  const availableCategoriesForBrand = useMemo(() => {
    if (props.mode !== 'detail' || !currentBrand) return [];
    const catSlugs = new Set(
      products
        .filter(
          (p) =>
            p.isPublished !== false &&
            p.brand.toLowerCase() === currentBrand.name.toLowerCase()
        )
        .map((p) => p.category)
    );
    return categories.filter((c) => catSlugs.has(c.slug) || catSlugs.has(c.id));
  }, [categories, currentBrand, products, props.mode]);

  useEffect(() => {
    if (props.mode === 'directory') {
      upsertJsonLdScript(
        BRAND_COLLECTION_JSONLD_ID,
        buildCollectionPageJsonLd({
          name: 'برندهای رسمی فروشگاه موبایل امیر',
          description:
            'فهرست برندهای معتبر گوشی موبایل، تبلت و تجهیزات جانبی با گارانتی ۱۸ ماهه و رجیستری قانونی همتا.',
          url: '/brands',
          siteOrigin: SITE_ORIGIN,
          items: activeBrands.map((b) => ({
            name: b.labelFa || b.name,
            url: `/brand/${encodeURIComponent(getBrandSlug(b))}`,
          })),
        })
      );
      upsertJsonLdScript(
        BRAND_BREADCRUMB_JSONLD_ID,
        buildBreadcrumbJsonLd(
          [
            { name: 'فروشگاه موبایل امیر', url: '/' },
            { name: 'برندهای رسمی', url: '/brands' },
          ],
          SITE_ORIGIN
        )
      );
    } else if (currentBrand) {
      const bSlug = getBrandSlug(currentBrand);
      const brandLabel = currentBrand.labelFa || currentBrand.name;
      upsertJsonLdScript(
        BRAND_COLLECTION_JSONLD_ID,
        buildCollectionPageJsonLd({
          name: `محصولات برند ${brandLabel} (${currentBrand.name})`,
          description:
            currentBrand.seoDescription ||
            currentBrand.descriptionFa ||
            `خرید اینترنتی محصولات اورجینال برند ${brandLabel} با گارانتی ۱۸ ماهه`,
          url: `/brand/${encodeURIComponent(bSlug)}`,
          siteOrigin: SITE_ORIGIN,
          items: brandProducts.slice(0, 16).map((p) => ({
            name: p.nameFa,
            url: `/product/${encodeURIComponent(p.slug)}`,
          })),
        })
      );
      upsertJsonLdScript(
        BRAND_BREADCRUMB_JSONLD_ID,
        buildBreadcrumbJsonLd(
          [
            { name: 'فروشگاه موبایل امیر', url: '/' },
            { name: 'برندهای رسمی', url: '/brands' },
            { name: brandLabel, url: `/brand/${encodeURIComponent(bSlug)}` },
          ],
          SITE_ORIGIN
        )
      );
    } else {
      removeJsonLdScript(BRAND_COLLECTION_JSONLD_ID);
      removeJsonLdScript(BRAND_BREADCRUMB_JSONLD_ID);
    }

    return () => {
      removeJsonLdScript(BRAND_COLLECTION_JSONLD_ID);
      removeJsonLdScript(BRAND_BREADCRUMB_JSONLD_ID);
    };
  }, [activeBrands, brandProducts, currentBrand, props.mode]);

  if (props.mode === 'directory') {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
        <Breadcrumb
          items={[
            { label: 'فروشگاه موبایل امیر', href: '/' },
            { label: 'برندهای رسمی' },
          ]}
        />

        <section className="bento-card p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-bold">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
              <span>تضمین اصالت برندهای معتبر جهانی</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
              برندهای رسمی فروشگاه موبایل امیر
            </h1>
            <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-7">
              مرور تخصصی گوشی‌های پرچمدار، تبلت، ساعت هوشمند و تجهیزات شارژ اصل بر اساس برند سازنده با رجیستری قانونی همتا و گارانتی ۱۸ ماهه.
            </p>
          </div>
          <a
            href={buildHref('/catalog')}
            onClick={(e) => handleLinkClick(e, '/catalog')}
            className="text-xs sm:text-sm font-medium text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] hover:underline underline-offset-4 inline-flex items-center gap-1.5 transition-colors self-start md:self-center whitespace-nowrap py-1.5"
          >
            <span>مشاهده همه کالاها</span>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {activeBrands.map((brand) => {
            const bSlug = getBrandSlug(brand);
            const count = brandProductCounts.get(brand.name.toLowerCase()) || 0;
            return (
              <a
                key={brand.id}
                href={buildHref(`/brand/${encodeURIComponent(bSlug)}`)}
                onClick={(e) => handleLinkClick(e, `/brand/${encodeURIComponent(bSlug)}`)}
                data-testid={`brand-directory-card-${bSlug}`}
                className="group card-lift bento-card hover:border-[var(--accent)]/50 dark:hover:border-[var(--accent)]/50 p-5 flex flex-col items-center text-center gap-3 transition-all"
              >
                <BrandLogo
                  brandName={brand.name}
                  labelFa={brand.labelFa}
                  logoUrl={brand.logoUrl}
                />
                <div className="space-y-1 min-w-0 w-full">
                  <h2 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] group-hover:text-[var(--accent)] dark:group-hover:text-[var(--accent-bright)] truncate transition-colors">
                    {brand.labelFa || brand.name}
                  </h2>
                  <p className="text-xs font-mono text-[#63666E] dark:text-[#8C919C] truncate">
                    {brand.name}
                  </p>
                  <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">
                    {count > 0 ? `${formatDigits(count, numeralMode)} محصول` : 'مشاهده کاتالوگ'}
                  </p>
                </div>
              </a>
            );
          })}
        </section>
      </div>
    );
  }

  if (!currentBrand) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12 space-y-6">
        <Breadcrumb
          items={[
            { label: 'فروشگاه موبایل امیر', href: '/' },
            { label: 'برندهای رسمی', href: '/brands' },
            { label: 'برند یافت نشد' },
          ]}
        />
        <EmptyState
          icon={<Smartphone className="w-7 h-7" strokeWidth={1.5} />}
          title="صفحه برند مورد نظر یافت نشد"
          description="می‌توانید فهرست کامل برندهای موجود در فروشگاه موبایل امیر را مشاهده کنید."
          actionLabel="مشاهده همه برندها"
          actionHref="/brands"
          secondaryLabel="فروشگاه کالاها"
          secondaryHref="/catalog"
        />
      </div>
    );
  }

  const brandLabel = currentBrand.labelFa || currentBrand.name;

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: 'برندهای رسمی', href: '/brands' },
          { label: brandLabel },
        ]}
      />

      {/* Bento Brand Hero */}
      <section className="bento-obsidian relative overflow-hidden rounded-[28px] border border-white/10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-white shadow-[0_20px_50px_-22px_rgba(9,12,20,0.55)]">
        <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
          <div className="p-2 rounded-2xl bg-white shadow-md w-fit">
            <BrandLogo
              brandName={currentBrand.name}
              labelFa={currentBrand.labelFa}
              logoUrl={currentBrand.logoUrl}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white">
                خرید محصولات {brandLabel} ({currentBrand.name})
              </h1>
              <span className="px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[#C7D2FE] text-xs font-bold tabular-nums">
                {formatDigits(brandProducts.length, numeralMode)} کالا
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-7 max-w-3xl">
              {currentBrand.descriptionFa ||
                `مشاهده و خرید جدیدترین محصولات اورجینال برند ${brandLabel} (${currentBrand.name}) با کد رجیستری رسمی همتا، ضمانت اصالت کالا و گارانتی ۱۸ ماهه معتبر.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label htmlFor="brand-sort-select" className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
            مرتب‌سازی:
          </label>
          <select
            id="brand-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-10 px-3 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
          >
            {BRAND_SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Category Filter Strip inside Brand */}
      {availableCategoriesForBrand.length > 1 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="فیلتر دسته‌بندی برند">
          <span className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] inline-flex items-center gap-1 ml-1">
            <Layers className="w-4 h-4 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
            دسته‌بندی:
          </span>
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#111114] text-white'
                : 'bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2] hover:border-[var(--accent)]'
            }`}
          >
            همه دسته‌ها
          </button>
          {availableCategoriesForBrand.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={selectedCategory === cat.slug}
              onClick={() => setSelectedCategory(cat.slug)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedCategory === cat.slug
                  ? 'bg-[#111114] text-white'
                  : 'bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2] hover:border-[var(--accent)]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Brand Product Grid */}
      {productsLoading && brandProducts.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <ProductCardSkeleton key={idx} />
          ))}
        </div>
      ) : brandProducts.length === 0 ? (
        <EmptyState
          icon={<Smartphone className="w-7 h-7" strokeWidth={1.5} />}
          title={`محصولی از برند ${brandLabel} در این دسته‌بندی یافت نشد`}
          description="می‌توانید فیلتر دسته‌بندی را تغییر دهید یا تمام کالاهای فروشگاه را مرور کنید."
          actionLabel="مشاهده کاتالوگ فروشگاه"
          actionHref="/catalog"
          onAction={selectedCategory !== 'all' ? () => setSelectedCategory('all') : undefined}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {brandProducts.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      )}

      {/* Brand SEO Content Block */}
      {currentBrand.seoContentFa && (
        <section className="bento-card p-6 sm:p-8 space-y-3">
          <h2 className="text-base sm:text-lg font-semibold text-[#111114] dark:text-[#F8F9FA]">
            راهنمای خرید و معرفی برند {brandLabel}
          </h2>
          <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-8 whitespace-pre-line">
            {currentBrand.seoContentFa}
          </p>
        </section>
      )}
    </div>
  );
};
