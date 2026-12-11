import type {
  AttributeDefinition,
  BlogListResponse,
  BlogPostItem,
  BrandItem,
  CartItem,
  CategoryItem,
  CoreWebVitalsSample,
  CoreWebVitalsSummaryItem,
  CouponRule,
  DemoUser,
  HomeSlideItem,
  NotificationCategory,
  NotificationChannel,
  NotificationDeliveryLogItem,
  NotificationPreferences,
  OrderLookupResult,
  OrderRecord,
  OrderStatus,
  OrderSummary,
  OtpPurpose,
  PaginatedProductsResponse,
  PriceAlertItem,
  Product,
  ProductAttributeValue,
  ProductQuestion,
  ProductReview,
  ProductVariant,
  PublicUserProfile,
  ResendServiceStatus,
  SeoAuditIssue,
  SeoSettings,
  StockAlertItem,
  StockMovementItem,
  StoreBanner,
  StoreSettings,
  SupportTicket,
  UserAddress,
  UserNotification,
  WarehouseItem,
  WarehouseStockItem,
  WarrantyItem,
} from '../types/store';

export interface SendOtpPayload {
  email?: string;
  identifier?: string;
  username?: string;
  purpose: OtpPurpose;
  fullName?: string;
  phone?: string;
  password?: string;
}

export interface SendOtpResponse {
  sent: boolean;
  provider: 'resend' | 'sandbox-preview';
  maskedEmail?: string;
  emailId?: string;
  previewCode?: string;
  cooldownSeconds: number;
  warning?: string;
}

export interface AuthResponse {
  authenticated: boolean;
  user: DemoUser | null;
}

export interface PasswordLoginResponse extends AuthResponse {
  requires2FA?: boolean;
  twoFactorToken?: string;
  email?: string;
  maskedEmail?: string;
  provider?: 'resend' | 'sandbox-preview';
  emailId?: string;
  previewCode?: string;
  cooldownSeconds?: number;
  warning?: string;
}

export interface UsernameAvailabilityResponse {
  valid: boolean;
  available: boolean;
  normalized: string;
  isCurrent?: boolean;
  error?: string;
  suggestions?: string[];
}

export interface AuthStatusResponse extends ResendServiceStatus {
  authenticated: boolean;
  user: DemoUser | null;
  googleAuthConfigured?: boolean;
  storageMode?: 'supabase' | 'dev-memory';
  sessionExpiresAt?: number;
}

export interface BackendHealthResponse {
  ok: boolean;
  service: string;
  environment: string;
  storage: {
    ok: boolean;
    mode: 'supabase' | 'dev-memory';
    detail?: string;
  };
  corsConfigured: boolean;
  resend: ResendServiceStatus;
  timestamp: string;
}

export function resolveApiBaseUrl(envApiUrl?: string, runtimeHostname?: string): string {
  const configured = (envApiUrl || '').trim().replace(/\/+$/, '');
  const isLocalBrowser =
    runtimeHostname === 'localhost' || runtimeHostname === '127.0.0.1';

  if (isLocalBrowser) {
    if (configured && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured)) {
      return configured;
    }
    return '';
  }

  if (configured) return configured;

  if (
    runtimeHostname === 'amir-mobile-store.codenameamir.ir' ||
    Boolean(runtimeHostname && runtimeHostname.endsWith('.github.io'))
  ) {
    return 'https://api.codenameamir.ir';
  }
  return '';
}

const viteEnv =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: Record<string, string | undefined> }).env
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;
const runtimeHostname = typeof window !== 'undefined' ? window.location.hostname : undefined;

export const API_BASE_URL = resolveApiBaseUrl(viteEnv?.VITE_API_URL, runtimeHostname);

export function buildApiUrl(path: string, baseUrl = API_BASE_URL): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}

const ORDER_TRACKING_TOKENS_KEY = 'amir_order_tracking_tokens_v1';

export function saveOrderTrackingToken(orderCode: string, token?: string): void {
  if (typeof window === 'undefined' || !token) return;
  const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
  if (!normalized) return;
  try {
    const raw = window.localStorage.getItem(ORDER_TRACKING_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[normalized] = token;
    window.localStorage.setItem(ORDER_TRACKING_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getOrderTrackingToken(orderCode: string): string | null {
  if (typeof window === 'undefined') return null;
  const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
  if (!normalized) return null;
  try {
    const raw = window.localStorage.getItem(ORDER_TRACKING_TOKENS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[normalized] === 'string' ? map[normalized] : null;
  } catch {
    return null;
  }
}

const ORDER_PAYMENT_TOKENS_KEY = 'amir_order_payment_tokens_v1';

export function saveOrderPaymentToken(orderCode: string, token?: string): void {
  if (typeof window === 'undefined' || !token) return;
  const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
  if (!normalized) return;
  try {
    const raw = window.sessionStorage.getItem(ORDER_PAYMENT_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[normalized] = token;
    window.sessionStorage.setItem(ORDER_PAYMENT_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function getOrderPaymentToken(orderCode: string): string | null {
  if (typeof window === 'undefined') return null;
  const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
  if (!normalized) return null;
  try {
    const raw = window.sessionStorage.getItem(ORDER_PAYMENT_TOKENS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[normalized] === 'string' ? map[normalized] : null;
  } catch {
    return null;
  }
}

export function clearOrderPaymentToken(orderCode: string): void {
  if (typeof window === 'undefined') return;
  const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
  if (!normalized) return;
  try {
    const raw = window.sessionStorage.getItem(ORDER_PAYMENT_TOKENS_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, string>;
    delete map[normalized];
    window.sessionStorage.setItem(ORDER_PAYMENT_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export class CartSyncError extends Error {
  status: number;
  items?: CartItem[];

  constructor(message: string, status: number, items?: CartItem[]) {
    super(message);
    this.name = 'CartSyncError';
    this.status = status;
    this.items = items;
  }
}

export function buildImageProxyUrl(externalUrl: string, baseUrl = API_BASE_URL): string | null {
  const trimmed = String(externalUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'dkstatics-public.digikala.com') {
      return null;
    }
    return buildApiUrl(`/api/image-proxy?url=${encodeURIComponent(parsed.toString())}`, baseUrl);
  } catch {
    return null;
  }
}

const DEFAULT_REQUEST_TIMEOUT_MS = 12_000;

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const method = String(init?.method || 'GET').toUpperCase();
  const isBodyMethod = method !== 'GET' && method !== 'HEAD';
  const baseHeaders: Record<string, string> = {};
  if (isBodyMethod) {
    baseHeaders['Content-Type'] = 'application/json';
    baseHeaders['X-Requested-With'] = 'XMLHttpRequest';
  }

  const controller = new AbortController();
  const callerSignal = init?.signal;
  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }
  const timer =
    typeof setTimeout === 'function'
      ? setTimeout(() => controller.abort(), DEFAULT_REQUEST_TIMEOUT_MS)
      : null;

  try {
    const res = await fetch(buildApiUrl(path), {
      ...init,
      signal: controller.signal,
      credentials: 'include',
      headers: {
        ...baseHeaders,
        ...(init?.headers || {}),
      },
    });

    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `خطای سرور (${res.status})`);
    }
    return data;
  } finally {
    if (timer !== null) clearTimeout(timer);
    if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
  }
}

export const authApi = {
  async getStatus(): Promise<AuthStatusResponse> {
    return requestJson<AuthStatusResponse>('/api/auth/status');
  },

  async getMe(): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/me');
  },

  async refreshSession(): Promise<{
    authenticated: boolean;
    user: DemoUser | null;
    expiresAt?: number;
  }> {
    return requestJson<{ authenticated: boolean; user: DemoUser | null; expiresAt?: number }>(
      '/api/auth/refresh',
      { method: 'POST' }
    );
  },

  async sendOtp(payload: SendOtpPayload): Promise<SendOtpResponse> {
    return requestJson<SendOtpResponse>('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async verifyOtp(payload: {
    email?: string;
    identifier?: string;
    purpose: OtpPurpose;
    code: string;
    newPassword?: string;
  }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async loginWithPassword(payload: {
    email?: string;
    identifier?: string;
    password: string;
  }): Promise<PasswordLoginResponse> {
    return requestJson<PasswordLoginResponse>('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getGoogleAuthUrl(): Promise<{ url: string }> {
    return requestJson<{ url: string }>('/api/auth/google/url');
  },

  async checkUsernameAvailability(
    username: string,
    seed?: string
  ): Promise<UsernameAvailabilityResponse> {
    const qs = new URLSearchParams({ username });
    if (seed) qs.set('seed', seed);
    return requestJson<UsernameAvailabilityResponse>(
      `/api/auth/username-available?${qs.toString()}`
    );
  },

  async updateUsername(username: string): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>('/api/auth/username', {
      method: 'PATCH',
      body: JSON.stringify({ username }),
    });
  },

  async getPublicProfile(username: string): Promise<{ profile: PublicUserProfile }> {
    return requestJson<{ profile: PublicUserProfile }>(
      `/api/users/${encodeURIComponent(username.replace(/^@+/, '').trim().toLowerCase())}`
    );
  },

  async verifyTwoFactor(payload: { twoFactorToken: string; code: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/verify-2fa', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async resendTwoFactor(payload: { twoFactorToken: string }): Promise<SendOtpResponse> {
    return requestJson<SendOtpResponse>('/api/auth/resend-2fa', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async toggleTwoFactor(payload: {
    enabled: boolean;
    currentPassword?: string;
  }): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>('/api/auth/two-factor', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async logout(allDevices = false): Promise<void> {
    await requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ allDevices }),
    });
  },

  async updateProfile(payload: {
    fullName: string;
    phone: string;
    username?: string;
    nationalId?: string;
    birthDate?: string;
    newsletterOptIn?: boolean;
    avatarUrl?: string;
  }): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteAccount(payload: { currentPassword?: string } = {}): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>('/api/auth/account', {
      method: 'DELETE',
      body: JSON.stringify(payload),
    });
  },

  async changePassword(payload: {
    currentPassword?: string;
    newPassword: string;
  }): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async addAddress(payload: Omit<UserAddress, 'id'>): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>('/api/auth/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateAddress(id: string, payload: Omit<UserAddress, 'id'>): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>(`/api/auth/addresses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async setDefaultAddress(id: string): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>(`/api/auth/addresses/${encodeURIComponent(id)}/default`, {
      method: 'POST',
    });
  },

  async deleteAddress(id: string): Promise<{ user: DemoUser }> {
    return requestJson<{ user: DemoUser }>(`/api/auth/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async saveWishlist(wishlist: string[]): Promise<{ user: DemoUser; wishlist: string[] }> {
    return requestJson<{ user: DemoUser; wishlist: string[] }>('/api/auth/wishlist', {
      method: 'PUT',
      body: JSON.stringify({ wishlist }),
    });
  },

  async toggleWishlist(
    productId: string
  ): Promise<{ user: DemoUser; wishlist: string[]; added: boolean }> {
    return requestJson<{ user: DemoUser; wishlist: string[]; added: boolean }>(
      '/api/auth/wishlist/toggle',
      {
        method: 'POST',
        body: JSON.stringify({ productId }),
      }
    );
  },

  async getCart(): Promise<{ items: CartItem[] }> {
    return requestJson<{ items: CartItem[] }>('/api/auth/cart');
  },

  async replaceCart(items: CartItem[]): Promise<{ items: CartItem[] }> {
    return requestJson<{ items: CartItem[] }>('/api/auth/cart', {
      method: 'PUT',
      body: JSON.stringify({ items }),
    });
  },

  async mergeCart(items: CartItem[]): Promise<{ items: CartItem[] }> {
    return requestJson<{ items: CartItem[] }>('/api/auth/cart/merge', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },

  async getMyOrders(): Promise<{ orders: OrderRecord[] }> {
    return requestJson<{ orders: OrderRecord[] }>('/api/orders/mine');
  },

  async createOrder(
    order: OrderRecord & { idempotencyKey?: string }
  ): Promise<{
    order: OrderRecord;
    syncedToDatabase: boolean;
    trackingToken?: string;
    paymentToken?: string;
    deduplicated?: boolean;
  }> {
    const idempotencyKey = order.idempotencyKey?.trim();
    const res = await requestJson<{
      order: OrderRecord;
      syncedToDatabase: boolean;
      trackingToken?: string;
      paymentToken?: string;
      deduplicated?: boolean;
    }>('/api/orders', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(order),
    });
    if (res.trackingToken && res.order?.orderCode) {
      saveOrderTrackingToken(res.order.orderCode, res.trackingToken);
    }
    if (res.paymentToken && res.order?.orderCode) {
      saveOrderPaymentToken(res.order.orderCode, res.paymentToken);
    }
    return res;
  },

  async lookupOrderByCode(orderCode: string): Promise<OrderLookupResult> {
    const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
    if (!normalized) {
      return {
        found: false,
        authorized: false,
        requiresVerification: false,
        isGuestOrder: false,
        order: null,
      };
    }

    const token = getOrderTrackingToken(normalized);
    const headers: Record<string, string> = {};
    if (token) {
      headers['X-Order-Tracking-Token'] = token;
    }

    try {
      const res = await fetch(buildApiUrl(`/api/orders/${encodeURIComponent(normalized)}`), {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...headers,
        },
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: OrderRecord | null;
        authorized?: boolean;
        requiresVerification?: boolean;
        isGuestOrder?: boolean;
        summary?: OrderSummary;
        error?: string;
      };
      if (res.status === 404) {
        return {
          found: false,
          authorized: false,
          requiresVerification: false,
          isGuestOrder: false,
          order: null,
          error: data.error,
        };
      }
      if (!res.ok) {
        return {
          found: false,
          authorized: false,
          requiresVerification: false,
          isGuestOrder: false,
          order: null,
          error: data.error || `خطای سرور (${res.status})`,
        };
      }
      return {
        found: true,
        authorized: Boolean(data.authorized && data.order),
        requiresVerification: Boolean(data.requiresVerification),
        isGuestOrder: Boolean(data.isGuestOrder),
        order: data.order || null,
        summary: data.summary,
      };
    } catch {
      return {
        found: false,
        authorized: false,
        requiresVerification: false,
        isGuestOrder: false,
        order: null,
        error: 'خطا در ارتباط با سرور برای بررسی سفارش.',
      };
    }
  },

  async verifyGuestOrder(
    orderCode: string,
    phone: string
  ): Promise<{ order: OrderRecord; trackingToken?: string }> {
    const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
    const res = await requestJson<{ order: OrderRecord; trackingToken?: string }>(
      `/api/orders/${encodeURIComponent(normalized)}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      }
    );
    if (res.trackingToken && res.order?.orderCode) {
      saveOrderTrackingToken(res.order.orderCode, res.trackingToken);
    }
    return res;
  },

  async findOrderByCode(orderCode: string): Promise<OrderRecord | null> {
    const result = await this.lookupOrderByCode(orderCode);
    return result.order;
  },

  async cancelOrder(
    orderCode: string,
    opts?: { phone?: string; reason?: string }
  ): Promise<{ order: OrderRecord }> {
    const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
    const token = getOrderTrackingToken(normalized);
    return requestJson<{ order: OrderRecord }>(
      `/api/orders/${encodeURIComponent(normalized)}/cancel`,
      {
        method: 'POST',
        headers: token ? { 'X-Order-Tracking-Token': token } : undefined,
        body: JSON.stringify({
          ...(token ? { trackingToken: token } : {}),
          ...(opts?.phone ? { phone: opts.phone } : {}),
          ...(opts?.reason ? { reason: opts.reason } : {}),
        }),
      }
    );
  },

  async notifyOrderPlaced(payload: {
    orderCode: string;
    totalFormatted: string;
    itemsCount: number;
  }): Promise<void> {
    await fetch(buildApiUrl('/api/orders/notify'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
    }).catch(() => undefined);
  },

  async initiateOrderPayment(orderCode: string): Promise<{
    orderCode: string;
    amount: number;
    authority: string;
    paymentToken: string;
    gatewayMode: 'gateway' | 'sandbox';
  }> {
    const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
    const token = getOrderTrackingToken(normalized);
    const res = await requestJson<{
      orderCode: string;
      amount: number;
      authority: string;
      paymentToken: string;
      gatewayMode: 'gateway' | 'sandbox';
    }>(`/api/orders/${encodeURIComponent(normalized)}/payment/initiate`, {
      method: 'POST',
      headers: token ? { 'X-Order-Tracking-Token': token } : undefined,
      body: JSON.stringify(token ? { trackingToken: token } : {}),
    });
    if (res.paymentToken) {
      saveOrderPaymentToken(normalized, res.paymentToken);
    }
    return res;
  },

  async processOrderPayment(
    orderCode: string,
    payload: {
      outcome: 'success' | 'failed';
      reason?: string;
      phone?: string;
    }
  ): Promise<{ order: OrderRecord; outcome: 'success' | 'failed'; shaparakRef?: string; alreadyPaid?: boolean }> {
    const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
    const token = getOrderTrackingToken(normalized);
    let paymentToken = getOrderPaymentToken(normalized);
    if (!paymentToken) {
      try {
        const initRes = await this.initiateOrderPayment(normalized);
        paymentToken = initRes.paymentToken;
      } catch (err) {
        // Re-throw authorization/state errors from initiate endpoint
        throw err;
      }
    }
    try {
      const result = await requestJson<{
        order: OrderRecord;
        outcome: 'success' | 'failed';
        shaparakRef?: string;
        alreadyPaid?: boolean;
      }>(`/api/orders/${encodeURIComponent(normalized)}/payment`, {
        method: 'POST',
        headers: token ? { 'X-Order-Tracking-Token': token } : undefined,
        body: JSON.stringify({
          outcome: payload.outcome,
          ...(payload.reason ? { reason: payload.reason } : {}),
          ...(payload.phone ? { phone: payload.phone } : {}),
          ...(token ? { trackingToken: token } : {}),
          ...(paymentToken ? { paymentToken } : {}),
        }),
      });
      clearOrderPaymentToken(normalized);
      return result;
    } catch (err) {
      clearOrderPaymentToken(normalized);
      throw err;
    }
  },

  async getStockAlerts(): Promise<{ alerts: StockAlertItem[]; productIds: string[] }> {
    return requestJson<{ alerts: StockAlertItem[]; productIds: string[] }>('/api/stock-alerts');
  },

  async getPriceAlerts(): Promise<{ alerts: PriceAlertItem[]; productIds: string[] }> {
    return requestJson<{ alerts: PriceAlertItem[]; productIds: string[] }>('/api/price-alerts');
  },

  async getNotifications(params?: {
    category?: NotificationCategory | 'all';
    unreadOnly?: boolean;
  }): Promise<{ notifications: UserNotification[]; unreadCount: number }> {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.unreadOnly) qs.set('unreadOnly', 'true');
    const suffix = qs.toString();
    return requestJson<{ notifications: UserNotification[]; unreadCount: number }>(
      suffix ? `/api/notifications?${suffix}` : '/api/notifications'
    );
  },

  async markNotificationRead(id: string): Promise<{ notification: UserNotification }> {
    return requestJson<{ notification: UserNotification }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' }
    );
  },

  async markAllNotificationsRead(): Promise<{ ok: boolean; updatedCount: number }> {
    return requestJson<{ ok: boolean; updatedCount: number }>('/api/notifications/read-all', {
      method: 'PATCH',
    });
  },

  async deleteNotification(id: string): Promise<{ ok: boolean; id: string }> {
    return requestJson<{ ok: boolean; id: string }>(
      `/api/notifications/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  async clearNotifications(readOnly = false): Promise<{ ok: boolean; deletedCount: number }> {
    return requestJson<{ ok: boolean; deletedCount: number }>(
      readOnly ? '/api/notifications?readOnly=true' : '/api/notifications',
      { method: 'DELETE' }
    );
  },

  async getNotificationPreferences(): Promise<{ preferences: NotificationPreferences }> {
    return requestJson<{ preferences: NotificationPreferences }>('/api/notifications/preferences');
  },

  async updateNotificationPreferences(
    preferences: NotificationPreferences
  ): Promise<{ preferences: NotificationPreferences }> {
    return requestJson<{ preferences: NotificationPreferences }>('/api/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences),
    });
  },

  async savePushSubscription(sub: {
    endpoint: string;
    keys?: { p256dh?: string; auth?: string };
  }): Promise<{ subscription: { id: string; endpoint: string } }> {
    return requestJson<{ subscription: { id: string; endpoint: string } }>(
      '/api/notifications/push-subscription',
      {
        method: 'POST',
        body: JSON.stringify(sub),
      }
    );
  },

  async removePushSubscription(endpoint?: string): Promise<{ ok: boolean; removed: boolean }> {
    const qs = endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : '';
    return requestJson<{ ok: boolean; removed: boolean }>(
      `/api/notifications/push-subscription${qs}`,
      { method: 'DELETE' }
    );
  },

  async getMySupportTickets(): Promise<{ tickets: SupportTicket[] }> {
    return requestJson<{ tickets: SupportTicket[] }>('/api/support-tickets/mine');
  },
};

export const storeApi = {
  async getHealth(): Promise<BackendHealthResponse> {
    const res = await fetch(buildApiUrl('/api/health'), {
      method: 'GET',
      credentials: 'include',
    });
    const data = (await res.json().catch(() => ({}))) as BackendHealthResponse & { error?: string };
    if (!res.ok && !data.service) {
      throw new Error(data.error || `خطای بررسی وضعیت سرور (${res.status})`);
    }
    return data;
  },

  async getProducts(params?: {
    category?: string;
    q?: string;
    brand?: string;
    inStock?: boolean;
    discounted?: boolean;
    express?: boolean;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
  }): Promise<Product[]> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    if (params?.brand) qs.set('brand', params.brand);
    if (params?.inStock) qs.set('inStock', 'true');
    if (params?.discounted) qs.set('discounted', 'true');
    if (params?.express) qs.set('express', 'true');
    if (params?.minPrice !== undefined) qs.set('minPrice', String(params.minPrice));
    if (params?.maxPrice !== undefined) qs.set('maxPrice', String(params.maxPrice));
    if (params?.sort) qs.set('sort', params.sort);
    const suffix = qs.toString();
    const res = await requestJson<{ products: Product[] }>(
      suffix ? `/api/products?${suffix}` : '/api/products'
    );
    return Array.isArray(res.products) ? res.products : [];
  },

  async getProductsPaginated(params?: {
    category?: string;
    q?: string;
    brand?: string;
    inStock?: boolean;
    discounted?: boolean;
    express?: boolean;
    minPrice?: number;
    maxPrice?: number;
    storage?: string | null;
    ram?: string | null;
    colorId?: string | null;
    attributeFilters?: Record<string, string>;
    sort?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedProductsResponse> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    if (params?.brand) qs.set('brand', params.brand);
    if (params?.inStock) qs.set('inStock', 'true');
    if (params?.discounted) qs.set('discounted', 'true');
    if (params?.express) qs.set('express', 'true');
    if (params?.minPrice !== undefined && params.minPrice > 0) qs.set('minPrice', String(params.minPrice));
    if (params?.maxPrice !== undefined && Number.isFinite(params.maxPrice)) qs.set('maxPrice', String(params.maxPrice));
    if (params?.storage) qs.set('storage', params.storage);
    if (params?.ram) qs.set('ram', params.ram);
    if (params?.colorId) qs.set('colorId', params.colorId);
    if (params?.attributeFilters) {
      for (const [code, val] of Object.entries(params.attributeFilters)) {
        if (val) qs.set(`attr_${code}`, val);
      }
    }
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.page !== undefined) qs.set('page', String(params.page));
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    const suffix = qs.toString();
    const res = await requestJson<PaginatedProductsResponse>(
      suffix ? `/api/products?${suffix}` : '/api/products'
    );
    const list = Array.isArray(res.products) ? res.products : [];
    return {
      products: list,
      total: typeof res.total === 'number' ? res.total : list.length,
      page: typeof res.page === 'number' ? res.page : params?.page || 1,
      limit: typeof res.limit === 'number' ? res.limit : params?.limit || list.length || 12,
      totalPages: typeof res.totalPages === 'number' ? res.totalPages : 1,
      facets: res.facets,
    };
  },

  async getProductBySlug(slug: string): Promise<{ product: Product; reviews: ProductReview[] }> {
    return requestJson<{ product: Product; reviews: ProductReview[] }>(
      `/api/products/${encodeURIComponent(slug)}`
    );
  },

  async getStoreConfig(): Promise<{ coupons: CouponRule[]; settings: StoreSettings }> {
    return requestJson<{ coupons: CouponRule[]; settings: StoreSettings }>('/api/store/config');
  },

  async getHomeSlides(): Promise<HomeSlideItem[]> {
    const res = await requestJson<{ slides: HomeSlideItem[] }>('/api/home-slides');
    return Array.isArray(res.slides) ? res.slides : [];
  },

  async validateCoupon(
    code: string,
    subtotal: number
  ): Promise<{ valid: boolean; code: string | null; discountAmount: number; message: string }> {
    return requestJson('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    });
  },

  async getProductReviews(productId: string): Promise<ProductReview[]> {
    const res = await requestJson<{ reviews: ProductReview[] }>(
      `/api/products/${encodeURIComponent(productId)}/reviews`
    );
    return Array.isArray(res.reviews) ? res.reviews : [];
  },

  async submitProductReview(
    productId: string,
    payload: { author: string; rating: number; comment: string; useUsername?: boolean }
  ): Promise<ProductReview> {
    const res = await requestJson<{ review: ProductReview }>(
      `/api/products/${encodeURIComponent(productId)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.review;
  },

  async getProductQuestions(productId: string): Promise<ProductQuestion[]> {
    const res = await requestJson<{ questions: ProductQuestion[] }>(
      `/api/products/${encodeURIComponent(productId)}/questions`
    );
    return Array.isArray(res.questions) ? res.questions : [];
  },

  async submitProductQuestion(
    productId: string,
    payload: { authorName: string; question: string }
  ): Promise<ProductQuestion & { pendingApproval?: boolean }> {
    const res = await requestJson<{ question: ProductQuestion; pendingApproval?: boolean }>(
      `/api/products/${encodeURIComponent(productId)}/questions`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return {
      ...res.question,
      pendingApproval: res.pendingApproval ?? !res.question?.isApproved,
    };
  },

  async syncCart(
    items: CartItem[],
    strict = true
  ): Promise<{ items: CartItem[]; expiresAt?: number | null }> {
    const res = await fetch(buildApiUrl('/api/cart/sync'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ items, strict }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      items?: CartItem[];
      expiresAt?: number | null;
      error?: string;
    };

    if (!res.ok) {
      throw new CartSyncError(
        data.error || `خطا در بررسی موجودی سبد خرید (${res.status})`,
        res.status,
        Array.isArray(data.items) ? data.items : undefined
      );
    }

    return {
      items: Array.isArray(data.items) ? data.items : [],
      expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : null,
    };
  },

  async subscribeStockAlert(payload: {
    productId: string;
    variantId?: string | null;
    email?: string;
  }): Promise<{ alert: StockAlertItem; alreadySubscribed: boolean }> {
    return requestJson<{ alert: StockAlertItem; alreadySubscribed: boolean }>('/api/stock-alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async removeStockAlert(productId: string, email?: string): Promise<{ ok: boolean; removed: boolean }> {
    const qs = email ? `?email=${encodeURIComponent(email)}` : '';
    return requestJson<{ ok: boolean; removed: boolean }>(
      `/api/stock-alerts/${encodeURIComponent(productId)}${qs}`,
      { method: 'DELETE' }
    );
  },

  async subscribePriceAlert(payload: {
    productId: string;
    email?: string;
    phone?: string;
    targetPriceToman?: number | null;
  }): Promise<{ alert: PriceAlertItem; alreadySubscribed: boolean }> {
    return requestJson<{ alert: PriceAlertItem; alreadySubscribed: boolean }>('/api/price-alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async removePriceAlert(productId: string, email?: string): Promise<{ ok: boolean; removed: boolean }> {
    const qs = email ? `?email=${encodeURIComponent(email)}` : '';
    return requestJson<{ ok: boolean; removed: boolean }>(
      `/api/price-alerts/${encodeURIComponent(productId)}${qs}`,
      { method: 'DELETE' }
    );
  },

  async submitSupportTicket(payload: {
    fullName: string;
    phone: string;
    email?: string;
    department: string;
    orderCode?: string;
    message: string;
  }): Promise<{
    ticket: SupportTicket;
    syncedToDatabase: boolean;
    notifications?: { emailDispatched?: boolean };
  }> {
    return requestJson<{
      ticket: SupportTicket;
      syncedToDatabase: boolean;
      notifications?: { emailDispatched?: boolean };
    }>('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async subscribeNewsletter(
    contact: string
  ): Promise<{ ok: boolean; alreadySubscribed?: boolean }> {
    return requestJson<{ ok: boolean; alreadySubscribed?: boolean }>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ contact }),
    });
  },

  async unsubscribeNewsletter(
    contactOrToken: string
  ): Promise<{ ok: boolean; unsubscribed?: boolean }> {
    return requestJson<{ ok: boolean; unsubscribed?: boolean }>('/api/newsletter/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ contact: contactOrToken }),
    });
  },

  async getCategories(includeInactive = false): Promise<CategoryItem[]> {
    const res = await requestJson<{ categories: CategoryItem[] }>(
      includeInactive ? '/api/categories?includeInactive=true' : '/api/categories'
    );
    return Array.isArray(res.categories) ? res.categories : [];
  },

  async getBrands(): Promise<BrandItem[]> {
    const res = await requestJson<{ brands: BrandItem[] }>('/api/brands');
    return Array.isArray(res.brands) ? res.brands : [];
  },

  async getWarranties(): Promise<WarrantyItem[]> {
    const res = await requestJson<{ warranties: WarrantyItem[] }>('/api/warranties');
    return Array.isArray(res.warranties) ? res.warranties : [];
  },

  async getAttributes(category?: string): Promise<AttributeDefinition[]> {
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    const res = await requestJson<{ attributes: AttributeDefinition[] }>(`/api/attributes${qs}`);
    return Array.isArray(res.attributes) ? res.attributes : [];
  },

  async getBlogPosts(params?: {
    category?: string;
    q?: string;
    tag?: string;
    page?: number;
    limit?: number;
  }): Promise<BlogListResponse> {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.q && params.q.trim()) qs.set('q', params.q.trim());
    if (params?.tag && params.tag.trim()) qs.set('tag', params.tag.trim());
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString();
    return requestJson<BlogListResponse>(suffix ? `/api/blog?${suffix}` : '/api/blog');
  },

  async getBlogPostBySlug(
    slug: string
  ): Promise<{ post: BlogPostItem; relatedPosts: BlogPostItem[] }> {
    return requestJson<{ post: BlogPostItem; relatedPosts: BlogPostItem[] }>(
      `/api/blog/${encodeURIComponent(slug)}`
    );
  },
};

export interface AdminStatsResponse {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  lowStockProducts: number;
  totalUsers: number;
  openTickets: number;
  revenueByDay?: Array<{ date: string; amount: number; count: number }>;
  topProducts?: Array<{ productId: string; nameFa: string; qty: number; revenue: number }>;
}

export const adminApi = {
  async getStats(): Promise<AdminStatsResponse> {
    return requestJson<AdminStatsResponse>('/api/admin/stats');
  },

  async listProducts(): Promise<Product[]> {
    const res = await requestJson<{ products: Product[] }>('/api/admin/products');
    return Array.isArray(res.products) ? res.products : [];
  },

  async createProduct(payload: Partial<Product>): Promise<{ product: Product }> {
    return requestJson<{ product: Product }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateProduct(id: string, payload: Partial<Product>): Promise<{ product: Product }> {
    return requestJson<{ product: Product }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteProduct(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listCategories(): Promise<CategoryItem[]> {
    const res = await requestJson<{ categories: CategoryItem[] }>('/api/admin/categories');
    return Array.isArray(res.categories) ? res.categories : [];
  },

  async saveCategory(payload: Partial<CategoryItem> & { label: string }): Promise<{ category: CategoryItem }> {
    return requestJson<{ category: CategoryItem }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteCategory(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listBrands(): Promise<BrandItem[]> {
    const res = await requestJson<{ brands: BrandItem[] }>('/api/admin/brands');
    return Array.isArray(res.brands) ? res.brands : [];
  },

  async saveBrand(payload: Partial<BrandItem> & { name: string }): Promise<{ brand: BrandItem }> {
    return requestJson<{ brand: BrandItem }>('/api/admin/brands', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteBrand(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/admin/brands/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listOrders(): Promise<OrderRecord[]> {
    const res = await requestJson<{ orders: OrderRecord[] }>('/api/admin/orders');
    return Array.isArray(res.orders) ? res.orders : [];
  },

  async updateOrderStatus(
    orderCode: string,
    payload: { status: OrderStatus; adminNote?: string }
  ): Promise<{ order: OrderRecord }> {
    return requestJson<{ order: OrderRecord }>(
      `/api/admin/orders/${encodeURIComponent(orderCode)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  async listWarranties(): Promise<WarrantyItem[]> {
    const res = await requestJson<{ warranties: WarrantyItem[] }>('/api/admin/warranties');
    return Array.isArray(res.warranties) ? res.warranties : [];
  },

  async saveWarranty(
    payload: Partial<WarrantyItem> & { providerName: string; durationMonths: number; coverageFa: string }
  ): Promise<{ warranty: WarrantyItem }> {
    return requestJson<{ warranty: WarrantyItem }>('/api/admin/warranties', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listAttributes(category?: string): Promise<AttributeDefinition[]> {
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    const res = await requestJson<{ attributes: AttributeDefinition[] }>(`/api/admin/attributes${qs}`);
    return Array.isArray(res.attributes) ? res.attributes : [];
  },

  async setProductAttributes(
    productId: string,
    values: Array<{
      attributeCode?: string;
      attributeId?: string;
      valueText?: string | null;
      valueNumber?: number | null;
      valueBoolean?: boolean | null;
    }>
  ): Promise<{ productId: string; attributeValues: ProductAttributeValue[] }> {
    return requestJson<{ productId: string; attributeValues: ProductAttributeValue[] }>(
      `/api/admin/products/${encodeURIComponent(productId)}/attributes`,
      {
        method: 'PUT',
        body: JSON.stringify({ values }),
      }
    );
  },

  async listProductVariants(productId: string): Promise<ProductVariant[]> {
    const res = await requestJson<{ variants: ProductVariant[] }>(
      `/api/admin/products/${encodeURIComponent(productId)}/variants`
    );
    return Array.isArray(res.variants) ? res.variants : [];
  },

  async createProductVariant(
    productId: string,
    payload: Partial<ProductVariant> & {
      sku: string;
      colorNameFa: string;
      priceToman: number;
      costPriceToman?: number | null;
    }
  ): Promise<{ variant: ProductVariant }> {
    return requestJson<{ variant: ProductVariant }>(
      `/api/admin/products/${encodeURIComponent(productId)}/variants`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async listWarehouses(): Promise<WarehouseItem[]> {
    const res = await requestJson<{ warehouses: WarehouseItem[] }>('/api/admin/warehouses');
    return Array.isArray(res.warehouses) ? res.warehouses : [];
  },

  async listWarehouseStock(params?: {
    warehouseId?: string;
    variantId?: string;
    productId?: string;
    lowStockOnly?: boolean;
  }): Promise<WarehouseStockItem[]> {
    const qs = new URLSearchParams();
    if (params?.warehouseId) qs.set('warehouseId', params.warehouseId);
    if (params?.variantId) qs.set('variantId', params.variantId);
    if (params?.productId) qs.set('productId', params.productId);
    if (params?.lowStockOnly) qs.set('lowStockOnly', 'true');
    const suffix = qs.toString();
    const res = await requestJson<{ stock: WarehouseStockItem[] }>(
      suffix ? `/api/admin/warehouse-stock?${suffix}` : '/api/admin/warehouse-stock'
    );
    return Array.isArray(res.stock) ? res.stock : [];
  },

  async recordStockMovement(payload: {
    warehouseId: string;
    variantId: string;
    movementType: StockMovementItem['movementType'];
    quantityChange: number;
    referenceType?: string;
    referenceId?: string;
    idempotencyKey?: string;
    noteFa?: string;
  }): Promise<{ movement: StockMovementItem; stock: WarehouseStockItem; deduplicated: boolean }> {
    return requestJson('/api/admin/stock-movements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listHomeSlides(): Promise<HomeSlideItem[]> {
    const res = await requestJson<{ slides: HomeSlideItem[] }>('/api/admin/home-slides');
    return Array.isArray(res.slides) ? res.slides : [];
  },

  async saveHomeSlides(slides: HomeSlideItem[]): Promise<HomeSlideItem[]> {
    const res = await requestJson<{ slides: HomeSlideItem[] }>('/api/admin/home-slides', {
      method: 'PUT',
      body: JSON.stringify({ slides }),
    });
    return Array.isArray(res.slides) ? res.slides : [];
  },

  async createHomeSlide(
    slide: Partial<HomeSlideItem> & { title: string }
  ): Promise<{ slide: HomeSlideItem; slides: HomeSlideItem[] }> {
    return requestJson<{ slide: HomeSlideItem; slides: HomeSlideItem[] }>('/api/admin/home-slides', {
      method: 'POST',
      body: JSON.stringify(slide),
    });
  },

  async updateHomeSlide(
    id: string,
    patch: Partial<HomeSlideItem>
  ): Promise<{ slide: HomeSlideItem; slides: HomeSlideItem[] }> {
    return requestJson<{ slide: HomeSlideItem; slides: HomeSlideItem[] }>(
      `/api/admin/home-slides/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  async deleteHomeSlide(id: string): Promise<{ ok: boolean; id: string; slides: HomeSlideItem[] }> {
    return requestJson<{ ok: boolean; id: string; slides: HomeSlideItem[] }>(
      `/api/admin/home-slides/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  async resetHomeSlides(): Promise<HomeSlideItem[]> {
    const res = await requestJson<{ slides: HomeSlideItem[] }>('/api/admin/home-slides/reset', {
      method: 'POST',
    });
    return Array.isArray(res.slides) ? res.slides : [];
  },

  async listReviews(params?: {
    productId?: string;
    isApproved?: boolean;
  }): Promise<Array<ProductReview & { productId: string; userId?: string | null }>> {
    const qs = new URLSearchParams();
    if (params?.productId) qs.set('productId', params.productId);
    if (params?.isApproved !== undefined) qs.set('isApproved', String(params.isApproved));
    const suffix = qs.toString();
    const res = await requestJson<{
      reviews: Array<ProductReview & { productId: string; userId?: string | null }>;
    }>(suffix ? `/api/admin/reviews?${suffix}` : '/api/admin/reviews');
    return Array.isArray(res.reviews) ? res.reviews : [];
  },

  async moderateReview(id: string, isApproved: boolean): Promise<{ review: ProductReview }> {
    return requestJson<{ review: ProductReview }>(`/api/admin/reviews/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isApproved }),
    });
  },

  async listQuestions(params?: {
    productId?: string;
    unansweredOnly?: boolean;
  }): Promise<ProductQuestion[]> {
    const qs = new URLSearchParams();
    if (params?.productId) qs.set('productId', params.productId);
    if (params?.unansweredOnly) qs.set('unansweredOnly', 'true');
    const suffix = qs.toString();
    const res = await requestJson<{ questions: ProductQuestion[] }>(
      suffix ? `/api/admin/questions?${suffix}` : '/api/admin/questions'
    );
    return Array.isArray(res.questions) ? res.questions : [];
  },

  async answerQuestion(
    id: string,
    payload: { answer?: string | null; isApproved?: boolean }
  ): Promise<{ question: ProductQuestion }> {
    return requestJson<{ question: ProductQuestion }>(`/api/admin/questions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async sendBroadcast(payload: {
    audience: 'all' | 'with_orders' | 'newsletter' | 'selected';
    userIds?: string[];
    channels: NotificationChannel[];
    title: string;
    message: string;
    link?: string | null;
  }): Promise<{
    broadcastId: string;
    recipientsCount: number;
    channelCounts: Record<NotificationChannel, number>;
  }> {
    return requestJson('/api/admin/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendSpecialDiscount(payload: {
    title: string;
    message: string;
    couponCode?: string;
    discountLabel?: string;
    productId?: string;
    audience?: 'all' | 'with_orders' | 'newsletter';
    channels?: NotificationChannel[];
  }): Promise<{
    broadcastId: string;
    recipientsCount: number;
    channelCounts: Record<NotificationChannel, number>;
  }> {
    return requestJson('/api/admin/notifications/special-discount', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getNotificationLogs(params?: {
    channel?: NotificationChannel;
    limit?: number;
  }): Promise<{
    logs: NotificationDeliveryLogItem[];
    providerStatus: {
      email: ResendServiceStatus;
      sms: { smsConfigured: boolean; provider: string; sender: string | null };
    };
  }> {
    const qs = new URLSearchParams();
    if (params?.channel) qs.set('channel', params.channel);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString();
    return requestJson(suffix ? `/api/admin/notifications/logs?${suffix}` : '/api/admin/notifications/logs');
  },

  async getSeoSettings(): Promise<SeoSettings> {
    const res = await requestJson<{ seoSettings: SeoSettings }>('/api/admin/seo/settings');
    return res.seoSettings;
  },

  async saveSeoSettings(patch: Partial<SeoSettings>): Promise<SeoSettings> {
    const res = await requestJson<{ seoSettings: SeoSettings }>('/api/admin/seo/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    return res.seoSettings;
  },

  async getWebVitalsSummary(): Promise<{
    summary: CoreWebVitalsSummaryItem[];
    recentSamples: CoreWebVitalsSample[];
    totalSamples: number;
  }> {
    return requestJson('/api/admin/seo/vitals');
  },

  async getSeoAudit(): Promise<{
    summary: {
      totalChecked: number;
      errorsCount: number;
      warningsCount: number;
      customProductSeoCount: number;
      customCategorySeoCount: number;
      customBrandSeoCount: number;
    };
    issues: SeoAuditIssue[];
  }> {
    return requestJson('/api/admin/seo/audit');
  },

  async generateSeoContent(payload: {
    targetType: 'product' | 'category' | 'brand';
    targetId?: string;
    nameFa: string;
    nameEn?: string;
    brand?: string;
    category?: string;
    specsSummary?: string;
    currentDescription?: string;
  }): Promise<{
    generated: {
      seoTitle: string;
      seoDescription: string;
      descriptionFa: string;
      longContent: string;
      imageAlt: string;
      focusKeywords: string[];
      model: string;
    };
  }> {
    return requestJson('/api/admin/seo/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getGeneralSettings(): Promise<{
    settings: StoreSettings;
    providerStatus: {
      email: ResendServiceStatus;
      sms: { smsConfigured: boolean; provider: string; sender: string | null };
    };
  }> {
    return requestJson('/api/admin/settings');
  },

  async saveGeneralSettings(patch: Partial<StoreSettings>): Promise<{
    settings: StoreSettings;
    providerStatus: {
      email: ResendServiceStatus;
      sms: { smsConfigured: boolean; provider: string; sender: string | null };
    };
  }> {
    return requestJson('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  async resetGeneralSettings(): Promise<{
    settings: StoreSettings;
    providerStatus: {
      email: ResendServiceStatus;
      sms: { smsConfigured: boolean; provider: string; sender: string | null };
    };
  }> {
    return requestJson('/api/admin/settings/reset', {
      method: 'POST',
    });
  },

  async getBanners(): Promise<StoreBanner[]> {
    const res = await requestJson<{ banners: StoreBanner[] }>('/api/admin/banners');
    return Array.isArray(res.banners) ? res.banners : [];
  },

  async createBanner(payload: Partial<StoreBanner>): Promise<{ banner: StoreBanner; banners: StoreBanner[] }> {
    return requestJson('/api/admin/banners', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateBanner(
    id: string,
    payload: Partial<StoreBanner>
  ): Promise<{ banner: StoreBanner; banners: StoreBanner[] }> {
    return requestJson(`/api/admin/banners/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteBanner(id: string): Promise<{ ok: boolean; id: string; banners: StoreBanner[] }> {
    return requestJson(`/api/admin/banners/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
