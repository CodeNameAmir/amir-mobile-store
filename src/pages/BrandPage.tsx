import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Layers, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Breadcrumb } from '../components/Breadcrumb';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Skeleton';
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
import { filterAndSortProducts, toPersianDigits } from '../utils/storeLogic';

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

        <section className="bg-white rounded-2xl border border-[#E4E8EE] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF3FC] text-[#1453D6] text-xs font-medium">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>تضمین اصالت برندهای معتبر جهانی</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#11161E]">
              برندهای رسمی فروشگاه موبایل امیر
            </h1>
            <p className="text-xs sm:text-sm text-[#4A5464] leading-7">
              مرور تخصصی گوشی‌های پرچمدار، تبلت، ساعت هوشمند و تجهیزات شارژ اصل بر اساس برند سازنده با رجیستری قانونی همتا و گارانتی ۱۸ ماهه.
            </p>
          </div>
          <a
            href={buildHref('/catalog')}
            onClick={(e) => handleLinkClick(e, '/catalog')}
            className="h-10 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors self-start md:self-center whitespace-nowrap"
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
                className="group card-lift bg-white rounded-2xl border border-[#E4E8EE] hover:border-[#1453D6] p-5 flex flex-col items-center text-center gap-3 transition-colors"
              >
                <BrandLogo
                  brandName={brand.name}
                  labelFa={brand.labelFa}
                  logoUrl={brand.logoUrl}
                />
                <div className="space-y-1 min-w-0 w-full">
                  <h2 className="text-sm font-semibold text-[#11161E] group-hover:text-[#1453D6] truncate">
                    {brand.labelFa || brand.name}
                  </h2>
                  <p className="text-xs font-mono text-[#576071] truncate">{brand.name}</p>
                  <p className="text-[11px] text-[#4A5464] tabular-nums-fa">
                    {count > 0 ? `${toPersianDigits(count)} محصول` : 'مشاهده کاتالوگ'}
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
        <div className="bg-white rounded-2xl border border-[#E4E8EE] p-8 sm:p-12 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#11161E]">صفحه برند مورد نظر یافت نشد</h1>
          <p className="text-xs sm:text-sm text-[#4A5464]">
            می‌توانید فهرست کامل برندهای موجود در فروشگاه موبایل امیر را مشاهده کنید.
          </p>
          <a
            href={buildHref('/brands')}
            onClick={(e) => handleLinkClick(e, '/brands')}
            className="h-10 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <span>مشاهده همه برندها</span>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </div>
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

      {/* Brand Hero */}
      <section className="bg-white rounded-2xl border border-[#E4E8EE] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
          <BrandLogo
            brandName={currentBrand.name}
            labelFa={currentBrand.labelFa}
            logoUrl={currentBrand.logoUrl}
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#11161E]">
                خرید محصولات {brandLabel} ({currentBrand.name})
              </h1>
              <span className="px-2.5 py-0.5 rounded-md bg-[#EEF3FC] text-[#1453D6] text-xs font-medium tabular-nums-fa">
                {toPersianDigits(brandProducts.length)} کالا
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#4A5464] leading-7 max-w-3xl">
              {currentBrand.descriptionFa ||
                `مشاهده و خرید جدیدترین محصولات اورجینال برند ${brandLabel} (${currentBrand.name}) با کد رجیستری رسمی همتا، ضمانت اصالت کالا و گارانتی ۱۸ ماهه معتبر.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label htmlFor="brand-sort-select" className="text-xs text-[#4A5464]">
            مرتب‌سازی:
          </label>
          <select
            id="brand-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs font-medium text-[#11161E] focus:outline-none focus:border-[#1453D6]"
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
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#4A5464] inline-flex items-center gap-1 ml-1">
            <Layers className="w-4 h-4 text-[#576071]" strokeWidth={1.5} />
            دسته‌بندی:
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#1453D6] text-white'
                : 'bg-white border border-[#E4E8EE] text-[#4A5464] hover:border-[#1453D6]'
            }`}
          >
            همه دسته‌ها
          </button>
          {availableCategoriesForBrand.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedCategory === cat.slug
                  ? 'bg-[#1453D6] text-white'
                  : 'bg-white border border-[#E4E8EE] text-[#4A5464] hover:border-[#1453D6]'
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
        <div className="bg-white rounded-2xl border border-[#E4E8EE] p-10 text-center space-y-4">
          <p className="text-sm font-medium text-[#11161E]">
            در حال حاضر محصولی از برند {brandLabel} در این دسته‌بندی ثبت نشده است.
          </p>
          <a
            href={buildHref('/catalog')}
            onClick={(e) => handleLinkClick(e, '/catalog')}
            className="h-10 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <span>مشاهده کاتالوگ فروشگاه</span>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {brandProducts.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      )}

      {/* Brand SEO Content Block */}
      {currentBrand.seoContentFa && (
        <section className="bg-white rounded-2xl border border-[#E4E8EE] p-6 sm:p-8 space-y-3">
          <h2 className="text-base sm:text-lg font-semibold text-[#11161E]">
            راهنمای خرید و معرفی برند {brandLabel}
          </h2>
          <p className="text-xs sm:text-sm text-[#4A5464] leading-8 whitespace-pre-line">
            {currentBrand.seoContentFa}
          </p>
        </section>
      )}
    </div>
  );
};
