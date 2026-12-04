import { storeApi } from './authApi';
import type { Product, ProductReview } from '../types/store';
import { CATALOG_PAGE_SIZE } from '../utils/storeLogic';

type PaginatedProductsResponse = Awaited<ReturnType<typeof storeApi.getProductsPaginated>>;

export interface CatalogPrefetchParams {
  category?: string;
  q?: string;
  brand?: string;
  inStock?: boolean;
  discounted?: boolean;
  express?: boolean;
  minPrice?: number;
  maxPrice?: number;
  storage?: string;
  ram?: string;
  colorId?: string;
  attributeFilters?: Record<string, string>;
  sort?: string;
  page?: number;
  limit?: number;
}

interface CatalogPrefetchEntry {
  key: string;
  promise: Promise<PaginatedProductsResponse>;
}

interface ProductPrefetchEntry {
  slug: string;
  promise: Promise<{ product: Product; reviews: ProductReview[] }>;
}

let prefetchedCatalog: CatalogPrefetchEntry | null = null;
let prefetchedProduct: ProductPrefetchEntry | null = null;

export function buildCatalogPrefetchKey(params: CatalogPrefetchParams): string {
  const attrEntries = params.attributeFilters
    ? Object.entries(params.attributeFilters)
        .filter(([, val]) => Boolean(val))
        .sort(([a], [b]) => a.localeCompare(b))
    : [];
  return JSON.stringify({
    category: params.category || null,
    q: params.q || null,
    brand: params.brand || null,
    inStock: Boolean(params.inStock),
    discounted: Boolean(params.discounted),
    express: Boolean(params.express),
    minPrice: params.minPrice ?? null,
    maxPrice: params.maxPrice !== undefined && Number.isFinite(params.maxPrice) ? params.maxPrice : null,
    storage: params.storage || null,
    ram: params.ram || null,
    colorId: params.colorId || null,
    attributeFilters: attrEntries,
    sort: params.sort || 'newest',
    page: params.page ?? 1,
    limit: params.limit ?? CATALOG_PAGE_SIZE,
  });
}

function resolveInitialUrlParts(): { path: string; search: string } {
  if (typeof window === 'undefined') {
    return { path: '/', search: '' };
  }
  const hash = window.location.hash;
  if (hash && hash.startsWith('#/')) {
    const clean = hash.replace(/^#/, '').trim();
    const [rawPath, rawSearch = ''] = clean.split('?');
    const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath || '/';
    return { path, search: rawSearch };
  }
  const rawPath = window.location.pathname || '/';
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath || '/';
  const search = window.location.search.startsWith('?')
    ? window.location.search.slice(1)
    : window.location.search;
  return { path, search };
}

export function prefetchInitialRouteResources(): void {
  if (typeof window === 'undefined') return;
  const { path, search } = resolveInitialUrlParts();

  if (path === '/catalog') {
    const params = new URLSearchParams(search);
    const cat = params.get('cat') || undefined;
    const q = params.get('q')?.trim() || undefined;
    const brand = params.get('brand') || undefined;
    const queryParams: CatalogPrefetchParams = {
      category: cat && cat !== 'all' ? cat : undefined,
      q,
      brand,
      sort: 'newest',
      page: 1,
      limit: CATALOG_PAGE_SIZE,
    };
    const key = buildCatalogPrefetchKey(queryParams);
    void import('../pages/CatalogPage').catch(() => undefined);
    const promise = storeApi.getProductsPaginated(queryParams);
    promise.catch(() => undefined);
    prefetchedCatalog = { key, promise };
    return;
  }

  if (path.startsWith('/product/')) {
    const slug = decodeURIComponent(path.replace('/product/', '').trim());
    if (!slug) return;
    void import('../pages/ProductDetailPage').catch(() => undefined);
    const promise = storeApi.getProductBySlug(slug);
    promise.catch(() => undefined);
    prefetchedProduct = { slug, promise };
  }
}

export function consumePrefetchedCatalog(
  key: string
): Promise<PaginatedProductsResponse> | null {
  if (!prefetchedCatalog || prefetchedCatalog.key !== key) {
    return null;
  }
  const match = prefetchedCatalog.promise;
  prefetchedCatalog = null;
  return match;
}

export function consumePrefetchedProduct(
  slug: string
): Promise<{ product: Product; reviews: ProductReview[] }> | null {
  if (!prefetchedProduct || prefetchedProduct.slug !== slug) {
    return null;
  }
  const match = prefetchedProduct.promise;
  prefetchedProduct = null;
  return match;
}
