import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Clock,
  ExternalLink,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { DualPriceRangeSlider } from '../components/DualPriceRangeSlider';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton, SkeletonBox } from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { EmptyState, ErrorState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { STORE_ASSETS } from '../data/assets';
import { hydrateProduct } from '../data/catalog';
import { storeApi } from '../lib/authApi';
import { buildCatalogPrefetchKey, consumePrefetchedCatalog } from '../lib/routePrefetch';
import { useDialogA11y } from '../utils/useDialogA11y';
import type {
  AttributeDefinition,
  BrandId,
  CatalogFacets,
  CategoryId,
  CategoryItem,
  Product,
  SortOption,
} from '../types/store';
import {
  CATALOG_MAX_SCROLL_PAGES,
  CATALOG_PAGE_SIZE,
  canLazyLoadNextCatalogPage,
  buildCatalogFacetsClient,
  computeCatalogMaxPrice,
  computeDynamicSliderMaxPrice,
  filterAndSortProducts,
  formatDigits,
  formatStorePrice,
  isExternalHttpUrl,
  sanitizeAssetUrl,
  sanitizeLinkUrl,
  toEnglishDigits,
} from '../utils/storeLogic';

const PAGE_SIZE = CATALOG_PAGE_SIZE;
const MAX_SCROLL_PAGES = CATALOG_MAX_SCROLL_PAGES;

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'newest', label: 'جدیدترین' },
  { id: 'bestselling', label: 'پرفروش‌ترین' },
  { id: 'cheapest', label: 'ارزان‌ترین' },
  { id: 'expensive', label: 'گران‌ترین' },
  { id: 'popular', label: 'محبوب‌ترین' },
  { id: 'biggest_discount', label: 'بیشترین تخفیف' },
];

export const CatalogPage: React.FC = () => {
  const {
    products,
    productsLoading,
    categories,
    brands,
    filters,
    setFilters,
    resetFilters,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    numeralMode,
    storeSettings,
    buildHref,
    handleLinkClick,
  } = useStore();
  const storeName = storeSettings.identity?.storeName || 'فروشگاه موبایل امیر';
  const catalogTopBanners = useMemo(
    () =>
      (storeSettings.banners || [])
        .filter((b) => b.isActive !== false && b.placement === 'catalog_top')
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [storeSettings.banners]
  );
  const [brandSearch, setBrandSearch] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [showAllTechSpecs, setShowAllTechSpecs] = useState(false);
  const [basePage, setBasePage] = useState(1);
  const [fallbackPagesLoaded, setFallbackPagesLoaded] = useState(1);
  const [localSearch, setLocalSearch] = useState(filters.searchQuery || '');
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0, 1]);
  const [dynamicAttributes, setDynamicAttributes] = useState<AttributeDefinition[]>([]);
  const [retryTrigger, setRetryTrigger] = useState(0);
  const [serverPageState, setServerPageState] = useState<{
    items: Product[];
    total: number;
    basePage: number;
    endPage: number;
    pagesLoaded: number;
    totalPages: number;
    facets?: CatalogFacets;
    loading: boolean;
    loadingMore: boolean;
    ready: boolean;
    failed: boolean;
  }>({
    items: [],
    total: 0,
    basePage: 1,
    endPage: 1,
    pagesLoaded: 1,
    totalPages: 1,
    loading: true,
    loadingMore: false,
    ready: false,
    failed: false,
  });
  const isInitialCatalogFetchRef = useRef(true);
  const fetchGenerationRef = useRef(0);
  const scrollRequestedPageRef = useRef<number | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const mobileFilterDrawerRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(mobileFiltersOpen, () => setMobileFiltersOpen(false), mobileFilterDrawerRef);

  useEffect(() => {
    setLocalSearch(filters.searchQuery || '');
  }, [filters.searchQuery]);

  // Fetch dynamic EAV attributes for active category (fallback metadata)
  useEffect(() => {
    let active = true;
    const catParam =
      filters.category !== 'all' && filters.category !== 'offers' ? filters.category : undefined;
    storeApi
      .getAttributes(catParam)
      .then((attrs) => {
        if (!active) return;
        setDynamicAttributes(attrs.filter((a) => a.isFilterable));
      })
      .catch(() => {
        if (!active) return;
        setDynamicAttributes([]);
      });
    return () => {
      active = false;
    };
  }, [filters.category]);

  // Record typed catalog queries into recent search history after user pauses typing
  useEffect(() => {
    const trimmed = localSearch.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      addRecentSearch(trimmed);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [addRecentSearch, localSearch]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setBasePage(1);
    setFallbackPagesLoaded(1);
    scrollRequestedPageRef.current = null;
  }, [filters]);

  const buildQueryParams = (pageNum: number) => ({
    category: filters.category !== 'all' ? filters.category : undefined,
    q: filters.searchQuery.trim() || undefined,
    brand: filters.brands.length > 0 ? filters.brands.join(',') : undefined,
    inStock: filters.inStockOnly || undefined,
    discounted: filters.discountedOnly || undefined,
    express: filters.expressOnly || undefined,
    minPrice: filters.minPrice > 0 ? filters.minPrice : undefined,
    maxPrice: Number.isFinite(filters.maxPrice) ? filters.maxPrice : undefined,
    storage: filters.storage || undefined,
    ram: filters.ram || undefined,
    colorId: filters.colorId || undefined,
    attributeFilters: filters.attributeFilters,
    sort: filters.sortBy,
    page: pageNum,
    limit: PAGE_SIZE,
  });

  // Server-side catalog query for initial/base page & filter changes
  useEffect(() => {
    let active = true;
    const gen = ++fetchGenerationRef.current;
    scrollRequestedPageRef.current = null;

    setServerPageState((prev) => ({
      ...prev,
      loading: true,
      loadingMore: false,
      failed: false,
    }));

    const wasInitialFetch = isInitialCatalogFetchRef.current;
    isInitialCatalogFetchRef.current = false;

    const runFetch = () => {
      const queryParams = buildQueryParams(basePage);
      const prefetchedPromise = wasInitialFetch
        ? consumePrefetchedCatalog(buildCatalogPrefetchKey(queryParams))
        : null;
      (prefetchedPromise ?? storeApi.getProductsPaginated(queryParams))
        .then((res) => {
          if (!active || gen !== fetchGenerationRef.current) return;
          setServerPageState({
            items: res.products.map(hydrateProduct),
            total: res.total,
            basePage: res.page,
            endPage: res.page,
            pagesLoaded: 1,
            totalPages: res.totalPages,
            facets: res.facets,
            loading: false,
            loadingMore: false,
            ready: true,
            failed: false,
          });
        })
        .catch(() => {
          if (!active || gen !== fetchGenerationRef.current) return;
          setServerPageState((prev) => ({
            ...prev,
            loading: false,
            loadingMore: false,
            failed: true,
          }));
        });
    };

    const delayMs = wasInitialFetch ? 0 : 90;

    if (delayMs === 0) {
      runFetch();
      return () => {
        active = false;
      };
    }

    const timer = window.setTimeout(runFetch, delayMs);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    basePage,
    filters.attributeFilters,
    filters.brands,
    filters.category,
    filters.colorId,
    filters.discountedOnly,
    filters.expressOnly,
    filters.inStockOnly,
    filters.maxPrice,
    filters.minPrice,
    filters.ram,
    filters.searchQuery,
    filters.sortBy,
    filters.storage,
    retryTrigger,
  ]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive !== false).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const nestedCategories = useMemo(() => {
    const roots = activeCategories.filter((c) => !c.parentId);
    const childrenByParent = new Map<string, CategoryItem[]>();
    for (const c of activeCategories) {
      if (c.parentId) {
        const list = childrenByParent.get(c.parentId) ?? [];
        list.push(c);
        childrenByParent.set(c.parentId, list);
      }
    }
    const items: Array<{ cat: CategoryItem; depth: number }> = [];
    const appendTree = (cat: CategoryItem, depth: number) => {
      items.push({ cat, depth });
      const kids = childrenByParent.get(cat.id) || childrenByParent.get(cat.slug) || [];
      for (const kid of kids) {
        appendTree(kid, depth + 1);
      }
    };
    for (const root of roots) {
      appendTree(root, 0);
    }
    const included = new Set(items.map((x) => x.cat.id));
    for (const c of activeCategories) {
      if (!included.has(c.id)) {
        items.push({ cat: c, depth: 0 });
      }
    }
    return items;
  }, [activeCategories]);

  const fallbackFilteredProducts = useMemo(
    () => filterAndSortProducts(products, filters, categories),
    [products, filters, categories]
  );

  const fallbackTotalPages = Math.max(1, Math.ceil(fallbackFilteredProducts.length / PAGE_SIZE));
  const fallbackSafeBase = Math.min(fallbackTotalPages, Math.max(1, basePage));
  const fallbackEndPage = Math.min(
    fallbackTotalPages,
    fallbackSafeBase + Math.min(MAX_SCROLL_PAGES, fallbackPagesLoaded) - 1
  );
  const fallbackVisibleItems = useMemo(() => {
    const start = (fallbackSafeBase - 1) * PAGE_SIZE;
    const end = fallbackEndPage * PAGE_SIZE;
    return fallbackFilteredProducts.slice(start, end);
  }, [fallbackFilteredProducts, fallbackSafeBase, fallbackEndPage]);

  const useServerPagination = serverPageState.ready && !serverPageState.failed;
  const displayItems = useServerPagination ? serverPageState.items : fallbackVisibleItems;
  const totalMatchingCount = useServerPagination
    ? serverPageState.total
    : fallbackFilteredProducts.length;
  const activeBasePage = useServerPagination ? serverPageState.basePage : fallbackSafeBase;
  const activeEndPage = useServerPagination ? serverPageState.endPage : fallbackEndPage;
  const activePagesLoaded = useServerPagination
    ? serverPageState.pagesLoaded
    : Math.min(MAX_SCROLL_PAGES, fallbackPagesLoaded);
  const activePageNumber = activeEndPage;
  const activeTotalPages = useServerPagination
    ? serverPageState.totalPages
    : fallbackTotalPages;
  const gridLoading =
    (productsLoading && !serverPageState.ready) ||
    (serverPageState.loading && displayItems.length === 0);

  const canScrollLoadMore = useServerPagination
    ? canLazyLoadNextCatalogPage({
        currentEndPage: serverPageState.endPage,
        totalPages: serverPageState.totalPages,
        pagesLoadedInBatch: serverPageState.pagesLoaded,
        maxScrollPages: MAX_SCROLL_PAGES,
        loading: serverPageState.loading,
        loadingMore: serverPageState.loadingMore,
        ready: serverPageState.ready,
      })
    : canLazyLoadNextCatalogPage({
        currentEndPage: fallbackEndPage,
        totalPages: fallbackTotalPages,
        pagesLoadedInBatch: fallbackPagesLoaded,
        maxScrollPages: MAX_SCROLL_PAGES,
        loading: productsLoading,
        loadingMore: false,
        ready: !productsLoading,
      });

  useEffect(() => {
    if (!canScrollLoadMore) return;
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const triggerNextPage = () => {
      if (!useServerPagination) {
        setFallbackPagesLoaded((prev) => Math.min(MAX_SCROLL_PAGES, prev + 1));
        return;
      }
      if (
        !canLazyLoadNextCatalogPage({
          currentEndPage: serverPageState.endPage,
          totalPages: serverPageState.totalPages,
          pagesLoadedInBatch: serverPageState.pagesLoaded,
          maxScrollPages: MAX_SCROLL_PAGES,
          loading: serverPageState.loading,
          loadingMore: serverPageState.loadingMore,
          ready: serverPageState.ready,
        })
      ) {
        return;
      }
      const nextPage = serverPageState.endPage + 1;
      if (scrollRequestedPageRef.current === nextPage) return;
      scrollRequestedPageRef.current = nextPage;
      const gen = fetchGenerationRef.current;

      setServerPageState((prev) => ({ ...prev, loadingMore: true }));
      storeApi
        .getProductsPaginated(buildQueryParams(nextPage))
        .then((res) => {
          if (gen !== fetchGenerationRef.current) return;
          const incoming = res.products.map(hydrateProduct);
          setServerPageState((prev) => {
            const seenIds = new Set(prev.items.map((item) => item.id));
            const appended = incoming.filter((item) => !seenIds.has(item.id));
            return {
              ...prev,
              items: [...prev.items, ...appended],
              total: res.total,
              endPage: res.page,
              pagesLoaded: prev.pagesLoaded + 1,
              totalPages: res.totalPages,
              facets: res.facets ?? prev.facets,
              loadingMore: false,
            };
          });
        })
        .catch(() => {
          if (gen !== fetchGenerationRef.current) return;
          scrollRequestedPageRef.current = null;
          setServerPageState((prev) => ({ ...prev, loadingMore: false }));
        });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          triggerNextPage();
        }
      },
      { rootMargin: '80px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    canScrollLoadMore,
    useServerPagination,
    serverPageState.endPage,
    serverPageState.totalPages,
    serverPageState.pagesLoaded,
    serverPageState.loading,
    serverPageState.loadingMore,
    serverPageState.ready,
    filters,
  ]);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.slug === filters.category || c.id === filters.category),
    [categories, filters.category]
  );

  const categoryTitle = useMemo(() => {
    if (filters.category === 'all') return 'همه محصولات فروشگاه امیر';
    if (filters.category === 'offers') return 'پیشنهادات طلایی و تخفیف‌دار';
    return activeCategoryObj?.label ?? 'فهرست محصولات';
  }, [activeCategoryObj, filters.category]);

  useEffect(() => {
    const pageUrl =
      filters.category !== 'all' && filters.category !== 'offers'
        ? `/category/${encodeURIComponent(activeCategoryObj?.slug || filters.category)}`
        : filters.category === 'offers'
        ? '/catalog?cat=offers'
        : '/catalog';
    const desc =
      activeCategoryObj?.seoDescription ||
      activeCategoryObj?.descriptionFa ||
      activeCategoryObj?.subtitle ||
      'مشاهده و مقایسه جدیدترین گوشی‌های موبایل، تبلت و لوازم جانبی اصل با گارانتی ۱۸ ماهه.';

    upsertJsonLdScript(
      'catalog-collection-jsonld',
      buildCollectionPageJsonLd({
        name: categoryTitle,
        description: desc,
        url: pageUrl,
        siteOrigin: SITE_ORIGIN,
      })
    );
    upsertJsonLdScript(
      'catalog-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          ...(filters.category !== 'all'
            ? [
                { name: 'کاتالوگ محصولات', url: '/catalog' },
                { name: categoryTitle, url: pageUrl },
              ]
            : [{ name: 'کاتالوگ محصولات', url: '/catalog' }]),
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('catalog-collection-jsonld');
      removeJsonLdScript('catalog-breadcrumb-jsonld');
    };
  }, [activeCategoryObj, categoryTitle, filters.category]);

  const activeFacets = useMemo<CatalogFacets>(() => {
    if (useServerPagination && serverPageState.facets) {
      return serverPageState.facets;
    }
    return buildCatalogFacetsClient(products, filters, categories);
  }, [useServerPagination, serverPageState.facets, products, filters, categories]);

  const catalogMaxPrice = useMemo(() => {
    const localMax = computeCatalogMaxPrice(products);
    return computeDynamicSliderMaxPrice(activeFacets.maxPrice, localMax);
  }, [products, activeFacets.maxPrice]);
  const priceSliderStep = catalogMaxPrice <= 15_000_000 ? 500_000 : 1_000_000;
  const sliderMinPrice = Math.max(0, Math.min(filters.minPrice || 0, catalogMaxPrice));
  const sliderMaxPrice = Number.isFinite(filters.maxPrice)
    ? Math.max(sliderMinPrice, Math.min(filters.maxPrice, catalogMaxPrice))
    : catalogMaxPrice;
  const isMinPriceFiltered = sliderMinPrice > 0;
  const isMaxPriceFiltered = Number.isFinite(filters.maxPrice) && filters.maxPrice < catalogMaxPrice;
  const isPriceFiltered = isMinPriceFiltered || isMaxPriceFiltered;

  const availableColors = useMemo(() => {
    const base = activeFacets.colors;
    if (
      filters.colorId &&
      !base.some((c) => c.label === filters.colorId || c.id === filters.colorId)
    ) {
      return [
        ...base,
        { id: filters.colorId, label: filters.colorId, hex: '#94A3B8', count: 0 },
      ];
    }
    return base;
  }, [activeFacets.colors, filters.colorId]);

  const visibleColors = useMemo(() => {
    if (showAllColors || availableColors.length <= 12) return availableColors;
    const base = availableColors.slice(0, 12);
    if (
      filters.colorId &&
      !base.some((c) => c.label === filters.colorId || c.id === filters.colorId)
    ) {
      const selected = availableColors.find(
        (c) => c.label === filters.colorId || c.id === filters.colorId
      );
      if (selected) return [...base, selected];
    }
    return base;
  }, [availableColors, filters.colorId, showAllColors]);

  const availableStorageChips = useMemo(() => {
    const base = activeFacets.storages;
    if (filters.storage && !base.includes(filters.storage)) {
      return [...base, filters.storage];
    }
    return base;
  }, [activeFacets.storages, filters.storage]);

  const availableRamChips = useMemo(() => {
    const base = activeFacets.rams;
    if (filters.ram && !base.includes(filters.ram)) {
      return [...base, filters.ram];
    }
    return base;
  }, [activeFacets.rams, filters.ram]);

  const allBrands = useMemo(() => {
    const names = activeFacets.brands.map((b) => b.name);
    const countByName = new Map(
      activeFacets.brands.map((b) => [b.name.toLowerCase(), b.count])
    );
    for (const selectedBrand of filters.brands) {
      if (!names.some((n) => n.toLowerCase() === selectedBrand.toLowerCase())) {
        names.push(selectedBrand);
      }
    }
    return names.map((name) => {
      const found = brands.find((b) => b.name.toLowerCase() === name.toLowerCase());
      return {
        id: name as BrandId,
        label: found?.labelFa ? `${found.labelFa} (${name})` : name,
        count: countByName.get(name.toLowerCase()) ?? 0,
      };
    });
  }, [activeFacets.brands, brands, filters.brands]);

  const visibleBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return allBrands;
    return allBrands.filter(
      (b) => b.label.toLowerCase().includes(q) || b.id.toLowerCase().includes(q)
    );
  }, [allBrands, brandSearch]);

  const toggleBrand = (brand: BrandId) => {
    setFilters((prev) => ({
      ...prev,
      brands: prev.brands.includes(brand)
        ? prev.brands.filter((b) => b !== brand)
        : [...prev.brands, brand],
    }));
  };

  const activeAttributeEntries = useMemo(
    () =>
      Object.entries(filters.attributeFilters || {}).filter(
        ([, v]) => typeof v === 'string' && v.trim().length > 0
      ),
    [filters.attributeFilters]
  );

  const contextualAttributes = useMemo(() => {
    if (useServerPagination && serverPageState.facets?.attributes) {
      const list = [...serverPageState.facets.attributes];
      for (const [code, val] of activeAttributeEntries) {
        if (!list.some((a) => a.code === code)) {
          const def = dynamicAttributes.find((d) => d.code === code);
          if (def) {
            list.push({
              id: def.id,
              code: def.code,
              nameFa: def.nameFa,
              nameEn: def.nameEn,
              dataType: def.dataType,
              unit: def.unit,
              sortOrder: def.sortOrder,
              options: [{ value: val, label: val === 'true' ? 'دارد' : val, count: 0 }],
            });
          }
        }
      }
      return list;
    }
    return dynamicAttributes.map((d) => ({
      id: d.id,
      code: d.code,
      nameFa: d.nameFa,
      nameEn: d.nameEn,
      dataType: d.dataType,
      unit: d.unit,
      sortOrder: d.sortOrder,
      options: [],
    }));
  }, [
    useServerPagination,
    serverPageState.facets?.attributes,
    activeAttributeEntries,
    dynamicAttributes,
  ]);

  const visibleTechAttributes = useMemo(() => {
    if (showAllTechSpecs || contextualAttributes.length <= 6) {
      return contextualAttributes;
    }
    const base = contextualAttributes.slice(0, 6);
    const activeExtra = contextualAttributes
      .slice(6)
      .filter((a) => Boolean(filters.attributeFilters?.[a.code]?.trim()));
    return [...base, ...activeExtra];
  }, [contextualAttributes, filters.attributeFilters, showAllTechSpecs]);

  const hasActiveFilters =
    filters.category !== 'all' ||
    filters.brands.length > 0 ||
    filters.inStockOnly ||
    filters.discountedOnly ||
    filters.expressOnly ||
    isPriceFiltered ||
    Boolean(filters.storage) ||
    Boolean(filters.ram) ||
    Boolean(filters.colorId) ||
    activeAttributeEntries.length > 0 ||
    Boolean(filters.searchQuery.trim());

  const handleCatalogSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localSearch.trim()) {
      addRecentSearch(localSearch.trim());
    }
    setFilters((p) => ({ ...p, searchQuery: localSearch }));
  };

  const handlePriceInput = (kind: 'min' | 'max', rawVal: string) => {
    const digits = Number(toEnglishDigits(rawVal).replace(/[^\d]/g, ''));
    const safeVal = Number.isFinite(digits) ? Math.max(0, Math.min(digits, catalogMaxPrice)) : 0;
    if (kind === 'min') {
      setFilters((p) => ({
        ...p,
        minPrice: safeVal,
        maxPrice:
          Number.isFinite(p.maxPrice) && p.maxPrice < safeVal ? safeVal : p.maxPrice,
      }));
    } else {
      setFilters((p) => ({
        ...p,
        maxPrice: safeVal === 0 || safeVal >= catalogMaxPrice ? Infinity : Math.max(safeVal, p.minPrice),
      }));
    }
  };

  const filterSidebarContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#3F3F46] dark:text-[#B4B8C2]" strokeWidth={1.5} />
          <h2 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">فیلترهای تخصصی</h2>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            data-testid="clear-all-filters-sidebar"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 min-h-[32px] px-2 rounded-md text-xs font-medium text-[#EA580C] dark:text-[#FBBF24] hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            پاک کردن همه
          </button>
        )}
      </div>

      {/* Nested Category Selector */}
      <div className="space-y-2 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4">
        <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">دسته‌بندی (تو در تو)</p>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            aria-pressed={filters.category === 'all'}
            onClick={() =>
              setFilters((p) =>
                p.category === 'all'
                  ? p
                  : {
                      ...p,
                      category: 'all',
                      attributeFilters: {},
                      storage: null,
                      ram: null,
                      colorId: null,
                      minPrice: 0,
                      maxPrice: Infinity,
                    }
              )
            }
            className={`px-3 py-2 sm:py-1.5 rounded-lg text-right text-xs font-medium transition-colors ${
              filters.category === 'all'
                ? 'bg-[#111114] text-white'
                : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
            }`}
          >
            همه دسته‌بندی‌ها
          </button>
          {nestedCategories.map(({ cat, depth }) => {
            const active = filters.category === cat.slug || filters.category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                data-testid={`catalog-category-${cat.slug}`}
                onClick={() =>
                  setFilters((p) =>
                    p.category === cat.slug
                      ? p
                      : {
                          ...p,
                          category: cat.slug as CategoryId,
                          attributeFilters: {},
                          storage: null,
                          ram: null,
                          colorId: null,
                          minPrice: 0,
                          maxPrice: Infinity,
                        }
                  )
                }
                style={{ paddingRight: `${12 + depth * 14}px` }}
                className={`py-2 sm:py-1.5 pl-3 rounded-lg text-right text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#111114] text-white'
                    : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                {depth > 0 && <span className="opacity-60">↳</span>}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability & Express Toggles */}
      <div className="space-y-2 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4">
        <label
          htmlFor="catalog-filter-instock"
          className="flex items-center justify-between gap-3 cursor-pointer min-h-[44px] sm:min-h-0 py-0.5"
        >
          <span className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA]">فقط کالاهای موجود</span>
          <input
            id="catalog-filter-instock"
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={(e) => setFilters((p) => ({ ...p, inStockOnly: e.target.checked }))}
            className="w-4 h-4 accent-[#111114] rounded cursor-pointer"
          />
        </label>
        <label
          htmlFor="catalog-filter-discounted"
          className="flex items-center justify-between gap-3 cursor-pointer min-h-[44px] sm:min-h-0 py-0.5"
        >
          <span className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA]">فقط کالاهای تخفیف‌دار</span>
          <input
            id="catalog-filter-discounted"
            type="checkbox"
            checked={filters.discountedOnly}
            onChange={(e) => setFilters((p) => ({ ...p, discountedOnly: e.target.checked }))}
            className="w-4 h-4 accent-[#111114] rounded cursor-pointer"
          />
        </label>
        <label
          htmlFor="catalog-filter-express"
          className="flex items-center justify-between gap-3 cursor-pointer min-h-[44px] sm:min-h-0 py-0.5"
        >
          <span className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA]">ارسال اکسپرس ۳ ساعته</span>
          <input
            id="catalog-filter-express"
            type="checkbox"
            checked={filters.expressOnly}
            onChange={(e) => setFilters((p) => ({ ...p, expressOnly: e.target.checked }))}
            className="w-4 h-4 accent-[#111114] rounded cursor-pointer"
          />
        </label>
      </div>

      {/* Brands */}
      <div className="space-y-3 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4">
        <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">برند سازنده</p>
        <div className="relative">
          <input
            type="text"
            aria-label="جستجوی برند"
            value={brandSearch}
            onChange={(e) => setBrandSearch(e.target.value)}
            placeholder="جستجوی برند (مثلاً Huawei)"
            className="w-full h-10 sm:h-9 pr-8 pl-3 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:bg-white dark:focus:bg-[#0F131C] focus:outline-none focus:border-[var(--accent)]"
          />
          <Search className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C] absolute right-2.5 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
        </div>
        <div className="space-y-1 max-h-48 overflow-y-auto pl-1">
          {visibleBrands.map((brand) => {
            const inputId = `catalog-brand-${String(brand.id).toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}`;
            return (
              <label
                key={brand.id}
                htmlFor={inputId}
                className="flex items-center justify-between gap-2 cursor-pointer text-xs text-[#111114] dark:text-[#F8F9FA] min-h-[40px] sm:min-h-0 py-0.5"
              >
                <span className="inline-flex items-center gap-2">
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={filters.brands.includes(brand.id)}
                    onChange={() => toggleBrand(brand.id)}
                    className="w-4 h-4 accent-[#111114] rounded cursor-pointer"
                  />
                  {brand.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Dual Min / Max Price Range Filter */}
      <div className="space-y-3 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">محدوده قیمت (تومان)</p>
          {isPriceFiltered && (
            <button
              type="button"
              onClick={() => setFilters((p) => ({ ...p, minPrice: 0, maxPrice: Infinity }))}
              className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
            >
              بازنشانی
            </button>
          )}
        </div>

        <DualPriceRangeSlider
          min={0}
          max={catalogMaxPrice}
          step={priceSliderStep}
          minValue={sliderMinPrice}
          maxValue={sliderMaxPrice}
          onChange={(nextMin, nextMax) => {
            setFilters((p) => ({
              ...p,
              minPrice: nextMin,
              maxPrice: nextMax >= catalogMaxPrice ? Infinity : nextMax,
            }));
          }}
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <label htmlFor="min-price-input" className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2] block mb-1">
              از (تومان)
            </label>
            <input
              id="min-price-input"
              type="text"
              dir="ltr"
              value={sliderMinPrice > 0 ? String(sliderMinPrice) : ''}
              placeholder="0"
              onChange={(e) => handlePriceInput('min', e.target.value)}
              className="w-full h-9 sm:h-8 px-2 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-mono font-medium text-[#111114] dark:text-[#F8F9FA] focus:bg-white dark:focus:bg-[#0F131C] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="max-price-input" className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2] block mb-1">
              تا (تومان)
            </label>
            <input
              id="max-price-input"
              type="text"
              dir="ltr"
              value={isMaxPriceFiltered ? String(sliderMaxPrice) : ''}
              placeholder={String(catalogMaxPrice)}
              onChange={(e) => handlePriceInput('max', e.target.value)}
              className="w-full h-9 sm:h-8 px-2 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] font-mono font-medium text-[#111114] dark:text-[#F8F9FA] focus:bg-white dark:focus:bg-[#0F131C] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Dynamic Storage Capacity */}
      {availableStorageChips.length > 0 && (
        <div className="space-y-2.5 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4" data-testid="dynamic-storage-filters">
          <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">ظرفیت حافظه داخلی</p>
          <div className="flex flex-wrap gap-1.5">
            {availableStorageChips.map((cap) => {
              const selected = filters.storage === cap;
              return (
                <button
                  key={cap}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setFilters((p) => ({ ...p, storage: p.storage === cap ? null : cap }))
                  }
                  className={`px-2.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-[#111114] text-white'
                      : 'bg-[#EBEDF1] dark:bg-[#18181B] text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                  }`}
                >
                  {formatDigits(cap, numeralMode)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Dynamic RAM Capacity */}
      {availableRamChips.length > 0 && (
        <div className="space-y-2.5 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4" data-testid="dynamic-ram-filters">
          <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">حافظه رم (RAM)</p>
          <div className="flex flex-wrap gap-1.5">
            {availableRamChips.map((ram) => {
              const selected = filters.ram === ram;
              return (
                <button
                  key={ram}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFilters((p) => ({ ...p, ram: p.ram === ram ? null : ram }))}
                  className={`px-2.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-[#111114] text-white'
                      : 'bg-[#EBEDF1] dark:bg-[#18181B] text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                  }`}
                >
                  {formatDigits(ram, numeralMode)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Dynamic Available Color Swatches */}
      {(availableColors.length > 0 || productsLoading) && (
        <div className="space-y-2.5 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">رنگ بدنه</p>
            {availableColors.length > 12 && (
              <button
                type="button"
                onClick={() => setShowAllColors((prev) => !prev)}
                className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
              >
                {showAllColors
                  ? 'نمایش کمتر'
                  : `همه (${formatDigits(availableColors.length, numeralMode)})`}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5" data-testid="dynamic-color-filters">
            {productsLoading && availableColors.length === 0 ? (
              <>
                <SkeletonBox className="h-7 w-20 rounded-lg" />
                <SkeletonBox className="h-7 w-24 rounded-lg" />
                <SkeletonBox className="h-7 w-16 rounded-lg" />
              </>
            ) : (
              visibleColors.map((c) => {
                const active = filters.colorId === c.label || filters.colorId === c.id;
                return (
                  <button
                    key={`${c.label}-${c.id}`}
                    type="button"
                    aria-pressed={active}
                    title={`${c.label} (${formatDigits(c.count, numeralMode)} کالا)`}
                    aria-label={c.label}
                    onClick={() =>
                      setFilters((p) => ({
                        ...p,
                        colorId:
                          p.colorId === c.label || p.colorId === c.id ? null : c.label,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                        : 'border-[#E4E6EB] dark:border-[#27272A] bg-white dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:border-[#D1D5DB] dark:hover:border-[#3A4A64]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Dynamic Contextual Technical Attribute Filters */}
      {contextualAttributes.length > 0 && (
        <div className="space-y-3 border-t border-[#E4E6EB] dark:border-[#27272A] pt-4" data-testid="dynamic-attribute-filters">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <span className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">ویژگی‌های فنی</span>
              {activeAttributeEntries.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-[10px] font-medium tabular-nums">
                  {formatDigits(activeAttributeEntries.length, numeralMode)} فعال
                </span>
              )}
            </span>
            {contextualAttributes.length > 6 && (
              <button
                type="button"
                aria-expanded={showAllTechSpecs}
                onClick={() => setShowAllTechSpecs((prev) => !prev)}
                className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
              >
                {showAllTechSpecs
                  ? 'نمایش کمتر'
                  : `همه (${formatDigits(contextualAttributes.length, numeralMode)})`}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {visibleTechAttributes.map((attr) => {
              const currentVal = filters.attributeFilters?.[attr.code] || '';
              if (attr.dataType === 'boolean') {
                const isChecked = currentVal === 'true';
                const boolCount = attr.options[0]?.count;
                const attrInputId = `catalog-attr-${attr.code}`;
                return (
                  <label
                    key={attr.id}
                    htmlFor={attrInputId}
                    className="flex items-center justify-between gap-2 min-h-[44px] sm:min-h-0 py-2 sm:py-1.5 px-2.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] cursor-pointer text-[11px] font-medium text-[#111114] dark:text-[#F8F9FA]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span>{attr.nameFa}</span>
                      {typeof boolCount === 'number' && boolCount > 0 && (
                        <span className="text-[10px] text-[#63666E] dark:text-[#8C919C] tabular-nums">
                          ({formatDigits(boolCount, numeralMode)})
                        </span>
                      )}
                    </span>
                    <input
                      id={attrInputId}
                      type="checkbox"
                      data-testid={`attr-filter-${attr.code}`}
                      checked={isChecked}
                      onChange={(e) => {
                        const nextChecked = e.target.checked;
                        setFilters((prev) => {
                          const nextAttrs = { ...(prev.attributeFilters || {}) };
                          if (nextChecked) {
                            nextAttrs[attr.code] = 'true';
                          } else {
                            delete nextAttrs[attr.code];
                          }
                          return { ...prev, attributeFilters: nextAttrs };
                        });
                      }}
                      className="w-4 h-4 accent-[#111114] rounded cursor-pointer"
                    />
                  </label>
                );
              }

              if (attr.options && attr.options.length > 0) {
                return (
                  <div key={attr.id} className="space-y-1.5" data-testid={`attr-filter-${attr.code}`}>
                    <p className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2]">{attr.nameFa}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {attr.options.slice(0, 8).map((opt) => {
                        const isSelected = currentVal.trim().toLowerCase() === opt.value.trim().toLowerCase();
                        return (
                          <button
                            key={`${attr.code}-${opt.value}`}
                            type="button"
                            aria-pressed={isSelected}
                            data-testid={`attr-option-${attr.code}-${opt.value}`}
                            title={`${opt.label} (${formatDigits(opt.count, numeralMode)} کالا)`}
                            onClick={() => {
                              setFilters((prev) => {
                                const nextAttrs = { ...(prev.attributeFilters || {}) };
                                if (isSelected) {
                                  delete nextAttrs[attr.code];
                                } else {
                                  nextAttrs[attr.code] = opt.value;
                                }
                                return { ...prev, attributeFilters: nextAttrs };
                              });
                            }}
                            className={`px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-medium transition-colors tabular-nums ${
                              isSelected
                                ? 'bg-[#111114] text-white'
                                : 'bg-[#EBEDF1] dark:bg-[#18181B] text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                            }`}
                          >
                            {formatDigits(opt.label, numeralMode)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              return (
                <div key={attr.id} className="space-y-1">
                  <label
                    htmlFor={`attr-input-${attr.code}`}
                    title={attr.unit ? `${attr.nameFa} (${attr.unit})` : attr.nameFa}
                    className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2] block truncate"
                  >
                    {attr.nameFa}
                  </label>
                  <input
                    id={`attr-input-${attr.code}`}
                    data-testid={`attr-filter-${attr.code}`}
                    type="text"
                    value={currentVal}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFilters((prev) => {
                        const nextAttrs = { ...(prev.attributeFilters || {}) };
                        if (val.trim()) {
                          nextAttrs[attr.code] = val;
                        } else {
                          delete nextAttrs[attr.code];
                        }
                        return { ...prev, attributeFilters: nextAttrs };
                      });
                    }}
                    placeholder={attr.unit ? `مثلاً ${attr.unit}` : 'مقدار...'}
                    className="w-full h-9 sm:h-8 px-2 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:bg-white dark:focus:bg-[#0F131C] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-8 py-4 sm:py-6 md:py-8 space-y-4 sm:space-y-6">
      {/* Bento Catalog Header */}
      <div className="bento-obsidian relative overflow-hidden rounded-[28px] border border-white/10 p-5 sm:p-7 lg:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_20px_50px_-22px_rgba(9,12,20,0.55)] text-white">
        <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
        <div className="relative z-10 space-y-2.5">
          <Breadcrumb
            items={
              filters.category !== 'all'
                ? [
                    { label: storeName, href: '/' },
                    { label: 'کاتالوگ محصولات', href: '/catalog' },
                    { label: categoryTitle },
                  ]
                : [
                    { label: storeName, href: '/' },
                    { label: categoryTitle },
                  ]
            }
          />
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white">{categoryTitle}</h1>
        </div>

        <div className="relative z-10 flex items-center gap-3">
          {gridLoading ? (
            <SkeletonBox className="h-9 w-24 rounded-full bg-white/15" />
          ) : (
            <span
              data-testid="catalog-total-count"
              className="px-4 py-2 rounded-full bg-white/12 backdrop-blur-md border border-white/15 text-white text-xs font-bold tabular-nums"
            >
              {formatDigits(totalMatchingCount, numeralMode)} کالا یافت شد
            </span>
          )}
          <button
            type="button"
            aria-expanded={mobileFiltersOpen}
            aria-controls="catalog-mobile-filter-drawer"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[var(--accent-soft)] text-[#111114] text-xs font-extrabold transition-colors"
          >
            <Filter className="w-4 h-4" strokeWidth={1.85} />
            فیلترها
          </button>
        </div>
      </div>

      {catalogTopBanners.length > 0 && (
        <div data-testid="catalog-top-banners" className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {catalogTopBanners.map((banner) => {
            const safeImg = sanitizeAssetUrl(banner.imageUrl);
            const safeLink = sanitizeLinkUrl(banner.linkUrl);
            const isExt = safeLink ? isExternalHttpUrl(safeLink) : false;
            return (
              <div
                key={banner.id}
                className="rounded-xl bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] p-4 flex items-center justify-between gap-4 overflow-hidden"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  {banner.badgeText && (
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-[11px] font-medium">
                      {banner.badgeText}
                    </span>
                  )}
                  <h2 className="text-sm sm:text-base font-semibold text-[#111114] dark:text-[#F8F9FA] line-clamp-1">
                    {banner.title}
                  </h2>
                  {banner.subtitle && (
                    <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] line-clamp-2">
                      {banner.subtitle}
                    </p>
                  )}
                  {safeLink && (
                    <a
                      href={isExt ? safeLink : buildHref(safeLink)}
                      target={isExt ? '_blank' : undefined}
                      rel={isExt ? 'noopener noreferrer' : undefined}
                      onClick={isExt ? undefined : (e) => handleLinkClick(e, safeLink)}
                      className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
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
                  <div className="w-24 h-20 rounded-lg overflow-hidden bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] shrink-0">
                    <SmartImage
                      src={safeImg}
                      fallbackSrc={STORE_ASSETS.promoShowcase}
                      alt={banner.title}
                      optimizeWidth={240}
                      sizes="96px"
                      width={96}
                      height={80}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 min-w-0 bento-card p-5 sticky top-32 lg:max-h-[calc(100vh-8.5rem)] lg:overflow-y-auto">
          {filterSidebarContent}
        </aside>

        {/* Mobile Filter Modal Drawer */}
        {mobileFiltersOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
              aria-hidden="true"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <div
              id="catalog-mobile-filter-drawer"
              ref={mobileFilterDrawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="فیلترهای تخصصی محصولات"
              className="ui-drawer-rtl relative z-10 w-full max-w-sm bg-white dark:bg-[#111114] h-full flex flex-col border-l border-[#E4E6EB] dark:border-[#27272A]"
            >
              <div className="px-4 py-3 border-b border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                  فیلترهای جستجو
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-11 h-11 rounded-xl bg-[#EBEDF1] dark:bg-[#18181B] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center"
                  aria-label="بستن فیلترها"
                >
                  <X className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">{filterSidebarContent}</div>
              <div className="p-4 border-t border-[#E4E6EB] dark:border-[#27272A] bg-white dark:bg-[#111114]">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-full h-11 rounded-full btn-primary text-white text-xs sm:text-sm font-semibold transition-colors tabular-nums"
                >
                  مشاهده {formatDigits(totalMatchingCount, numeralMode)} کالا
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Product Results Column */}
        <div className="lg:col-span-9 min-w-0 space-y-5">
          {/* Smart Search + Recent Searches + Sort Bar */}
          <div className="bento-card p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <form onSubmit={handleCatalogSearchSubmit} className="relative flex-1 max-w-md">
                <input
                  type="search"
                  aria-label="جستجوی مدل یا برند در فهرست"
                  data-testid="catalog-search-input"
                  value={localSearch}
                  onChange={(e) => {
                    setLocalSearch(e.target.value);
                    setFilters((p) => ({ ...p, searchQuery: e.target.value }));
                  }}
                  placeholder="جستجوی مدل یا برند در فهرست"
                  className="w-full h-11 sm:h-10 pr-9 pl-3 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] text-xs text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:bg-white dark:focus:bg-[#0F131C] border border-transparent focus:border-[var(--accent)] focus:outline-none transition-colors"
                />
                <Search className="w-4 h-4 text-[#63666E] dark:text-[#8C919C] absolute right-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
              </form>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                <span className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] shrink-0">مرتب‌سازی</span>
                {SORT_OPTIONS.map((opt) => {
                  const active = filters.sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilters((p) => ({ ...p, sortBy: opt.id }))}
                      className={`relative min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'text-[var(--accent)] dark:text-[var(--accent)]'
                          : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                      }`}
                    >
                      {active && (
                        <span className="absolute inset-0 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)]" />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {recentSearches.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E4E6EB] dark:border-[#27272A] text-[11px]">
                <span className="font-medium text-[#3F3F46] dark:text-[#B4B8C2] inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                  جستجوهای اخیر
                </span>
                {recentSearches.map((item) => (
                  <div
                    key={item}
                    className="inline-flex items-center rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setLocalSearch(item);
                        setFilters((p) => ({ ...p, searchQuery: item }));
                      }}
                      className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 hover:bg-[#E2E5EB] dark:hover:bg-[#151B28] font-medium text-[#111114] dark:text-[#F8F9FA]"
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف ${item} از تاریخچه`}
                      onClick={() => removeRecentSearch(item)}
                      className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:pl-2 sm:pr-1.5 sm:py-1 inline-flex items-center justify-center text-[#63666E] dark:text-[#8C919C] hover:text-[#B42318] dark:hover:text-[#FDA29B]"
                    >
                      <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" strokeWidth={1.5} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-[#B42318] dark:text-[#FDA29B] font-medium hover:underline mr-auto"
                >
                  پاک کردن تاریخچه
                </button>
              </div>
            )}
          </div>

          {hasActiveFilters && (
            <div
              data-testid="catalog-active-filters"
              className="flex flex-wrap items-center gap-2 px-1"
            >
              <span className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2]">فیلترهای فعال</span>
              {filters.category !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, category: 'all' }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>{categoryTitle}</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {filters.brands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => toggleBrand(brand)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>برند: {brand}</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              ))}
              {filters.inStockOnly && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, inStockOnly: false }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>فقط موجود</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {filters.discountedOnly && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, discountedOnly: false }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[#FFF7ED] dark:bg-[#2C1810] hover:bg-[#FAE3D1] dark:hover:bg-[#3A2715] text-[#EA580C] dark:text-[#FBBF24] text-xs font-medium transition-colors"
                >
                  <span>دارای تخفیف</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {filters.expressOnly && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, expressOnly: false }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>ارسال اکسپرس</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {isPriceFiltered && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, minPrice: 0, maxPrice: Infinity }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium tabular-nums transition-colors"
                >
                  <span>
                    قیمت: {formatStorePrice(sliderMinPrice, storeSettings, numeralMode).value} تا{' '}
                    {formatStorePrice(sliderMaxPrice, storeSettings, numeralMode).formatted}
                  </span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {filters.storage && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, storage: null }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>حافظه: {formatDigits(filters.storage, numeralMode)}</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {filters.ram && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, ram: null }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>رم: {formatDigits(filters.ram, numeralMode)}</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {filters.colorId && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, colorId: null }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>
                    رنگ: {availableColors.find((c) => c.label === filters.colorId || c.id === filters.colorId)?.label ?? filters.colorId}
                  </span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {filters.searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    setFilters((p) => ({ ...p, searchQuery: '' }));
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                >
                  <span>عبارت: {filters.searchQuery}</span>
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              {activeAttributeEntries.map(([code, val]) => {
                const facetAttr = contextualAttributes.find((a) => a.code === code);
                const attrDef = facetAttr || dynamicAttributes.find((a) => a.code === code);
                const label = attrDef?.nameFa || code;
                const matchedOpt = facetAttr?.options?.find(
                  (o) => o.value.trim().toLowerCase() === val.trim().toLowerCase()
                );
                const displayVal = val === 'true' ? 'دارد' : matchedOpt?.label || val;
                return (
                  <button
                    key={`attr-pill-${code}`}
                    type="button"
                    onClick={() =>
                      setFilters((prev) => {
                        const nextAttrs = { ...(prev.attributeFilters || {}) };
                        delete nextAttrs[code];
                        return { ...prev, attributeFilters: nextAttrs };
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#23375E] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium transition-colors"
                  >
                    <span>
                      {label}: {formatDigits(displayVal, numeralMode)}
                    </span>
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                );
              })}
              <button
                type="button"
                data-testid="clear-all-filters-btn"
                onClick={resetFilters}
                className="text-[11px] font-medium text-[#EA580C] dark:text-[#FBBF24] hover:underline mr-1"
              >
                حذف همه فیلترها
              </button>
            </div>
          )}

          {/* Product Grid + Pagination */}
          {gridLoading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="در حال بارگذاری محصولات از انبار"
              data-testid="catalog-products-skeleton"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-4 lg:gap-5"
            >
              {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : serverPageState.failed && products.length === 0 && !productsLoading ? (
            <ErrorState
              title="خطا در دریافت فهرست محصولات"
              message="ارتباط با سرور فروشگاه برقرار نشد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید."
              onRetry={() => setRetryTrigger((c) => c + 1)}
            />
          ) : displayItems.length > 0 ? (
            <>
              <div
                data-testid="catalog-products-grid"
                className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-4 lg:gap-5 transition-opacity ${
                  serverPageState.loading ? 'opacity-65' : 'opacity-100'
                }`}
              >
                {displayItems.map((product) => (
                  <ProductCard key={product.id} product={product} variant="list-mobile" />
                ))}
                {serverPageState.loadingMore &&
                  Array.from({ length: 3 }).map((_, idx) => (
                    <div key={`scroll-skel-${idx}`} data-testid="catalog-scroll-loading">
                      <ProductCardSkeleton />
                    </div>
                  ))}
              </div>

              {canScrollLoadMore && (
                <div
                  ref={loadMoreSentinelRef}
                  data-testid="catalog-scroll-sentinel"
                  aria-hidden="true"
                  className="h-4 w-full"
                />
              )}

              {(activeTotalPages > 1 || displayItems.length < totalMatchingCount) && (
                <nav
                  aria-label="صفحه‌بندی محصولات"
                  data-testid="catalog-pagination"
                  className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-center sm:text-right">
                    <p
                      data-testid="catalog-pagination-summary"
                      className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums"
                    >
                      نمایش {formatDigits(displayItems.length, numeralMode)} از {formatDigits(totalMatchingCount, numeralMode)} کالا —{' '}
                      {activeEndPage > activeBasePage
                        ? `صفحه ${formatDigits(activeBasePage, numeralMode)} تا ${formatDigits(activeEndPage, numeralMode)}`
                        : `صفحه ${formatDigits(activePageNumber, numeralMode)}`}{' '}
                      از {formatDigits(activeTotalPages, numeralMode)}
                    </p>
                    {activePagesLoaded >= MAX_SCROLL_PAGES && activeEndPage < activeTotalPages && (
                      <p
                        data-testid="catalog-scroll-limit-note"
                        className="text-[11px] text-[#63666E] dark:text-[#8C919C] tabular-nums"
                      >
                        {formatDigits(3, numeralMode)} صفحه اول با اسکرول بارگذاری شد؛ برای ادامه صفحه بعدی را انتخاب کنید
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTotalPages > 1 && (
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={activeBasePage <= 1}
                          onClick={() => {
                            setBasePage(Math.max(1, activeBasePage - 1));
                            window.scrollTo({ top: 140, behavior: 'smooth' });
                          }}
                          className="min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] disabled:opacity-40 text-xs font-medium text-[#111114] dark:text-[#F8F9FA]"
                        >
                          قبلی
                        </button>
                        {Array.from({ length: activeTotalPages }, (_, i) => i + 1).map((pageNum) => {
                          const isCurrentEnd = activeEndPage === pageNum;
                          const isInLoadedRange =
                            pageNum >= activeBasePage && pageNum < activeEndPage;
                          return (
                            <button
                              key={pageNum}
                              type="button"
                              aria-current={isCurrentEnd ? 'page' : undefined}
                              data-testid={`catalog-page-${pageNum}`}
                              onClick={() => {
                                setBasePage(pageNum);
                                window.scrollTo({ top: 140, behavior: 'smooth' });
                              }}
                              className={`w-11 h-11 sm:w-9 sm:h-9 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                                isCurrentEnd
                                  ? 'bg-[#111114] text-white'
                                  : isInLoadedRange
                                  ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] border border-[var(--accent)]/25'
                                  : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28]'
                              }`}
                            >
                              {formatDigits(pageNum, numeralMode)}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          disabled={activeEndPage >= activeTotalPages}
                          onClick={() => {
                            setBasePage(Math.min(activeTotalPages, activeEndPage + 1));
                            window.scrollTo({ top: 140, behavior: 'smooth' });
                          }}
                          className="min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] disabled:opacity-40 text-xs font-medium text-[#111114] dark:text-[#F8F9FA]"
                        >
                          بعدی
                        </button>
                      </div>
                    )}
                  </div>
                </nav>
              )}
            </>
          ) : (
            <EmptyState
              icon={<Search className="w-6 h-6" strokeWidth={1.5} />}
              title="کالایی با این فیلترها پیدا نشد"
              description="می‌توانید برخی از فیلترها مانند بازه قیمت یا حافظه داخلی را بازنشانی کنید تا تمام کالاهای مشابه نمایش داده شوند."
              actionLabel="بازنشانی تمام فیلترها"
              onAction={resetFilters}
            />
          )}

          {activeCategoryObj?.descriptionFa && !filters.searchQuery.trim() && (
            <section className="bento-card p-6 space-y-2.5">
              <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">
                راهنمای خرید {activeCategoryObj.label}
              </h2>
              <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-7 whitespace-pre-line">
                {activeCategoryObj.descriptionFa}
              </p>
            </section>
          )}

          {/* Category Buying Guide FAQ */}
          <div className="bento-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">
              پرسش‌های متداول پیش از خرید از فروشگاه موبایل امیر
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {[
                {
                  q: 'آیا تمام گوشی‌ها با کد رجیستری همتا ارسال می‌شوند؟',
                  a: 'بله؛ تمامی گوشی‌های هوشمند فروشگاه با پلمپ کارخانه و کد رجیستری رسمی سامانه همتا عرضه می‌شوند و هنگام تحویل به نام خریدار فعال می‌گردد.',
                },
                {
                  q: 'مزایای گارانتی معتبر ۱۸ ماهه شرکتی چیست؟',
                  a: 'شامل ۷ روز ضمانت تعویض بی‌قید و شرط در صورت مغایرت فنی، پوشش قطعات اصلی و ارائه گوشی جایگزین در زمان تعمیرات تخصصی است.',
                },
              ].map((faq, idx) => {
                const isOpen = openFaqIndices.includes(idx);
                return (
                  <div
                    key={faq.q}
                    className="rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenFaqIndices((prev) =>
                          prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                        )
                      }
                      className="w-full p-4 text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center justify-between gap-3 text-right hover:bg-[#EBEDF1]/70 dark:hover:bg-[#151B28]/70 transition-colors"
                    >
                      <span>{faq.q}</span>
                      <span
                        className={`shrink-0 text-[#63666E] dark:text-[#8C919C] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      >
                        <ChevronDown className="w-4 h-4" strokeWidth={1.5} />
                      </span>
                    </button>
                    {isOpen && (
                      <div className="ui-enter overflow-hidden">
                        <p className="px-4 pb-4 text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6">{faq.a}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
