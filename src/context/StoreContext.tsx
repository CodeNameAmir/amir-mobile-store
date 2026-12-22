import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_ITEMS,
  DEFAULT_BRANDS,
  hydrateOrderImages,
  hydrateProduct,
  resolveProductImage,
} from '../data/catalog';
import { authApi, CartSyncError, storeApi } from '../lib/authApi';
import { localStore } from '../lib/localStore';
import type {
  BrandItem,
  CartItem,
  CategoryId,
  CategoryItem,
  CheckoutFormData,
  CouponRule,
  DemoUser,
  FilterState,
  HomeSlideItem,
  NotificationPreferences,
  OrderLookupResult,
  OrderRecord,
  Product,
  ResendServiceStatus,
  StoreSettings,
  UserAddress,
  UserNotification,
} from '../types/store';
import {
  dispatchLocalWebNotification,
  getNotificationPermission,
  markPushIdsAsSeen,
} from '../utils/webPush';
import {
  buildCartItemKey,
  calculateCartSummary,
  DEFAULT_COUPON_RULES,
  DEFAULT_STORE_SETTINGS_FALLBACK,
  evaluateCoupon,
  formatStorePrice,
  FREE_SHIPPING_THRESHOLD,
  generateOrderCode,
  formatDigits,
  toEnglishDigits,
  toPersianDigits,
  type CartSummary,
} from '../utils/storeLogic';
import { applyDocumentFavicon } from '../utils/seo';
import {
  type AccentColor,
  applyAccentToDocument,
  applyThemeToDocument,
  getSystemPrefersDark,
  loadAccentColor,
  loadNumeralMode,
  loadThemePreference,
  NUMERAL_STORAGE_KEY,
  resolveTheme,
  saveAccentColor,
  saveNumeralMode,
  saveThemePreference,
  setActiveNumeralMode,
  type NumeralMode,
  type ResolvedTheme,
  type ThemePreference,
} from '../utils/uiPreferences';
import { DEFAULT_HOME_SLIDES } from '../utils/homeSlider';
import {
  applyDocumentSeoMeta,
  applyGoogleSearchConsoleVerification,
  buildOrganizationJsonLd,
  buildRouteSeoMetadata,
  findBrandBySlugOrName,
  getBrandSlug,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';

export type AppRoute =
  | { page: 'home' }
  | { page: 'catalog' }
  | { page: 'category'; slug: string }
  | { page: 'brands' }
  | { page: 'brand'; slug: string }
  | { page: 'product'; slug: string }
  | { page: 'blog' }
  | { page: 'blog-detail'; slug: string }
  | { page: 'compare' }
  | { page: 'installments' }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'order-confirmed'; code: string }
  | { page: 'tracking'; code?: string }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'faq' }
  | { page: 'terms' }
  | { page: 'privacy' }
  | { page: 'account'; tab?: string; sub?: string }
  | { page: 'public-profile'; username: string }
  | { page: 'status' }
  | { page: 'not-found'; path: string };

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'error';
  image?: string;
  actionLabel?: string;
  actionHref?: string;
}

export const DEFAULT_FILTERS: FilterState = {
  category: 'all',
  searchQuery: '',
  brands: [],
  inStockOnly: false,
  discountedOnly: false,
  expressOnly: false,
  minPrice: 0,
  maxPrice: Infinity,
  storage: null,
  ram: null,
  colorId: null,
  attributeFilters: {},
  sortBy: 'newest',
};

export function normalizeAppTarget(to: string): string {
  const clean = to.replace(/^#/, '').trim();
  if (!clean) return '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

function parseAppUrl(urlInput: string): {
  route: AppRoute;
  categoryParam?: CategoryId;
  queryParam?: string;
  brandParam?: string;
} {
  const clean = normalizeAppTarget(urlInput);
  const [pathPart, queryPart] = clean.split('?');
  const path = pathPart.length > 1 ? pathPart.replace(/\/+$/, '') : pathPart || '/';
  const params = new URLSearchParams(queryPart || '');

  if (path === '/' || path === '') {
    return { route: { page: 'home' } };
  }
  if (path === '/catalog') {
    const cat = (params.get('cat') as CategoryId | null) || undefined;
    const q = params.get('q') || undefined;
    const brand = params.get('brand') || undefined;
    return { route: { page: 'catalog' }, categoryParam: cat, queryParam: q, brandParam: brand };
  }
  if (path.startsWith('/category/')) {
    const slug = decodeURIComponent(path.replace('/category/', '').trim());
    return slug
      ? { route: { page: 'category', slug }, categoryParam: slug as CategoryId }
      : { route: { page: 'not-found', path } };
  }
  if (path === '/brands') {
    return { route: { page: 'brands' } };
  }
  if (path.startsWith('/brand/')) {
    const slug = decodeURIComponent(path.replace('/brand/', '').trim());
    return slug
      ? { route: { page: 'brand', slug }, brandParam: slug }
      : { route: { page: 'not-found', path } };
  }
  if (path.startsWith('/product/')) {
    const slug = decodeURIComponent(path.replace('/product/', '').trim());
    return slug ? { route: { page: 'product', slug } } : { route: { page: 'not-found', path } };
  }
  if (path === '/blog') {
    return { route: { page: 'blog' } };
  }
  if (path.startsWith('/blog/')) {
    const slug = decodeURIComponent(path.replace('/blog/', '').trim());
    return slug ? { route: { page: 'blog-detail', slug } } : { route: { page: 'not-found', path } };
  }
  if (path === '/compare') return { route: { page: 'compare' } };
  if (path === '/installments') return { route: { page: 'installments' } };
  if (path === '/cart') return { route: { page: 'cart' } };
  if (path === '/checkout') return { route: { page: 'checkout' } };
  if (path.startsWith('/order-confirmed/')) {
    const code = decodeURIComponent(path.replace('/order-confirmed/', '').trim());
    return code
      ? { route: { page: 'order-confirmed', code } }
      : { route: { page: 'not-found', path } };
  }
  if (path === '/tracking') return { route: { page: 'tracking' } };
  if (path.startsWith('/tracking/')) {
    const code = decodeURIComponent(path.replace('/tracking/', '').trim());
    return { route: { page: 'tracking', code: code || undefined } };
  }
  if (path === '/about') return { route: { page: 'about' } };
  if (path === '/contact') return { route: { page: 'contact' } };
  if (path === '/faq') return { route: { page: 'faq' } };
  if (path === '/terms') return { route: { page: 'terms' } };
  if (path === '/privacy') return { route: { page: 'privacy' } };
  if (path === '/account') {
    const tab = params.get('tab') || undefined;
    const sub = params.get('sub') || undefined;
    return { route: { page: 'account', tab, sub } };
  }
  if (path.startsWith('/u/')) {
    const rawUsername = decodeURIComponent(path.replace('/u/', '').trim())
      .replace(/^@+/, '')
      .toLowerCase();
    return rawUsername
      ? { route: { page: 'public-profile', username: rawUsername } }
      : { route: { page: 'not-found', path } };
  }
  if (path === '/status') return { route: { page: 'status' } };

  return { route: { page: 'not-found', path } };
}

const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  channels: { inSite: true, email: true, sms: true, push: true },
  categories: {
    ordersAndPayments: true,
    priceAndStock: true,
    specialDiscounts: true,
    reviewsAndQuestions: true,
    broadcasts: true,
  },
};

const PRICE_ALERTS_KEY = 'amir_price_alerts_v1';

function loadGuestPriceAlerts(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PRICE_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveGuestPriceAlerts(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore quota errors
  }
}

const RECENT_SEARCHES_KEY = 'amir_recent_searches_v1';

function loadStoredRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

function saveStoredRecentSearches(items: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items.slice(0, 6)));
  } catch {
    // Ignore quota errors
  }
}

interface StoreContextValue {
  route: AppRoute;
  navigating: boolean;
  buildHref: (to: string) => string;
  handleLinkClick: (e: React.MouseEvent<HTMLAnchorElement>, to: string, after?: () => void) => void;
  navigate: (to: string) => void;
  navigateToCatalog: (opts?: {
    category?: CategoryId;
    searchQuery?: string;
    discountedOnly?: boolean;
    brand?: string;
  }) => void;
  products: Product[];
  categories: CategoryItem[];
  brands: BrandItem[];
  refreshCatalogMetadata: () => Promise<void>;
  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  removeRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
  couponRules: CouponRule[];
  storeSettings: StoreSettings;
  refreshStoreConfig: () => Promise<void>;
  homeSlides: HomeSlideItem[];
  setHomeSlides: React.Dispatch<React.SetStateAction<HomeSlideItem[]>>;
  refreshHomeSlides: () => Promise<void>;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  cart: CartItem[];
  cartSummary: CartSummary;
  cartPulseTick: number;
  addToCart: (
    product: Product,
    opts?: {
      variantId?: string;
      sku?: string;
      partNumber?: string;
      simType?: string;
      colorName?: string;
      colorHex?: string;
      storageLabel?: string;
      warranty?: string;
      unitPrice?: number;
      originalUnitPrice?: number;
      stockCount?: number;
      qty?: number;
    }
  ) => Promise<boolean>;
  updateCartQty: (key: string, delta: number) => Promise<boolean>;
  removeCartItem: (key: string) => void;
  clearCart: (skipRemoteSync?: boolean) => void;
  appliedCoupon: string | null;
  applyCoupon: (code: string) => Promise<{ valid: boolean; message: string }>;
  removeCoupon: () => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  recentlyViewedIds: string[];
  markProductViewed: (productId: string) => void;
  stockAlerts: string[];
  toggleStockAlert: (
    productId: string,
    opts?: { email?: string; variantId?: string | null }
  ) => Promise<boolean>;
  priceAlerts: string[];
  togglePriceAlert: (
    productId: string,
    opts?: { email?: string; phone?: string; targetPriceToman?: number | null }
  ) => Promise<boolean>;
  notifications: UserNotification[];
  unreadNotificationCount: number;
  notificationsLoading: boolean;
  notificationPreferences: NotificationPreferences;
  notificationPrefsLoading: boolean;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearNotifications: (readOnly?: boolean) => Promise<void>;
  updateNotificationPreferences: (
    prefs: NotificationPreferences
  ) => Promise<NotificationPreferences>;
  orders: OrderRecord[];
  ordersLoading: boolean;
  productsLoading: boolean;
  refreshProducts: () => Promise<void>;
  upsertProduct: (fresh: Product) => void;
  createDemoOrder: (form: CheckoutFormData) => Promise<OrderRecord>;
  processOrderPayment: (
    orderCode: string,
    outcome: 'success' | 'failed',
    opts?: { reason?: string; phone?: string }
  ) => Promise<OrderRecord>;
  cancelCustomerOrder: (orderCode: string, phone?: string) => Promise<OrderRecord>;
  reorderFromOrder: (order: OrderRecord) => Promise<{ addedCount: number; skippedCount: number }>;
  findOrder: (code: string) => Promise<OrderRecord | null>;
  lookupOrder: (code: string) => Promise<OrderLookupResult>;
  verifyGuestOrder: (code: string, phone: string) => Promise<OrderRecord>;
  user: DemoUser | null;
  authLoading: boolean;
  resendStatus: ResendServiceStatus | null;
  setAuthenticatedUser: (user: DemoUser) => void;
  loginDemoUser: (user: DemoUser) => void;
  logoutDemoUser: (allDevices?: boolean) => Promise<void>;
  updateUserProfile: (payload: {
    fullName: string;
    phone: string;
    username?: string;
    nationalId?: string;
    birthDate?: string;
    newsletterOptIn?: boolean;
    avatarUrl?: string;
  }) => Promise<DemoUser>;
  updateUserUsername: (username: string) => Promise<DemoUser>;
  deleteUserAccount: (currentPassword?: string) => Promise<void>;
  addUserAddress: (payload: Omit<UserAddress, 'id'>) => Promise<DemoUser>;
  updateUserAddress: (id: string, payload: Omit<UserAddress, 'id'>) => Promise<DemoUser>;
  setDefaultUserAddress: (id: string) => Promise<DemoUser>;
  deleteUserAddress: (id: string) => Promise<DemoUser>;
  toasts: ToastItem[];
  showToast: (
    message: string,
    tone?: ToastItem['tone'],
    meta?: { image?: string; actionLabel?: string; actionHref?: string }
  ) => void;
  dismissToast: (id: string) => void;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  accentColor: AccentColor;
  setAccentColor: (accent: AccentColor) => void;
  numeralMode: NumeralMode;
  setNumeralMode: (mode: NumeralMode) => void;
  toggleNumeralMode: () => void;
  formatNumber: (value: number | string) => string;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialParsed = useMemo(() => {
    if (window.location.hash && window.location.hash.startsWith('#/')) {
      const normalized = normalizeAppTarget(window.location.hash);
      window.history.replaceState(null, '', normalized);
      return parseAppUrl(normalized);
    }
    return parseAppUrl(`${window.location.pathname}${window.location.search}`);
  }, []);

  const [route, setRoute] = useState<AppRoute>(initialParsed.route);
  const [navigating, setNavigating] = useState<boolean>(false);
  const navTimerRef = useRef<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>(CATEGORY_ITEMS);
  const [brands, setBrands] = useState<BrandItem[]>(DEFAULT_BRANDS);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadStoredRecentSearches());
  const [couponRules, setCouponRules] = useState<CouponRule[]>(DEFAULT_COUPON_RULES);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS_FALLBACK);
  const [homeSlides, setHomeSlides] = useState<HomeSlideItem[]>(DEFAULT_HOME_SLIDES);
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    category: initialParsed.categoryParam ?? 'all',
    searchQuery: initialParsed.queryParam ?? '',
    brands: initialParsed.brandParam ? [initialParsed.brandParam] : [],
  }));
  const [cart, setCart] = useState<CartItem[]>(() => localStore.loadCart());
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(() =>
    localStore.loadAppliedCoupon()
  );
  const [guestWishlist, setGuestWishlist] = useState<string[]>(() => localStore.loadWishlist());
  const [compareIds, setCompareIds] = useState<string[]>(() => localStore.loadCompare());
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => localStore.loadRecent());
  const [stockAlerts, setStockAlerts] = useState<string[]>(() => localStore.loadStockAlerts());
  const [priceAlerts, setPriceAlerts] = useState<string[]>(() => loadGuestPriceAlerts());
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState<boolean>(false);
  const [notificationPreferences, setNotificationPreferences] =
    useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFS);
  const [notificationPrefsLoading, setNotificationPrefsLoading] = useState<boolean>(false);
  const [guestOrders, setGuestOrders] = useState<OrderRecord[]>(() => localStore.loadOrders());
  const [ordersState, setOrdersState] = useState<{
    userId: string | null;
    list: OrderRecord[];
    loading: boolean;
  }>({ userId: null, list: [], loading: false });
  const [user, setUser] = useState<DemoUser | null>(() => localStore.loadUser());
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [productsLoading, setProductsLoading] = useState<boolean>(true);
  const [resendStatus, setResendStatus] = useState<ResendServiceStatus | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [cartPulseTick, setCartPulseTick] = useState<number>(0);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() =>
    loadThemePreference()
  );
  const [accentColor, setAccentColorState] = useState<AccentColor>(() => loadAccentColor());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    getSystemPrefersDark()
  );
  const resolvedTheme = useMemo<ResolvedTheme>(
    () => resolveTheme(themePreference, systemPrefersDark),
    [themePreference, systemPrefersDark]
  );
  const [numeralMode, setNumeralModeState] = useState<NumeralMode>(() => {
    const initial = loadNumeralMode();
    setActiveNumeralMode(initial);
    return initial;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    applyDocumentFavicon(storeSettings.identity?.faviconUrl);
  }, [storeSettings.identity?.faviconUrl]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
    saveThemePreference(pref);
  }, []);

  useEffect(() => {
    applyAccentToDocument(accentColor);
  }, [accentColor]);

  const setAccentColor = useCallback((accent: AccentColor) => {
    setAccentColorState(accent);
    saveAccentColor(accent);
    applyAccentToDocument(accent);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemePreferenceState(next);
    saveThemePreference(next);
  }, [resolvedTheme]);

  const setNumeralMode = useCallback((mode: NumeralMode) => {
    setActiveNumeralMode(mode);
    saveNumeralMode(mode);
    setNumeralModeState(mode);
  }, []);

  const toggleNumeralMode = useCallback(() => {
    const next: NumeralMode = numeralMode === 'fa' ? 'en' : 'fa';
    setActiveNumeralMode(next);
    saveNumeralMode(next);
    setNumeralModeState(next);
  }, [numeralMode]);

  const formatNumber = useCallback(
    (value: number | string) => formatDigits(value, numeralMode),
    [numeralMode]
  );

  const userRef = useRef<DemoUser | null>(user);
  const cartRef = useRef<CartItem[]>(cart);
  const guestWishlistRef = useRef<string[]>(guestWishlist);
  const stockAlertsRef = useRef<string[]>(stockAlerts);
  const priceAlertsRef = useRef<string[]>(priceAlerts);
  const notificationPrefsRef = useRef<NotificationPreferences>(notificationPreferences);
  const knownNotificationIdsRef = useRef<Set<string>>(new Set());
  const cartMutationQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const wishlistMutationQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const checkoutIdempotencyKeyRef = useRef<string | null>(null);
  const productsFetchInFlightRef = useRef<Promise<void> | null>(null);
  const lastProductsFetchedAtRef = useRef<number>(0);
  const notificationsFetchInFlightRef = useRef<Promise<void> | null>(null);
  const lastNotificationsFetchedAtRef = useRef<number>(0);
  const metaFetchInFlightRef = useRef<Promise<void> | null>(null);
  const lastMetaFetchedAtRef = useRef<number>(0);
  const configFetchInFlightRef = useRef<Promise<void> | null>(null);
  const lastConfigFetchedAtRef = useRef<number>(0);
  const slidesFetchInFlightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    guestWishlistRef.current = guestWishlist;
  }, [guestWishlist]);

  useEffect(() => {
    stockAlertsRef.current = stockAlerts;
  }, [stockAlerts]);

  useEffect(() => {
    priceAlertsRef.current = priceAlerts;
  }, [priceAlerts]);

  useEffect(() => {
    notificationPrefsRef.current = notificationPreferences;
  }, [notificationPreferences]);

  const hydrateCartList = useCallback((items: CartItem[]): CartItem[] => {
    return items.map((item) => ({
      ...item,
      warranty: String(item.warranty || '')
        .replace(/\s*\+\s*بیمه حوادث و شکستگی Amir Care\+/gi, '')
        .replace(/\s*\+\s*Amir Care\+/gi, '')
        .trim(),
      image: resolveProductImage(item.image, item.productId || item.slug, item.brand),
    }));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      tone: ToastItem['tone'] = 'success',
      meta?: { image?: string; actionLabel?: string; actionHref?: string }
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone, ...meta }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const broadcastCartSync = useCallback(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel('amir_cart_sync');
      ch.postMessage({ type: 'cart_updated', at: Date.now() });
      ch.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const refreshProducts = useCallback(async () => {
    if (productsFetchInFlightRef.current) {
      return productsFetchInFlightRef.current;
    }
    const run = (async () => {
      try {
        const fetched = await storeApi.getProducts();
        setProducts(fetched.map(hydrateProduct));
        lastProductsFetchedAtRef.current = Date.now();
      } catch {
        // Keep current products if backend is temporarily unreachable
      } finally {
        productsFetchInFlightRef.current = null;
      }
    })();
    productsFetchInFlightRef.current = run;
    return run;
  }, []);

  const syncCartWithServer = useCallback(
    (
      nextCart: CartItem[],
      prevCartSnapshot: CartItem[],
      opts?: { strict?: boolean }
    ): Promise<boolean> => {
      const strict = opts?.strict ?? true;
      const run = cartMutationQueueRef.current
        .catch(() => undefined)
        .then(async (): Promise<boolean> => {
          try {
            const res = await storeApi.syncCart(nextCart, strict);
            const hydrated = hydrateCartList(res.items || []);
            cartRef.current = hydrated;
            setCart(hydrated);
            localStore.saveCart(hydrated);
            if (!userRef.current) {
              localStore.setGuestCartDirty(hydrated.length > 0);
            }
            broadcastCartSync();
            void refreshProducts();
            return true;
          } catch (err) {
            if (err instanceof CartSyncError) {
              const fallback = Array.isArray(err.items)
                ? hydrateCartList(err.items)
                : prevCartSnapshot;
              cartRef.current = fallback;
              setCart(fallback);
              localStore.saveCart(fallback);
              showToast(err.message, 'error');
              void refreshProducts();
              return false;
            }
            // Network/offline fallback keeps local cart until reachable
            return true;
          }
        });

      cartMutationQueueRef.current = run;
      return run;
    },
    [broadcastCartSync, hydrateCartList, refreshProducts, showToast]
  );

  const hydrateAuthenticatedSession = useCallback(
    async (authedUser: DemoUser, isExplicitLogin: boolean) => {
      let nextUser = authedUser;
      const pendingGuestWishlist = guestWishlistRef.current;
      if (pendingGuestWishlist.length > 0) {
        const mergedWishlist = Array.from(
          new Set([...(authedUser.wishlist || []), ...pendingGuestWishlist])
        );
        try {
          const savedWl = await authApi.saveWishlist(mergedWishlist);
          nextUser = { ...authedUser, ...savedWl.user, wishlist: savedWl.wishlist };
        } catch {
          // Keep current user wishlist if offline
        }
        setGuestWishlist([]);
        guestWishlistRef.current = [];
        localStore.saveWishlist([]);
      }

      userRef.current = nextUser;
      setUser(nextUser);
      localStore.saveUser(nextUser);

      const guestCartItems = cartRef.current;
      const shouldMergeCart =
        localStore.hasGuestCartDirty() || (isExplicitLogin && guestCartItems.length > 0);
      try {
        const res = shouldMergeCart
          ? await authApi.mergeCart(guestCartItems)
          : await authApi.getCart();
        const hydrated = hydrateCartList(res.items || []);
        cartRef.current = hydrated;
        setCart(hydrated);
        localStore.saveCart(hydrated);
        localStore.setGuestCartDirty(false);
        broadcastCartSync();
        if (shouldMergeCart || isExplicitLogin) {
          void refreshProducts();
        }
      } catch {
        // Keep existing local cart if offline
      }

      setNotificationsLoading(true);
      setNotificationPrefsLoading(true);
      const [alertsResult, priceAlertsResult, notifResult, prefsResult] = await Promise.allSettled([
        authApi.getStockAlerts(),
        authApi.getPriceAlerts(),
        authApi.getNotifications(),
        authApi.getNotificationPreferences(),
      ]);
      if (alertsResult.status === 'fulfilled' && Array.isArray(alertsResult.value.productIds)) {
        const serverAlertIds = alertsResult.value.productIds;
        stockAlertsRef.current = serverAlertIds;
        setStockAlerts(serverAlertIds);
      }
      if (
        priceAlertsResult.status === 'fulfilled' &&
        Array.isArray(priceAlertsResult.value.productIds)
      ) {
        const serverPriceAlertIds = priceAlertsResult.value.productIds;
        priceAlertsRef.current = serverPriceAlertIds;
        setPriceAlerts(serverPriceAlertIds);
      }
      if (notifResult.status === 'fulfilled' && Array.isArray(notifResult.value.notifications)) {
        const list = notifResult.value.notifications;
        knownNotificationIdsRef.current = new Set(list.map((n) => n.id));
        markPushIdsAsSeen(list.map((n) => n.id));
        setNotifications(list);
        lastNotificationsFetchedAtRef.current = Date.now();
      }
      if (prefsResult.status === 'fulfilled' && prefsResult.value.preferences) {
        notificationPrefsRef.current = prefsResult.value.preferences;
        setNotificationPreferences(prefsResult.value.preferences);
      }
      setNotificationsLoading(false);
      setNotificationPrefsLoading(false);

      return nextUser;
    },
    [broadcastCartSync, hydrateCartList, refreshProducts]
  );

  const refreshNotifications = useCallback(async () => {
    if (!userRef.current) {
      setNotifications([]);
      knownNotificationIdsRef.current = new Set();
      return;
    }
    if (notificationsFetchInFlightRef.current) {
      return notificationsFetchInFlightRef.current;
    }
    if (Date.now() - lastNotificationsFetchedAtRef.current < 3_000) {
      return;
    }
    const run = (async () => {
      setNotificationsLoading(true);
      try {
        const res = await authApi.getNotifications();
        const nextList = Array.isArray(res.notifications) ? res.notifications : [];
        const prevIds = knownNotificationIdsRef.current;

        if (
          prevIds.size > 0 &&
          notificationPrefsRef.current.channels.push &&
          getNotificationPermission() === 'granted'
        ) {
          const newlyArrived = nextList.filter(
            (n) =>
              !prevIds.has(n.id) &&
              !n.isRead &&
              (!Array.isArray(n.channels) || n.channels.includes('push'))
          );
          for (const notif of newlyArrived.slice(0, 3)) {
            void dispatchLocalWebNotification({
              id: notif.id,
              title: notif.title,
              body: notif.message,
              link: notif.link,
            });
          }
        }

        knownNotificationIdsRef.current = new Set(nextList.map((n) => n.id));
        setNotifications(nextList);
        lastNotificationsFetchedAtRef.current = Date.now();
      } catch {
        // Keep current notifications if offline
      } finally {
        setNotificationsLoading(false);
        notificationsFetchInFlightRef.current = null;
      }
    })();
    notificationsFetchInFlightRef.current = run;
    return run;
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    try {
      await authApi.markNotificationRead(id);
    } catch {
      // Keep optimistic state if offline
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await authApi.markAllNotificationsRead();
    } catch {
      // Keep optimistic state if offline
    }
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await authApi.deleteNotification(id);
    } catch {
      // Keep optimistic state if offline
    }
  }, []);

  const clearNotifications = useCallback(
    async (readOnly = false) => {
      setNotifications((prev) => (readOnly ? prev.filter((n) => !n.isRead) : []));
      try {
        await authApi.clearNotifications(readOnly);
        showToast(
          readOnly ? 'اعلان‌های خوانده‌شده پاک شدند.' : 'همه اعلان‌ها پاک شدند.',
          'info'
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'خطا در پاکسازی اعلان‌ها.',
          'error'
        );
      }
    },
    [showToast]
  );

  const updateNotificationPreferences = useCallback(
    async (prefs: NotificationPreferences): Promise<NotificationPreferences> => {
      const res = await authApi.updateNotificationPreferences(prefs);
      notificationPrefsRef.current = res.preferences;
      setNotificationPreferences(res.preferences);
      showToast('تنظیمات دریافت اعلان‌ها ذخیره شد.', 'success');
      return res.preferences;
    },
    [showToast]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const addRecentSearch = useCallback((q: string) => {
    const clean = q.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      saveStoredRecentSearches(next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((q: string) => {
    const clean = q.trim().toLowerCase();
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item.toLowerCase() !== clean);
      saveStoredRecentSearches(next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    saveStoredRecentSearches([]);
  }, []);

  const upsertProduct = useCallback((fresh: Product) => {
    const hydrated = hydrateProduct(fresh);
    setProducts((prev) => {
      const idx = prev.findIndex((p) => p.id === hydrated.id || p.slug === hydrated.slug);
      if (idx === -1) return [hydrated, ...prev];
      const next = [...prev];
      next[idx] = hydrated;
      return next;
    });
  }, []);

  const refreshCatalogMetadata = useCallback(async () => {
    if (metaFetchInFlightRef.current) {
      return metaFetchInFlightRef.current;
    }
    const run = (async () => {
      try {
        const [fetchedCats, fetchedBrands] = await Promise.all([
          storeApi.getCategories().catch(() => null),
          storeApi.getBrands().catch(() => null),
        ]);
        if (Array.isArray(fetchedCats) && fetchedCats.length > 0) {
          setCategories(fetchedCats);
        }
        if (Array.isArray(fetchedBrands) && fetchedBrands.length > 0) {
          setBrands(fetchedBrands);
        }
        lastMetaFetchedAtRef.current = Date.now();
      } catch {
        // Keep current metadata
      } finally {
        metaFetchInFlightRef.current = null;
      }
    })();
    metaFetchInFlightRef.current = run;
    return run;
  }, []);

  const refreshHomeSlides = useCallback(async () => {
    if (slidesFetchInFlightRef.current) {
      return slidesFetchInFlightRef.current;
    }
    const run = (async () => {
      try {
        const slides = await storeApi.getHomeSlides();
        if (Array.isArray(slides)) {
          setHomeSlides(slides);
        }
      } catch {
        // Keep existing slides
      } finally {
        slidesFetchInFlightRef.current = null;
      }
    })();
    slidesFetchInFlightRef.current = run;
    return run;
  }, []);

  const refreshStoreConfig = useCallback(async () => {
    if (configFetchInFlightRef.current) {
      return configFetchInFlightRef.current;
    }
    const run = (async () => {
      try {
        const fetchedConfig = await storeApi.getStoreConfig();
        if (fetchedConfig) {
          if (Array.isArray(fetchedConfig.coupons)) {
            setCouponRules(fetchedConfig.coupons);
          }
          if (fetchedConfig.settings) {
            setStoreSettings((prev) => ({
              ...DEFAULT_STORE_SETTINGS_FALLBACK,
              ...prev,
              ...fetchedConfig.settings,
            }));
            if (Array.isArray(fetchedConfig.settings.homeSlides)) {
              setHomeSlides(fetchedConfig.settings.homeSlides);
            }
            const serverNumeral = fetchedConfig.settings.currencyAndTax?.defaultNumeralMode;
            if (
              (serverNumeral === 'fa' || serverNumeral === 'en') &&
              typeof window !== 'undefined' &&
              !window.localStorage.getItem(NUMERAL_STORAGE_KEY)
            ) {
              setActiveNumeralMode(serverNumeral);
              setNumeralModeState(serverNumeral);
            }
          }
          lastConfigFetchedAtRef.current = Date.now();
        }
      } catch {
        // Keep existing store config
      } finally {
        configFetchInFlightRef.current = null;
      }
    })();
    configFetchInFlightRef.current = run;
    return run;
  }, []);

  useEffect(() => {
    let active = true;

    authApi
      .getStatus()
      .catch(() => null)
      .then((authStatus) => {
        if (!active) return;
        if (authStatus) {
          setResendStatus({
            resendConfigured: authStatus.resendConfigured,
            fromAddress: authStatus.fromAddress,
            usingTestSender: authStatus.usingTestSender,
          });
          if (authStatus.authenticated && authStatus.user) {
            userRef.current = authStatus.user;
            setUser(authStatus.user);
            localStore.saveUser(authStatus.user);
            void hydrateAuthenticatedSession(authStatus.user, false);
          } else {
            userRef.current = null;
            setUser(null);
            setNotifications([]);
            setOrdersState({ userId: null, list: [], loading: false });
            localStore.saveUser(null);
            if (cartRef.current.length > 0) {
              void syncCartWithServer(cartRef.current, cartRef.current, { strict: false });
            }
          }
        }
        setAuthLoading(false);
      });

    const shouldDeferFullCatalog =
      initialParsed.route.page === 'catalog' || initialParsed.route.page === 'product';

    const applyProductFetchResult = (fetchedProducts: Product[] | null) => {
      if (!active) return;
      if (Array.isArray(fetchedProducts)) {
        setProducts(fetchedProducts.map(hydrateProduct));
        lastProductsFetchedAtRef.current = Date.now();
      } else {
        // Offline / unreachable backend fallback only after the live request actually fails
        void import('../data/seedFallback')
          .then((m) => m.loadFallbackSeedProducts())
          .then((fullFallback) => {
            if (!active) return;
            setProducts((prev) => (prev.length > 0 ? prev : fullFallback));
          })
          .catch(() => undefined);
      }
      setProductsLoading(false);
    };

    Promise.all([
      storeApi.getCategories().catch(() => null),
      storeApi.getBrands().catch(() => null),
      storeApi.getStoreConfig().catch(() => null),
    ]).then(([fetchedCats, fetchedBrands, fetchedConfig]) => {
      if (!active) return;
      if (Array.isArray(fetchedCats) && fetchedCats.length > 0) {
        setCategories(fetchedCats);
      }
      if (Array.isArray(fetchedBrands) && fetchedBrands.length > 0) {
        setBrands(fetchedBrands);
      }
      if (fetchedCats || fetchedBrands) {
        lastMetaFetchedAtRef.current = Date.now();
      }
      if (fetchedConfig) {
        lastConfigFetchedAtRef.current = Date.now();
        if (Array.isArray(fetchedConfig.coupons)) {
          setCouponRules(fetchedConfig.coupons);
        }
        if (fetchedConfig.settings) {
          setStoreSettings((prev) => ({
            ...DEFAULT_STORE_SETTINGS_FALLBACK,
            ...prev,
            ...fetchedConfig.settings,
          }));
          if (Array.isArray(fetchedConfig.settings.homeSlides)) {
            setHomeSlides(fetchedConfig.settings.homeSlides);
          }
          const serverNumeral = fetchedConfig.settings.currencyAndTax?.defaultNumeralMode;
          if (
            (serverNumeral === 'fa' || serverNumeral === 'en') &&
            typeof window !== 'undefined' &&
            !window.localStorage.getItem(NUMERAL_STORAGE_KEY)
          ) {
            setActiveNumeralMode(serverNumeral);
            setNumeralModeState(serverNumeral);
          }
        }
      }
    });

    const runInitialProductFetch = () => {
      const promise = storeApi
        .getProducts()
        .catch(() => null)
        .then(applyProductFetchResult)
        .finally(() => {
          if (productsFetchInFlightRef.current === promise) {
            productsFetchInFlightRef.current = null;
          }
        });
      productsFetchInFlightRef.current = promise;
    };

    let deferredProductsTimer: number | null = null;
    if (shouldDeferFullCatalog) {
      deferredProductsTimer = window.setTimeout(() => {
        if (!active) return;
        runInitialProductFetch();
      }, 900);
    } else {
      runInitialProductFetch();
    }

    // Only refresh stale data when returning to a tab that was hidden for >= 5 minutes.
    // Never poll in the background or fire requests on window.focus / brief tab switches.
    const PRODUCT_STALE_MS = 5 * 60_000;
    const META_STALE_MS = 15 * 60_000;
    let hiddenAt: number | null = null;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      if (document.visibilityState !== 'visible' || hiddenAt === null) return;
      const hiddenDuration = Date.now() - hiddenAt;
      hiddenAt = null;
      if (hiddenDuration < PRODUCT_STALE_MS) return;

      const now = Date.now();
      if (now - lastProductsFetchedAtRef.current >= PRODUCT_STALE_MS) {
        void refreshProducts();
      }
      if (userRef.current && now - lastNotificationsFetchedAtRef.current >= PRODUCT_STALE_MS) {
        void refreshNotifications();
      }
      if (now - lastMetaFetchedAtRef.current >= META_STALE_MS) {
        void refreshCatalogMetadata();
      }
      if (now - lastConfigFetchedAtRef.current >= META_STALE_MS) {
        void refreshStoreConfig();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let channel: BroadcastChannel | null = null;
    const openBroadcastChannel = () => {
      if (channel || typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
        return;
      }
      try {
        channel = new BroadcastChannel('amir_cart_sync');
        channel.onmessage = () => {
          void refreshProducts();
        };
      } catch {
        channel = null;
      }
    };
    const closeBroadcastChannel = () => {
      if (!channel) return;
      try {
        channel.close();
      } catch {
        // Ignore close errors
      }
      channel = null;
    };
    const handlePageHide = () => {
      closeBroadcastChannel();
    };
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        openBroadcastChannel();
      }
    };
    openBroadcastChannel();
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      active = false;
      if (deferredProductsTimer !== null) {
        window.clearTimeout(deferredProductsTimer);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      closeBroadcastChannel();
    };
  }, [
    hydrateAuthenticatedSession,
    initialParsed.route.page,
    refreshCatalogMetadata,
    refreshNotifications,
    refreshProducts,
    refreshStoreConfig,
    syncCartWithServer,
  ]);

  useEffect(() => {
    const uid = user?.id ?? null;
    if (!uid) {
      setOrdersState({ userId: null, list: [], loading: false });
      return;
    }
    let active = true;
    setOrdersState((prev) => ({
      userId: uid,
      list: prev.userId === uid ? prev.list : [],
      loading: true,
    }));
    authApi
      .getMyOrders()
      .then((res) => {
        if (!active) return;
        setOrdersState({
          userId: uid,
          list: Array.isArray(res.orders) ? res.orders.map(hydrateOrderImages) : [],
          loading: false,
        });
      })
      .catch(() => {
        if (!active) return;
        setOrdersState({ userId: uid, list: [], loading: false });
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const wishlist = useMemo(
    () => (user ? user.wishlist ?? [] : guestWishlist),
    [user, guestWishlist]
  );

  const ordersLoading = useMemo(() => {
    if (!user?.id) return false;
    return ordersState.loading || ordersState.userId !== user.id;
  }, [ordersState.loading, ordersState.userId, user?.id]);

  const orders = useMemo(
    () => (user ? (ordersState.userId === user.id ? ordersState.list : []) : guestOrders),
    [user, ordersState.userId, ordersState.list, guestOrders]
  );

  const triggerNavigationTransition = useCallback(() => {
    if (navTimerRef.current) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setNavigating(false);
      return;
    }
    setNavigating(true);
    navTimerRef.current = window.setTimeout(() => {
      setNavigating(false);
      navTimerRef.current = null;
    }, 180);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void import('../utils/webVitals')
        .then((m) => {
          if (!cancelled) m.startWebVitalsReporting();
        })
        .catch(() => undefined);
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const syncFromLocation = () => {
      const target =
        window.location.hash && window.location.hash.startsWith('#/')
          ? normalizeAppTarget(window.location.hash)
          : `${window.location.pathname}${window.location.search}`;
      const parsed = parseAppUrl(target);
      setRoute(parsed.route);
      if (parsed.route.page === 'catalog' || parsed.route.page === 'category') {
        setFilters((prev) => ({
          ...prev,
          category: parsed.categoryParam ?? prev.category,
          searchQuery: parsed.queryParam !== undefined ? parsed.queryParam : prev.searchQuery,
          brands: parsed.brandParam ? [parsed.brandParam] : [],
        }));
      }
      triggerNavigationTransition();
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
    };
  }, [triggerNavigationTransition]);

  useEffect(() => {
    const seoMeta = buildRouteSeoMetadata({
      route,
      categories,
      brands,
      products,
      activeCategory: filters.category,
      activeBrand: filters.brands[0] || '',
      searchQuery: filters.searchQuery,
      seoSettings: storeSettings.seoSettings,
      origin: SITE_ORIGIN,
    });
    applyDocumentSeoMeta(seoMeta);
    applyGoogleSearchConsoleVerification(
      storeSettings.seoSettings?.googleSearchConsoleVerification
    );
    upsertJsonLdScript(
      'org-jsonld',
      buildOrganizationJsonLd(SITE_ORIGIN, storeSettings.seoSettings)
    );
    const gaId = storeSettings.seoSettings?.googleAnalyticsId?.trim();
    if (gaId) {
      const currentPath =
        typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';
      void import('../utils/analytics')
        .then((m) => {
          m.initGoogleAnalytics(gaId);
          m.trackPageView(currentPath, seoMeta.title);
        })
        .catch(() => undefined);
    }
  }, [
    brands,
    categories,
    filters.brands,
    filters.category,
    filters.searchQuery,
    products,
    route,
    storeSettings.seoSettings,
  ]);

  const buildHref = useCallback((to: string): string => normalizeAppTarget(to), []);

  const navigate = useCallback(
    (to: string) => {
      const normalized = normalizeAppTarget(to);
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== normalized) {
        window.history.pushState(null, '', normalized);
      }
      const parsed = parseAppUrl(normalized);
      setRoute(parsed.route);
      if (parsed.route.page === 'catalog' || parsed.route.page === 'category') {
        const nextCat = parsed.categoryParam ?? 'all';
        setFilters((prev) => ({
          ...prev,
          category: nextCat,
          searchQuery: parsed.queryParam ?? '',
          brands: parsed.brandParam ? [parsed.brandParam] : [],
          ...(nextCat !== prev.category
            ? {
                attributeFilters: {},
                storage: null,
                ram: null,
                colorId: null,
                minPrice: 0,
                maxPrice: Infinity,
              }
            : {}),
        }));
      }
      setMobileMenuOpen(false);
      setCartDrawerOpen(false);
      triggerNavigationTransition();
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [triggerNavigationTransition]
  );

  const handleLinkClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, to: string, after?: () => void) => {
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
      after?.();
      navigate(to);
    },
    [navigate]
  );

  const navigateToCatalog = useCallback(
    (opts?: {
      category?: CategoryId;
      searchQuery?: string;
      discountedOnly?: boolean;
      brand?: string;
    }) => {
      const cat = opts?.category ?? 'all';
      const q = opts?.searchQuery ?? '';
      if (q.trim()) {
        addRecentSearch(q.trim());
      }
      setFilters({
        ...DEFAULT_FILTERS,
        category: cat,
        searchQuery: q,
        brands: opts?.brand ? [opts.brand] : [],
        discountedOnly: Boolean(opts?.discountedOnly),
      });
      if (cat !== 'all' && cat !== 'offers' && !q.trim() && !opts?.brand && !opts?.discountedOnly) {
        navigate(`/category/${encodeURIComponent(cat)}`);
        return;
      }
      if (opts?.brand && cat === 'all' && !q.trim() && !opts?.discountedOnly) {
        const matchedBrand = findBrandBySlugOrName(brands, opts.brand);
        const brandSlug = matchedBrand
          ? getBrandSlug(matchedBrand)
          : opts.brand.trim().toLowerCase().replace(/\s+/g, '-');
        navigate(`/brand/${encodeURIComponent(brandSlug)}`);
        return;
      }
      const params = new URLSearchParams();
      if (cat !== 'all') params.set('cat', cat);
      if (q.trim()) params.set('q', q.trim());
      if (opts?.brand) params.set('brand', opts.brand);
      const suffix = params.toString();
      navigate(suffix ? `/catalog?${suffix}` : '/catalog');
    },
    [addRecentSearch, brands, navigate]
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const addToCart = useCallback(
    async (
      product: Product,
      opts?: {
        variantId?: string;
        sku?: string;
        partNumber?: string;
        simType?: string;
        colorName?: string;
        colorHex?: string;
        storageLabel?: string;
        warranty?: string;
        unitPrice?: number;
        originalUnitPrice?: number;
        stockCount?: number;
        qty?: number;
      }
    ): Promise<boolean> => {
      const remainingShelfStock = Math.max(0, opts?.stockCount ?? product.stockCount);
      const color = product.colors[0];
      const storage = product.storageOptions[0];
      const colorName = opts?.colorName ?? color?.name ?? product.colorLabel;
      const colorHex = opts?.colorHex ?? color?.hex ?? '#1e293b';
      const storageLabel = opts?.storageLabel ?? storage?.label ?? product.specs.storageDefault;
      const warranty = opts?.warranty ?? product.warranty;
      const unitPrice = opts?.unitPrice ?? product.price;
      const originalUnitPrice = opts?.originalUnitPrice ?? product.originalPrice ?? product.price;
      const addQty = Math.max(1, opts?.qty ?? 1);
      const key = buildCartItemKey({
        productId: product.id,
        variantId: opts?.variantId,
        colorName,
        storageLabel,
        warranty,
      });

      const prev = cartRef.current;
      const idx = prev.findIndex((item) => item.key === key);

      if (idx === -1 && (!product.inStock || remainingShelfStock <= 0)) {
        showToast('این کالا در حال حاضر ناموجود است.', 'info');
        return false;
      }
      if (idx >= 0 && remainingShelfStock <= 0) {
        showToast('تمامی موجودی قابل عرضه این کالا هم‌اکنون در سبد خرید شماست.', 'info');
        return false;
      }

      let updated: CartItem[];
      if (idx >= 0) {
        updated = prev.map((item, i) =>
          i === idx
            ? {
                ...item,
                qty: item.qty + Math.min(remainingShelfStock, addQty),
                stockCount: Math.max(item.stockCount, item.qty + remainingShelfStock),
              }
            : item
        );
      } else {
        updated = [
          ...prev,
          {
            key,
            productId: product.id,
            ...(opts?.variantId ? { variantId: opts.variantId } : {}),
            ...(opts?.sku ? { sku: opts.sku } : {}),
            ...(opts?.partNumber ? { partNumber: opts.partNumber } : {}),
            ...(opts?.simType ? { simType: opts.simType } : {}),
            slug: product.slug,
            nameFa: product.nameFa,
            brand: product.brand,
            image: product.image,
            colorName,
            colorHex,
            storageLabel,
            warranty,
            unitPrice,
            originalUnitPrice,
            qty: Math.min(remainingShelfStock, addQty),
            stockCount: remainingShelfStock,
          },
        ];
      }
      checkoutIdempotencyKeyRef.current = null;
      cartRef.current = updated;
      setCart(updated);
      localStore.saveCart(updated);
      if (!userRef.current) {
        localStore.setGuestCartDirty(true);
      }

      const synced = await syncCartWithServer(updated, prev, { strict: true });
      if (!synced) {
        return false;
      }

      setCartPulseTick((n) => n + 1);
      if (typeof window !== 'undefined' && typeof (window as unknown as { gtag?: unknown }).gtag === 'function') {
        void import('../utils/analytics')
          .then((m) => {
            m.trackEcommerceEvent('add_to_cart', {
              currency: 'IRR',
              value: unitPrice * Math.min(remainingShelfStock, addQty) * 10,
              items: [
                {
                  item_id: product.id,
                  item_name: product.nameFa,
                  item_brand: product.brand,
                  price: unitPrice * 10,
                  quantity: Math.min(remainingShelfStock, addQty),
                },
              ],
            });
          })
          .catch(() => undefined);
      }
      showToast(`«${product.nameFa}» به سبد خرید اضافه شد.`, 'success', {
        image: product.image,
        actionLabel: 'مشاهده سبد',
        actionHref: '/cart',
      });
      return true;
    },
    [showToast, syncCartWithServer]
  );

  const updateCartQty = useCallback(
    async (key: string, delta: number): Promise<boolean> => {
      const prev = cartRef.current;
      const target = prev.find((item) => item.key === key);
      if (!target) return false;
      const maxAllowed = Math.max(target.qty, target.stockCount || 0);
      if (delta > 0 && target.qty >= maxAllowed) {
        showToast('حداکثر موجودی قابل رزرو این کالا در سبد خرید شماست.', 'info');
        return false;
      }

      const updated = prev
        .map((item) => {
          if (item.key !== key) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          return { ...item, qty: Math.min(maxAllowed || 10, nextQty) };
        })
        .filter((x): x is CartItem => x !== null);
      checkoutIdempotencyKeyRef.current = null;
      cartRef.current = updated;
      setCart(updated);
      localStore.saveCart(updated);
      if (!userRef.current) {
        localStore.setGuestCartDirty(updated.length > 0);
      }
      return syncCartWithServer(updated, prev, { strict: delta > 0 });
    },
    [showToast, syncCartWithServer]
  );

  const removeCartItem = useCallback(
    (key: string) => {
      const prev = cartRef.current;
      const updated = prev.filter((item) => item.key !== key);
      checkoutIdempotencyKeyRef.current = null;
      cartRef.current = updated;
      setCart(updated);
      localStore.saveCart(updated);
      if (!userRef.current) {
        localStore.setGuestCartDirty(updated.length > 0);
      }
      void syncCartWithServer(updated, prev, { strict: false });
      showToast('کالا از سبد خرید حذف شد.', 'info');
    },
    [showToast, syncCartWithServer]
  );

  const clearCart = useCallback(
    (skipRemoteSync = false) => {
      const prev = cartRef.current;
      checkoutIdempotencyKeyRef.current = null;
      cartRef.current = [];
      setCart([]);
      setAppliedCoupon(null);
      localStore.saveCart([]);
      localStore.saveAppliedCoupon(null);
      localStore.setGuestCartDirty(false);
      if (!skipRemoteSync) {
        void syncCartWithServer([], prev, { strict: false });
      }
    },
    [syncCartWithServer]
  );

  const cartSummary = useMemo(
    () =>
      calculateCartSummary(
        cart,
        appliedCoupon,
        couponRules,
        storeSettings.checkout?.freeShippingThreshold ?? storeSettings.freeShippingThreshold,
        {
          shippingMethods: storeSettings.checkout?.shippingMethods,
          taxConfig: storeSettings.currencyAndTax?.tax,
          minOrderAmount: storeSettings.checkout?.minOrderAmount,
        }
      ),
    [
      cart,
      appliedCoupon,
      couponRules,
      storeSettings.checkout?.freeShippingThreshold,
      storeSettings.checkout?.minOrderAmount,
      storeSettings.checkout?.shippingMethods,
      storeSettings.currencyAndTax?.tax,
      storeSettings.freeShippingThreshold,
    ]
  );

  const applyCoupon = useCallback(
    async (code: string): Promise<{ valid: boolean; message: string }> => {
      try {
        const evaluation = await storeApi.validateCoupon(code, cartSummary.netSubtotal);
        if (evaluation.valid && evaluation.code) {
          checkoutIdempotencyKeyRef.current = null;
          setAppliedCoupon(evaluation.code);
          localStore.saveAppliedCoupon(evaluation.code);
          showToast(evaluation.message, 'success');
        } else {
          showToast(evaluation.message, 'error');
        }
        return { valid: evaluation.valid, message: evaluation.message };
      } catch (err) {
        if (err instanceof TypeError) {
          const fallback = evaluateCoupon(code, cartSummary.netSubtotal, couponRules);
          if (fallback.valid && fallback.code) {
            checkoutIdempotencyKeyRef.current = null;
            setAppliedCoupon(fallback.code);
            localStore.saveAppliedCoupon(fallback.code);
            showToast(fallback.message, 'success');
          } else {
            showToast(fallback.message, 'error');
          }
          return { valid: fallback.valid, message: fallback.message };
        }
        const message = err instanceof Error ? err.message : 'خطا در اعتبارسنجی کد تخفیف.';
        showToast(message, 'error');
        return { valid: false, message };
      }
    },
    [cartSummary.netSubtotal, couponRules, showToast]
  );

  const removeCoupon = useCallback(() => {
    checkoutIdempotencyKeyRef.current = null;
    setAppliedCoupon(null);
    localStore.saveAppliedCoupon(null);
    showToast('کد تخفیف حذف شد.', 'info');
  }, [showToast]);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const activeUser = userRef.current;
      if (activeUser) {
        const previousWishlist = activeUser.wishlist ?? [];
        const exists = previousWishlist.includes(productId);
        const optimisticWishlist = exists
          ? previousWishlist.filter((id) => id !== productId)
          : [...previousWishlist, productId];

        setUser((prev) => {
          if (!prev) return prev;
          const next = { ...prev, wishlist: optimisticWishlist };
          userRef.current = next;
          localStore.saveUser(next);
          return next;
        });

        wishlistMutationQueueRef.current = wishlistMutationQueueRef.current
          .catch(() => undefined)
          .then(async () => {
            try {
              const res = await authApi.toggleWishlist(productId);
              setUser((prev) => {
                const next = prev
                  ? { ...prev, ...res.user, wishlist: res.wishlist }
                  : res.user;
                userRef.current = next;
                localStore.saveUser(next);
                return next;
              });
              showToast(
                res.added
                  ? 'به لیست علاقه‌مندی‌های حساب کاربری اضافه شد.'
                  : 'از لیست علاقه‌مندی‌ها حذف شد.',
                'info'
              );
            } catch (err) {
              setUser((prev) => {
                if (!prev) return prev;
                const curr = prev.wishlist ?? [];
                const reverted = exists
                  ? curr.includes(productId)
                    ? curr
                    : [...curr, productId]
                  : curr.filter((id) => id !== productId);
                const next = { ...prev, wishlist: reverted };
                userRef.current = next;
                localStore.saveUser(next);
                return next;
              });
              showToast(
                err instanceof Error ? err.message : 'خطا در ذخیره علاقه‌مندی در پایگاه داده.',
                'error'
              );
            }
          });
        return;
      }

      setGuestWishlist((prev) => {
        const exists = prev.includes(productId);
        const updated = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        guestWishlistRef.current = updated;
        localStore.saveWishlist(updated);
        showToast(
          exists ? 'از لیست علاقه‌مندی‌ها حذف شد.' : 'به لیست علاقه‌مندی‌های شما اضافه شد.',
          'info'
        );
        return updated;
      });
    },
    [showToast]
  );

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          const updated = prev.filter((id) => id !== productId);
          localStore.saveCompare(updated);
          showToast('محصول از لیست مقایسه حذف شد.', 'info');
          return updated;
        }
        if (prev.length >= 3) {
          showToast('حداکثر ۳ کالا به‌طور هم‌زمان قابل مقایسه هستند.', 'error');
          return prev;
        }
        const updated = [...prev, productId];
        localStore.saveCompare(updated);
        showToast('محصول به لیست مقایسه اضافه شد.', 'success');
        return updated;
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    localStore.saveCompare([]);
  }, []);

  const markProductViewed = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => {
      const updated = [productId, ...prev.filter((id) => id !== productId)].slice(0, 6);
      localStore.saveRecent(updated);
      return updated;
    });
  }, []);

  const toggleStockAlert = useCallback(
    async (
      productId: string,
      opts?: { email?: string; variantId?: string | null }
    ): Promise<boolean> => {
      const currentlySubscribed = stockAlertsRef.current.includes(productId);
      const guestEmail = opts?.email?.trim();

      if (userRef.current || guestEmail) {
        try {
          if (currentlySubscribed) {
            await storeApi.removeStockAlert(productId, guestEmail || undefined);
            const updated = stockAlertsRef.current.filter((id) => id !== productId);
            stockAlertsRef.current = updated;
            setStockAlerts(updated);
            if (!userRef.current) {
              localStore.toggleStockAlert(productId);
            }
            showToast('اطلاع‌رسانی موجودی لغو شد.', 'info');
            return false;
          } else {
            await storeApi.subscribeStockAlert({
              productId,
              variantId: opts?.variantId ?? null,
              email: guestEmail || undefined,
            });
            const updated = stockAlertsRef.current.includes(productId)
              ? stockAlertsRef.current
              : [...stockAlertsRef.current, productId];
            stockAlertsRef.current = updated;
            setStockAlerts(updated);
            if (!userRef.current && !localStore.loadStockAlerts().includes(productId)) {
              localStore.toggleStockAlert(productId);
            }
            showToast(
              'درخواست اطلاع‌رسانی موجودی ثبت شد؛ به محض شارژ شدن به شما اطلاع می‌دهیم.',
              'success'
            );
            return true;
          }
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'خطا در ثبت درخواست اطلاع‌رسانی موجودی.',
            'error'
          );
          return currentlySubscribed;
        }
      }

      const updated = localStore.toggleStockAlert(productId);
      stockAlertsRef.current = updated;
      setStockAlerts(updated);
      const isAdded = updated.includes(productId);
      showToast(
        isAdded
          ? 'درخواست اطلاع‌رسانی موجودی ثبت شد؛ به محض شارژ شدن به شما اطلاع می‌دهیم.'
          : 'اطلاع‌رسانی موجودی لغو شد.',
        'info'
      );
      return isAdded;
    },
    [showToast]
  );

  const togglePriceAlert = useCallback(
    async (
      productId: string,
      opts?: { email?: string; phone?: string; targetPriceToman?: number | null }
    ): Promise<boolean> => {
      const currentlySubscribed = priceAlertsRef.current.includes(productId);
      const guestEmail = opts?.email?.trim();

      if (userRef.current || guestEmail) {
        try {
          if (currentlySubscribed) {
            await storeApi.removePriceAlert(productId, guestEmail || undefined);
            const updated = priceAlertsRef.current.filter((id) => id !== productId);
            priceAlertsRef.current = updated;
            setPriceAlerts(updated);
            if (!userRef.current) saveGuestPriceAlerts(updated);
            showToast('اطلاع‌رسانی کاهش قیمت لغو شد.', 'info');
            return false;
          } else {
            await storeApi.subscribePriceAlert({
              productId,
              email: guestEmail || undefined,
              phone: opts?.phone,
              targetPriceToman: opts?.targetPriceToman ?? null,
            });
            const updated = priceAlertsRef.current.includes(productId)
              ? priceAlertsRef.current
              : [...priceAlertsRef.current, productId];
            priceAlertsRef.current = updated;
            setPriceAlerts(updated);
            if (!userRef.current) saveGuestPriceAlerts(updated);
            showToast(
              'اطلاع‌رسانی کاهش قیمت فعال شد؛ در صورت کاهش قیمت یا شگفت‌انگیز شدن کالا به شما خبر می‌دهیم.',
              'success'
            );
            return true;
          }
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'خطا در ثبت درخواست اطلاع‌رسانی کاهش قیمت.',
            'error'
          );
          return currentlySubscribed;
        }
      }

      const current = loadGuestPriceAlerts();
      const exists = current.includes(productId);
      const updated = exists ? current.filter((id) => id !== productId) : [...current, productId];
      saveGuestPriceAlerts(updated);
      priceAlertsRef.current = updated;
      setPriceAlerts(updated);
      showToast(
        exists
          ? 'اطلاع‌رسانی کاهش قیمت لغو شد.'
          : 'اطلاع‌رسانی کاهش قیمت فعال شد.',
        exists ? 'info' : 'success'
      );
      return !exists;
    },
    [showToast]
  );

  const createDemoOrder = useCallback(
    async (form: CheckoutFormData): Promise<OrderRecord> => {
      const summary = calculateCartSummary(
        cart,
        appliedCoupon,
        couponRules,
        storeSettings.checkout?.freeShippingThreshold ?? storeSettings.freeShippingThreshold,
        {
          city: form.city,
          deliverySlot: form.deliverySlot,
          shippingCarrier: form.shippingCarrier,
          shippingMethods: storeSettings.checkout?.shippingMethods,
          taxConfig: storeSettings.currencyAndTax?.tax,
          minOrderAmount: storeSettings.checkout?.minOrderAmount,
        }
      );
      if (!summary.meetsMinOrder && summary.minOrderAmount > 0) {
        const minFmt = formatStorePrice(summary.minOrderAmount, storeSettings, numeralMode).formatted;
        throw new Error(`حداقل مبلغ مجاز برای ثبت سفارش ${minFmt} است.`);
      }
      if (!checkoutIdempotencyKeyRef.current) {
        checkoutIdempotencyKeyRef.current =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? `ord-${crypto.randomUUID()}`
            : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }
      const code = generateOrderCode();
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const cleanEmail = form.email?.trim() || undefined;
      const resolvedCarrier =
        form.shippingCarrier ||
        (summary.deliverySlot === 'express' ? 'tehran_courier' : 'pishtaz');
      const draftOrder: OrderRecord = {
        orderCode: code,
        shaparakRef: '',
        customerName: form.fullName.trim(),
        customerPhone: toEnglishDigits(form.phone.trim()),
        ...(cleanEmail ? { customerEmail: cleanEmail } : {}),
        city: form.city.trim(),
        shippingAddress: form.address.trim(),
        postalCode: toEnglishDigits(form.postalCode.trim()),
        deliverySlot: summary.deliverySlot,
        shippingCarrier: resolvedCarrier,
        paymentMethod: form.paymentMethod ?? 'online_demo',
        couponCode: appliedCoupon,
        subtotal: summary.netSubtotal,
        productDiscount: summary.productDiscount,
        couponDiscount: summary.couponDiscount,
        shippingCost: summary.shippingCost,
        ...(summary.taxAmount > 0 ? { taxAmount: summary.taxAmount } : {}),
        totalAmount: summary.totalPayable,
        status: 'pending_payment',
        paymentStatus: 'unpaid',
        idempotencyKey: checkoutIdempotencyKeyRef.current,
        deliveryPin: toPersianDigits(Math.floor(1000 + Math.random() * 8999)),
        imeiSample: '',
        items: [...cart],
        createdAt: `امروز · ساعت ${toPersianDigits(hh)}:${toPersianDigits(mm)}`,
      };

      const res = await authApi.createOrder(draftOrder);
      checkoutIdempotencyKeyRef.current = null;
      const saved = hydrateOrderImages(res.order);

      if (user) {
        const uid = user.id ?? null;
        setOrdersState((prev) => ({
          userId: uid,
          list: [saved, ...prev.list.filter((o) => o.orderCode !== saved.orderCode)],
          loading: false,
        }));
      } else {
        setGuestOrders((prev) => {
          const next = [saved, ...prev.filter((o) => o.orderCode !== saved.orderCode)];
          localStore.saveOrders(next);
          return next;
        });
      }

      clearCart(true);
      void refreshProducts();
      if (user) {
        lastNotificationsFetchedAtRef.current = 0;
        void refreshNotifications();
      }
      showToast(`سفارش ${saved.orderCode} با موفقیت ثبت شد.`, 'success');
      return saved;
    },
    [
      appliedCoupon,
      cart,
      clearCart,
      couponRules,
      numeralMode,
      refreshNotifications,
      refreshProducts,
      showToast,
      storeSettings,
      user,
    ]
  );

  const processOrderPayment = useCallback(
    async (
      orderCode: string,
      outcome: 'success' | 'failed',
      opts?: { reason?: string; phone?: string }
    ): Promise<OrderRecord> => {
      const res = await authApi.processOrderPayment(orderCode, {
        outcome,
        reason: opts?.reason,
        phone: opts?.phone,
      });
      const updated = hydrateOrderImages(res.order);
      if (userRef.current) {
        setOrdersState((prev) => ({
          ...prev,
          list: prev.list.map((o) => (o.orderCode === updated.orderCode ? updated : o)),
        }));
        lastNotificationsFetchedAtRef.current = 0;
        void refreshNotifications();
      } else {
        setGuestOrders((prev) => {
          const next = prev.map((o) => (o.orderCode === updated.orderCode ? updated : o));
          localStore.saveOrders(next);
          return next;
        });
      }
      showToast(
        outcome === 'success'
          ? `پرداخت سفارش ${updated.orderCode} با موفقیت تایید شد.`
          : `پرداخت سفارش ${updated.orderCode} ناموفق ثبت شد و اطلاع‌رسانی ارسال گردید.`,
        outcome === 'success' ? 'success' : 'error'
      );
      return updated;
    },
    [refreshNotifications, showToast]
  );

  const cancelCustomerOrder = useCallback(
    async (orderCode: string, phone?: string): Promise<OrderRecord> => {
      const res = await authApi.cancelOrder(orderCode, { phone });
      const updated = hydrateOrderImages(res.order);
      if (userRef.current) {
        setOrdersState((prev) => ({
          ...prev,
          list: prev.list.map((o) => (o.orderCode === updated.orderCode ? updated : o)),
        }));
        lastNotificationsFetchedAtRef.current = 0;
        void refreshNotifications();
      } else {
        setGuestOrders((prev) => {
          const next = prev.map((o) => (o.orderCode === updated.orderCode ? updated : o));
          localStore.saveOrders(next);
          return next;
        });
      }
      void refreshProducts();
      showToast(`سفارش ${updated.orderCode} با موفقیت لغو شد و موجودی کالا بازگشت خورد.`, 'info');
      return updated;
    },
    [refreshNotifications, refreshProducts, showToast]
  );

  const reorderFromOrder = useCallback(
    async (order: OrderRecord): Promise<{ addedCount: number; skippedCount: number }> => {
      let liveProducts = products;
      try {
        const fetched = await storeApi.getProducts();
        if (Array.isArray(fetched) && fetched.length > 0) {
          liveProducts = fetched.map(hydrateProduct);
          setProducts(liveProducts);
        }
      } catch {
        // Fallback to current cached products if network fails
      }

      const pdpCache = new Map<string, Product>();
      let addedCount = 0;
      let skippedCount = 0;
      let nextCart = [...cartRef.current];

      for (const item of order.items) {
        const baseProduct = liveProducts.find(
          (p) => p.id === item.productId || p.slug === item.slug
        );
        if (!baseProduct) {
          skippedCount += 1;
          continue;
        }
        let detailedProduct = pdpCache.get(baseProduct.slug);
        if (!detailedProduct) {
          try {
            const pdpRes = await storeApi.getProductBySlug(baseProduct.slug);
            detailedProduct = hydrateProduct(pdpRes.product);
          } catch {
            detailedProduct = baseProduct;
          }
          pdpCache.set(baseProduct.slug, detailedProduct);
        }

        const matchedVariant = item.variantId
          ? detailedProduct.variants?.find((v) => v.id === item.variantId)
          : item.sku
          ? detailedProduct.variants?.find((v) => v.sku === item.sku)
          : undefined;

        const availableStock =
          typeof matchedVariant?.availableStock === 'number'
            ? matchedVariant.availableStock
            : detailedProduct.stockCount;

        if (!detailedProduct.inStock || availableStock <= 0) {
          skippedCount += 1;
          continue;
        }

        const unitPrice = matchedVariant ? matchedVariant.priceToman : detailedProduct.price;
        const originalUnitPrice = matchedVariant
          ? matchedVariant.originalPriceToman || matchedVariant.priceToman
          : detailedProduct.originalPrice || detailedProduct.price;
        const colorName = matchedVariant?.colorNameFa || item.colorName;
        const colorHex = matchedVariant?.colorHex || item.colorHex;
        const storageLabel = matchedVariant?.storage || item.storageLabel;
        const warranty = item.warranty || matchedVariant?.warrantyName || detailedProduct.warranty;
        const key = buildCartItemKey({
          productId: detailedProduct.id,
          variantId: matchedVariant?.id,
          colorName,
          storageLabel,
          warranty,
        });
        const addQty = Math.min(availableStock, Math.max(1, item.qty));

        const existingIdx = nextCart.findIndex((c) => c.key === key);
        if (existingIdx >= 0) {
          nextCart[existingIdx] = {
            ...nextCart[existingIdx],
            unitPrice,
            originalUnitPrice,
            stockCount: availableStock,
            qty: Math.min(availableStock, nextCart[existingIdx].qty + addQty),
          };
        } else {
          nextCart = [
            ...nextCart,
            {
              key,
              productId: detailedProduct.id,
              ...(matchedVariant
                ? {
                    variantId: matchedVariant.id,
                    sku: matchedVariant.sku,
                    partNumber: matchedVariant.partNumber || undefined,
                    simType: matchedVariant.simType || undefined,
                  }
                : {}),
              slug: detailedProduct.slug,
              nameFa: detailedProduct.nameFa,
              brand: detailedProduct.brand,
              image: detailedProduct.image,
              colorName,
              colorHex,
              storageLabel,
              warranty,
              unitPrice,
              originalUnitPrice,
              qty: addQty,
              stockCount: availableStock,
            },
          ];
        }
        addedCount += 1;
      }

      if (addedCount > 0) {
        const prev = cartRef.current;
        cartRef.current = nextCart;
        setCart(nextCart);
        localStore.saveCart(nextCart);
        if (!userRef.current) {
          localStore.setGuestCartDirty(true);
        }
        const synced = await syncCartWithServer(nextCart, prev, { strict: false });
        if (synced) {
          setCartPulseTick((n) => n + 1);
          if (skippedCount > 0) {
            showToast(
              `${toPersianDigits(addedCount)} کالا به سبد خرید اضافه شد (${toPersianDigits(skippedCount)} کالا ناموجود بود).`,
              'info'
            );
          } else {
            showToast('کالاهای این سفارش با موجودی روز به سبد خرید اضافه شدند.', 'success');
          }
          navigate('/cart');
        }
      } else {
        showToast('متاسفانه کالاهای این سفارش در حال حاضر موجود نیستند.', 'error');
      }

      return { addedCount, skippedCount };
    },
    [navigate, products, showToast, syncCartWithServer]
  );

  const lookupOrder = useCallback(async (code: string): Promise<OrderLookupResult> => {
    const result = await authApi.lookupOrderByCode(code);
    if (result.order) {
      return {
        ...result,
        order: hydrateOrderImages(result.order),
      };
    }
    return result;
  }, []);

  const verifyGuestOrder = useCallback(
    async (code: string, phone: string): Promise<OrderRecord> => {
      const res = await authApi.verifyGuestOrder(code, phone);
      const hydrated = hydrateOrderImages(res.order);
      if (!user) {
        setGuestOrders((prev) => [
          hydrated,
          ...prev.filter((o) => o.orderCode !== hydrated.orderCode),
        ]);
      }
      return hydrated;
    },
    [user]
  );

  const findOrder = useCallback(
    async (code: string) => {
      const res = await lookupOrder(code);
      return res.order;
    },
    [lookupOrder]
  );

  const setAuthenticatedUser = useCallback((nextUser: DemoUser) => {
    userRef.current = nextUser;
    localStore.saveUser(nextUser);
    setUser(nextUser);
  }, []);

  const loginDemoUser = useCallback(
    (nextUser: DemoUser) => {
      userRef.current = nextUser;
      localStore.saveUser(nextUser);
      setUser(nextUser);
      void hydrateAuthenticatedSession(nextUser, true);
      showToast(`خوش آمدید، ${nextUser.fullName}!`, 'success');
    },
    [hydrateAuthenticatedSession, showToast]
  );

  const logoutDemoUser = useCallback(
    async (allDevices = false) => {
      try {
        await authApi.logout(allDevices);
      } catch {
        // Ignore offline fallback
      }
      userRef.current = null;
      cartRef.current = [];
      guestWishlistRef.current = [];
      localStore.saveUser(null);
      localStore.saveCart([]);
      localStore.saveAppliedCoupon(null);
      localStore.saveWishlist([]);
      localStore.setGuestCartDirty(false);
      setCart([]);
      setAppliedCoupon(null);
      setGuestWishlist([]);
      setNotifications([]);
      knownNotificationIdsRef.current = new Set();
      notificationPrefsRef.current = DEFAULT_NOTIFICATION_PREFS;
      setNotificationPreferences(DEFAULT_NOTIFICATION_PREFS);
      const guestAlerts = localStore.loadStockAlerts();
      stockAlertsRef.current = guestAlerts;
      setStockAlerts(guestAlerts);
      const guestPrice = loadGuestPriceAlerts();
      priceAlertsRef.current = guestPrice;
      setPriceAlerts(guestPrice);
      setOrdersState({ userId: null, list: [], loading: false });
      setUser(null);
      showToast(
        allDevices ? 'از همه نشست‌ها و دستگاه‌ها خارج شدید.' : 'از حساب کاربری خارج شدید.',
        'info'
      );
    },
    [showToast]
  );

  const updateUserProfile = useCallback(
    async (payload: {
      fullName: string;
      phone: string;
      username?: string;
      nationalId?: string;
      birthDate?: string;
      newsletterOptIn?: boolean;
      avatarUrl?: string;
    }) => {
      const res = await authApi.updateProfile(payload);
      setAuthenticatedUser(res.user);
      showToast('مشخصات حساب کاربری با موفقیت به‌روزرسانی شد.', 'success');
      return res.user;
    },
    [setAuthenticatedUser, showToast]
  );

  const updateUserUsername = useCallback(
    async (username: string) => {
      const res = await authApi.updateUsername(username);
      setAuthenticatedUser(res.user);
      showToast(`نام کاربری شما به @${res.user.username} تغییر یافت.`, 'success');
      return res.user;
    },
    [setAuthenticatedUser, showToast]
  );

  const deleteUserAccount = useCallback(
    async (currentPassword?: string) => {
      await authApi.deleteAccount({ currentPassword });
      userRef.current = null;
      cartRef.current = [];
      guestWishlistRef.current = [];
      localStore.saveUser(null);
      localStore.saveCart([]);
      localStore.saveAppliedCoupon(null);
      localStore.saveWishlist([]);
      localStore.setGuestCartDirty(false);
      setCart([]);
      setAppliedCoupon(null);
      setGuestWishlist([]);
      setNotifications([]);
      const guestAlerts = localStore.loadStockAlerts();
      stockAlertsRef.current = guestAlerts;
      setStockAlerts(guestAlerts);
      setOrdersState({ userId: null, list: [], loading: false });
      setUser(null);
      showToast('حساب کاربری شما با موفقیت حذف شد.', 'info');
      navigate('/');
    },
    [navigate, showToast]
  );

  const addUserAddress = useCallback(
    async (payload: Omit<UserAddress, 'id'>) => {
      const res = await authApi.addAddress(payload);
      setAuthenticatedUser(res.user);
      showToast('آدرس جدید به دفترچه آدرس‌ها اضافه شد.', 'success');
      return res.user;
    },
    [setAuthenticatedUser, showToast]
  );

  const updateUserAddress = useCallback(
    async (id: string, payload: Omit<UserAddress, 'id'>) => {
      const res = await authApi.updateAddress(id, payload);
      setAuthenticatedUser(res.user);
      showToast('آدرس با موفقیت ویرایش شد.', 'success');
      return res.user;
    },
    [setAuthenticatedUser, showToast]
  );

  const setDefaultUserAddress = useCallback(
    async (id: string) => {
      const res = await authApi.setDefaultAddress(id);
      setAuthenticatedUser(res.user);
      showToast('آدرس پیش‌فرض ارسال تغییر یافت.', 'success');
      return res.user;
    },
    [setAuthenticatedUser, showToast]
  );

  const deleteUserAddress = useCallback(
    async (id: string) => {
      const res = await authApi.deleteAddress(id);
      setAuthenticatedUser(res.user);
      showToast('آدرس حذف شد.', 'info');
      return res.user;
    },
    [setAuthenticatedUser, showToast]
  );

  return (
    <StoreContext.Provider
      value={{
        route,
        navigating,
        buildHref,
        handleLinkClick,
        navigate,
        navigateToCatalog,
        products,
        categories,
        brands,
        refreshCatalogMetadata,
        recentSearches,
        addRecentSearch,
        removeRecentSearch,
        clearRecentSearches,
        couponRules,
        storeSettings,
        refreshStoreConfig,
        homeSlides,
        setHomeSlides,
        refreshHomeSlides,
        filters,
        setFilters,
        resetFilters,
        cart,
        cartSummary,
        cartPulseTick,
        addToCart,
        updateCartQty,
        removeCartItem,
        clearCart,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        wishlist,
        toggleWishlist,
        compareIds,
        toggleCompare,
        clearCompare,
        recentlyViewedIds,
        markProductViewed,
        stockAlerts,
        toggleStockAlert,
        priceAlerts,
        togglePriceAlert,
        notifications,
        unreadNotificationCount,
        notificationsLoading,
        notificationPreferences,
        notificationPrefsLoading,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        clearNotifications,
        updateNotificationPreferences,
        orders,
        ordersLoading,
        productsLoading,
        refreshProducts,
        upsertProduct,
        createDemoOrder,
        processOrderPayment,
        cancelCustomerOrder,
        reorderFromOrder,
        findOrder,
        lookupOrder,
        verifyGuestOrder,
        user,
        authLoading,
        resendStatus,
        setAuthenticatedUser,
        loginDemoUser,
        logoutDemoUser,
        updateUserProfile,
        updateUserUsername,
        deleteUserAccount,
        addUserAddress,
        updateUserAddress,
        setDefaultUserAddress,
        deleteUserAddress,
        toasts,
        showToast,
        dismissToast,
        themePreference,
        resolvedTheme,
        setThemePreference,
        toggleTheme,
        accentColor,
        setAccentColor,
        numeralMode,
        setNumeralMode,
        toggleNumeralMode,
        formatNumber,
        mobileMenuOpen,
        setMobileMenuOpen,
        cartDrawerOpen,
        setCartDrawerOpen,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
