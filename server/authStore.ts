import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveSessionSecret, resolveSupabaseAdminConfig } from './config.ts';
import {
  applyStockMovementDelta,
  DEFAULT_DEV_ATTRIBUTES,
  DEFAULT_DEV_BLOG_POSTS,
  DEFAULT_DEV_BRANDS,
  DEFAULT_DEV_CATEGORIES,
  DEFAULT_DEV_COUPONS,
  DEFAULT_DEV_HOME_SLIDES,
  DEFAULT_DEV_PRODUCT_ATTRIBUTES,
  DEFAULT_DEV_PRODUCTS,
  DEFAULT_DEV_REVIEWS,
  DEFAULT_DEV_ROLES,
  DEFAULT_DEV_SEO_SETTINGS,
  DEFAULT_DEV_SETTINGS,
  DEFAULT_GENERAL_STORE_SETTINGS,
  DEFAULT_DEV_VARIANTS,
  DEFAULT_DEV_WAREHOUSE_STOCK,
  DEFAULT_DEV_WAREHOUSES,
  DEFAULT_DEV_WARRANTIES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  deriveProductAttributeValues,
  filterAndSortProducts,
  formatAttributeDisplayValue,
  mergeDefaultAttributeDefinitions,
  normalizeHomeSlidesList,
  normalizeLegacyStoreCopy,
  normalizeOrderStatus,
  normalizePaymentStatus,
  normalizePhone,
  normalizeRole,
  normalizeStoreSettingsServer,
  normalizeUsernameServer,
  sanitizeAuditDetails,
  type AdminAuditLogDTO,
  type AdminCustomerDTO,
  type AdminStatsDTO,
  type AttributeDefinitionDTO,
  type AuthRoleDTO,
  type BlogPostDTO,
  type BrandDTO,
  type CategoryDTO,
  type CoreWebVitalsSampleDTO,
  type CouponRuleDTO,
  type CustomSpecItemDTO,
  type HomeHeroSlideDTO,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationDeliveryLogDTO,
  type NotificationPreferencesDTO,
  type OrderStatus,
  type PaymentMethodDTO,
  type PaymentStatus,
  type PriceAlertDTO,
  type ProductAttributeValueDTO,
  type ProductCategory,
  type ProductColorDTO,
  type ProductDTO,
  type ProductQueryParams,
  type ProductQuestionDTO,
  type ProductReviewDTO,
  type ProductSpecsDTO,
  type ProductVariantDTO,
  type PushSubscriptionRecordDTO,
  type SeoSettingsDTO,
  type ShippingCarrierDTO,
  type StockAlertDTO,
  type StockMovementDTO,
  type StockMovementInput,
  type StockMovementType,
  type StorageVariantDTO,
  type StoreSettingsDTO,
  type SupportTicketDTO,
  type UserNotificationDTO,
  type UserRole,
  type WarehouseDTO,
  type WarehouseStockDTO,
  type WarrantyDTO,
} from './storeData.ts';

export class StockMovementError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'StockMovementError';
    this.statusCode = statusCode;
  }
}

export class StoreOperationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'StoreOperationError';
    this.statusCode = statusCode;
  }
}

export type OtpPurpose = 'signup' | 'login' | 'login-2fa' | 'reset-password' | 'change-email';

export interface StoredAddress {
  id: string;
  label: string;
  receiverName: string;
  phone: string;
  city: string;
  address: string;
  postalCode: string;
  isDefault: boolean;
}

export interface StoredOrderItem {
  key: string;
  productId: string;
  variantId?: string;
  sku?: string;
  partNumber?: string;
  simType?: string;
  slug: string;
  nameFa: string;
  brand: string;
  image: string;
  colorName: string;
  colorHex: string;
  storageLabel: string;
  warranty: string;
  unitPrice: number;
  originalUnitPrice: number;
  qty: number;
  stockCount: number;
}

export interface StoredCartItemRecord {
  id?: string;
  userId?: string;
  key: string;
  productId: string;
  variantId?: string | null;
  sku?: string | null;
  colorName: string;
  colorHex: string;
  storageLabel: string;
  warranty: string;
  qty: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoredOrderRecord {
  orderCode: string;
  userId?: string | null;
  shaparakRef: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  city: string;
  shippingAddress: string;
  postalCode: string;
  deliverySlot: 'express' | 'standard';
  shippingCarrier?: ShippingCarrierDTO;
  paymentMethod?: PaymentMethodDTO;
  couponCode: string | null;
  subtotal: number;
  productDiscount: number;
  couponDiscount: number;
  shippingCost: number;
  taxAmount?: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  idempotencyKey?: string | null;
  stockRestored?: boolean;
  expiresAt?: string | null;
  expiredAt?: string | null;
  deliveryPin: string;
  imeiSample: string;
  adminNote?: string;
  items: StoredOrderItem[];
  createdAt: string;
}

export interface AtomicOrderPlacementInput {
  userId: string | null;
  idempotencyKey?: string | null;
  order: StoredOrderRecord;
  stockDecrements: Array<{ productId: string; variantId?: string; qty: number }>;
}

export interface StoredUserRecord {
  id: string;
  username?: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  nationalId?: string;
  birthDate?: string;
  newsletterOptIn: boolean;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  passwordHash?: string;
  isBlocked?: boolean;
  isActive?: boolean;
  addresses: StoredAddress[];
  wishlist: string[];
  activeSessionIds: string[];
  createdAt: string;
  lastLoginAt: string;
}

export interface PublicUserDTO {
  id: string;
  username?: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  nationalId?: string;
  birthDate?: string;
  newsletterOptIn: boolean;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  hasPassword: boolean;
  isBlocked?: boolean;
  isActive?: boolean;
  addresses: StoredAddress[];
  wishlist: string[];
  createdAt: string;
  lastLoginAt: string;
}

export interface BackupSnapshotDTO {
  version: 1;
  createdAt: string;
  mode: 'supabase' | 'dev-memory';
  data: {
    products: ProductDTO[];
    categories: CategoryDTO[];
    brands: BrandDTO[];
    coupons: CouponRuleDTO[];
    warranties: WarrantyDTO[];
    warehouses: WarehouseDTO[];
    homeSlides: HomeHeroSlideDTO[];
    seoSettings: SeoSettingsDTO;
    orders: StoredOrderRecord[];
    users: Array<Omit<StoredUserRecord, 'passwordHash' | 'activeSessionIds'>>;
  };
}

export interface OtpChallengeRecord {
  challengeKey: string;
  id: string;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  expiresAt: number;
  resendAvailableAt: number;
  attempts: number;
  pendingUserId?: string;
  pendingSignup?: {
    fullName: string;
    username?: string;
    phone: string;
    passwordHash?: string;
  };
}

export interface AuditLogInput {
  adminUserId: string;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}

export interface AuthStorageAdapter {
  mode: 'supabase' | 'dev-memory';
  checkHealth(): Promise<{ ok: boolean; mode: 'supabase' | 'dev-memory'; detail?: string }>;
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserByUsername(username: string): Promise<StoredUserRecord | null>;
  findUserById(userId: string): Promise<StoredUserRecord | null>;
  findUserByPhone(phone: string): Promise<StoredUserRecord | null>;
  createUser(params: {
    email: string;
    username?: string;
    fullName: string;
    phone: string;
    passwordHash?: string;
    role?: UserRole;
  }): Promise<StoredUserRecord>;
  updateUser(
    userId: string,
    updater: (user: StoredUserRecord) => StoredUserRecord
  ): Promise<StoredUserRecord | null>;
  deleteUser(userId: string): Promise<boolean>;
  getOtpChallenge(challengeKey: string): Promise<OtpChallengeRecord | null>;
  upsertOtpChallenge(challenge: OtpChallengeRecord): Promise<void>;
  deleteOtpChallenge(challengeKey: string): Promise<void>;
  listUserOrders(userId: string): Promise<StoredOrderRecord[]>;
  createOrder(userId: string | null, order: StoredOrderRecord): Promise<StoredOrderRecord>;
  placeOrderAtomic(
    input: AtomicOrderPlacementInput
  ): Promise<{ order: StoredOrderRecord; deduplicated: boolean }>;
  cancelOrderAtomic(orderCode: string, adminNote?: string): Promise<StoredOrderRecord | null>;
  findOrderByCode(orderCode: string): Promise<StoredOrderRecord | null>;
  listAllOrders(params?: {
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ orders: StoredOrderRecord[]; total: number }>;
  updateOrderStatus(
    orderCode: string,
    status: OrderStatus,
    adminNote?: string
  ): Promise<StoredOrderRecord | null>;
  updateOrderPayment(
    orderCode: string,
    patch: {
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      paymentMethod?: PaymentMethodDTO;
      shaparakRef?: string;
      adminNote?: string;
    }
  ): Promise<StoredOrderRecord | null>;
  listProducts(query?: ProductQueryParams): Promise<ProductDTO[]>;
  findProductByIdOrSlug(idOrSlug: string): Promise<ProductDTO | null>;
  createProduct(product: ProductDTO): Promise<ProductDTO>;
  updateProduct(id: string, patch: Partial<ProductDTO>): Promise<ProductDTO | null>;
  updateProductInventory(
    id: string,
    stockCount: number,
    inStock?: boolean
  ): Promise<ProductDTO | null>;
  deleteProduct(id: string): Promise<boolean>;
  decrementProductStock(productId: string, qty: number): Promise<void>;
  listCategories(includeInactive?: boolean): Promise<CategoryDTO[]>;
  upsertCategory(category: CategoryDTO): Promise<CategoryDTO>;
  deleteCategory(idOrSlug: string): Promise<boolean>;
  listBrands(): Promise<BrandDTO[]>;
  upsertBrand(brand: BrandDTO): Promise<BrandDTO>;
  deleteBrand(idOrName: string): Promise<boolean>;
  listActiveCoupons(): Promise<CouponRuleDTO[]>;
  getCouponRedemptionCount(
    couponCode: string,
    params: { userId?: string | null; customerPhone?: string }
  ): Promise<number>;
  hasCustomerPriorOrder(params: {
    userId?: string | null;
    customerPhone?: string;
  }): Promise<boolean>;
  getStoreSettings(): Promise<StoreSettingsDTO>;
  saveStoreSettings(patch: Partial<StoreSettingsDTO>): Promise<StoreSettingsDTO>;
  resetGeneralStoreSettings(): Promise<StoreSettingsDTO>;
  getSeoSettings(): Promise<SeoSettingsDTO>;
  saveSeoSettings(patch: Partial<SeoSettingsDTO>): Promise<SeoSettingsDTO>;
  recordWebVital(
    sample: Omit<CoreWebVitalsSampleDTO, 'id' | 'recordedAt'>
  ): Promise<CoreWebVitalsSampleDTO>;
  listWebVitals(): Promise<CoreWebVitalsSampleDTO[]>;
  listHomeSlides(): Promise<HomeHeroSlideDTO[]>;
  saveHomeSlides(slides: HomeHeroSlideDTO[]): Promise<HomeHeroSlideDTO[]>;
  listProductReviews(productId: string, includeUnapproved?: boolean): Promise<ProductReviewDTO[]>;
  createProductReview(review: ProductReviewDTO): Promise<ProductReviewDTO>;
  listAllReviews(params?: {
    isApproved?: boolean;
    productId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ reviews: ProductReviewDTO[]; total: number }>;
  findProductReviewById(reviewId: string): Promise<ProductReviewDTO | null>;
  moderateProductReview(reviewId: string, isApproved: boolean): Promise<ProductReviewDTO | null>;
  deleteProductReview(reviewId: string): Promise<boolean>;
  recalculateProductRating(productId: string): Promise<{ rating: number; reviewCount: number } | null>;
  getUserCart(userId: string): Promise<StoredCartItemRecord[]>;
  replaceUserCart(userId: string, items: StoredCartItemRecord[]): Promise<StoredCartItemRecord[]>;
  mergeUserCart(userId: string, guestItems: StoredCartItemRecord[]): Promise<StoredCartItemRecord[]>;
  createSupportTicket(ticket: SupportTicketDTO): Promise<SupportTicketDTO>;
  listUserSupportTickets(userId: string, phone?: string): Promise<SupportTicketDTO[]>;
  listSupportTickets(params?: {
    status?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ tickets: SupportTicketDTO[]; total: number; page: number; pageSize: number; totalPages: number }>;
  findSupportTicketByIdOrCode(idOrCode: string): Promise<SupportTicketDTO | null>;
  updateSupportTicket(
    idOrCode: string,
    patch: {
      status?: SupportTicketDTO['status'];
      priority?: string;
      assignedTo?: string | null;
      internalNote?: string | null;
      slaDueAt?: string | null;
      adminReply?: string;
    }
  ): Promise<SupportTicketDTO | null>;
  listUserStockAlerts(userId: string): Promise<StockAlertDTO[]>;
  subscribeStockAlert(input: {
    userId?: string | null;
    email: string;
    productId: string;
    variantId?: string | null;
  }): Promise<{ alert: StockAlertDTO; alreadySubscribed: boolean }>;
  removeStockAlertByProduct(params: {
    userId?: string | null;
    email?: string;
    productId: string;
  }): Promise<boolean>;
  findPendingStockAlerts(productId: string, variantId?: string | null): Promise<StockAlertDTO[]>;
  markStockAlertsNotified(alertIds: string[]): Promise<void>;
  listUserNotifications(userId: string): Promise<UserNotificationDTO[]>;
  createUserNotification(
    input: Omit<UserNotificationDTO, 'id' | 'isRead' | 'createdAt'>
  ): Promise<UserNotificationDTO>;
  markNotificationRead(userId: string, notificationId: string): Promise<UserNotificationDTO | null>;
  markAllNotificationsRead(userId: string): Promise<number>;
  deleteUserNotification(userId: string, notificationId: string): Promise<boolean>;
  deleteReadNotifications(userId: string): Promise<number>;
  deleteAllNotifications(userId: string): Promise<number>;
  getNotificationPreferences(userId: string): Promise<NotificationPreferencesDTO>;
  saveNotificationPreferences(
    userId: string,
    prefs: NotificationPreferencesDTO
  ): Promise<NotificationPreferencesDTO>;
  listUserPriceAlerts(userId: string): Promise<PriceAlertDTO[]>;
  subscribePriceAlert(input: {
    userId?: string | null;
    email: string;
    phone?: string | null;
    productId: string;
    targetPriceToman?: number | null;
  }): Promise<{ alert: PriceAlertDTO; alreadySubscribed: boolean }>;
  removePriceAlertByProduct(params: {
    userId?: string | null;
    email?: string;
    productId: string;
  }): Promise<boolean>;
  findPendingPriceAlerts(productId: string): Promise<PriceAlertDTO[]>;
  markPriceAlertsNotified(alertIds: string[]): Promise<void>;
  listWishlistSubscribers(productId: string): Promise<StoredUserRecord[]>;
  listBroadcastRecipients(
    audience: 'all' | 'with_orders' | 'newsletter' | 'selected',
    userIds?: string[]
  ): Promise<{
    users: StoredUserRecord[];
    newsletterContacts: Array<{ contact: string; type: 'email' | 'phone' }>;
  }>;
  saveUserPushSubscription(
    userId: string,
    sub: {
      endpoint: string;
      p256dh?: string | null;
      auth?: string | null;
      userAgent?: string | null;
    }
  ): Promise<PushSubscriptionRecordDTO>;
  removeUserPushSubscription(userId: string, endpoint?: string): Promise<boolean>;
  getUserPushSubscriptions(userId: string): Promise<PushSubscriptionRecordDTO[]>;
  createDeliveryLog(
    log: Omit<NotificationDeliveryLogDTO, 'id' | 'createdAt'>
  ): Promise<NotificationDeliveryLogDTO>;
  listDeliveryLogs(params?: {
    channel?: NotificationChannel;
    limit?: number;
  }): Promise<NotificationDeliveryLogDTO[]>;
  listProductQuestions(productId: string, includeUnapproved?: boolean): Promise<ProductQuestionDTO[]>;
  listAllProductQuestions(params?: {
    productId?: string;
    unansweredOnly?: boolean;
  }): Promise<ProductQuestionDTO[]>;
  createProductQuestion(
    input: Omit<ProductQuestionDTO, 'id' | 'createdAt'>
  ): Promise<ProductQuestionDTO>;
  answerProductQuestion(
    questionId: string,
    patch: { answer?: string | null; isApproved?: boolean }
  ): Promise<ProductQuestionDTO | null>;
  listBlogPosts(params?: {
    category?: string;
    q?: string;
    tag?: string;
    page?: number;
    limit?: number;
    includeUnpublished?: boolean;
  }): Promise<{
    posts: BlogPostDTO[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    categories: string[];
  }>;
  findBlogPostBySlug(slug: string, includeUnpublished?: boolean): Promise<BlogPostDTO | null>;
  subscribeNewsletter(
    contact: string
  ): Promise<{ alreadySubscribed: boolean; unsubscribeToken?: string }>;
  unsubscribeNewsletter(tokenOrContact: string): Promise<boolean>;
  listCustomers(params?: {
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ customers: AdminCustomerDTO[]; total: number }>;
  getCustomerByIdWithOrders(
    userId: string
  ): Promise<{ customer: AdminCustomerDTO; orders: StoredOrderRecord[] } | null>;
  createAuditLog(entry: AuditLogInput): Promise<AdminAuditLogDTO>;
  listAuditLogs(params?: {
    action?: string;
    entityType?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AdminAuditLogDTO[]; total: number }>;
  getDashboardStats(): Promise<AdminStatsDTO>;
  listRoles(): Promise<AuthRoleDTO[]>;
  listWarranties(includeInactive?: boolean): Promise<WarrantyDTO[]>;
  upsertWarranty(warranty: WarrantyDTO): Promise<WarrantyDTO>;
  deleteWarranty(id: string): Promise<boolean>;
  listAttributes(categoryId?: string): Promise<AttributeDefinitionDTO[]>;
  upsertAttribute(attr: AttributeDefinitionDTO): Promise<AttributeDefinitionDTO>;
  deleteAttribute(idOrCode: string): Promise<boolean>;
  listProductAttributes(productId: string): Promise<ProductAttributeValueDTO[]>;
  setProductAttributes(
    productId: string,
    values: Array<{
      attributeCode?: string;
      attributeId?: string;
      valueText?: string | null;
      valueNumber?: number | null;
      valueBoolean?: boolean | null;
    }>
  ): Promise<ProductAttributeValueDTO[]>;
  listProductVariants(productId: string, includeUnpublished?: boolean): Promise<ProductVariantDTO[]>;
  findVariantByIdOrSku(idOrSku: string): Promise<ProductVariantDTO | null>;
  upsertProductVariant(variant: ProductVariantDTO): Promise<ProductVariantDTO>;
  deleteProductVariant(variantId: string): Promise<boolean>;
  listWarehouses(includeInactive?: boolean): Promise<WarehouseDTO[]>;
  upsertWarehouse(warehouse: WarehouseDTO): Promise<WarehouseDTO>;
  listWarehouseStock(filters?: {
    warehouseId?: string;
    variantId?: string;
    productId?: string;
    lowStockOnly?: boolean;
  }): Promise<WarehouseStockDTO[]>;
  recordStockMovement(input: StockMovementInput): Promise<{
    movement: StockMovementDTO;
    stock: WarehouseStockDTO;
    deduplicated: boolean;
  }>;
  listStockMovements(filters?: {
    warehouseId?: string;
    variantId?: string;
    movementType?: string;
    limit?: number;
  }): Promise<StockMovementDTO[]>;
  exportBackupSnapshot(): Promise<BackupSnapshotDTO>;
  restoreBackupSnapshot(
    snapshot: BackupSnapshotDTO
  ): Promise<{ restoredCounts: Record<string, number> }>;
}

function filterAndPaginateBlogPosts(
  posts: BlogPostDTO[],
  params: {
    category?: string;
    q?: string;
    tag?: string;
    page?: number;
    limit?: number;
    includeUnpublished?: boolean;
  }
) {
  const includeUnpublished = Boolean(params.includeUnpublished);
  const category = String(params.category || '').trim();
  const tag = String(params.tag || '').trim().toLowerCase();
  const q = String(params.q || '').trim().toLowerCase();
  const page = Math.max(1, Math.floor(Number(params.page) || 1));
  const limit = Math.min(50, Math.max(1, Math.floor(Number(params.limit) || 9)));

  const visible = posts
    .filter((p) => includeUnpublished || p.isPublished)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const categories = Array.from(new Set(visible.map((p) => p.category).filter(Boolean)));

  const filtered = visible.filter((p) => {
    if (category && p.category !== category) return false;
    if (tag && !p.tags.some((t) => t.toLowerCase() === tag)) return false;
    if (q) {
      const hay = `${p.title} ${p.excerpt} ${p.category} ${p.tags.join(' ')} ${p.authorName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * limit;
  const paged = filtered.slice(offset, offset + limit).map((p) => ({
    ...p,
    tags: [...p.tags],
  }));

  return {
    posts: paged,
    total,
    page: safePage,
    limit,
    totalPages,
    categories,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hexKey] = storedHash.split(':');
  if (!salt || !hexKey) return false;
  const expectedBuf = Buffer.from(hexKey, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function hashOtpCode(code: string, email: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`${email}:${code}`).digest('hex');
}

export function toPublicUser(user: StoredUserRecord): PublicUserDTO {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: normalizeRole(user.role),
    avatarUrl: user.avatarUrl,
    nationalId: user.nationalId,
    birthDate: user.birthDate,
    newsletterOptIn: user.newsletterOptIn,
    emailVerified: user.emailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
    hasPassword: Boolean(user.passwordHash),
    isBlocked: user.isBlocked === true,
    isActive: user.isActive !== false,
    addresses: user.addresses,
    wishlist: user.wishlist,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

function otpKey(email: string, purpose: OtpPurpose): string {
  return `${purpose}::${email}`;
}

function formatPersianTimestamp(raw: unknown): string {
  if (!raw) return 'ثبت‌شده در حساب کاربری';
  const dt = new Date(String(raw));
  if (Number.isNaN(dt.getTime())) return String(raw);
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(dt);
  } catch {
    return dt.toISOString();
  }
}

function parseJsonValue<T>(raw: unknown, fallback: T): T {
  let current: unknown = raw;
  for (let i = 0; i < 2; i += 1) {
    if (typeof current === 'string') {
      const trimmed = current.trim();
      if (!trimmed) return fallback;
      try {
        current = JSON.parse(trimmed);
        continue;
      } catch {
        return fallback;
      }
    }
    break;
  }
  return current !== null && current !== undefined ? (current as T) : fallback;
}

function parseBooleanFlag(raw: unknown, fallback = false): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 't') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'f') return false;
  }
  if (typeof raw === 'number') return raw !== 0;
  return fallback;
}

function mapSupabaseOrderRow(row: Record<string, unknown>): StoredOrderRecord {
  const status = normalizeOrderStatus(row.status);
  const parsedItems = parseJsonValue<unknown>(row.items, []);
  const subtotal = Number(row.subtotal || 0);
  const shippingCost = Number(row.shipping_cost || 0);
  const totalAmount = Number(row.total_amount || 0);
  const discountTotal = Number(row.discount_total || 0);
  const hasSeparateDiscounts =
    (row.product_discount !== null && row.product_discount !== undefined) ||
    (row.coupon_discount !== null && row.coupon_discount !== undefined);
  const couponDiscount = hasSeparateDiscounts
    ? Number(row.coupon_discount || 0)
    : row.coupon_code
    ? Math.max(0, subtotal + shippingCost - totalAmount)
    : 0;
  const productDiscount = hasSeparateDiscounts
    ? Number(row.product_discount || 0)
    : Math.max(0, discountTotal - couponDiscount);
  const paymentStatus = row.payment_status
    ? normalizePaymentStatus(row.payment_status)
    : status === 'paid' || status === 'shipped' || status === 'delivered'
    ? 'paid'
    : 'unpaid';

  return {
    orderCode: String(row.order_code || ''),
    userId: row.user_id ? String(row.user_id) : null,
    shaparakRef: row.shaparak_ref ? String(row.shaparak_ref) : '',
    customerName: String(row.customer_name || ''),
    customerPhone: String(row.customer_phone || ''),
    customerEmail: row.customer_email ? String(row.customer_email) : undefined,
    city: String(row.city || ''),
    shippingAddress: String(row.shipping_address || ''),
    postalCode: String(row.postal_code || ''),
    deliverySlot: row.delivery_slot === 'standard' ? 'standard' : 'express',
    ...((() => {
      const rawCarrier =
        typeof row.shipping_carrier === 'string' && row.shipping_carrier.trim()
          ? row.shipping_carrier.trim()
          : typeof row.shipping_method === 'string' && row.shipping_method.trim()
          ? row.shipping_method.trim()
          : '';
      return rawCarrier === 'tehran_courier' || rawCarrier === 'tipax' || rawCarrier === 'pishtaz'
        ? { shippingCarrier: rawCarrier as ShippingCarrierDTO }
        : {};
    })()),
    ...(row.payment_method === 'online_demo' ||
    row.payment_method === 'snappay_demo' ||
    row.payment_method === 'cod_demo'
      ? { paymentMethod: row.payment_method as PaymentMethodDTO }
      : {}),
    couponCode: row.coupon_code ? String(row.coupon_code) : null,
    subtotal,
    productDiscount,
    couponDiscount,
    shippingCost,
    ...(row.tax_amount != null && Number(row.tax_amount) > 0
      ? { taxAmount: Number(row.tax_amount) }
      : {}),
    totalAmount,
    status,
    paymentStatus,
    ...(row.idempotency_key ? { idempotencyKey: String(row.idempotency_key) } : {}),
    stockRestored: Boolean(row.stock_restored),
    ...(row.expires_at ? { expiresAt: String(row.expires_at) } : {}),
    ...(row.expired_at ? { expiredAt: String(row.expired_at) } : {}),
    deliveryPin: String(row.delivery_pin || ''),
    imeiSample: String(row.imei_sample || ''),
    adminNote: row.admin_note ? String(row.admin_note) : undefined,
    items: Array.isArray(parsedItems) ? (parsedItems as StoredOrderItem[]) : [],
    createdAt: formatPersianTimestamp(row.created_at),
  };
}

function mapSupabaseUserRow(row: Record<string, unknown>): StoredUserRecord {
  const parsedAddresses = parseJsonValue<unknown>(row.addresses, []);
  const parsedWishlist = parseJsonValue<unknown>(row.wishlist, []);
  const parsedSessions = parseJsonValue<unknown>(row.active_session_ids, []);
  const rawUsername = typeof row.username === 'string' ? normalizeUsernameServer(row.username) : '';

  return {
    id: String(row.id),
    username: rawUsername || undefined,
    email: String(row.email),
    fullName: String(row.full_name || ''),
    phone: String(row.phone || ''),
    role: normalizeRole(row.role),
    avatarUrl: typeof row.avatar_url === 'string' && row.avatar_url.trim() ? row.avatar_url.trim() : undefined,
    nationalId: row.national_id ? String(row.national_id) : undefined,
    birthDate: row.birth_date ? String(row.birth_date) : undefined,
    newsletterOptIn: row.newsletter_opt_in !== false,
    emailVerified: row.email_verified !== false,
    twoFactorEnabled: row.two_factor_enabled === true,
    passwordHash: row.password_hash ? String(row.password_hash) : undefined,
    isBlocked: row.is_blocked === true,
    isActive: row.is_active !== false,
    addresses: Array.isArray(parsedAddresses) ? (parsedAddresses as StoredAddress[]) : [],
    wishlist: Array.isArray(parsedWishlist)
      ? Array.from(new Set(parsedWishlist.map((item) => String(item).trim()).filter(Boolean)))
      : [],
    activeSessionIds: Array.isArray(parsedSessions) ? (parsedSessions as string[]) : [],
    createdAt: String(row.created_at || new Date().toISOString()),
    lastLoginAt: String(row.last_login_at || new Date().toISOString()),
  };
}

function mapSupabaseOtpRow(row: Record<string, unknown>): OtpChallengeRecord {
  const parsedPending = parseJsonValue<unknown>(row.pending_signup, undefined);
  return {
    challengeKey: String(row.challenge_key),
    id: String(row.id),
    email: String(row.email),
    purpose: String(row.purpose) as OtpPurpose,
    codeHash: String(row.code_hash),
    expiresAt: new Date(String(row.expires_at)).getTime(),
    resendAvailableAt: new Date(String(row.resend_available_at)).getTime(),
    attempts: Number(row.attempts || 0),
    pendingUserId: row.pending_user_id ? String(row.pending_user_id) : undefined,
    pendingSignup:
      parsedPending && typeof parsedPending === 'object'
        ? (parsedPending as OtpChallengeRecord['pendingSignup'])
        : undefined,
  };
}

function extractGoogleSiteVerificationToken(raw: unknown): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  if (match && match[1]) return match[1].trim();
  return trimmed.slice(0, 180);
}

export function normalizeSeoSettings(raw: unknown): SeoSettingsDTO {
  const input =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<SeoSettingsDTO>)
      : {};
  const defaults = DEFAULT_DEV_SEO_SETTINGS;

  const redirects = Array.isArray(input.redirects)
    ? input.redirects
        .map((r) => {
          const fromRaw = String(r?.fromPath || '').trim();
          const toRaw = String(r?.toPath || '').trim();
          if (!fromRaw || !toRaw) return null;
          const fromPath = (fromRaw.startsWith('/') ? fromRaw : `/${fromRaw}`).replace(/\/+$/, '') || '/';
          if (toRaw.startsWith('//')) return null;
          const isHttp = /^https?:\/\//i.test(toRaw);
          if (!isHttp && /^[a-z][a-z0-9+.-]*:/i.test(toRaw)) return null;
          const toPath = isHttp || toRaw.startsWith('/') ? toRaw : `/${toRaw}`;
          return {
            id: String(r?.id || crypto.randomUUID()),
            fromPath,
            toPath,
            statusCode: r?.statusCode === 302 ? (302 as const) : (301 as const),
            isActive: r?.isActive !== false,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : defaults.redirects.map((r) => ({ ...r }));

  const robotsDisallowPaths = Array.isArray(input.robotsDisallowPaths)
    ? Array.from(
        new Set(
          input.robotsDisallowPaths
            .map((p) => String(p || '').trim())
            .filter(Boolean)
            .map((p) => (p.startsWith('/') ? p : `/${p}`))
        )
      )
    : [...defaults.robotsDisallowPaths];

  const orgIn =
    input.organization && typeof input.organization === 'object'
      ? input.organization
      : defaults.organization;

  const gaRaw = String(input.googleAnalyticsId ?? defaults.googleAnalyticsId ?? '').trim();
  const googleAnalyticsId = /^[A-Z0-9-]+$/i.test(gaRaw) ? gaRaw.toUpperCase() : '';

  const rawOgImage = String(input.defaultOgImage || '').trim();
  const normalizedOgImage =
    !rawOgImage ||
    rawOgImage === '/icons/icon-512.png' ||
    rawOgImage === 'https://amir-mobile-store.codenameamir.ir/icons/icon-512.png' ||
    rawOgImage === '/assets/aistudio/logo_9d83163d.png' ||
    rawOgImage === 'https://amir-mobile-store.codenameamir.ir/assets/aistudio/logo_9d83163d.png'
      ? defaults.defaultOgImage
      : rawOgImage;

  return {
    siteTitle: String(input.siteTitle || '').trim() || defaults.siteTitle,
    siteDescription: String(input.siteDescription || '').trim() || defaults.siteDescription,
    defaultOgImage: normalizedOgImage,
    googleSearchConsoleVerification: extractGoogleSiteVerificationToken(
      input.googleSearchConsoleVerification ?? defaults.googleSearchConsoleVerification
    ),
    googleAnalyticsId,
    robotsDisallowPaths,
    organization: {
      name: String(orgIn.name || '').trim() || defaults.organization.name,
      alternateName:
        orgIn.alternateName !== undefined
          ? String(orgIn.alternateName || '').trim() || undefined
          : defaults.organization.alternateName,
      url: String(orgIn.url || '').trim() || defaults.organization.url,
      phone: String(orgIn.phone || '').trim() || defaults.organization.phone,
      email:
        orgIn.email !== undefined
          ? String(orgIn.email || '').trim() || undefined
          : defaults.organization.email,
      addressFa:
        orgIn.addressFa !== undefined
          ? String(orgIn.addressFa || '').trim() || undefined
          : defaults.organization.addressFa,
      logoUrl: String(orgIn.logoUrl || '').trim() || defaults.organization.logoUrl,
      sameAs: Array.isArray(orgIn.sameAs)
        ? orgIn.sameAs.map((u) => String(u || '').trim()).filter(Boolean)
        : defaults.organization.sameAs || [],
    },
    redirects,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : undefined,
  };
}

function mapSupabaseProductRow(row: Record<string, unknown>): ProductDTO {
  const parsedSpecs = parseJsonValue<unknown>(row.specs, {});
  const rawSpecs = (
    parsedSpecs && typeof parsedSpecs === 'object' && !Array.isArray(parsedSpecs) ? parsedSpecs : {}
  ) as Partial<ProductSpecsDTO> & {
    __images?: unknown;
    __customSpecs?: unknown;
    __priceUpdatedAt?: unknown;
    __editorialReview?: unknown;
    __seoTitle?: unknown;
    __seoDescription?: unknown;
    __imageAlt?: unknown;
    __noindex?: unknown;
  };
  const parsedColors = parseJsonValue<unknown>(row.colors, []);
  const rawColors = Array.isArray(parsedColors) ? (parsedColors as ProductColorDTO[]) : [];
  const parsedStorage = parseJsonValue<unknown>(row.storage_options, []);
  const rawStorage = Array.isArray(parsedStorage) ? (parsedStorage as StorageVariantDTO[]) : [];

  const mainImage = typeof row.image_url === 'string' && row.image_url.trim() ? row.image_url.trim() : '';
  const colImages = parseJsonValue<unknown>(row.images, []);
  const dedicatedImages = Array.isArray(colImages)
    ? colImages.map((item) => String(item || '').trim()).filter(Boolean)
    : [];
  const embeddedImages = Array.isArray(rawSpecs.__images)
    ? rawSpecs.__images.map((item) => String(item || '').trim()).filter(Boolean)
    : [];
  const imagesList = Array.from(
    new Set([mainImage, ...(dedicatedImages.length > 0 ? dedicatedImages : embeddedImages)].filter(Boolean))
  );

  const colCustomSpecs = parseJsonValue<unknown>(row.custom_specs, []);
  const rawCustomSpecsSource =
    Array.isArray(colCustomSpecs) && colCustomSpecs.length > 0
      ? colCustomSpecs
      : Array.isArray(rawSpecs.__customSpecs)
      ? rawSpecs.__customSpecs
      : [];
  const customSpecs = (rawCustomSpecsSource as Array<{ label?: unknown; value?: unknown }>)
    .map((s) => ({ label: String(s?.label || '').trim(), value: String(s?.value || '').trim() }))
    .filter((s) => s.label && s.value);

  const priceUpdatedAt =
    row.price_updated_at
      ? String(row.price_updated_at)
      : typeof rawSpecs.__priceUpdatedAt === 'string' && rawSpecs.__priceUpdatedAt.trim()
      ? rawSpecs.__priceUpdatedAt.trim()
      : row.updated_at
      ? String(row.updated_at)
      : row.created_at
      ? String(row.created_at)
      : undefined;

  const stockCount = Math.max(0, Number(row.stock_count ?? 0) || 0);
  const inStock = parseBooleanFlag(row.in_stock, stockCount > 0);
  const ratingNum = Number(row.rating);

  return {
    id: String(row.id || row.slug),
    slug: String(row.slug || row.id),
    nameFa: String(row.name_fa || ''),
    nameEn: String(row.name_en || ''),
    modelName: row.model_name ? String(row.model_name) : undefined,
    descriptionFa: row.description_fa ? normalizeLegacyStoreCopy(String(row.description_fa)) : undefined,
    editorialReview:
      typeof row.editorial_review === 'string' && row.editorial_review.trim()
        ? row.editorial_review.trim()
        : typeof rawSpecs.__editorialReview === 'string' && rawSpecs.__editorialReview.trim()
        ? rawSpecs.__editorialReview.trim()
        : undefined,
    brand: String(row.brand || 'Apple').trim(),
    category: String(row.category || 'phones').trim().toLowerCase() as ProductCategory,
    price: Number(row.price || 0),
    originalPrice:
      row.original_price !== null && row.original_price !== undefined
        ? Number(row.original_price)
        : undefined,
    discountPercent:
      row.discount_percent !== null && row.discount_percent !== undefined
        ? Number(row.discount_percent)
        : undefined,
    inStock,
    stockCount,
    expressDelivery: row.express_delivery !== false && String(row.express_delivery) !== 'false',
    warranty: normalizeLegacyStoreCopy(
      String(row.warranty || '۱۸ ماهه مدیا پردازش + کد رجیستری همتا')
    ),
    warrantyId: row.warranty_id ? String(row.warranty_id) : undefined,
    badgeText:
      typeof row.badge_text === 'string' && row.badge_text.trim() ? row.badge_text : undefined,
    rating: Number.isFinite(ratingNum) ? ratingNum : 4.8,
    reviewCount: Number(row.review_count ?? 0),
    recommendPercent: Number(row.recommend_percent ?? 95),
    image: mainImage,
    images: imagesList.length > 0 ? imagesList : undefined,
    colorLabel: String(row.color_label || rawColors[0]?.name || 'مشکی'),
    colors:
      rawColors.length > 0 ? rawColors : [{ id: 'midnight', name: 'مشکی', hex: '#1e293b' }],
    storageOptions:
      rawStorage.length > 0
        ? rawStorage
        : [{ label: '۲۵۶ گیگابایت', subtitle: 'استاندارد', priceDelta: 0 }],
    specs: {
      display: rawSpecs.display || 'OLED 120Hz',
      displayDetails: rawSpecs.displayDetails || 'کیفیت پرچمدار',
      chipset: rawSpecs.chipset || 'پردازنده پرچمدار',
      chipsetDetails: rawSpecs.chipsetDetails || 'نسل جدید',
      camera: rawSpecs.camera || 'دوربین سه‌گانه حرفه‌ای',
      cameraDetails: rawSpecs.cameraDetails || 'لرزشگیر اپتیکال',
      battery: rawSpecs.battery || '۵۰۰۰ میلی‌آمپر',
      batteryDetails: rawSpecs.batteryDetails || 'شارژ سریع',
      storageDefault: rawSpecs.storageDefault || '۲۵۶ گیگابایت',
      ram: rawSpecs.ram || '۸ گیگ',
      os: rawSpecs.os || 'نسخه رسمی گلوبال',
    },
    customSpecs: customSpecs.length > 0 ? customSpecs : undefined,
    priceUpdatedAt,
    isPublished: row.is_published !== false,
    isFeaturedDeal: parseBooleanFlag(row.is_featured_deal, false),
    isPopular: parseBooleanFlag(row.is_popular, false),
    seoTitle:
      typeof row.seo_title === 'string' && row.seo_title.trim()
        ? row.seo_title.trim()
        : typeof rawSpecs.__seoTitle === 'string' && rawSpecs.__seoTitle.trim()
        ? rawSpecs.__seoTitle.trim()
        : undefined,
    seoDescription:
      typeof row.seo_description === 'string' && row.seo_description.trim()
        ? row.seo_description.trim()
        : typeof rawSpecs.__seoDescription === 'string' && rawSpecs.__seoDescription.trim()
        ? rawSpecs.__seoDescription.trim()
        : undefined,
    imageAlt:
      typeof row.image_alt === 'string' && row.image_alt.trim()
        ? row.image_alt.trim()
        : typeof rawSpecs.__imageAlt === 'string' && rawSpecs.__imageAlt.trim()
        ? rawSpecs.__imageAlt.trim()
        : undefined,
    noindex: parseBooleanFlag(row.noindex ?? rawSpecs.__noindex, false),
    salesRank: Number(row.sales_rank ?? 100),
    releaseOrder: Number(row.release_order ?? 100),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function toSupabaseProductRow(p: ProductDTO, includeExtendedColumns = false): Record<string, unknown> {
  const cleanImages = Array.isArray(p.images)
    ? Array.from(new Set([p.image, ...p.images].map((u) => String(u || '').trim()).filter(Boolean)))
    : [];
  const cleanCustomSpecs: CustomSpecItemDTO[] = Array.isArray(p.customSpecs)
    ? p.customSpecs
        .map((s) => ({ label: String(s?.label || '').trim(), value: String(s?.value || '').trim() }))
        .filter((s) => s.label && s.value)
    : [];

  const specsPayload: Record<string, unknown> = { ...p.specs };
  if (cleanImages.length > 0) specsPayload.__images = cleanImages;
  if (cleanCustomSpecs.length > 0) specsPayload.__customSpecs = cleanCustomSpecs;
  if (p.priceUpdatedAt) specsPayload.__priceUpdatedAt = p.priceUpdatedAt;
  if (p.editorialReview && p.editorialReview.trim()) {
    specsPayload.__editorialReview = p.editorialReview.trim();
  }
  if (p.seoTitle && p.seoTitle.trim()) {
    specsPayload.__seoTitle = p.seoTitle.trim();
  }
  if (p.seoDescription && p.seoDescription.trim()) {
    specsPayload.__seoDescription = p.seoDescription.trim();
  }
  if (p.imageAlt && p.imageAlt.trim()) {
    specsPayload.__imageAlt = p.imageAlt.trim();
  }
  if (typeof p.noindex === 'boolean') {
    specsPayload.__noindex = p.noindex;
  }

  const baseRow: Record<string, unknown> = {
    id: p.id,
    slug: p.slug,
    name_fa: p.nameFa,
    name_en: p.nameEn,
    brand: p.brand,
    category: p.category,
    price: Math.round(p.price),
    original_price: p.originalPrice ? Math.round(p.originalPrice) : null,
    discount_percent: p.discountPercent ?? 0,
    in_stock: p.inStock,
    stock_count: Math.max(0, Math.floor(p.stockCount)),
    express_delivery: p.expressDelivery,
    warranty: p.warranty,
    badge_text: p.badgeText ?? null,
    rating: p.rating,
    review_count: p.reviewCount,
    recommend_percent: p.recommendPercent,
    image_url: p.image || cleanImages[0] || null,
    color_label: p.colorLabel,
    colors: p.colors,
    storage_options: p.storageOptions,
    specs: specsPayload,
    is_featured_deal: Boolean(p.isFeaturedDeal),
    is_popular: Boolean(p.isPopular),
    sales_rank: p.salesRank,
    release_order: p.releaseOrder,
    updated_at: new Date().toISOString(),
  };

  if (includeExtendedColumns) {
    baseRow.images = cleanImages;
    baseRow.custom_specs = cleanCustomSpecs;
    baseRow.price_updated_at = p.priceUpdatedAt || new Date().toISOString();
    baseRow.editorial_review = p.editorialReview ? p.editorialReview.trim() : null;
    if (p.modelName !== undefined) {
      baseRow.model_name = p.modelName && p.modelName.trim() ? p.modelName.trim() : null;
    }
    if (p.descriptionFa !== undefined) {
      baseRow.description_fa =
        p.descriptionFa && p.descriptionFa.trim() ? p.descriptionFa.trim() : null;
    }
  }

  return baseRow;
}

function mapSupabaseAuditRow(row: Record<string, unknown>): AdminAuditLogDTO {
  const detailsRaw = row.details ?? row.metadata ?? row.payload ?? {};
  const detailsObj =
    detailsRaw && typeof detailsRaw === 'object' && !Array.isArray(detailsRaw)
      ? (detailsRaw as Record<string, unknown>)
      : {};

  return {
    id: String(row.id || crypto.randomUUID()),
    adminUserId: String(
      row.admin_user_id ?? row.actor_id ?? row.actor_user_id ?? row.user_id ?? row.admin_id ?? ''
    ),
    adminEmail: String(
      row.admin_email ?? row.actor_email ?? row.email ?? detailsObj.adminEmail ?? ''
    ),
    action: String(row.action || ''),
    entityType: String(
      row.entity_type ?? row.resource_type ?? row.target_type ?? detailsObj.entityType ?? ''
    ),
    entityId: String(
      row.entity_id ?? row.resource_id ?? row.target_id ?? detailsObj.entityId ?? ''
    ),
    details: sanitizeAuditDetails(detailsObj),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function buildCustomerStatsMap(
  orders: StoredOrderRecord[]
): Map<string, { count: number; totalSpent: number }> {
  const stats = new Map<string, { count: number; totalSpent: number }>();
  for (const ord of orders) {
    if (!ord.userId) continue;
    const prev = stats.get(ord.userId) || { count: 0, totalSpent: 0 };
    prev.count += 1;
    if (ord.status !== 'cancelled' && ord.status !== 'expired') {
      prev.totalSpent += ord.totalAmount;
    }
    stats.set(ord.userId, prev);
  }
  return stats;
}

function toAdminCustomer(
  user: StoredUserRecord,
  stats?: { count: number; totalSpent: number }
): AdminCustomerDTO {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: normalizeRole(user.role),
    emailVerified: user.emailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
    newsletterOptIn: user.newsletterOptIn,
    addressesCount: user.addresses.length,
    wishlistCount: user.wishlist.length,
    ordersCount: stats?.count ?? 0,
    totalSpent: stats?.totalSpent ?? 0,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

function isSchemaColumnMismatch(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.code === '23502' ||
    /column/i.test(err.message || '')
  );
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /does not exist|Could not find the table|relation/i.test(err.message || '')
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(val: string | null | undefined): boolean {
  return Boolean(val && UUID_RE.test(val.trim()));
}

function normalizeStoredCartItems(items: StoredCartItemRecord[]): StoredCartItemRecord[] {
  const map = new Map<string, StoredCartItemRecord>();
  for (const raw of items) {
    const productId = String(raw.productId || '').trim();
    if (!productId) continue;
    const colorName = String(raw.colorName || '').trim() || 'مشکی';
    const colorHex = String(raw.colorHex || '#1e293b').trim() || '#1e293b';
    const storageLabel = String(raw.storageLabel || '').trim() || '۲۵۶ گیگابایت';
    const warranty = String(raw.warranty || '').trim() || '۱۸ ماهه مدیا پردازش';
    const key =
      String(raw.key || '').trim() ||
      `${productId}__${raw.variantId || colorName}__${storageLabel}__${warranty}`;
    const qty = Math.min(20, Math.max(1, Math.floor(Number(raw.qty) || 1)));
    const existing = map.get(key);
    if (existing) {
      map.set(key, { ...existing, qty: Math.min(20, existing.qty + qty) });
    } else {
      map.set(key, {
        ...(raw.id ? { id: raw.id } : {}),
        ...(raw.userId ? { userId: raw.userId } : {}),
        key,
        productId,
        variantId: raw.variantId ? String(raw.variantId).trim() : null,
        sku: raw.sku ? String(raw.sku).trim() : null,
        colorName,
        colorHex,
        storageLabel,
        warranty,
        qty,
        ...(raw.createdAt ? { createdAt: raw.createdAt } : {}),
        ...(raw.updatedAt ? { updatedAt: raw.updatedAt } : {}),
      });
    }
  }
  return [...map.values()].slice(0, 50);
}

function mergeStoredCartItems(
  serverItems: StoredCartItemRecord[],
  guestItems: StoredCartItemRecord[]
): StoredCartItemRecord[] {
  const merged = new Map<string, StoredCartItemRecord>();
  for (const item of normalizeStoredCartItems(serverItems)) {
    merged.set(item.key, { ...item });
  }
  for (const item of normalizeStoredCartItems(guestItems)) {
    const existing = merged.get(item.key);
    if (existing) {
      merged.set(item.key, {
        ...existing,
        qty: Math.min(20, existing.qty + item.qty),
      });
    } else {
      merged.set(item.key, { ...item });
    }
  }
  return [...merged.values()].slice(0, 50);
}

function mapSupabaseReviewRow(row: Record<string, unknown>, fallbackProductId?: string): ProductReviewDTO {
  return {
    id: String(row.id),
    productId: String(row.product_id || fallbackProductId || ''),
    userId: row.user_id ? String(row.user_id) : null,
    author: String(row.author || ''),
    authorUsername: row.author_username ? normalizeUsernameServer(row.author_username) : undefined,
    dateLabel: formatPersianTimestamp(row.created_at),
    rating: Number(row.rating || 5),
    comment: String(row.comment || ''),
    verified: Boolean(row.verified),
    isApproved: row.is_approved !== false,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function createSupabaseAuthStorage(supabase: SupabaseClient): AuthStorageAdapter {
  const avatarSettingKey = (userId: string) => `user_avatar:${userId}`;
  const usernameSettingKey = (userId: string) => `user_username:${userId}`;
  const usernameLookupKey = (username: string) =>
    `user_username_lookup:${normalizeUsernameServer(username)}`;
  const cartSettingKey = (userId: string) => `user_cart:${userId}`;

  const hydrateUserExtrasFallback = async (
    rawRow: Record<string, unknown>,
    mapped: StoredUserRecord
  ): Promise<StoredUserRecord> => {
    let next = mapped;
    if (!next.avatarUrl && !('avatar_url' in rawRow)) {
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', avatarSettingKey(next.id))
          .maybeSingle();
        const val = data?.value as { avatarUrl?: unknown } | string | null | undefined;
        const storedUrl =
          typeof val === 'string'
            ? val.trim()
            : val && typeof val === 'object' && typeof val.avatarUrl === 'string'
            ? val.avatarUrl.trim()
            : '';
        if (storedUrl) {
          next = { ...next, avatarUrl: storedUrl };
        }
      } catch {
        // Ignore if store_settings is unavailable in mock tests
      }
    }

    if (!next.username) {
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', usernameSettingKey(next.id))
          .maybeSingle();
        const val = data?.value as { username?: unknown } | string | null | undefined;
        const storedUsername =
          typeof val === 'string'
            ? normalizeUsernameServer(val)
            : val && typeof val === 'object' && typeof val.username === 'string'
            ? normalizeUsernameServer(val.username)
            : '';
        if (storedUsername) {
          next = { ...next, username: storedUsername };
        }
      } catch {
        // Ignore if store_settings is unavailable in mock tests
      }
    }
    return next;
  };

  const persistAvatarFallback = async (userId: string, avatarUrl?: string): Promise<void> => {
    try {
      if (avatarUrl) {
        await supabase.from('store_settings').upsert({
          key: avatarSettingKey(userId),
          value: { avatarUrl },
          updated_at: new Date().toISOString(),
        });
      } else {
        await supabase.from('store_settings').delete().eq('key', avatarSettingKey(userId));
      }
    } catch {
      // Ignore if store_settings is unavailable
    }
  };

  const persistUsernameFallback = async (
    userId: string,
    nextUsername?: string,
    previousUsername?: string
  ): Promise<void> => {
    try {
      const cleanPrev = previousUsername ? normalizeUsernameServer(previousUsername) : '';
      const cleanNext = nextUsername ? normalizeUsernameServer(nextUsername) : '';
      if (cleanPrev && cleanPrev !== cleanNext) {
        await supabase.from('store_settings').delete().eq('key', usernameLookupKey(cleanPrev));
      }
      if (cleanNext) {
        const updatedAt = new Date().toISOString();
        await supabase.from('store_settings').upsert({
          key: usernameSettingKey(userId),
          value: { username: cleanNext },
          updated_at: updatedAt,
        });
        await supabase.from('store_settings').upsert({
          key: usernameLookupKey(cleanNext),
          value: { userId },
          updated_at: updatedAt,
        });
      } else {
        await supabase.from('store_settings').delete().eq('key', usernameSettingKey(userId));
      }
    } catch {
      // Ignore if store_settings is unavailable
    }
  };

  const orderMetaSettingKey = (orderCode: string) =>
    `order_shipping_payment_${orderCode.trim().toUpperCase().replace(/^#/, '')}`;

  const syncOrderDeliveryAndPaymentColumns = async (
    orderRow: Record<string, unknown>,
    order: StoredOrderRecord
  ): Promise<Record<string, unknown>> => {
    const actualCode = String(orderRow.order_code || order.orderCode || '')
      .trim()
      .toUpperCase()
      .replace(/^#/, '');
    if (!actualCode || typeof (supabase as { from?: unknown }).from !== 'function') {
      return orderRow;
    }

    const desiredPaymentMethod: PaymentMethodDTO = order.paymentMethod ?? 'online_demo';
    const desiredShippingCarrier: ShippingCarrierDTO =
      order.shippingCarrier ?? (order.deliverySlot === 'standard' ? 'pishtaz' : 'tehran_courier');
    const desiredShippingMethod = desiredShippingCarrier || order.deliverySlot;
    const desiredTaxAmount = Math.max(0, Math.round(order.taxAmount || 0));

    const alreadySynced =
      orderRow.payment_method === desiredPaymentMethod &&
      orderRow.shipping_carrier === desiredShippingCarrier &&
      (orderRow.shipping_method === desiredShippingMethod || desiredShippingMethod === undefined) &&
      Number(orderRow.tax_amount || 0) === desiredTaxAmount;
    if (alreadySynced) {
      return orderRow;
    }

    const candidates: Array<Record<string, unknown>> = [
      {
        payment_method: desiredPaymentMethod,
        shipping_carrier: desiredShippingCarrier,
        shipping_method: desiredShippingMethod,
        tax_amount: desiredTaxAmount,
      },
      {
        payment_method: desiredPaymentMethod,
        shipping_carrier: desiredShippingCarrier,
      },
      {
        payment_method: desiredPaymentMethod,
        shipping_method: desiredShippingMethod,
      },
      {
        payment_method: desiredPaymentMethod,
      },
      {
        shipping_carrier: desiredShippingCarrier,
      },
    ];

    let updatedRow = orderRow;
    let persistedPayment = orderRow.payment_method === desiredPaymentMethod;
    let persistedCarrier = orderRow.shipping_carrier === desiredShippingCarrier;

    for (const candidate of candidates) {
      try {
        const res = await supabase
          .from('orders')
          .update(candidate)
          .eq('order_code', actualCode)
          .select('*')
          .maybeSingle();
        if (!res.error && res.data) {
          updatedRow = res.data as Record<string, unknown>;
          persistedPayment = updatedRow.payment_method === desiredPaymentMethod;
          persistedCarrier =
            updatedRow.shipping_carrier === desiredShippingCarrier ||
            updatedRow.shipping_method === desiredShippingCarrier;
          if (persistedPayment && persistedCarrier) {
            return updatedRow;
          }
        } else if (res.error && !isSchemaColumnMismatch(res.error)) {
          break;
        }
      } catch {
        break;
      }
    }

    if (!persistedPayment || !persistedCarrier) {
      console.warn(
        '[Supabase Schema Warning] public.orders is missing payment_method/shipping_carrier columns; run 20261209_order_shipping_payment_columns.sql.',
        { orderCode: actualCode }
      );
      try {
        await supabase.from('store_settings').upsert({
          key: orderMetaSettingKey(actualCode),
          value: {
            paymentMethod: desiredPaymentMethod,
            shippingCarrier: desiredShippingCarrier,
            deliverySlot: order.deliverySlot,
          },
          updated_at: new Date().toISOString(),
        });
      } catch {
        // Ignore fallback failure if store_settings is unavailable
      }
    }

    return updatedRow;
  };

  const enrichOrdersWithDeliveryPaymentFallback = async (
    items: StoredOrderRecord[]
  ): Promise<StoredOrderRecord[]> => {
    const missing = items.filter((o) => !o.paymentMethod || !o.shippingCarrier);
    if (missing.length === 0 || typeof (supabase as { from?: unknown }).from !== 'function') {
      return items;
    }
    try {
      const keys = missing.map((o) => orderMetaSettingKey(o.orderCode));
      const { data, error } = await supabase
        .from('store_settings')
        .select('key, value')
        .in('key', keys);
      if (error || !Array.isArray(data) || data.length === 0) {
        return items;
      }
      const metaMap = new Map<string, { paymentMethod?: PaymentMethodDTO; shippingCarrier?: ShippingCarrierDTO }>();
      for (const row of data as Array<{ key?: unknown; value?: unknown }>) {
        if (typeof row.key === 'string' && row.value && typeof row.value === 'object') {
          metaMap.set(
            row.key,
            row.value as { paymentMethod?: PaymentMethodDTO; shippingCarrier?: ShippingCarrierDTO }
          );
        }
      }
      return items.map((ord) => {
        if (ord.paymentMethod && ord.shippingCarrier) return ord;
        const meta = metaMap.get(orderMetaSettingKey(ord.orderCode));
        if (!meta) return ord;
        return {
          ...ord,
          ...(!ord.paymentMethod && meta.paymentMethod ? { paymentMethod: meta.paymentMethod } : {}),
          ...(!ord.shippingCarrier && meta.shippingCarrier
            ? { shippingCarrier: meta.shippingCarrier }
            : {}),
        };
      });
    } catch {
      return items;
    }
  };

  return {
    mode: 'supabase',

    async checkHealth() {
      const { error } = await supabase
        .from('app_users')
        .select('id', { count: 'exact', head: true });
      if (error) {
        return { ok: false, mode: 'supabase', detail: error.message };
      }
      return { ok: true, mode: 'supabase' };
    },

    async findUserByEmail(email: string) {
      const { data, error } = await supabase
        .from('app_users')
        .select('*')
        .eq('email', email)
        .maybeSingle();
      if (error) throw new Error(`Supabase user lookup failed: ${error.message}`);
      if (!data) return null;
      const row = data as Record<string, unknown>;
      return hydrateUserExtrasFallback(row, mapSupabaseUserRow(row));
    },

    async findUserByUsername(username: string) {
      const normalized = normalizeUsernameServer(username);
      if (!normalized) return null;
      try {
        const selector = supabase.from('app_users').select('*') as unknown as {
          ilike?: (col: string, val: string) => { maybeSingle: () => Promise<{ data: unknown; error: { code?: string; message?: string } | null }> };
          eq: (col: string, val: string) => { maybeSingle: () => Promise<{ data: unknown; error: { code?: string; message?: string } | null }> };
        };
        const { data, error } =
          typeof selector.ilike === 'function'
            ? await selector.ilike('username', normalized).maybeSingle()
            : await selector.eq('username', normalized).maybeSingle();
        if (!error && data) {
          const row = data as Record<string, unknown>;
          return hydrateUserExtrasFallback(row, mapSupabaseUserRow(row));
        }
        if (error && !isSchemaColumnMismatch(error)) {
          throw new Error(`Supabase username lookup failed: ${error.message}`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Supabase username lookup failed:')) {
          throw err;
        }
      }

      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', usernameLookupKey(normalized))
          .maybeSingle();
        const val = data?.value as { userId?: unknown } | string | null | undefined;
        const userId =
          typeof val === 'string'
            ? val.trim()
            : val && typeof val === 'object' && typeof val.userId === 'string'
            ? val.userId.trim()
            : '';
        if (userId) {
          const found = await this.findUserById(userId);
          if (found && (!found.username || normalizeUsernameServer(found.username) === normalized)) {
            return { ...found, username: normalized };
          }
        }
      } catch {
        // Ignore if store_settings is unavailable
      }
      return null;
    },

    async findUserById(userId: string) {
      const { data, error } = await supabase
        .from('app_users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw new Error(`Supabase user lookup failed: ${error.message}`);
      if (!data) return null;
      const row = data as Record<string, unknown>;
      return hydrateUserExtrasFallback(row, mapSupabaseUserRow(row));
    },

    async findUserByPhone(phone: string) {
      const cleanPhone = normalizePhone(phone);
      if (!/^09\d{9}$/.test(cleanPhone)) return null;
      const { data, error } = await supabase
        .from('app_users')
        .select('*')
        .eq('phone', cleanPhone)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(`Supabase phone user lookup failed: ${error.message}`);
      if (!data) return null;
      const row = data as Record<string, unknown>;
      return hydrateUserExtrasFallback(row, mapSupabaseUserRow(row));
    },

    async createUser(params) {
      const nowIso = new Date().toISOString();
      const cleanUsername = params.username ? normalizeUsernameServer(params.username) : undefined;
      const baseRow: Record<string, unknown> = {
        id: crypto.randomUUID(),
        email: params.email,
        full_name: params.fullName.trim(),
        phone: params.phone.trim(),
        role: params.role ? normalizeRole(params.role) : 'customer',
        newsletter_opt_in: true,
        email_verified: true,
        two_factor_enabled: false,
        password_hash: params.passwordHash ?? null,
        addresses: [],
        wishlist: [],
        active_session_ids: [],
        created_at: nowIso,
        last_login_at: nowIso,
      };
      const withUsernameRow = cleanUsername ? { ...baseRow, username: cleanUsername } : baseRow;
      let usedUsernameFallback = false;
      let { data, error } = await supabase
        .from('app_users')
        .insert(withUsernameRow)
        .select('*')
        .single();

      if (error && cleanUsername && isSchemaColumnMismatch(error)) {
        usedUsernameFallback = true;
        const fb = await supabase.from('app_users').insert(baseRow).select('*').single();
        data = fb.data;
        error = fb.error;
      }

      if (error || !data) {
        throw new Error(`Supabase create user failed: ${error?.message || 'no row returned'}`);
      }
      const mapped = mapSupabaseUserRow(data as Record<string, unknown>);
      if (usedUsernameFallback && cleanUsername) {
        await persistUsernameFallback(mapped.id, cleanUsername);
        return { ...mapped, username: cleanUsername };
      }
      return mapped;
    },

    async updateUser(userId, updater) {
      const current = await this.findUserById(userId);
      if (!current) return null;
      const next = updater(current);
      const nextUsername = next.username ? normalizeUsernameServer(next.username) : undefined;

      const basePayload: Record<string, unknown> = {
        email: next.email,
        full_name: next.fullName,
        phone: next.phone,
        role: normalizeRole(next.role),
        national_id: next.nationalId ?? null,
        birth_date: next.birthDate ?? null,
        newsletter_opt_in: next.newsletterOptIn,
        email_verified: next.emailVerified,
        two_factor_enabled: next.twoFactorEnabled,
        password_hash: next.passwordHash ?? null,
        addresses: next.addresses,
        wishlist: next.wishlist,
        active_session_ids: next.activeSessionIds,
        last_login_at: next.lastLoginAt,
      };

      const withAvatar = { ...basePayload, avatar_url: next.avatarUrl ?? null };
      const withAllExtras = {
        ...withAvatar,
        username: nextUsername ?? null,
        is_blocked: next.isBlocked === true,
        is_active: next.isActive !== false,
      };
      let usedAvatarFallback = false;
      let usedUsernameFallback = false;

      let { data, error } = await supabase
        .from('app_users')
        .update(withAllExtras)
        .eq('id', userId)
        .select('*')
        .single();

      if (error && isSchemaColumnMismatch(error)) {
        usedUsernameFallback = true;
        const avatarTry = await supabase
          .from('app_users')
          .update(withAvatar)
          .eq('id', userId)
          .select('*')
          .single();
        data = avatarTry.data;
        error = avatarTry.error;

        if (error && isSchemaColumnMismatch(error)) {
          usedAvatarFallback = true;
          const baseTry = await supabase
            .from('app_users')
            .update(basePayload)
            .eq('id', userId)
            .select('*')
            .single();
          data = baseTry.data;
          error = baseTry.error;
        }
      }

      if (error || !data) {
        throw new Error(`Supabase update user failed: ${error?.message || 'no row returned'}`);
      }

      let mapped = mapSupabaseUserRow(data as Record<string, unknown>);
      if (usedAvatarFallback) {
        await persistAvatarFallback(userId, next.avatarUrl);
        mapped = { ...mapped, avatarUrl: next.avatarUrl };
      }
      if (usedUsernameFallback || nextUsername !== current.username) {
        if (usedUsernameFallback) {
          await persistUsernameFallback(userId, nextUsername, current.username);
          mapped = { ...mapped, username: nextUsername };
        } else if (current.username && nextUsername !== current.username) {
          await persistUsernameFallback(userId, undefined, current.username);
        }
      }

      return mapped;
    },

    async deleteUser(userId: string) {
      const existing = await this.findUserById(userId).catch(() => null);
      const { error } = await supabase.from('app_users').delete().eq('id', userId);
      if (error) {
        throw new Error(`Supabase delete user failed: ${error.message}`);
      }
      await persistAvatarFallback(userId, undefined);
      await persistUsernameFallback(userId, undefined, existing?.username);
      return true;
    },

    async getOtpChallenge(challengeKey: string) {
      const { data, error } = await supabase
        .from('auth_otp_challenges')
        .select('*')
        .eq('challenge_key', challengeKey)
        .maybeSingle();
      if (error) throw new Error(`Supabase OTP lookup failed: ${error.message}`);
      return data ? mapSupabaseOtpRow(data as Record<string, unknown>) : null;
    },

    async upsertOtpChallenge(challenge: OtpChallengeRecord) {
      const { error } = await supabase.from('auth_otp_challenges').upsert({
        challenge_key: challenge.challengeKey,
        id: challenge.id,
        email: challenge.email,
        purpose: challenge.purpose,
        code_hash: challenge.codeHash,
        expires_at: new Date(challenge.expiresAt).toISOString(),
        resend_available_at: new Date(challenge.resendAvailableAt).toISOString(),
        attempts: challenge.attempts,
        pending_user_id: challenge.pendingUserId ?? null,
        pending_signup: challenge.pendingSignup ?? null,
      });
      if (error) throw new Error(`Supabase OTP upsert failed: ${error.message}`);
    },

    async deleteOtpChallenge(challengeKey: string) {
      const { error } = await supabase
        .from('auth_otp_challenges')
        .delete()
        .eq('challenge_key', challengeKey);
      if (error) throw new Error(`Supabase OTP delete failed: ${error.message}`);
    },

    async listUserOrders(userId: string) {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase list user orders failed: ${error.message}`);
      const mapped = (data || []).map((row) => mapSupabaseOrderRow(row as Record<string, unknown>));
      return enrichOrdersWithDeliveryPaymentFallback(mapped);
    },

    async createOrder(userId: string | null, order: StoredOrderRecord) {
      const normalizedAddress =
        order.city && !order.shippingAddress.startsWith(order.city)
          ? `${order.city}، ${order.shippingAddress}`
          : order.shippingAddress;
      const basePayload: Record<string, unknown> = {
        order_code: order.orderCode,
        user_id: userId,
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        city: order.city,
        shipping_address: normalizedAddress,
        postal_code: order.postalCode,
        delivery_slot: order.deliverySlot,
        shaparak_ref: order.shaparakRef,
        coupon_code: order.couponCode,
        subtotal: order.subtotal,
        discount_total: order.productDiscount + order.couponDiscount,
        shipping_cost: order.shippingCost,
        total_amount: order.totalAmount,
        status: order.status,
        delivery_pin: order.deliveryPin,
        imei_sample: order.imeiSample,
        items: order.items,
      };
      const resolvedCarrier =
        order.shippingCarrier ?? (order.deliverySlot === 'standard' ? 'pishtaz' : 'tehran_courier');
      const resolvedPaymentMethod: PaymentMethodDTO = order.paymentMethod ?? 'online_demo';
      const extendedPayload: Record<string, unknown> = {
        ...basePayload,
        product_discount: order.productDiscount,
        coupon_discount: order.couponDiscount,
        customer_email: order.customerEmail ?? null,
        payment_status: order.paymentStatus ?? 'unpaid',
        payment_method: resolvedPaymentMethod,
        shipping_carrier: resolvedCarrier,
        shipping_method: resolvedCarrier,
        tax_amount: Math.max(0, Math.round(order.taxAmount || 0)),
        idempotency_key: order.idempotencyKey ?? null,
        stock_restored: Boolean(order.stockRestored),
      };

      let usedColumnFallback = false;
      let { data, error } = await supabase
        .from('orders')
        .insert(extendedPayload)
        .select('*')
        .single();
      if (error && isSchemaColumnMismatch(error)) {
        usedColumnFallback = true;
        const midPayload: Record<string, unknown> = {
          ...basePayload,
          product_discount: order.productDiscount,
          coupon_discount: order.couponDiscount,
          customer_email: order.customerEmail ?? null,
        };
        const midTry = await supabase.from('orders').insert(midPayload).select('*').single();
        data = midTry.data;
        error = midTry.error;
        if (error && isSchemaColumnMismatch(error)) {
          const fb = await supabase.from('orders').insert(basePayload).select('*').single();
          data = fb.data;
          error = fb.error;
        }
      }
      if (error || !data) {
        throw new Error(`Supabase create order failed: ${error?.message || 'no row returned'}`);
      }
      const syncedRow = usedColumnFallback
        ? await syncOrderDeliveryAndPaymentColumns(data as Record<string, unknown>, {
            ...order,
            shippingCarrier: resolvedCarrier,
            paymentMethod: resolvedPaymentMethod,
          })
        : (data as Record<string, unknown>);
      // Best-effort normalized V3 order_items sync (never fails if V3 migration hasn't run yet)
      try {
        const orderId = String(syncedRow.id || '');
        if (orderId && order.items.length > 0) {
          const rows = order.items.map((item) => ({
            order_id: orderId,
            product_id: item.productId,
            variant_id: isUuid(item.variantId) ? item.variantId : null,
            sku: item.sku || null,
            part_number: item.partNumber || null,
            product_title_fa: item.nameFa,
            color_name_fa: item.colorName,
            storage: item.storageLabel,
            warranty_title: item.warranty,
            quantity: item.qty,
            unit_price_toman: item.unitPrice,
            original_unit_price_toman: item.originalUnitPrice,
            line_total_toman: item.unitPrice * item.qty,
          }));
          await supabase.from('order_items').insert(rows);
        }
      } catch {
        // Ignore if order_items table is not migrated yet
      }
      const mapped = mapSupabaseOrderRow(syncedRow);
      return {
        ...mapped,
        productDiscount: usedColumnFallback ? order.productDiscount : mapped.productDiscount,
        couponDiscount: usedColumnFallback ? order.couponDiscount : mapped.couponDiscount,
        ...(mapped.taxAmount || order.taxAmount
          ? { taxAmount: mapped.taxAmount ?? order.taxAmount }
          : {}),
        customerEmail: mapped.customerEmail || order.customerEmail,
        paymentStatus: order.paymentStatus ?? mapped.paymentStatus,
        paymentMethod: mapped.paymentMethod ?? resolvedPaymentMethod,
        shippingCarrier: mapped.shippingCarrier ?? resolvedCarrier,
        ...(order.idempotencyKey ? { idempotencyKey: order.idempotencyKey } : {}),
      };
    },

    async placeOrderAtomic(input: AtomicOrderPlacementInput) {
      const { userId, idempotencyKey, order, stockDecrements } = input;
      const cleanIdempKey = idempotencyKey ? idempotencyKey.trim() : '';

      const rpcClient = supabase as unknown as {
        rpc?: (
          fn: string,
          args: Record<string, unknown>
        ) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;
      };

      if (typeof rpcClient.rpc !== 'function') {
        console.error('[Supabase RPC Unavailable] place_order_atomic: rpc client method missing');
        throw new StoreOperationError(
          'در حال حاضر امکان ثبت تراکنشی سفارش وجود ندارد. لطفاً دقایقی دیگر مجدداً تلاش کنید.',
          503
        );
      }

      const resolvedCarrier: ShippingCarrierDTO =
        order.shippingCarrier ?? (order.deliverySlot === 'standard' ? 'pishtaz' : 'tehran_courier');
      const resolvedPaymentMethod: PaymentMethodDTO = order.paymentMethod ?? 'online_demo';
      const normalizedAddress =
        order.city && !order.shippingAddress.startsWith(order.city)
          ? `${order.city}، ${order.shippingAddress}`
          : order.shippingAddress;
      const { data, error } = await rpcClient.rpc('place_order_atomic', {
        p_payload: {
          idempotency_key: cleanIdempKey || null,
          order_code: order.orderCode,
          user_id: userId,
          customer_name: order.customerName,
          customer_phone: order.customerPhone,
          customer_email: order.customerEmail ?? null,
          city: order.city,
          shipping_address: normalizedAddress,
          postal_code: order.postalCode,
          delivery_slot: order.deliverySlot,
          shipping_carrier: resolvedCarrier,
          shipping_method: resolvedCarrier,
          payment_method: resolvedPaymentMethod,
          shaparak_ref: order.shaparakRef,
          coupon_code: order.couponCode,
          subtotal: order.subtotal,
          discount_total: order.productDiscount + order.couponDiscount,
          product_discount: order.productDiscount,
          coupon_discount: order.couponDiscount,
          shipping_cost: order.shippingCost,
          tax_amount: Math.max(0, Math.round(order.taxAmount || 0)),
          total_amount: order.totalAmount,
          status: order.status,
          payment_status: order.paymentStatus ?? 'unpaid',
          expires_at: order.expiresAt ?? null,
          delivery_pin: order.deliveryPin,
          imei_sample: order.imeiSample,
          items: order.items,
          stock_decrements: stockDecrements,
        },
      });

      if (error) {
        const msg = String(error.message || '');
        const isMissingRpc =
          error.code === '42883' ||
          error.code === 'PGRST202' ||
          /could not find the function|function .*place_order_atomic.* does not exist/i.test(msg);

        if (isMissingRpc) {
          console.error('[Supabase RPC Missing] place_order_atomic', {
            code: error.code,
          });
          throw new StoreOperationError(
            'در حال حاضر امکان ثبت تراکنشی سفارش در پایگاه داده وجود ندارد. لطفاً دقایقی دیگر تلاش کنید.',
            503
          );
        }

        if (/INSUFFICIENT_VARIANT_STOCK|INSUFFICIENT_PRODUCT_STOCK/i.test(msg)) {
          throw new StoreOperationError('موجودی یک یا چند کالا در انبار کافی نیست.', 409);
        }
        if (/PRODUCT_NOT_FOUND/i.test(msg)) {
          throw new StoreOperationError('محصول انتخاب‌شده یافت نشد.', 400);
        }
        if (/INVALID_ORDER_CODE/i.test(msg)) {
          throw new StoreOperationError('کد سفارش معتبر نیست.', 400);
        }
        if (/COUPON_EXPIRED/i.test(msg)) {
          throw new StoreOperationError('مهلت استفاده از این کد تخفیف به پایان رسیده است.', 400);
        }
        if (/COUPON_NOT_STARTED/i.test(msg)) {
          throw new StoreOperationError('زمان فعال‌سازی این کد تخفیف هنوز فرا نرسیده است.', 400);
        }
        if (/COUPON_USAGE_LIMIT/i.test(msg)) {
          throw new StoreOperationError('سقف مجاز استفاده از این کد تخفیف تکمیل شده است.', 400);
        }
        if (/COUPON_USER_LIMIT/i.test(msg)) {
          throw new StoreOperationError('شما پیش‌تر به حداکثر دفعات مجاز از این کد تخفیف استفاده کرده‌اید.', 400);
        }
        if (/COUPON_INVALID/i.test(msg)) {
          throw new StoreOperationError('کد تخفیف معتبر یا فعال نیست.', 400);
        }

        console.error('[Supabase RPC Error] place_order_atomic', {
          code: error.code,
          message: msg,
        });
        throw new StoreOperationError('ثبت تراکنشی سفارش در سرور با خطا مواجه شد.', 500);
      }

      if (!data || typeof data !== 'object' || !(data as { order?: unknown }).order) {
        console.error('[Supabase RPC Invalid Response] place_order_atomic');
        throw new StoreOperationError('پاسخ نامعتبر از سرویس ثبت تراکنشی سفارش دریافت شد.', 500);
      }

      const payload = data as { deduplicated?: boolean; order: Record<string, unknown> };
      const orderWithSyncedFields = payload.deduplicated
        ? payload.order
        : await syncOrderDeliveryAndPaymentColumns(payload.order, {
            ...order,
            shippingCarrier: resolvedCarrier,
            paymentMethod: resolvedPaymentMethod,
          });
      const mappedRaw = mapSupabaseOrderRow(orderWithSyncedFields);
      const [mapped] = payload.deduplicated
        ? await enrichOrdersWithDeliveryPaymentFallback([mappedRaw])
        : [mappedRaw];
      return {
        order: {
          ...mapped,
          ...(mapped.taxAmount || order.taxAmount
            ? { taxAmount: mapped.taxAmount ?? order.taxAmount }
            : {}),
          paymentMethod: mapped.paymentMethod ?? resolvedPaymentMethod,
          shippingCarrier: mapped.shippingCarrier ?? resolvedCarrier,
        },
        deduplicated: Boolean(payload.deduplicated),
      };
    },

    async cancelOrderAtomic(orderCode: string, adminNote?: string) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const rpcClient = supabase as unknown as {
        rpc?: (
          fn: string,
          args: Record<string, unknown>
        ) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;
      };

      if (typeof rpcClient.rpc !== 'function') {
        console.error('[Supabase RPC Unavailable] cancel_order_atomic: rpc client method missing');
        throw new StoreOperationError(
          'در حال حاضر امکان لغو تراکنشی سفارش و بازگشت موجودی وجود ندارد.',
          503
        );
      }

      const { data, error } = await rpcClient.rpc('cancel_order_atomic', {
        p_order_code: normalized,
        p_admin_note: adminNote ?? null,
      });

      if (error) {
        const msg = String(error.message || '');
        const isMissingRpc =
          error.code === '42883' ||
          error.code === 'PGRST202' ||
          /could not find the function|function .*cancel_order_atomic.* does not exist/i.test(msg);

        if (isMissingRpc) {
          console.error('[Supabase RPC Missing] cancel_order_atomic', {
            code: error.code,
          });
          throw new StoreOperationError(
            'در حال حاضر امکان لغو تراکنشی سفارش و بازگشت موجودی وجود ندارد.',
            503
          );
        }
        if (/ORDER_NOT_FOUND/i.test(msg)) {
          throw new StoreOperationError('سفارش یافت نشد.', 404);
        }
        if (/ORDER_NOT_CANCELLABLE:EXPIRED/i.test(msg)) {
          throw new StoreOperationError(
            'این سفارش منقضی شده و قابل لغو نیست؛ موجودی پیش‌تر بازگردانده شده است.',
            409
          );
        }
        if (/ORDER_NOT_CANCELLABLE:CANCELLED/i.test(msg)) {
          throw new StoreOperationError('این سفارش قبلاً لغو شده است.', 409);
        }
        if (/ORDER_NOT_CANCELLABLE/i.test(msg)) {
          throw new StoreOperationError('سفارش در وضعیت فعلی قابل لغو نیست.', 409);
        }

        const isIdempotencyKeyOverflow =
          error.code === '22001' || /value too long for type character varying/i.test(msg);

        if (isIdempotencyKeyOverflow) {
          console.warn('[Supabase RPC Fallback] cancel_order_atomic hit varchar(160) limit, running bounded-key fallback', {
            orderCode: normalized,
            code: error.code,
          });

          const { data: orderRow, error: orderLookupErr } = await supabase
            .from('orders')
            .select('*')
            .eq('order_code', normalized)
            .maybeSingle();

          if (orderLookupErr) {
            console.error('[Supabase Fallback Error] lookup order failed', orderLookupErr.message);
            throw new StoreOperationError('لغو تراکنشی سفارش در سرور با خطا مواجه شد.', 500);
          }
          if (!orderRow) {
            throw new StoreOperationError('سفارش یافت نشد.', 404);
          }

          const currentStatus = normalizeOrderStatus(orderRow.status);
          if (currentStatus === 'expired') {
            throw new StoreOperationError(
              'این سفارش منقضی شده و قابل لغو نیست؛ موجودی پیش‌تر بازگردانده شده است.',
              409
            );
          }
          if (currentStatus === 'cancelled') {
            throw new StoreOperationError('این سفارش قبلاً لغو شده است.', 409);
          }
          if (!['pending_payment', 'paid', 'preparing'].includes(currentStatus)) {
            throw new StoreOperationError('سفارش در وضعیت فعلی قابل لغو نیست.', 409);
          }

          const wasStockRestored = Boolean(orderRow.stock_restored);
          const nowIso = new Date().toISOString();
          const claimPatch: Record<string, unknown> = {
            status: 'cancelled',
            stock_restored: true,
            updated_at: nowIso,
          };
          if (adminNote !== undefined) {
            claimPatch.admin_note = adminNote;
          }

          let claimQuery = supabase
            .from('orders')
            .update(claimPatch)
            .eq('id', String(orderRow.id))
            .in('status', ['pending_payment', 'paid', 'preparing']);
          claimQuery = wasStockRestored
            ? claimQuery.eq('stock_restored', true)
            : claimQuery.or('stock_restored.eq.false,stock_restored.is.null');

          const { data: claimedOrder, error: claimErr } = await claimQuery.select('*').maybeSingle();
          if (claimErr) {
            console.error('[Supabase Fallback Error] claim cancel failed', claimErr.message);
            throw new StoreOperationError('لغو تراکنشی سفارش در سرور با خطا مواجه شد.', 500);
          }
          if (!claimedOrder) {
            const { data: latestRow } = await supabase
              .from('orders')
              .select('status')
              .eq('order_code', normalized)
              .maybeSingle();
            if (!latestRow) {
              throw new StoreOperationError('سفارش یافت نشد.', 404);
            }
            const latestStatus = normalizeOrderStatus(latestRow.status);
            if (latestStatus === 'expired') {
              throw new StoreOperationError(
                'این سفارش منقضی شده و قابل لغو نیست؛ موجودی پیش‌تر بازگردانده شده است.',
                409
              );
            }
            if (latestStatus === 'cancelled') {
              throw new StoreOperationError('این سفارش قبلاً لغو شده است.', 409);
            }
            throw new StoreOperationError('سفارش در وضعیت فعلی قابل لغو نیست.', 409);
          }

          if (!wasStockRestored) {
            const rawItems = parseJsonValue<unknown>(orderRow.items, []);
            const sortedItems = (Array.isArray(rawItems) ? rawItems : [])
              .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
              .slice()
              .sort((a, b) => {
                const pa = String(a.productId || '');
                const pb = String(b.productId || '');
                if (pa !== pb) return pa.localeCompare(pb);
                const va = String(a.variantId || '');
                const vb = String(b.variantId || '');
                if (va !== vb) return va.localeCompare(vb);
                return String(a.key || '').localeCompare(String(b.key || ''));
              });

            const actualOrderCode = String(orderRow.order_code || normalized);

            for (const item of sortedItems) {
              const productId = String(item.productId || '').trim();
              const qty = Math.max(0, Math.floor(Number(item.qty || 0)));
              const rawVariantId = typeof item.variantId === 'string' ? item.variantId.trim() : '';
              const variantId = isUuid(rawVariantId) ? rawVariantId : null;
              if (!productId || qty <= 0) continue;

              let restoredViaWarehouse = false;
              if (variantId) {
                const { data: saleMov } = await supabase
                  .from('stock_movements')
                  .select('id, warehouse_id')
                  .eq('reference_type', 'order')
                  .eq('reference_id', actualOrderCode)
                  .eq('variant_id', variantId)
                  .eq('movement_type', 'order_sale')
                  .limit(1)
                  .maybeSingle();

                if (saleMov?.warehouse_id) {
                  const warehouseId = String(saleMov.warehouse_id);
                  const keySeed =
                    typeof item.key === 'string' && item.key.trim() ? item.key.trim() : String(qty);
                  const keyHash = crypto.createHash('md5').update(keySeed).digest('hex');
                  const returnIdempKey = `order-cancel:${actualOrderCode}:${variantId}:${keyHash}`;

                  const { data: wsInitial } = await supabase
                    .from('warehouse_stock')
                    .select('id, warehouse_id, quantity_on_hand, reserved_qty')
                    .eq('warehouse_id', warehouseId)
                    .eq('variant_id', variantId)
                    .maybeSingle();

                  if (wsInitial) {
                    const { data: existingReturn } = await supabase
                      .from('stock_movements')
                      .select('id')
                      .eq('idempotency_key', returnIdempKey)
                      .maybeSingle();

                    if (!existingReturn) {
                      let updatedBalance: number | null = null;
                      for (let attempt = 0; attempt < 3; attempt++) {
                        const { data: wsCurrent } =
                          attempt === 0
                            ? { data: wsInitial }
                            : await supabase
                                .from('warehouse_stock')
                                .select('id, warehouse_id, quantity_on_hand, reserved_qty')
                                .eq('id', String(wsInitial.id))
                                .maybeSingle();
                        if (!wsCurrent) break;
                        const currentOnHand = Number(wsCurrent.quantity_on_hand || 0);
                        const nextOnHand = currentOnHand + qty;
                        const { data: wsUpdated } = await supabase
                          .from('warehouse_stock')
                          .update({ quantity_on_hand: nextOnHand, updated_at: nowIso })
                          .eq('id', String(wsCurrent.id))
                          .eq('quantity_on_hand', currentOnHand)
                          .select('id, quantity_on_hand')
                          .maybeSingle();
                        if (wsUpdated) {
                          updatedBalance = nextOnHand;
                          break;
                        }
                      }

                      if (updatedBalance !== null) {
                        const { error: movInsertErr } = await supabase.from('stock_movements').insert({
                          warehouse_id: warehouseId,
                          variant_id: variantId,
                          quantity_change: qty,
                          balance_after: updatedBalance,
                          movement_type: 'customer_return',
                          reference_type: 'order',
                          reference_id: actualOrderCode,
                          note_fa: `بازگشت موجودی بابت لغو سفارش ${actualOrderCode}`,
                          idempotency_key: returnIdempKey,
                        });
                        if (movInsertErr && movInsertErr.code !== '23505') {
                          console.error('[Supabase Fallback Error] stock_movements insert', movInsertErr.message);
                        }
                      }
                    }

                    const { data: prodVariants } = await supabase
                      .from('product_variants')
                      .select('id')
                      .eq('product_id', productId);
                    const variantIds = Array.isArray(prodVariants)
                      ? prodVariants.map((v) => String((v as { id: unknown }).id || '')).filter(Boolean)
                      : [];
                    let totalAvail = 0;
                    if (variantIds.length > 0) {
                      const { data: allWs } = await supabase
                        .from('warehouse_stock')
                        .select('quantity_on_hand, reserved_qty')
                        .in('variant_id', variantIds);
                      for (const wsItem of allWs || []) {
                        const rowObj = wsItem as { quantity_on_hand?: unknown; reserved_qty?: unknown };
                        totalAvail += Math.max(
                          0,
                          Number(rowObj.quantity_on_hand || 0) - Number(rowObj.reserved_qty || 0)
                        );
                      }
                    }
                    await supabase
                      .from('products')
                      .update({
                        stock_count: Math.max(0, totalAvail),
                        in_stock: totalAvail > 0,
                        updated_at: nowIso,
                      })
                      .eq('id', productId);
                    restoredViaWarehouse = true;
                  }
                }
              }

              if (!restoredViaWarehouse) {
                const { data: prodRow } = await supabase
                  .from('products')
                  .select('id, stock_count')
                  .eq('id', productId)
                  .maybeSingle();
                if (prodRow) {
                  const nextStock = Math.max(0, Number(prodRow.stock_count || 0)) + qty;
                  await supabase
                    .from('products')
                    .update({
                      stock_count: nextStock,
                      in_stock: true,
                      updated_at: nowIso,
                    })
                    .eq('id', productId);
                }
              }
            }

            if (orderRow.coupon_code) {
              const { data: cancelledRedemps } = await supabase
                .from('coupon_redemptions')
                .update({ status: 'cancelled' })
                .eq('order_code', actualOrderCode)
                .eq('status', 'applied')
                .select('id');
              const redempCount = Array.isArray(cancelledRedemps) ? cancelledRedemps.length : 0;
              if (redempCount > 0) {
                const { data: couponRow } = await supabase
                  .from('coupons')
                  .select('code, used_count')
                  .ilike('code', String(orderRow.coupon_code).trim())
                  .maybeSingle();
                if (couponRow) {
                  await supabase
                    .from('coupons')
                    .update({
                      used_count: Math.max(0, Number(couponRow.used_count || 0) - redempCount),
                    })
                    .eq('code', String(couponRow.code));
                }
              }
            }
          }

          return mapSupabaseOrderRow(claimedOrder as Record<string, unknown>);
        }

        console.error('[Supabase RPC Error] cancel_order_atomic', {
          code: error.code,
          message: msg,
        });
        throw new StoreOperationError('لغو تراکنشی سفارش در سرور با خطا مواجه شد.', 500);
      }

      if (!data || typeof data !== 'object' || !(data as { order?: unknown }).order) {
        console.error('[Supabase RPC Invalid Response] cancel_order_atomic');
        throw new StoreOperationError('پاسخ نامعتبر از سرویس لغو تراکنشی سفارش دریافت شد.', 500);
      }

      const payload = data as { order: Record<string, unknown> };
      return mapSupabaseOrderRow(payload.order);
    },

    async findOrderByCode(orderCode: string) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('order_code', normalized)
        .maybeSingle();
      if (error) throw new Error(`Supabase order lookup failed: ${error.message}`);
      if (!data) return null;
      const mapped = mapSupabaseOrderRow(data as Record<string, unknown>);
      const [enriched] = await enrichOrdersWithDeliveryPaymentFallback([mapped]);
      return enriched;
    },

    async listAllOrders(params = {}) {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase list orders failed: ${error.message}`);
      let mapped = (data || []).map((row) => mapSupabaseOrderRow(row as Record<string, unknown>));

      if (params.status && params.status !== 'all') {
        mapped = mapped.filter((o) => o.status === params.status);
      }
      if (params.search && params.search.trim()) {
        const q = params.search.trim().toLowerCase();
        mapped = mapped.filter(
          (o) =>
            o.orderCode.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            normalizePhone(o.customerPhone).includes(normalizePhone(q))
        );
      }

      const total = mapped.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      const sliced = await enrichOrdersWithDeliveryPaymentFallback(mapped.slice(offset, offset + limit));
      return { orders: sliced, total };
    },

    async updateOrderStatus(orderCode: string, status: OrderStatus, adminNote?: string) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const patch: Record<string, unknown> = {
        status,
        updated_at: new Date().toISOString(),
      };
      if (adminNote !== undefined) {
        patch.admin_note = adminNote;
      }
      const { data, error } = await supabase
        .from('orders')
        .update(patch)
        .eq('order_code', normalized)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`Supabase update order failed: ${error.message}`);
      if (!data) return null;
      const [enriched] = await enrichOrdersWithDeliveryPaymentFallback([
        mapSupabaseOrderRow(data as Record<string, unknown>),
      ]);
      return enriched;
    },

    async updateOrderPayment(orderCode: string, paymentPatch) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const patch: Record<string, unknown> = {
        status: paymentPatch.status,
        payment_status: paymentPatch.paymentStatus,
        updated_at: new Date().toISOString(),
      };
      if (paymentPatch.paymentMethod !== undefined) {
        patch.payment_method = paymentPatch.paymentMethod;
      }
      if (paymentPatch.shaparakRef !== undefined) {
        patch.shaparak_ref = paymentPatch.shaparakRef;
      }
      if (paymentPatch.adminNote !== undefined) {
        patch.admin_note = paymentPatch.adminNote;
      }
      let { data, error } = await supabase
        .from('orders')
        .update(patch)
        .eq('order_code', normalized)
        .select('*')
        .maybeSingle();
      if (error && isSchemaColumnMismatch(error) && patch.payment_method !== undefined) {
        const { payment_method: _pm, ...rest } = patch;
        const retry = await supabase
          .from('orders')
          .update(rest)
          .eq('order_code', normalized)
          .select('*')
          .maybeSingle();
        data = retry.data;
        error = retry.error;
      }
      if (error) throw new Error(`Supabase update order payment failed: ${error.message}`);
      if (!data) return null;
      const [enriched] = await enrichOrdersWithDeliveryPaymentFallback([
        mapSupabaseOrderRow(data as Record<string, unknown>),
      ]);
      return enriched;
    },

    async listProducts(query = {}) {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('release_order', { ascending: true });
      if (error) throw new Error(`Supabase list products failed: ${error.message}`);
      const mapped = (data || []).map((row) => mapSupabaseProductRow(row as Record<string, unknown>));

      let productAttributesMap = query.productAttributesMap;
      const needsAttributes =
        Boolean(query.includeAttributes) ||
        Boolean(query.attributes && Object.keys(query.attributes).length > 0);
      if (needsAttributes && !productAttributesMap) {
        productAttributesMap = new Map<string, ProductAttributeValueDTO[]>();
        const defs = query.allAttributes ?? (await this.listAttributes().catch(() => DEFAULT_DEV_ATTRIBUTES));
        const defById = new Map(defs.map((d) => [d.id, d]));
        const defByCode = new Map(defs.map((d) => [d.code, d]));
        try {
          const valsRes = await supabase.from('product_attribute_values').select('*');
          if (!valsRes.error && Array.isArray(valsRes.data)) {
            for (const row of valsRes.data as Array<Record<string, unknown>>) {
              const pid = String(row.product_id || '');
              const def = defById.get(String(row.attribute_id || ''));
              if (!pid || !def) continue;
              const valueText = row.value_text !== null && row.value_text !== undefined ? String(row.value_text) : null;
              const valueNumber = row.value_number !== null && row.value_number !== undefined ? Number(row.value_number) : null;
              const valueBoolean = typeof row.value_boolean === 'boolean' ? row.value_boolean : null;
              const arr = productAttributesMap.get(pid) || [];
              arr.push({
                id: String(row.id),
                productId: pid,
                attributeId: def.id,
                code: def.code,
                nameFa: def.nameFa,
                nameEn: def.nameEn,
                dataType: def.dataType,
                unit: def.unit,
                valueText,
                valueNumber,
                valueBoolean,
                displayValue: formatAttributeDisplayValue(def, { valueText, valueNumber, valueBoolean }),
              });
              productAttributesMap.set(pid, arr);
            }
          }
        } catch {
          // Fallback to seeded & derived below
        }
        for (const p of mapped) {
          let baseAttrs = productAttributesMap.get(p.id) || [];
          if (baseAttrs.length === 0 && DEFAULT_DEV_PRODUCT_ATTRIBUTES[p.id]) {
            baseAttrs = DEFAULT_DEV_PRODUCT_ATTRIBUTES[p.id]
              .map((entry) => {
                const def = defByCode.get(entry.code);
                if (!def) return null;
                return {
                  productId: p.id,
                  attributeId: def.id,
                  code: def.code,
                  nameFa: def.nameFa,
                  nameEn: def.nameEn,
                  dataType: def.dataType,
                  unit: def.unit,
                  valueText: entry.valueText ?? null,
                  valueNumber: entry.valueNumber ?? null,
                  valueBoolean: entry.valueBoolean ?? null,
                  displayValue: formatAttributeDisplayValue(def, entry),
                } as ProductAttributeValueDTO;
              })
              .filter((x): x is ProductAttributeValueDTO => Boolean(x));
          }
          const enrichedAttrs = deriveProductAttributeValues(p, defs, baseAttrs);
          if (enrichedAttrs.length > 0) {
            productAttributesMap.set(p.id, enrichedAttrs);
            if (query.includeAttributes) {
              p.attributeValues = enrichedAttrs;
            }
          }
        }
      }

      return filterAndSortProducts(mapped, {
        ...query,
        productAttributesMap,
      });
    },

    async findProductByIdOrSlug(idOrSlug: string) {
      const clean = idOrSlug.trim();
      const bySlug = await supabase.from('products').select('*').eq('slug', clean).maybeSingle();
      if (bySlug.error) throw new Error(`Supabase product lookup failed: ${bySlug.error.message}`);
      if (bySlug.data) return mapSupabaseProductRow(bySlug.data as Record<string, unknown>);

      const byId = await supabase.from('products').select('*').eq('id', clean).maybeSingle();
      if (byId.error) throw new Error(`Supabase product lookup failed: ${byId.error.message}`);
      return byId.data ? mapSupabaseProductRow(byId.data as Record<string, unknown>) : null;
    },

    async createProduct(product: ProductDTO) {
      const nowIso = new Date().toISOString();
      const target = {
        ...product,
        priceUpdatedAt: product.priceUpdatedAt || nowIso,
      };
      let { data, error } = await supabase
        .from('products')
        .insert(toSupabaseProductRow(target, true))
        .select('*')
        .single();
      if (error && isSchemaColumnMismatch(error)) {
        const fallback = await supabase
          .from('products')
          .insert(toSupabaseProductRow(target, false))
          .select('*')
          .single();
        data = fallback.data;
        error = fallback.error;
      }
      if (error || !data) {
        throw new Error(`Supabase create product failed: ${error?.message || 'no row returned'}`);
      }
      return mapSupabaseProductRow(data as Record<string, unknown>);
    },

    async updateProduct(id: string, patch: Partial<ProductDTO>) {
      const current = await this.findProductByIdOrSlug(id);
      if (!current) return null;
      const priceChanged = typeof patch.price === 'number' && patch.price !== current.price;
      const merged: ProductDTO = {
        ...current,
        ...patch,
        id: current.id,
        specs: patch.specs ? { ...current.specs, ...patch.specs } : current.specs,
        colors: patch.colors ?? current.colors,
        storageOptions: patch.storageOptions ?? current.storageOptions,
        images: patch.images !== undefined ? patch.images : current.images,
        customSpecs: patch.customSpecs !== undefined ? patch.customSpecs : current.customSpecs,
        priceUpdatedAt: priceChanged
          ? new Date().toISOString()
          : patch.priceUpdatedAt ?? current.priceUpdatedAt,
      };
      if (typeof patch.stockCount === 'number' && patch.inStock === undefined) {
        merged.inStock = patch.stockCount > 0;
      }
      let { data, error } = await supabase
        .from('products')
        .update(toSupabaseProductRow(merged, true))
        .eq('id', current.id)
        .select('*')
        .single();
      if (error && isSchemaColumnMismatch(error)) {
        const fallback = await supabase
          .from('products')
          .update(toSupabaseProductRow(merged, false))
          .eq('id', current.id)
          .select('*')
          .single();
        data = fallback.data;
        error = fallback.error;
      }
      if (error || !data) {
        throw new Error(`Supabase update product failed: ${error?.message || 'no row returned'}`);
      }
      return mapSupabaseProductRow(data as Record<string, unknown>);
    },

    async updateProductInventory(id: string, stockCount: number, inStock?: boolean) {
      const current = await this.findProductByIdOrSlug(id);
      if (!current) return null;
      const safeStock = Math.max(0, Math.floor(stockCount));
      const nextInStock = typeof inStock === 'boolean' ? inStock : safeStock > 0;
      const { data, error } = await supabase
        .from('products')
        .update({
          stock_count: safeStock,
          in_stock: nextInStock,
          updated_at: new Date().toISOString(),
        })
        .eq('id', current.id)
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(`Supabase update inventory failed: ${error?.message || 'no row returned'}`);
      }
      return mapSupabaseProductRow(data as Record<string, unknown>);
    },

    async deleteProduct(id: string) {
      const current = await this.findProductByIdOrSlug(id);
      if (!current) return false;
      const { error } = await supabase.from('products').delete().eq('id', current.id);
      if (error) throw new Error(`Supabase delete product failed: ${error.message}`);
      return true;
    },

    async decrementProductStock(productId: string, qty: number) {
      const current = await this.findProductByIdOrSlug(productId);
      if (!current) return;
      const nextStock = Math.max(0, current.stockCount - Math.max(0, Math.floor(qty)));
      await supabase
        .from('products')
        .update({
          stock_count: nextStock,
          in_stock: nextStock > 0,
          updated_at: new Date().toISOString(),
        })
        .eq('id', current.id);
    },

    async listCategories(includeInactive = false) {
      try {
        const { data, error } = await supabase
          .from('categories')
          .select('*')
          .order('sort_order', { ascending: true });
        if (!error && Array.isArray(data) && data.length > 0) {
          const mapped: CategoryDTO[] = data.map((row: Record<string, unknown>) => ({
            id: String(row.id || row.slug),
            slug: String(row.slug || row.id),
            label: String(row.label || ''),
            titleEn: row.title_en ? String(row.title_en) : undefined,
            subtitle: String(row.subtitle || ''),
            descriptionFa: row.description_fa ? String(row.description_fa) : undefined,
            iconName: row.icon_name ? String(row.icon_name) : undefined,
            parentId: row.parent_id ? String(row.parent_id) : null,
            isActive: row.is_active !== false,
            image: String(row.image || ''),
            seoTitle: String(row.seo_title || ''),
            seoDescription: String(row.seo_description || ''),
            sortOrder: Number(row.sort_order ?? 100),
          }));
          mapped.sort((a, b) => a.sortOrder - b.sortOrder);
          return includeInactive ? mapped : mapped.filter((c) => c.isActive);
        }
      } catch {
        // Fallback to store_settings or defaults below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'catalog_categories')
          .maybeSingle();
        if (data?.value && Array.isArray(data.value) && data.value.length > 0) {
          const list = (data.value as CategoryDTO[]).slice().sort((a, b) => a.sortOrder - b.sortOrder);
          return includeInactive ? list : list.filter((c) => c.isActive);
        }
      } catch {
        // Ignore if store_settings missing in isolated tests
      }
      const fallback = DEFAULT_DEV_CATEGORIES.map((c) => ({ ...c })).sort((a, b) => a.sortOrder - b.sortOrder);
      return includeInactive ? fallback : fallback.filter((c) => c.isActive);
    },

    async upsertCategory(category: CategoryDTO) {
      try {
        const basePayload: Record<string, unknown> = {
          id: category.id,
          slug: category.slug,
          label: category.label,
          subtitle: category.subtitle,
          parent_id: category.parentId || null,
          is_active: category.isActive,
          image: category.image,
          seo_title: category.seoTitle,
          seo_description: category.seoDescription,
          sort_order: category.sortOrder,
        };
        const extPayload: Record<string, unknown> = {
          ...basePayload,
          title_en: category.titleEn || null,
          description_fa: category.descriptionFa || null,
          icon_name: category.iconName || 'Folder',
        };
        let { data, error } = await supabase.from('categories').upsert(extPayload).select('*').single();
        if (error && isSchemaColumnMismatch(error)) {
          const fb = await supabase.from('categories').upsert(basePayload).select('*').single();
          data = fb.data;
          error = fb.error;
        }
        if (!error && data) {
          return {
            id: String(data.id),
            slug: String(data.slug),
            label: String(data.label),
            titleEn: data.title_en ? String(data.title_en) : undefined,
            subtitle: String(data.subtitle || ''),
            descriptionFa: data.description_fa ? String(data.description_fa) : undefined,
            iconName: data.icon_name ? String(data.icon_name) : undefined,
            parentId: data.parent_id ? String(data.parent_id) : null,
            isActive: data.is_active !== false,
            image: String(data.image || ''),
            seoTitle: String(data.seo_title || ''),
            seoDescription: String(data.seo_description || ''),
            sortOrder: Number(data.sort_order ?? 100),
          };
        }
      } catch {
        // Fallback to store_settings
      }
      const existing = await this.listCategories(true);
      const next = [...existing.filter((c) => c.id !== category.id && c.slug !== category.slug), category].sort(
        (a, b) => a.sortOrder - b.sortOrder
      );
      await supabase.from('store_settings').upsert({
        key: 'catalog_categories',
        value: next,
        updated_at: new Date().toISOString(),
      });
      return category;
    },

    async deleteCategory(idOrSlug: string) {
      const clean = idOrSlug.trim().toLowerCase();
      if (!clean) return false;
      try {
        const byId = await supabase.from('categories').delete().eq('id', clean);
        const bySlug = await supabase.from('categories').delete().eq('slug', clean);
        if (!byId.error && !bySlug.error) return true;
      } catch {
        // Fallback to store_settings
      }
      const existing = await this.listCategories(true);
      const filtered = existing
        .filter((c) => c.id.toLowerCase() !== clean && c.slug.toLowerCase() !== clean)
        .map((c) => (c.parentId?.toLowerCase() === clean ? { ...c, parentId: null } : c));
      if (filtered.length === existing.length) return false;
      await supabase.from('store_settings').upsert({
        key: 'catalog_categories',
        value: filtered,
        updated_at: new Date().toISOString(),
      });
      return true;
    },

    async listBrands() {
      let brandMetaMap: Record<string, Partial<BrandDTO>> = {};
      try {
        const { data: metaRow } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'brand_seo_meta')
          .maybeSingle();
        if (metaRow?.value && typeof metaRow.value === 'object' && !Array.isArray(metaRow.value)) {
          brandMetaMap = metaRow.value as Record<string, Partial<BrandDTO>>;
        }
      } catch {
        // Ignore
      }
      const mergeMeta = (b: BrandDTO): BrandDTO => {
        const meta = brandMetaMap[b.id.toLowerCase()] || brandMetaMap[b.name.toLowerCase()];
        return meta ? { ...b, ...meta, id: b.id, name: b.name } : b;
      };
      try {
        const { data, error } = await supabase.from('brands').select('*');
        if (!error && Array.isArray(data) && data.length > 0) {
          return data.map((row: Record<string, unknown>) =>
            mergeMeta({
              id: String(row.id || row.name),
              name: String(row.name || ''),
              labelFa: row.label_fa ? String(row.label_fa) : undefined,
              slug: row.slug ? String(row.slug) : String(row.id || '').toLowerCase(),
              logoUrl: row.logo_url ? String(row.logo_url) : undefined,
              websiteUrl: row.website_url ? String(row.website_url) : undefined,
              descriptionFa: row.description_fa ? String(row.description_fa) : undefined,
              seoTitle: row.seo_title ? String(row.seo_title) : undefined,
              seoDescription: row.seo_description ? String(row.seo_description) : undefined,
              seoContentFa: row.seo_content_fa ? String(row.seo_content_fa) : undefined,
              noindex: row.noindex === true,
              isFeatured: Boolean(row.is_featured),
              isActive: row.is_active !== false,
            })
          );
        }
      } catch {
        // Fallback to store_settings
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'catalog_brands')
          .maybeSingle();
        if (data?.value && Array.isArray(data.value) && data.value.length > 0) {
          return (data.value as BrandDTO[]).map(mergeMeta);
        }
      } catch {
        // Ignore
      }
      return DEFAULT_DEV_BRANDS.map((b) => mergeMeta({ ...b }));
    },

    async upsertBrand(brand: BrandDTO) {
      const seoMetaEntry: Partial<BrandDTO> = {
        slug: brand.slug || brand.id.toLowerCase(),
        descriptionFa: brand.descriptionFa,
        seoTitle: brand.seoTitle,
        seoDescription: brand.seoDescription,
        seoContentFa: brand.seoContentFa,
        noindex: Boolean(brand.noindex),
      };
      try {
        const { data: metaRow } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'brand_seo_meta')
          .maybeSingle();
        const prevMap =
          metaRow?.value && typeof metaRow.value === 'object' && !Array.isArray(metaRow.value)
            ? { ...(metaRow.value as Record<string, Partial<BrandDTO>>) }
            : {};
        prevMap[brand.id.toLowerCase()] = seoMetaEntry;
        await supabase.from('store_settings').upsert({
          key: 'brand_seo_meta',
          value: prevMap,
          updated_at: new Date().toISOString(),
        });
      } catch {
        // Non-fatal
      }

      try {
        const basePayload: Record<string, unknown> = {
          id: brand.id,
          name: brand.name,
          label_fa: brand.labelFa ?? '',
          is_active: brand.isActive,
        };
        const extPayload: Record<string, unknown> = {
          ...basePayload,
          slug: brand.slug || brand.id.toLowerCase(),
          logo_url: brand.logoUrl || null,
          website_url: brand.websiteUrl || null,
          description_fa: brand.descriptionFa || null,
          seo_title: brand.seoTitle || null,
          seo_description: brand.seoDescription || null,
          seo_content_fa: brand.seoContentFa || null,
          noindex: Boolean(brand.noindex),
          is_featured: Boolean(brand.isFeatured),
        };
        let { data, error } = await supabase.from('brands').upsert(extPayload).select('*').single();
        if (error && isSchemaColumnMismatch(error)) {
          const fb = await supabase.from('brands').upsert(basePayload).select('*').single();
          data = fb.data;
          error = fb.error;
        }
        if (!error && data) {
          return {
            id: String(data.id),
            name: String(data.name),
            labelFa: data.label_fa ? String(data.label_fa) : undefined,
            slug: brand.slug || (data.slug ? String(data.slug) : brand.id.toLowerCase()),
            logoUrl: data.logo_url ? String(data.logo_url) : brand.logoUrl,
            websiteUrl: data.website_url ? String(data.website_url) : brand.websiteUrl,
            descriptionFa: brand.descriptionFa,
            seoTitle: brand.seoTitle,
            seoDescription: brand.seoDescription,
            seoContentFa: brand.seoContentFa,
            noindex: Boolean(brand.noindex),
            isFeatured: Boolean(data.is_featured ?? brand.isFeatured),
            isActive: data.is_active !== false,
          };
        }
      } catch {
        // Fallback
      }
      const existing = await this.listBrands();
      const next = [
        ...existing.filter(
          (b) => b.id.toLowerCase() !== brand.id.toLowerCase() && b.name.toLowerCase() !== brand.name.toLowerCase()
        ),
        brand,
      ];
      await supabase.from('store_settings').upsert({
        key: 'catalog_brands',
        value: next,
        updated_at: new Date().toISOString(),
      });
      return brand;
    },

    async deleteBrand(idOrName: string) {
      const clean = idOrName.trim().toLowerCase();
      if (!clean) return false;
      const escapedClean = clean.replace(/[\\%_]/g, (m) => `\\${m}`);
      try {
        const byId = await supabase.from('brands').delete().eq('id', clean);
        const byName = await supabase.from('brands').delete().ilike('name', escapedClean);
        if (!byId.error && !byName.error) return true;
      } catch {
        // Fallback
      }
      const existing = await this.listBrands();
      const next = existing.filter(
        (b) => b.id.toLowerCase() !== clean && b.name.toLowerCase() !== clean
      );
      if (next.length === existing.length) return false;
      await supabase.from('store_settings').upsert({
        key: 'catalog_brands',
        value: next,
        updated_at: new Date().toISOString(),
      });
      return true;
    },

    async listActiveCoupons() {
      const { data, error } = await supabase.from('coupons').select('*').eq('is_active', true);
      if (error) throw new Error(`Supabase list coupons failed: ${error.message}`);
      return (data || []).map((row) => ({
        code: String(row.code),
        discountType: (row.discount_type === 'percent' ? 'percent' : 'fixed') as 'fixed' | 'percent',
        discountValue: Number(row.discount_value || 0),
        maxDiscount: row.max_discount ? Number(row.max_discount) : undefined,
        minOrderAmount: row.min_order_amount ? Number(row.min_order_amount) : 0,
        isActive: row.is_active !== false,
        startsAt: row.starts_at ? String(row.starts_at) : null,
        expiresAt: row.expires_at ? String(row.expires_at) : null,
        usageLimit:
          row.usage_limit !== null && row.usage_limit !== undefined ? Number(row.usage_limit) : null,
        perUserLimit:
          row.per_user_limit !== null && row.per_user_limit !== undefined
            ? Number(row.per_user_limit)
            : null,
        usedCount: row.used_count !== null && row.used_count !== undefined ? Number(row.used_count) : 0,
        firstPurchaseOnly: Boolean(row.first_purchase_only),
        allowedUserIds: Array.isArray(row.allowed_user_ids)
          ? row.allowed_user_ids.map((id: unknown) => String(id).trim()).filter(Boolean)
          : undefined,
        descriptionFa: row.description_fa ? String(row.description_fa) : undefined,
      }));
    },

    async getCouponRedemptionCount(
      couponCode: string,
      params: { userId?: string | null; customerPhone?: string }
    ) {
      const cleanCode = couponCode.trim().toUpperCase();
      if (!cleanCode) return 0;
      const cleanPhone = params.customerPhone ? normalizePhone(params.customerPhone) : '';
      if (!params.userId && !cleanPhone) return 0;
      try {
        const { data, error } = await supabase
          .from('coupon_redemptions')
          .select('user_id, customer_phone, status')
          .eq('coupon_code', cleanCode)
          .eq('status', 'applied');
        if (error) {
          if (isMissingRelationError(error)) return 0;
          return 0;
        }
        return (data || []).filter((r: Record<string, unknown>) => {
          if (params.userId && r.user_id && String(r.user_id) === params.userId) return true;
          if (cleanPhone && r.customer_phone && normalizePhone(String(r.customer_phone)) === cleanPhone) {
            return true;
          }
          return false;
        }).length;
      } catch {
        return 0;
      }
    },

    async hasCustomerPriorOrder(params: {
      userId?: string | null;
      customerPhone?: string;
    }) {
      const cleanPhone = params.customerPhone ? normalizePhone(params.customerPhone) : '';
      if (!params.userId && !cleanPhone) return false;
      try {
        if (params.userId && isUuid(params.userId)) {
          const { data } = await supabase
            .from('orders')
            .select('status')
            .eq('user_id', params.userId)
            .not('status', 'in', '(cancelled,expired,returned)')
            .limit(1);
          if (Array.isArray(data) && data.length > 0) return true;
        }
        const phoneDigits = cleanPhone.replace(/\D/g, '');
        if (phoneDigits.length >= 10) {
          const { data } = await supabase
            .from('orders')
            .select('status, customer_phone')
            .ilike('customer_phone', `%${phoneDigits.slice(-10)}`)
            .not('status', 'in', '(cancelled,expired,returned)')
            .limit(10);
          if (
            Array.isArray(data) &&
            data.some((row: Record<string, unknown>) => normalizePhone(String(row.customer_phone || '')) === cleanPhone)
          ) {
            return true;
          }
        }
      } catch {
        // Non-fatal
      }
      return false;
    },

    async getStoreSettings() {
      const { data, error } = await supabase.from('store_settings').select('key, value');
      if (error) throw new Error(`Supabase settings failed: ${error.message}`);
      const map = new Map((data || []).map((r) => [String(r.key), r.value]));
      const ann = map.get('announcement_text');
      const threshold = map.get('free_shipping_threshold');
      const phone = map.get('support_phone');
      const rawSlides = map.get('home_hero_slides');
      const rawSeo = map.get('seo_settings');
      const rawGeneral =
        map.get('general_settings') && typeof map.get('general_settings') === 'object'
          ? (map.get('general_settings') as Record<string, unknown>)
          : {};
      const rawAdminNotif =
        map.get('admin_notification_settings') &&
        typeof map.get('admin_notification_settings') === 'object'
          ? (map.get('admin_notification_settings') as Record<string, unknown>)
          : undefined;
      const homeSlides = Array.isArray(rawSlides)
        ? normalizeHomeSlidesList(rawSlides).filter((s) => s.isActive !== false)
        : DEFAULT_DEV_HOME_SLIDES.map((s) => ({ ...s }));
      const mergedInput: Partial<StoreSettingsDTO> = {
        ...(rawGeneral as Partial<StoreSettingsDTO>),
        ...(rawAdminNotif
          ? { notifications: rawAdminNotif as unknown as StoreSettingsDTO['notifications'] }
          : {}),
        ...(typeof ann === 'string' && !(rawGeneral as { announcementText?: unknown }).announcementText
          ? { announcementText: normalizeLegacyStoreCopy(ann) }
          : {}),
        ...(typeof threshold === 'number' &&
        threshold >= 0 &&
        (rawGeneral as { freeShippingThreshold?: unknown }).freeShippingThreshold === undefined
          ? { freeShippingThreshold: threshold }
          : {}),
        ...(typeof phone === 'string' && !(rawGeneral as { supportPhone?: unknown }).supportPhone
          ? { supportPhone: phone }
          : {}),
      };
      const normalized = normalizeStoreSettingsServer(mergedInput, DEFAULT_GENERAL_STORE_SETTINGS);
      return {
        ...normalized,
        homeSlides,
        seoSettings: normalizeSeoSettings(rawSeo),
      };
    },

    async saveStoreSettings(patch: Partial<StoreSettingsDTO>) {
      const current = await this.getStoreSettings();
      const normalized = normalizeStoreSettingsServer(patch, current);
      if (patch.seoSettings) {
        await this.saveSeoSettings(patch.seoSettings);
      }
      const nowIso = new Date().toISOString();
      const {
        homeSlides: _omitSlides,
        seoSettings: _omitSeo,
        notifications: notifPayload,
        ...publicGeneralPayload
      } = normalized;

      const upserts = [
        {
          key: 'general_settings',
          value: publicGeneralPayload,
          updated_at: nowIso,
        },
        {
          key: 'admin_notification_settings',
          value: notifPayload || DEFAULT_GENERAL_STORE_SETTINGS.notifications,
          updated_at: nowIso,
        },
        {
          key: 'announcement_text',
          value: normalized.announcementText,
          updated_at: nowIso,
        },
        {
          key: 'free_shipping_threshold',
          value: normalized.freeShippingThreshold,
          updated_at: nowIso,
        },
        {
          key: 'support_phone',
          value: normalized.supportPhone,
          updated_at: nowIso,
        },
      ];
      const { error } = await supabase.from('store_settings').upsert(upserts);
      if (error) throw new Error(`Supabase save store settings failed: ${error.message}`);
      return this.getStoreSettings();
    },

    async resetGeneralStoreSettings() {
      const current = await this.getStoreSettings();
      return this.saveStoreSettings({
        ...DEFAULT_GENERAL_STORE_SETTINGS,
        seoSettings: current.seoSettings,
        updatedAt: new Date().toISOString(),
      });
    },

    async getSeoSettings() {
      const { data, error } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'seo_settings')
        .maybeSingle();
      if (error) throw new Error(`Supabase SEO settings failed: ${error.message}`);
      return normalizeSeoSettings(data?.value);
    },

    async saveSeoSettings(patch: Partial<SeoSettingsDTO>) {
      const current = await this.getSeoSettings();
      const merged = normalizeSeoSettings({
        ...current,
        ...patch,
        organization: patch.organization
          ? { ...current.organization, ...patch.organization }
          : current.organization,
        updatedAt: new Date().toISOString(),
      });
      const { error } = await supabase.from('store_settings').upsert({
        key: 'seo_settings',
        value: merged,
        updated_at: merged.updatedAt,
      });
      if (error) throw new Error(`Supabase save SEO settings failed: ${error.message}`);
      return merged;
    },

    async recordWebVital(sample) {
      const entry: CoreWebVitalsSampleDTO = {
        id: crypto.randomUUID(),
        name: sample.name,
        value: Number(sample.value),
        rating: sample.rating,
        path: String(sample.path || '/').slice(0, 200),
        deviceType: sample.deviceType || 'desktop',
        recordedAt: new Date().toISOString(),
      };
      try {
        const existing = await this.listWebVitals();
        const next = [entry, ...existing].slice(0, 250);
        await supabase.from('store_settings').upsert({
          key: 'cwv_samples',
          value: next,
          updated_at: entry.recordedAt,
        });
      } catch {
        // Non-fatal
      }
      return entry;
    },

    async listWebVitals() {
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'cwv_samples')
          .maybeSingle();
        return Array.isArray(data?.value) ? (data.value as CoreWebVitalsSampleDTO[]) : [];
      } catch {
        return [];
      }
    },

    async listHomeSlides() {
      const { data, error } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'home_hero_slides')
        .maybeSingle();
      if (error) throw new Error(`Supabase home slides failed: ${error.message}`);
      if (!data || !Array.isArray(data.value)) {
        return DEFAULT_DEV_HOME_SLIDES.map((s) => ({ ...s }));
      }
      return normalizeHomeSlidesList(data.value);
    },

    async saveHomeSlides(slides) {
      const normalized = normalizeHomeSlidesList(slides);
      const { error } = await supabase.from('store_settings').upsert({
        key: 'home_hero_slides',
        value: normalized,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(`Supabase save home slides failed: ${error.message}`);
      return normalized.map((s) => ({ ...s }));
    },

    async listProductReviews(productId: string, includeUnapproved = false) {
      let query = supabase
        .from('product_reviews')
        .select('*')
        .eq('product_id', productId);
      if (!includeUnapproved) {
        query = query.eq('is_approved', true);
      }
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase reviews failed: ${error.message}`);
      return (data || []).map((row) => mapSupabaseReviewRow(row as Record<string, unknown>, productId));
    },

    async createProductReview(review: ProductReviewDTO) {
      const baseInsert = {
        product_id: review.productId,
        author: review.author,
        rating: review.rating,
        comment: review.comment,
        verified: review.verified,
        is_approved: review.isApproved,
      };
      const extInsert: Record<string, unknown> = {
        ...baseInsert,
        ...(review.authorUsername ? { author_username: normalizeUsernameServer(review.authorUsername) } : {}),
        ...(review.userId && isUuid(review.userId) ? { user_id: review.userId } : {}),
      };

      let { data, error } = await supabase
        .from('product_reviews')
        .insert(extInsert)
        .select('*')
        .single();
      if (error && isSchemaColumnMismatch(error)) {
        const fbPayload = review.authorUsername
          ? { ...baseInsert, author_username: normalizeUsernameServer(review.authorUsername) }
          : baseInsert;
        let fb = await supabase.from('product_reviews').insert(fbPayload).select('*').single();
        if (fb.error && review.authorUsername && isSchemaColumnMismatch(fb.error)) {
          fb = await supabase.from('product_reviews').insert(baseInsert).select('*').single();
        }
        data = fb.data;
        error = fb.error;
      }
      if (error) {
        if (error.code === '23505') {
          throw new StoreOperationError('شما قبلاً دیدگاه خود را برای این محصول ثبت کرده‌اید.', 409);
        }
        throw new Error(`Supabase create review failed: ${error.message || 'no row returned'}`);
      }
      if (!data) {
        throw new Error('Supabase create review failed: no row returned');
      }
      const mapped = mapSupabaseReviewRow(data as Record<string, unknown>, review.productId);
      if (mapped.isApproved) {
        await this.recalculateProductRating(review.productId).catch(() => null);
      }
      return {
        ...mapped,
        dateLabel: 'هم‌اکنون',
        authorUsername: mapped.authorUsername || review.authorUsername,
      };
    },

    async listAllReviews(params = {}) {
      let query = supabase
        .from('product_reviews')
        .select('*')
        .order('created_at', { ascending: false });
      if (typeof params.isApproved === 'boolean') {
        query = query.eq('is_approved', params.isApproved);
      }
      if (params.productId && params.productId.trim()) {
        query = query.eq('product_id', params.productId.trim());
      }
      const { data, error } = await query;
      if (error) throw new Error(`Supabase list reviews failed: ${error.message}`);
      const mapped = (data || []).map((row) => mapSupabaseReviewRow(row as Record<string, unknown>));
      const total = mapped.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      return { reviews: mapped.slice(offset, offset + limit), total };
    },

    async findProductReviewById(reviewId: string) {
      const { data, error } = await supabase
        .from('product_reviews')
        .select('*')
        .eq('id', reviewId)
        .maybeSingle();
      if (error) throw new Error(`Supabase review lookup failed: ${error.message}`);
      return data ? mapSupabaseReviewRow(data as Record<string, unknown>) : null;
    },

    async moderateProductReview(reviewId: string, isApproved: boolean) {
      const { data, error } = await supabase
        .from('product_reviews')
        .update({ is_approved: isApproved })
        .eq('id', reviewId)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`Supabase moderate review failed: ${error.message}`);
      if (!data) return null;
      const mapped = mapSupabaseReviewRow(data as Record<string, unknown>);
      await this.recalculateProductRating(mapped.productId).catch(() => null);
      return mapped;
    },

    async deleteProductReview(reviewId: string) {
      const existing = await this.findProductReviewById(reviewId);
      if (!existing) return false;
      const { error } = await supabase.from('product_reviews').delete().eq('id', reviewId);
      if (error) throw new Error(`Supabase delete review failed: ${error.message}`);
      await this.recalculateProductRating(existing.productId).catch(() => null);
      return true;
    },

    async recalculateProductRating(productId: string) {
      const product = await this.findProductByIdOrSlug(productId);
      if (!product) return null;
      const { data, error } = await supabase
        .from('product_reviews')
        .select('rating')
        .eq('product_id', product.id)
        .eq('is_approved', true);
      if (error) throw new Error(`Supabase recalculate rating failed: ${error.message}`);
      const ratings = (data || [])
        .map((r) => Number((r as Record<string, unknown>).rating))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);
      const reviewCount = ratings.length;
      const rating =
        reviewCount > 0
          ? Math.round((ratings.reduce((acc, n) => acc + n, 0) / reviewCount) * 10) / 10
          : 0;
      await supabase
        .from('products')
        .update({
          rating,
          review_count: reviewCount,
          updated_at: new Date().toISOString(),
        })
        .eq('id', product.id);
      return { rating, reviewCount };
    },

    async getUserCart(userId: string) {
      try {
        const { data, error } = await supabase
          .from('cart_items')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true });
        if (!error && Array.isArray(data)) {
          return normalizeStoredCartItems(
            data.map((row: Record<string, unknown>) => ({
              id: String(row.id || ''),
              userId: String(row.user_id || userId),
              key: String(row.item_key || ''),
              productId: String(row.product_id || ''),
              variantId: row.variant_id ? String(row.variant_id) : null,
              sku: row.sku ? String(row.sku) : null,
              colorName: String(row.color || ''),
              colorHex: row.color_hex ? String(row.color_hex) : '#1e293b',
              storageLabel: String(row.storage || ''),
              warranty: String(row.warranty || ''),
              qty: Number(row.quantity || 1),
              createdAt: row.created_at ? String(row.created_at) : undefined,
              updatedAt: row.updated_at ? String(row.updated_at) : undefined,
            }))
          );
        }
        if (error && !isMissingRelationError(error)) {
          throw new Error(`Supabase get cart failed: ${error.message}`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Supabase get cart failed:')) {
          throw err;
        }
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', cartSettingKey(userId))
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          return normalizeStoredCartItems(data.value as StoredCartItemRecord[]);
        }
      } catch {
        // Ignore if store_settings is unavailable
      }
      return [];
    },

    async replaceUserCart(userId: string, items: StoredCartItemRecord[]) {
      const normalized = normalizeStoredCartItems(items);
      const nowIso = new Date().toISOString();
      try {
        const { error: delError } = await supabase
          .from('cart_items')
          .delete()
          .eq('user_id', userId);
        if (!delError) {
          if (normalized.length > 0) {
            const rows = normalized.map((item) => ({
              user_id: userId,
              item_key: item.key,
              product_id: item.productId,
              variant_id: item.variantId ?? null,
              sku: item.sku ?? null,
              color: item.colorName,
              color_hex: item.colorHex,
              storage: item.storageLabel,
              warranty: item.warranty,
              quantity: item.qty,
              updated_at: nowIso,
            }));
            const { error: insError } = await supabase.from('cart_items').insert(rows);
            if (insError && !isMissingRelationError(insError)) {
              throw new Error(`Supabase replace cart failed: ${insError.message}`);
            }
            if (!insError) {
              return normalized;
            }
          } else {
            return [];
          }
        } else if (!isMissingRelationError(delError)) {
          throw new Error(`Supabase clear cart failed: ${delError.message}`);
        }
      } catch (err) {
        if (
          err instanceof Error &&
          (err.message.startsWith('Supabase replace cart failed:') ||
            err.message.startsWith('Supabase clear cart failed:'))
        ) {
          throw err;
        }
      }
      await supabase.from('store_settings').upsert({
        key: cartSettingKey(userId),
        value: normalized,
        updated_at: nowIso,
      });
      return normalized;
    },

    async mergeUserCart(userId: string, guestItems: StoredCartItemRecord[]) {
      const existing = await this.getUserCart(userId);
      const merged = mergeStoredCartItems(existing, guestItems);
      return this.replaceUserCart(userId, merged);
    },

    async createSupportTicket(ticket: SupportTicketDTO) {
      const cleanEmail = ticket.email ? String(ticket.email).trim().toLowerCase() : '';
      const baseInsert: Record<string, unknown> = {
        ticket_code: ticket.ticketCode,
        full_name: ticket.fullName,
        phone: ticket.phone,
        department: ticket.department,
        order_code: ticket.orderCode || null,
        message: ticket.message,
        status: ticket.status,
      };
      const extInsert: Record<string, unknown> = {
        ...baseInsert,
        user_id: ticket.userId && isUuid(ticket.userId) ? ticket.userId : null,
        ...(cleanEmail ? { email: cleanEmail } : {}),
      };
      let { data, error } = await supabase
        .from('support_tickets')
        .insert(extInsert)
        .select('*')
        .single();
      if (error && isSchemaColumnMismatch(error)) {
        const noEmailInsert: Record<string, unknown> = {
          ...baseInsert,
          ...(ticket.userId && isUuid(ticket.userId) ? { user_id: ticket.userId } : {}),
        };
        const fb = await supabase.from('support_tickets').insert(noEmailInsert).select('*').single();
        if (fb.error && isSchemaColumnMismatch(fb.error)) {
          const fb2 = await supabase.from('support_tickets').insert(baseInsert).select('*').single();
          data = fb2.data;
          error = fb2.error;
        } else {
          data = fb.data;
          error = fb.error;
        }
      }
      if (error || !data) {
        throw new Error(`Supabase support ticket failed: ${error?.message || 'no row returned'}`);
      }
      const created: SupportTicketDTO = {
        id: String(data.id),
        userId: data.user_id ? String(data.user_id) : ticket.userId ?? null,
        ticketCode: String(data.ticket_code),
        fullName: String(data.full_name),
        phone: String(data.phone),
        email: data.email ? String(data.email) : cleanEmail || null,
        department: String(data.department),
        orderCode: data.order_code ? String(data.order_code) : '',
        message: String(data.message),
        status: (data.status as SupportTicketDTO['status']) || 'open',
        priority: data.priority ? String(data.priority) : undefined,
        assignedTo: data.assigned_to ? String(data.assigned_to) : null,
        internalNote: data.internal_note ? String(data.internal_note) : null,
        slaDueAt: data.sla_due_at ? String(data.sla_due_at) : null,
        adminReply: data.admin_reply ? String(data.admin_reply) : undefined,
        createdAt: formatPersianTimestamp(data.created_at),
        updatedAt: data.updated_at ? String(data.updated_at) : undefined,
      };
      if (cleanEmail && !data.email) {
        try {
          await supabase.from('store_settings').upsert({
            key: `ticket_email_${created.ticketCode.toUpperCase()}`,
            value: cleanEmail,
            updated_at: new Date().toISOString(),
          });
        } catch {
          // Non-fatal fallback email link
        }
      }
      if (ticket.userId && !data.user_id) {
        try {
          const key = `user_tickets_${ticket.userId}`;
          const existing = await supabase.from('store_settings').select('value').eq('key', key).maybeSingle();
          const list = Array.isArray(existing.data?.value) ? (existing.data.value as string[]) : [];
          await supabase.from('store_settings').upsert({
            key,
            value: Array.from(new Set([created.ticketCode, ...list])).slice(0, 100),
            updated_at: new Date().toISOString(),
          });
        } catch {
          // Non-fatal fallback link
        }
      }
      return created;
    },

    async listUserSupportTickets(userId: string, phone?: string) {
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        throw new Error(`Supabase list user tickets failed: ${error.message}`);
      }
      let fallbackCodes = new Set<string>();
      try {
        const key = `user_tickets_${userId}`;
        const fb = await supabase.from('store_settings').select('value').eq('key', key).maybeSingle();
        if (Array.isArray(fb.data?.value)) {
          fallbackCodes = new Set(fb.data.value.map((v) => String(v).toUpperCase()));
        }
      } catch {
        // Ignore
      }
      const cleanPhone = phone ? normalizePhone(phone) : '';
      return (data || [])
        .filter((row: Record<string, unknown>) => {
          if (row.user_id && String(row.user_id) === userId) return true;
          if (fallbackCodes.has(String(row.ticket_code || '').toUpperCase())) return true;
          if (cleanPhone && normalizePhone(String(row.phone || '')) === cleanPhone) return true;
          return false;
        })
        .map((row: Record<string, unknown>) => ({
          id: String(row.id),
          userId: row.user_id ? String(row.user_id) : null,
          ticketCode: String(row.ticket_code || ''),
          fullName: String(row.full_name || ''),
          phone: String(row.phone || ''),
          email: row.email ? String(row.email) : null,
          department: String(row.department || ''),
          orderCode: row.order_code ? String(row.order_code) : '',
          message: String(row.message || ''),
          status: (row.status as SupportTicketDTO['status']) || 'open',
          adminReply: row.admin_reply ? String(row.admin_reply) : undefined,
          createdAt: formatPersianTimestamp(row.created_at),
          updatedAt: row.updated_at ? String(row.updated_at) : undefined,
        }));
    },

    async listSupportTickets(params = {}) {
      const search = String(params.search || '').trim().toLowerCase();
      const status = String(params.status || '').trim();
      const page = Math.max(1, Number(params.page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 12));

      let query = supabase.from('support_tickets').select('*').order('created_at', { ascending: false });
      if (status) query = query.eq('status', status);
      const { data, error } = await query;
      if (error) {
        throw new Error(`Supabase list tickets failed: ${error.message}`);
      }
      let rows = (data || []).map((row: Record<string, unknown>) => ({
        id: String(row.id),
        userId: row.user_id ? String(row.user_id) : null,
        ticketCode: String(row.ticket_code || ''),
        fullName: String(row.full_name || ''),
        phone: String(row.phone || ''),
        email: row.email ? String(row.email) : null,
        department: String(row.department || ''),
        orderCode: row.order_code ? String(row.order_code) : '',
        message: String(row.message || ''),
        status: (row.status as SupportTicketDTO['status']) || 'open',
        priority: row.priority ? String(row.priority) : undefined,
        assignedTo: row.assigned_to ? String(row.assigned_to) : null,
        internalNote: row.internal_note ? String(row.internal_note) : null,
        slaDueAt: row.sla_due_at ? String(row.sla_due_at) : null,
        adminReply: row.admin_reply ? String(row.admin_reply) : undefined,
        createdAt: String(row.created_at || new Date().toISOString()),
        updatedAt: row.updated_at ? String(row.updated_at) : undefined,
      }));
      if (search) {
        rows = rows.filter((t) =>
          `${t.ticketCode} ${t.fullName} ${t.phone} ${t.email || ''} ${t.orderCode || ''} ${t.message}`
            .toLowerCase()
            .includes(search)
        );
      }
      const total = rows.length;
      return {
        tickets: rows.slice((page - 1) * pageSize, page * pageSize),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      };
    },

    async findSupportTicketByIdOrCode(idOrCode: string) {
      const clean = String(idOrCode || '').trim();
      if (!clean) return null;
      let query = supabase.from('support_tickets').select('*');
      query = isUuid(clean) ? query.eq('id', clean) : query.eq('ticket_code', clean.toUpperCase());
      const { data, error } = await query.maybeSingle();
      if (error) throw new Error(`Supabase find ticket failed: ${error.message}`);
      if (!data) return null;
      const row = data as Record<string, unknown>;
      let resolvedEmail = row.email ? String(row.email) : null;
      if (!resolvedEmail && row.ticket_code) {
        try {
          const fb = await supabase
            .from('store_settings')
            .select('value')
            .eq('key', `ticket_email_${String(row.ticket_code).toUpperCase()}`)
            .maybeSingle();
          if (typeof fb.data?.value === 'string' && fb.data.value) {
            resolvedEmail = fb.data.value;
          }
        } catch {
          // Ignore
        }
      }
      return {
        id: String(row.id),
        userId: row.user_id ? String(row.user_id) : null,
        ticketCode: String(row.ticket_code || ''),
        fullName: String(row.full_name || ''),
        phone: String(row.phone || ''),
        email: resolvedEmail,
        department: String(row.department || ''),
        orderCode: row.order_code ? String(row.order_code) : '',
        message: String(row.message || ''),
        status: (row.status as SupportTicketDTO['status']) || 'open',
        priority: row.priority ? String(row.priority) : undefined,
        assignedTo: row.assigned_to ? String(row.assigned_to) : null,
        internalNote: row.internal_note ? String(row.internal_note) : null,
        slaDueAt: row.sla_due_at ? String(row.sla_due_at) : null,
        adminReply: row.admin_reply ? String(row.admin_reply) : undefined,
        createdAt: String(row.created_at || new Date().toISOString()),
        updatedAt: row.updated_at ? String(row.updated_at) : undefined,
      };
    },

    async updateSupportTicket(idOrCode: string, patchInput) {
      const clean = String(idOrCode || '').trim();
      if (!clean) return null;
      const existing = await this.findSupportTicketByIdOrCode(clean);
      if (!existing || !existing.id) return null;

      const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patchInput.status !== undefined) dbPatch.status = patchInput.status;
      if (patchInput.priority !== undefined) dbPatch.priority = patchInput.priority;
      if (patchInput.assignedTo !== undefined) dbPatch.assigned_to = patchInput.assignedTo;
      if (patchInput.internalNote !== undefined) dbPatch.internal_note = patchInput.internalNote;
      if (patchInput.slaDueAt !== undefined) dbPatch.sla_due_at = patchInput.slaDueAt;
      if (patchInput.adminReply !== undefined) dbPatch.admin_reply = patchInput.adminReply;

      let { data, error } = await supabase
        .from('support_tickets')
        .update(dbPatch)
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error && isSchemaColumnMismatch(error)) {
        const basicPatch: Record<string, unknown> = { updated_at: dbPatch.updated_at };
        if (patchInput.status !== undefined) basicPatch.status = patchInput.status;
        if (patchInput.adminReply !== undefined) basicPatch.admin_reply = patchInput.adminReply;
        const fb = await supabase
          .from('support_tickets')
          .update(basicPatch)
          .eq('id', existing.id)
          .select('*')
          .single();
        data = fb.data;
        error = fb.error;
      }
      if (error || !data) {
        throw new Error(`Supabase update ticket failed: ${error?.message || 'no row returned'}`);
      }
      const row = data as Record<string, unknown>;
      return {
        id: String(row.id),
        userId: row.user_id ? String(row.user_id) : existing.userId ?? null,
        ticketCode: String(row.ticket_code || existing.ticketCode),
        fullName: String(row.full_name || existing.fullName),
        phone: String(row.phone || existing.phone),
        email: row.email ? String(row.email) : existing.email ?? null,
        department: String(row.department || existing.department),
        orderCode: row.order_code ? String(row.order_code) : '',
        message: String(row.message || existing.message),
        status: (row.status as SupportTicketDTO['status']) || 'open',
        priority: row.priority ? String(row.priority) : undefined,
        assignedTo: row.assigned_to ? String(row.assigned_to) : null,
        internalNote: row.internal_note ? String(row.internal_note) : null,
        slaDueAt: row.sla_due_at ? String(row.sla_due_at) : null,
        adminReply: row.admin_reply ? String(row.admin_reply) : undefined,
        createdAt: String(row.created_at || existing.createdAt),
        updatedAt: row.updated_at ? String(row.updated_at) : undefined,
      };
    },

    async subscribeNewsletter(contact: string) {
      const token = crypto.randomBytes(16).toString('hex');
      const contactType = contact.includes('@') ? 'email' : 'phone';
      let { error } = await supabase.from('newsletter_subscribers').insert({
        contact,
        contact_type: contactType,
        status: 'active',
        unsubscribe_token: token,
      });
      if (error && isSchemaColumnMismatch(error)) {
        const fb = await supabase.from('newsletter_subscribers').insert({ contact });
        error = fb.error;
      }
      if (error) {
        if (error.code === '23505') {
          try {
            const { data: existing } = await supabase
              .from('newsletter_subscribers')
              .select('status, unsubscribe_token')
              .eq('contact', contact)
              .maybeSingle();
            if (existing && existing.status === 'unsubscribed') {
              await supabase
                .from('newsletter_subscribers')
                .update({
                  status: 'active',
                  unsubscribed_at: null,
                  unsubscribe_token: existing.unsubscribe_token || token,
                })
                .eq('contact', contact);
              return {
                alreadySubscribed: false,
                unsubscribeToken: String(existing.unsubscribe_token || token),
              };
            }
            return {
              alreadySubscribed: true,
              unsubscribeToken: existing?.unsubscribe_token
                ? String(existing.unsubscribe_token)
                : undefined,
            };
          } catch {
            return { alreadySubscribed: true };
          }
        }
        throw new Error(`Supabase newsletter subscribe failed: ${error.message}`);
      }
      return { alreadySubscribed: false, unsubscribeToken: token };
    },

    async unsubscribeNewsletter(tokenOrContact: string) {
      const clean = tokenOrContact.trim();
      if (!clean) return false;
      try {
        const nowIso = new Date().toISOString();
        const byToken = await supabase
          .from('newsletter_subscribers')
          .update({ status: 'unsubscribed', unsubscribed_at: nowIso })
          .eq('unsubscribe_token', clean)
          .select('id');
        if (!byToken.error && Array.isArray(byToken.data) && byToken.data.length > 0) {
          return true;
        }
        const byContact = await supabase
          .from('newsletter_subscribers')
          .update({ status: 'unsubscribed', unsubscribed_at: nowIso })
          .eq('contact', clean)
          .select('id');
        if (!byContact.error && Array.isArray(byContact.data) && byContact.data.length > 0) {
          return true;
        }
        if (byToken.error && isSchemaColumnMismatch(byToken.error)) {
          const delRes = await supabase
            .from('newsletter_subscribers')
            .delete()
            .eq('contact', clean)
            .select('id');
          return !delRes.error && Array.isArray(delRes.data) && delRes.data.length > 0;
        }
      } catch {
        // Ignore
      }
      return false;
    },

    async listCustomers(params = {}) {
      const [usersRes, ordersRes] = await Promise.all([
        supabase.from('app_users').select('*').order('created_at', { ascending: false }),
        supabase.from('orders').select('order_code, user_id, total_amount, status'),
      ]);
      if (usersRes.error) {
        throw new Error(`Supabase list customers failed: ${usersRes.error.message}`);
      }
      if (ordersRes.error) {
        throw new Error(`Supabase list customer orders failed: ${ordersRes.error.message}`);
      }

      const ordersMapped = (ordersRes.data || []).map((row) =>
        mapSupabaseOrderRow(row as Record<string, unknown>)
      );
      const statsMap = buildCustomerStatsMap(ordersMapped);

      let customers = (
        await Promise.all(
          (usersRes.data || []).map((row) =>
            hydrateUserExtrasFallback(
              row as Record<string, unknown>,
              mapSupabaseUserRow(row as Record<string, unknown>)
            )
          )
        )
      ).map((u) => toAdminCustomer(u, statsMap.get(u.id)));

      if (params.search && params.search.trim()) {
        const q = params.search.trim().toLowerCase().replace(/^@+/, '');
        customers = customers.filter(
          (c) =>
            c.email.toLowerCase().includes(q) ||
            (c.username && c.username.toLowerCase().includes(q)) ||
            c.fullName.toLowerCase().includes(q) ||
            normalizePhone(c.phone).includes(normalizePhone(q))
        );
      }

      const total = customers.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      return { customers: customers.slice(offset, offset + limit), total };
    },

    async getCustomerByIdWithOrders(userId: string) {
      const user = await this.findUserById(userId);
      if (!user) return null;
      const orders = await this.listUserOrders(userId);
      const totalSpent = orders
        .filter((o) => o.status !== 'cancelled' && o.status !== 'expired')
        .reduce((acc, o) => acc + o.totalAmount, 0);
      return {
        customer: toAdminCustomer(user, { count: orders.length, totalSpent }),
        orders,
      };
    },

    async createAuditLog(entry: AuditLogInput) {
      const safeDetails = sanitizeAuditDetails(entry.details);
      const nowIso = new Date().toISOString();

      const candidatePayloads: Array<Record<string, unknown>> = [
        {
          admin_user_id: entry.adminUserId,
          admin_email: entry.adminEmail,
          action: entry.action,
          entity_type: entry.entityType,
          entity_id: entry.entityId,
          details: safeDetails,
        },
        {
          actor_id: entry.adminUserId,
          actor_email: entry.adminEmail,
          action: entry.action,
          resource_type: entry.entityType,
          resource_id: entry.entityId,
          metadata: safeDetails,
        },
        {
          user_id: entry.adminUserId,
          action: entry.action,
          entity_type: entry.entityType,
          entity_id: entry.entityId,
          details: { adminEmail: entry.adminEmail, ...safeDetails },
        },
        {
          admin_id: entry.adminUserId,
          action: entry.action,
          target_type: entry.entityType,
          target_id: entry.entityId,
          details: { adminEmail: entry.adminEmail, ...safeDetails },
        },
      ];

      let lastErr: { code?: string; message?: string } | null = null;
      for (const payload of candidatePayloads) {
        const { data, error } = await supabase
          .from('admin_audit_logs')
          .insert(payload)
          .select('*')
          .single();
        if (!error && data) {
          return mapSupabaseAuditRow(data as Record<string, unknown>);
        }
        lastErr = error;
        if (!isSchemaColumnMismatch(error)) {
          break;
        }
      }

      // Never crash primary admin action if audit schema differs unexpectedly, but surface detail in logs
      console.error('[AuditLog Insert Warning]', lastErr?.message || 'unknown audit log error');
      return {
        id: crypto.randomUUID(),
        adminUserId: entry.adminUserId,
        adminEmail: entry.adminEmail,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        details: safeDetails,
        createdAt: nowIso,
      };
    },

    async listAuditLogs(params = {}) {
      const { data, error } = await supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(`Supabase list audit logs failed: ${error.message}`);

      let logs = (data || []).map((row) => mapSupabaseAuditRow(row as Record<string, unknown>));
      if (params.action && params.action.trim()) {
        const act = params.action.trim().toLowerCase();
        logs = logs.filter((l) => l.action.toLowerCase().includes(act));
      }
      if (params.entityType && params.entityType.trim()) {
        const et = params.entityType.trim().toLowerCase();
        logs = logs.filter((l) => l.entityType.toLowerCase() === et);
      }

      const total = logs.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      return { logs: logs.slice(offset, offset + limit), total };
    },

    async getDashboardStats() {
      const [productsRes, ordersRes, usersRes] = await Promise.all([
        supabase.from('products').select('id, in_stock, stock_count'),
        supabase
          .from('orders')
          .select('order_code, customer_name, total_amount, status, created_at')
          .order('created_at', { ascending: false }),
        supabase.from('app_users').select('id, role'),
      ]);

      if (productsRes.error) throw new Error(`Supabase stats products failed: ${productsRes.error.message}`);
      if (ordersRes.error) throw new Error(`Supabase stats orders failed: ${ordersRes.error.message}`);
      if (usersRes.error) throw new Error(`Supabase stats users failed: ${usersRes.error.message}`);

      const productsRows = productsRes.data || [];
      const ordersRows = ordersRes.data || [];
      const usersRows = usersRes.data || [];

      let totalRevenue = 0;
      let pendingOrders = 0;
      let preparingOrders = 0;
      let shippedOrders = 0;
      let deliveredOrders = 0;
      let cancelledOrders = 0;
      let expiredOrders = 0;

      for (const row of ordersRows) {
        const status = normalizeOrderStatus(row.status);
        if (status !== 'cancelled' && status !== 'expired') {
          totalRevenue += Number(row.total_amount || 0);
        }
        if (status === 'paid') pendingOrders += 1;
        if (status === 'preparing') preparingOrders += 1;
        if (status === 'shipped') shippedOrders += 1;
        if (status === 'delivered') deliveredOrders += 1;
        if (status === 'cancelled') cancelledOrders += 1;
        if (status === 'expired') expiredOrders += 1;
      }

      let outOfStockProducts = 0;
      let lowStockProducts = 0;
      for (const row of productsRows) {
        const stock = Number(row.stock_count ?? 0);
        const inStock = row.in_stock === true && stock > 0;
        if (!inStock) outOfStockProducts += 1;
        else if (stock <= 3) lowStockProducts += 1;
      }

      let adminUsersCount = 0;
      for (const row of usersRows) {
        if (normalizeRole(row.role) === 'admin') adminUsersCount += 1;
      }

      return {
        totalRevenue,
        totalOrders: ordersRows.length,
        pendingOrders,
        preparingOrders,
        shippedOrders,
        deliveredOrders,
        cancelledOrders,
        expiredOrders,
        totalProducts: productsRows.length,
        outOfStockProducts,
        lowStockProducts,
        totalCustomers: usersRows.length,
        adminUsersCount,
        recentOrders: ordersRows.slice(0, 5).map((row) => ({
          orderCode: String(row.order_code || ''),
          customerName: String(row.customer_name || ''),
          totalAmount: Number(row.total_amount || 0),
          status: normalizeOrderStatus(row.status),
          createdAt: formatPersianTimestamp(row.created_at),
        })),
      };
    },

    async listRoles() {
      try {
        const { data, error } = await supabase
          .from('auth_roles')
          .select('*')
          .order('created_at', { ascending: true });
        if (!error && Array.isArray(data) && data.length > 0) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            name: String(r.name),
            titleFa: String(r.title_fa || r.name),
            description: r.description ? String(r.description) : undefined,
            isSystem: r.is_system !== false,
            createdAt: r.created_at ? String(r.created_at) : undefined,
          }));
        }
      } catch {
        // Fallback below
      }
      return DEFAULT_DEV_ROLES.map((r) => ({ ...r }));
    },

    async listWarranties(includeInactive = false) {
      try {
        const q = supabase.from('warranties').select('*').order('duration_months', { ascending: false });
        const { data, error } = includeInactive ? await q : await q.eq('is_active', true);
        if (!error && Array.isArray(data) && data.length > 0) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            providerName: normalizeLegacyStoreCopy(String(r.provider_name || '')),
            durationMonths: Number(r.duration_months ?? 18),
            coverageFa: normalizeLegacyStoreCopy(String(r.coverage_fa || '')),
            termsUrl: r.terms_url ? String(r.terms_url) : null,
            isActive: r.is_active !== false,
          }));
        }
      } catch {
        // Fallback below
      }
      return DEFAULT_DEV_WARRANTIES.filter((w) => includeInactive || w.isActive).map((w) => ({ ...w }));
    },

    async upsertWarranty(warranty: WarrantyDTO) {
      const payload: Record<string, unknown> = {
        provider_name: warranty.providerName,
        duration_months: warranty.durationMonths,
        coverage_fa: warranty.coverageFa,
        terms_url: warranty.termsUrl ?? null,
        is_active: warranty.isActive,
      };
      if (isUuid(warranty.id)) {
        payload.id = warranty.id;
      }
      const { data, error } = await supabase
        .from('warranties')
        .upsert(payload, { onConflict: isUuid(warranty.id) ? 'id' : 'provider_name' })
        .select('*')
        .single();
      if (error) {
        if (isMissingRelationError(error)) {
          return { ...warranty, id: warranty.id || crypto.randomUUID() };
        }
        throw new Error(`Supabase upsert warranty failed: ${error.message}`);
      }
      return {
        id: String(data.id),
        providerName: String(data.provider_name),
        durationMonths: Number(data.duration_months ?? 18),
        coverageFa: String(data.coverage_fa || ''),
        termsUrl: data.terms_url ? String(data.terms_url) : null,
        isActive: data.is_active !== false,
      };
    },

    async deleteWarranty(id: string) {
      const { error } = await supabase.from('warranties').delete().eq('id', id);
      if (error) {
        if (isMissingRelationError(error)) return false;
        throw new Error(`Supabase delete warranty failed: ${error.message}`);
      }
      return true;
    },

    async listAttributes(categoryId?: string) {
      try {
        const [attrRes, catAttrRes] = await Promise.all([
          supabase.from('attribute_definitions').select('*').order('sort_order', { ascending: true }),
          supabase.from('category_attributes').select('category_id, attribute_id'),
        ]);
        if (!attrRes.error && Array.isArray(attrRes.data) && attrRes.data.length > 0) {
          const catMap = new Map<string, string[]>();
          if (!catAttrRes.error && Array.isArray(catAttrRes.data)) {
            for (const row of catAttrRes.data as Array<{ category_id?: unknown; attribute_id?: unknown }>) {
              const aid = String(row.attribute_id || '');
              const cid = String(row.category_id || '');
              if (aid && cid) {
                const arr = catMap.get(aid) || [];
                arr.push(cid);
                catMap.set(aid, arr);
              }
            }
          }
          const mapped: AttributeDefinitionDTO[] = attrRes.data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            code: String(r.code),
            nameFa: String(r.name_fa || ''),
            nameEn: String(r.name_en || ''),
            dataType: (r.data_type as AttributeDefinitionDTO['dataType']) || 'text',
            unit: r.unit ? String(r.unit) : null,
            isFilterable: r.is_filterable !== false,
            sortOrder: Number(r.sort_order ?? 0),
            categoryIds: catMap.get(String(r.id)) || [],
          }));
          return mergeDefaultAttributeDefinitions(mapped, categoryId);
        }
      } catch {
        // Fallback below
      }
      return mergeDefaultAttributeDefinitions([], categoryId);
    },

    async upsertAttribute(attr: AttributeDefinitionDTO) {
      const payload: Record<string, unknown> = {
        code: attr.code,
        name_fa: attr.nameFa,
        name_en: attr.nameEn,
        data_type: attr.dataType,
        unit: attr.unit ?? null,
        is_filterable: attr.isFilterable,
        sort_order: attr.sortOrder,
      };
      if (isUuid(attr.id)) {
        payload.id = attr.id;
      }
      const { data, error } = await supabase
        .from('attribute_definitions')
        .upsert(payload, { onConflict: isUuid(attr.id) ? 'id' : 'code' })
        .select('*')
        .single();
      if (error) {
        if (isMissingRelationError(error)) return { ...attr, id: attr.id || crypto.randomUUID() };
        throw new Error(`Supabase upsert attribute failed: ${error.message}`);
      }
      const savedId = String(data.id);
      if (Array.isArray(attr.categoryIds)) {
        await supabase.from('category_attributes').delete().eq('attribute_id', savedId);
        if (attr.categoryIds.length > 0) {
          await supabase.from('category_attributes').insert(
            attr.categoryIds.map((cid) => ({ category_id: cid, attribute_id: savedId, is_required: false }))
          );
        }
      }
      return {
        id: savedId,
        code: String(data.code),
        nameFa: String(data.name_fa),
        nameEn: String(data.name_en),
        dataType: (data.data_type as AttributeDefinitionDTO['dataType']) || 'text',
        unit: data.unit ? String(data.unit) : null,
        isFilterable: data.is_filterable !== false,
        sortOrder: Number(data.sort_order ?? 0),
        categoryIds: attr.categoryIds || [],
      };
    },

    async deleteAttribute(idOrCode: string) {
      const clean = idOrCode.trim();
      const q = isUuid(clean)
        ? supabase.from('attribute_definitions').delete().eq('id', clean)
        : supabase.from('attribute_definitions').delete().eq('code', clean);
      const { error } = await q;
      if (error) {
        if (isMissingRelationError(error)) return false;
        throw new Error(`Supabase delete attribute failed: ${error.message}`);
      }
      return true;
    },

    async listProductAttributes(productId: string) {
      try {
        const [valsRes, defs] = await Promise.all([
          supabase.from('product_attribute_values').select('*').eq('product_id', productId),
          this.listAttributes(),
        ]);
        if (!valsRes.error && Array.isArray(valsRes.data) && valsRes.data.length > 0) {
          const defById = new Map(defs.map((d) => [d.id, d]));
          const mapped: ProductAttributeValueDTO[] = [];
          for (const row of valsRes.data as Array<Record<string, unknown>>) {
            const def = defById.get(String(row.attribute_id || ''));
            if (!def) continue;
            const valueText = row.value_text !== null && row.value_text !== undefined ? String(row.value_text) : null;
            const valueNumber =
              row.value_number !== null && row.value_number !== undefined ? Number(row.value_number) : null;
            const valueBoolean =
              typeof row.value_boolean === 'boolean' ? row.value_boolean : null;
            mapped.push({
              id: String(row.id),
              productId,
              attributeId: def.id,
              code: def.code,
              nameFa: def.nameFa,
              nameEn: def.nameEn,
              dataType: def.dataType,
              unit: def.unit,
              valueText,
              valueNumber,
              valueBoolean,
              displayValue: formatAttributeDisplayValue(def, { valueText, valueNumber, valueBoolean }),
            });
          }
          mapped.sort((a, b) => {
            const da = defById.get(a.attributeId)?.sortOrder ?? 99;
            const db = defById.get(b.attributeId)?.sortOrder ?? 99;
            return da - db;
          });
          return mapped;
        }
      } catch {
        // Fallback to seeded attributes if table missing or empty
      }
      const seeded = DEFAULT_DEV_PRODUCT_ATTRIBUTES[productId] || [];
      if (seeded.length === 0) return [];
      const defsByCode = new Map(DEFAULT_DEV_ATTRIBUTES.map((d) => [d.code, d]));
      return seeded
        .map((entry) => {
          const def = defsByCode.get(entry.code);
          if (!def) return null;
          return {
            productId,
            attributeId: def.id,
            code: def.code,
            nameFa: def.nameFa,
            nameEn: def.nameEn,
            dataType: def.dataType,
            unit: def.unit,
            valueText: entry.valueText ?? null,
            valueNumber: entry.valueNumber ?? null,
            valueBoolean: entry.valueBoolean ?? null,
            displayValue: formatAttributeDisplayValue(def, entry),
          } as ProductAttributeValueDTO;
        })
        .filter((x): x is ProductAttributeValueDTO => Boolean(x));
    },

    async setProductAttributes(productId, values) {
      const defs = await this.listAttributes();
      const byId = new Map(defs.map((d) => [d.id, d]));
      const byCode = new Map(defs.map((d) => [d.code.toLowerCase(), d]));
      const rows: Array<Record<string, unknown>> = [];
      for (const item of values) {
        const def =
          (item.attributeId ? byId.get(item.attributeId) : undefined) ||
          (item.attributeCode ? byCode.get(item.attributeCode.trim().toLowerCase()) : undefined);
        if (!def) continue;
        rows.push({
          product_id: productId,
          attribute_id: def.id,
          value_text: item.valueText ?? null,
          value_number:
            typeof item.valueNumber === 'number' && Number.isFinite(item.valueNumber) ? item.valueNumber : null,
          value_boolean: typeof item.valueBoolean === 'boolean' ? item.valueBoolean : null,
        });
      }
      const delRes = await supabase.from('product_attribute_values').delete().eq('product_id', productId);
      if (delRes.error && !isMissingRelationError(delRes.error)) {
        throw new Error(`Supabase clear product attributes failed: ${delRes.error.message}`);
      }
      if (rows.length > 0) {
        const insRes = await supabase.from('product_attribute_values').insert(rows);
        if (insRes.error && !isMissingRelationError(insRes.error)) {
          throw new Error(`Supabase insert product attributes failed: ${insRes.error.message}`);
        }
      }
      return this.listProductAttributes(productId);
    },

    async listProductVariants(productId: string, includeUnpublished = false) {
      try {
        const q = supabase
          .from('product_variants')
          .select('*')
          .eq('product_id', productId)
          .order('price_toman', { ascending: true });
        const { data, error } = includeUnpublished ? await q : await q.eq('is_published', true);
        if (!error && Array.isArray(data) && data.length > 0) {
          const [warranties, stockRows] = await Promise.all([
            this.listWarranties(true),
            supabase
              .from('warehouse_stock')
              .select('variant_id, quantity_on_hand, reserved_qty')
              .in(
                'variant_id',
                data.map((r: Record<string, unknown>) => String(r.id))
              ),
          ]);
          const wMap = new Map(warranties.map((w) => [w.id, w]));
          const stockMap = new Map<string, number>();
          if (!stockRows.error && Array.isArray(stockRows.data)) {
            for (const s of stockRows.data as Array<Record<string, unknown>>) {
              const vid = String(s.variant_id || '');
              const avail = Math.max(0, Number(s.quantity_on_hand ?? 0) - Number(s.reserved_qty ?? 0));
              stockMap.set(vid, (stockMap.get(vid) || 0) + avail);
            }
          }
          return data.map((row: Record<string, unknown>) => {
            const wid = row.warranty_id ? String(row.warranty_id) : null;
            const w = wid ? wMap.get(wid) : undefined;
            const id = String(row.id);
            return {
              id,
              productId: String(row.product_id),
              warrantyId: wid,
              warrantyName: w?.providerName,
              warrantyDurationMonths: w?.durationMonths,
              warrantyCoverageFa: w?.coverageFa,
              sku: String(row.sku),
              barcode: row.barcode ? String(row.barcode) : null,
              partNumber: row.part_number ? String(row.part_number) : null,
              colorNameFa: String(row.color_name_fa || ''),
              colorNameEn: row.color_name_en ? String(row.color_name_en) : null,
              colorHex: String(row.color_hex || '#1e293b'),
              storage: row.storage ? String(row.storage) : null,
              ram: row.ram ? String(row.ram) : null,
              simType: row.sim_type ? String(row.sim_type) : null,
              priceToman: Number(row.price_toman || 0),
              originalPriceToman:
                row.original_price_toman !== null && row.original_price_toman !== undefined
                  ? Number(row.original_price_toman)
                  : null,
              costPriceToman:
                row.cost_price_toman !== null && row.cost_price_toman !== undefined
                  ? Number(row.cost_price_toman)
                  : null,
              availableStock: stockMap.has(id) ? stockMap.get(id) : undefined,
              isPublished: row.is_published !== false,
              createdAt: row.created_at ? String(row.created_at) : undefined,
              updatedAt: row.updated_at ? String(row.updated_at) : undefined,
            };
          });
        }
      } catch {
        // Fallback below
      }
      return DEFAULT_DEV_VARIANTS.filter(
        (v) => v.productId === productId && (includeUnpublished || v.isPublished)
      ).map((v) => ({ ...v }));
    },

    async findVariantByIdOrSku(idOrSku: string) {
      const clean = idOrSku.trim();
      try {
        const q = isUuid(clean)
          ? supabase.from('product_variants').select('*').eq('id', clean).maybeSingle()
          : supabase.from('product_variants').select('*').ilike('sku', clean).maybeSingle();
        const { data, error } = await q;
        if (!error && data) {
          const list = await this.listProductVariants(String(data.product_id), true);
          return list.find((v) => v.id === String(data.id)) || null;
        }
      } catch {
        // Fallback below
      }
      const match = DEFAULT_DEV_VARIANTS.find(
        (v) => v.id === clean || v.sku.toLowerCase() === clean.toLowerCase()
      );
      return match ? { ...match } : null;
    },

    async upsertProductVariant(variant: ProductVariantDTO) {
      const payload: Record<string, unknown> = {
        product_id: variant.productId,
        warranty_id: isUuid(variant.warrantyId) ? variant.warrantyId : null,
        sku: variant.sku.trim().toUpperCase(),
        barcode: variant.barcode ?? null,
        part_number: variant.partNumber ?? null,
        color_name_fa: variant.colorNameFa,
        color_name_en: variant.colorNameEn ?? null,
        color_hex: variant.colorHex || '#1e293b',
        storage: variant.storage ?? null,
        ram: variant.ram ?? null,
        sim_type: variant.simType ?? null,
        price_toman: Math.round(variant.priceToman),
        original_price_toman: variant.originalPriceToman ? Math.round(variant.originalPriceToman) : null,
        cost_price_toman: variant.costPriceToman ? Math.round(variant.costPriceToman) : null,
        is_published: variant.isPublished !== false,
        updated_at: new Date().toISOString(),
      };
      if (isUuid(variant.id)) {
        payload.id = variant.id;
      }
      const { data, error } = await supabase
        .from('product_variants')
        .upsert(payload, { onConflict: isUuid(variant.id) ? 'id' : 'sku' })
        .select('*')
        .single();
      if (error) {
        if (isMissingRelationError(error)) {
          return { ...variant, id: variant.id || crypto.randomUUID() };
        }
        throw new Error(`Supabase upsert variant failed: ${error.message}`);
      }
      const list = await this.listProductVariants(String(data.product_id), true);
      return list.find((v) => v.id === String(data.id)) || { ...variant, id: String(data.id) };
    },

    async deleteProductVariant(variantId: string) {
      const { error } = await supabase.from('product_variants').delete().eq('id', variantId);
      if (error) {
        if (isMissingRelationError(error)) return false;
        throw new Error(`Supabase delete variant failed: ${error.message}`);
      }
      return true;
    },

    async listWarehouses(includeInactive = false) {
      try {
        const q = supabase.from('warehouses').select('*').order('created_at', { ascending: true });
        const { data, error } = includeInactive ? await q : await q.eq('is_active', true);
        if (!error && Array.isArray(data) && data.length > 0) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            code: String(r.code),
            nameFa: String(r.name_fa || ''),
            city: String(r.city || 'تهران'),
            addressFa: r.address_fa ? String(r.address_fa) : null,
            isActive: r.is_active !== false,
            createdAt: r.created_at ? String(r.created_at) : undefined,
          }));
        }
      } catch {
        // Fallback below
      }
      return DEFAULT_DEV_WAREHOUSES.filter((w) => includeInactive || w.isActive).map((w) => ({ ...w }));
    },

    async upsertWarehouse(warehouse: WarehouseDTO) {
      const payload: Record<string, unknown> = {
        code: warehouse.code.trim().toUpperCase(),
        name_fa: warehouse.nameFa,
        city: warehouse.city,
        address_fa: warehouse.addressFa ?? null,
        is_active: warehouse.isActive,
      };
      if (isUuid(warehouse.id)) {
        payload.id = warehouse.id;
      }
      const { data, error } = await supabase
        .from('warehouses')
        .upsert(payload, { onConflict: isUuid(warehouse.id) ? 'id' : 'code' })
        .select('*')
        .single();
      if (error) {
        if (isMissingRelationError(error)) {
          return { ...warehouse, id: warehouse.id || crypto.randomUUID() };
        }
        throw new Error(`Supabase upsert warehouse failed: ${error.message}`);
      }
      return {
        id: String(data.id),
        code: String(data.code),
        nameFa: String(data.name_fa),
        city: String(data.city),
        addressFa: data.address_fa ? String(data.address_fa) : null,
        isActive: data.is_active !== false,
        createdAt: data.created_at ? String(data.created_at) : undefined,
      };
    },

    async listWarehouseStock(filters = {}) {
      try {
        let q = supabase.from('warehouse_stock').select('*');
        if (filters.warehouseId) q = q.eq('warehouse_id', filters.warehouseId);
        if (filters.variantId) q = q.eq('variant_id', filters.variantId);
        const { data, error } = await q;
        if (!error && Array.isArray(data)) {
          const [warehouses, variantsRes] = await Promise.all([
            this.listWarehouses(true),
            supabase.from('product_variants').select('id, product_id, sku'),
          ]);
          const whMap = new Map(warehouses.map((w) => [w.id, w]));
          const varMap = new Map<string, { productId: string; sku: string }>();
          if (!variantsRes.error && Array.isArray(variantsRes.data)) {
            for (const v of variantsRes.data as Array<Record<string, unknown>>) {
              varMap.set(String(v.id), { productId: String(v.product_id), sku: String(v.sku) });
            }
          }
          let mapped: WarehouseStockDTO[] = data.map((row: Record<string, unknown>) => {
            const wh = whMap.get(String(row.warehouse_id));
            const vr = varMap.get(String(row.variant_id));
            const onHand = Number(row.quantity_on_hand ?? 0);
            const reserved = Number(row.reserved_qty ?? 0);
            const available = Math.max(0, onHand - reserved);
            const minAlert = Number(row.min_stock_alert ?? 3);
            return {
              id: String(row.id),
              warehouseId: String(row.warehouse_id),
              warehouseCode: wh?.code,
              warehouseNameFa: wh?.nameFa,
              variantId: String(row.variant_id),
              productId: vr?.productId,
              sku: vr?.sku,
              shelfLocation: row.shelf_location ? String(row.shelf_location) : null,
              quantityOnHand: onHand,
              reservedQty: reserved,
              availableQty: available,
              minStockAlert: minAlert,
              isLowStock: available <= minAlert,
              updatedAt: row.updated_at ? String(row.updated_at) : undefined,
            };
          });
          if (filters.productId) {
            mapped = mapped.filter((s) => s.productId === filters.productId);
          }
          if (filters.lowStockOnly) {
            mapped = mapped.filter((s) => s.isLowStock);
          }
          return mapped;
        }
      } catch {
        // Fallback below
      }
      return [];
    },

    async recordStockMovement(input: StockMovementInput) {
      if (input.idempotencyKey && input.idempotencyKey.trim()) {
        const { data: existingMov } = await supabase
          .from('stock_movements')
          .select('*')
          .eq('idempotency_key', input.idempotencyKey.trim())
          .maybeSingle();
        if (existingMov) {
          const stocks = await this.listWarehouseStock({
            warehouseId: String(existingMov.warehouse_id),
            variantId: String(existingMov.variant_id),
          });
          const stock = stocks[0] || {
            id: '',
            warehouseId: String(existingMov.warehouse_id),
            variantId: String(existingMov.variant_id),
            quantityOnHand: Number(existingMov.balance_after ?? 0),
            reservedQty: 0,
            availableQty: Number(existingMov.balance_after ?? 0),
            minStockAlert: 3,
            isLowStock: false,
          };
          return {
            movement: {
              id: String(existingMov.id),
              warehouseId: String(existingMov.warehouse_id),
              variantId: String(existingMov.variant_id),
              movementType: existingMov.movement_type as StockMovementType,
              quantityChange: Number(existingMov.quantity_change),
              balanceAfter: Number(existingMov.balance_after),
              referenceType: existingMov.reference_type ? String(existingMov.reference_type) : null,
              referenceId: existingMov.reference_id ? String(existingMov.reference_id) : null,
              idempotencyKey: existingMov.idempotency_key ? String(existingMov.idempotency_key) : null,
              noteFa: existingMov.note_fa ? String(existingMov.note_fa) : null,
              createdBy: existingMov.created_by ? String(existingMov.created_by) : null,
              createdAt: String(existingMov.created_at),
            },
            stock,
            deduplicated: true,
          };
        }
      }

      const { data: existingStock, error: fetchErr } = await supabase
        .from('warehouse_stock')
        .select('*')
        .eq('warehouse_id', input.warehouseId)
        .eq('variant_id', input.variantId)
        .maybeSingle();
      if (fetchErr) {
        throw new Error(`Supabase stock lookup failed: ${fetchErr.message}`);
      }

      const currentOnHand = existingStock ? Number(existingStock.quantity_on_hand ?? 0) : 0;
      const reservedQty = existingStock ? Number(existingStock.reserved_qty ?? 0) : 0;
      const calc = applyStockMovementDelta(currentOnHand, reservedQty, input.quantityChange);
      if (!calc.ok) {
        throw new StockMovementError(calc.error, calc.statusCode);
      }

      const { data: savedStock, error: upsertErr } = await supabase
        .from('warehouse_stock')
        .upsert(
          {
            ...(existingStock?.id ? { id: existingStock.id } : {}),
            warehouse_id: input.warehouseId,
            variant_id: input.variantId,
            shelf_location:
              input.shelfLocation !== undefined
                ? input.shelfLocation
                : existingStock?.shelf_location ?? null,
            quantity_on_hand: calc.balanceAfter,
            reserved_qty: reservedQty,
            min_stock_alert:
              typeof input.minStockAlert === 'number'
                ? input.minStockAlert
                : Number(existingStock?.min_stock_alert ?? 3),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'warehouse_id,variant_id' }
        )
        .select('*')
        .single();
      if (upsertErr || !savedStock) {
        throw new Error(`Supabase warehouse_stock update failed: ${upsertErr?.message || 'no row'}`);
      }

      const { data: savedMov, error: movErr } = await supabase
        .from('stock_movements')
        .insert({
          warehouse_id: input.warehouseId,
          variant_id: input.variantId,
          movement_type: input.movementType,
          quantity_change: Math.trunc(input.quantityChange),
          balance_after: calc.balanceAfter,
          reference_type: input.referenceType ?? null,
          reference_id: input.referenceId ?? null,
          idempotency_key: input.idempotencyKey?.trim() || null,
          note_fa: input.noteFa ?? null,
          created_by: isUuid(input.createdBy) ? input.createdBy : null,
        })
        .select('*')
        .single();
      if (movErr || !savedMov) {
        throw new Error(`Supabase stock_movements insert failed: ${movErr?.message || 'no row'}`);
      }

      // Sync aggregate stock back to parent products.stock_count
      try {
        const variant = await this.findVariantByIdOrSku(input.variantId);
        if (variant) {
          const allStocks = await this.listWarehouseStock({ productId: variant.productId });
          const totalAvail = allStocks.reduce((acc, s) => acc + s.availableQty, 0);
          await this.updateProductInventory(variant.productId, totalAvail, totalAvail > 0);
        }
      } catch {
        // Non-fatal sync
      }

      const onHand = Number(savedStock.quantity_on_hand ?? 0);
      const resQty = Number(savedStock.reserved_qty ?? 0);
      const avail = Math.max(0, onHand - resQty);
      const minAlert = Number(savedStock.min_stock_alert ?? 3);

      return {
        movement: {
          id: String(savedMov.id),
          warehouseId: String(savedMov.warehouse_id),
          variantId: String(savedMov.variant_id),
          movementType: savedMov.movement_type as StockMovementType,
          quantityChange: Number(savedMov.quantity_change),
          balanceAfter: Number(savedMov.balance_after),
          referenceType: savedMov.reference_type ? String(savedMov.reference_type) : null,
          referenceId: savedMov.reference_id ? String(savedMov.reference_id) : null,
          idempotencyKey: savedMov.idempotency_key ? String(savedMov.idempotency_key) : null,
          noteFa: savedMov.note_fa ? String(savedMov.note_fa) : null,
          createdBy: savedMov.created_by ? String(savedMov.created_by) : null,
          createdAt: String(savedMov.created_at),
        },
        stock: {
          id: String(savedStock.id),
          warehouseId: String(savedStock.warehouse_id),
          variantId: String(savedStock.variant_id),
          shelfLocation: savedStock.shelf_location ? String(savedStock.shelf_location) : null,
          quantityOnHand: onHand,
          reservedQty: resQty,
          availableQty: avail,
          minStockAlert: minAlert,
          isLowStock: avail <= minAlert,
          updatedAt: savedStock.updated_at ? String(savedStock.updated_at) : undefined,
        },
        deduplicated: false,
      };
    },

    async listStockMovements(filters = {}) {
      try {
        let q = supabase.from('stock_movements').select('*').order('created_at', { ascending: false });
        if (filters.warehouseId) q = q.eq('warehouse_id', filters.warehouseId);
        if (filters.variantId) q = q.eq('variant_id', filters.variantId);
        if (filters.movementType) q = q.eq('movement_type', filters.movementType);
        q = q.limit(Math.min(200, Math.max(1, Number(filters.limit || 50))));
        const { data, error } = await q;
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            warehouseId: String(r.warehouse_id),
            variantId: String(r.variant_id),
            movementType: r.movement_type as StockMovementType,
            quantityChange: Number(r.quantity_change),
            balanceAfter: Number(r.balance_after),
            referenceType: r.reference_type ? String(r.reference_type) : null,
            referenceId: r.reference_id ? String(r.reference_id) : null,
            idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
            noteFa: r.note_fa ? String(r.note_fa) : null,
            createdBy: r.created_by ? String(r.created_by) : null,
            createdAt: String(r.created_at),
          }));
        }
      } catch {
        // Fallback below
      }
      return [];
    },

    async listUserStockAlerts(userId: string) {
      try {
        const { data, error } = await supabase
          .from('stock_alerts')
          .select('*')
          .eq('user_id', userId)
          .is('notified_at', null)
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            email: String(r.email || ''),
            productId: String(r.product_id || ''),
            variantId: r.variant_id ? String(r.variant_id) : null,
            notifiedAt: r.notified_at ? String(r.notified_at) : null,
            createdAt: String(r.created_at || new Date().toISOString()),
          }));
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'stock_alerts_fallback')
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          return (data.value as StockAlertDTO[]).filter(
            (a) => a.userId === userId && !a.notifiedAt
          );
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async subscribeStockAlert(input) {
      const emailClean = input.email.trim().toLowerCase();
      const variantIdClean = input.variantId && isUuid(input.variantId) ? input.variantId : null;
      try {
        let q = supabase
          .from('stock_alerts')
          .select('*')
          .eq('product_id', input.productId)
          .is('notified_at', null);
        q = input.userId ? q.eq('user_id', input.userId) : q.eq('email', emailClean);
        const { data: existingRows, error: checkErr } = await q;
        if (!checkErr) {
          const match = (existingRows || []).find(
            (r: Record<string, unknown>) => (r.variant_id ? String(r.variant_id) : null) === variantIdClean
          );
          if (match) {
            return {
              alert: {
                id: String(match.id),
                userId: match.user_id ? String(match.user_id) : null,
                email: String(match.email || ''),
                productId: String(match.product_id || ''),
                variantId: match.variant_id ? String(match.variant_id) : null,
                notifiedAt: match.notified_at ? String(match.notified_at) : null,
                createdAt: String(match.created_at || new Date().toISOString()),
              },
              alreadySubscribed: true,
            };
          }
          const { data: inserted, error: insErr } = await supabase
            .from('stock_alerts')
            .insert({
              user_id: input.userId && isUuid(input.userId) ? input.userId : null,
              email: emailClean,
              product_id: input.productId,
              variant_id: variantIdClean,
            })
            .select('*')
            .single();
          if (!insErr && inserted) {
            return {
              alert: {
                id: String(inserted.id),
                userId: inserted.user_id ? String(inserted.user_id) : null,
                email: String(inserted.email || ''),
                productId: String(inserted.product_id || ''),
                variantId: inserted.variant_id ? String(inserted.variant_id) : null,
                notifiedAt: null,
                createdAt: String(inserted.created_at || new Date().toISOString()),
              },
              alreadySubscribed: false,
            };
          }
          if (insErr && !isMissingRelationError(insErr)) {
            throw new Error(`Supabase stock alert failed: ${insErr.message}`);
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Supabase stock alert failed:')) {
          throw err;
        }
      }

      const { data: fbRow } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'stock_alerts_fallback')
        .maybeSingle();
      const list = Array.isArray(fbRow?.value) ? [...(fbRow.value as StockAlertDTO[])] : [];
      const existing = list.find(
        (a) =>
          a.productId === input.productId &&
          !a.notifiedAt &&
          (a.variantId ?? null) === variantIdClean &&
          (input.userId ? a.userId === input.userId : a.email === emailClean)
      );
      if (existing) {
        return { alert: existing, alreadySubscribed: true };
      }
      const created: StockAlertDTO = {
        id: crypto.randomUUID(),
        userId: input.userId ?? null,
        email: emailClean,
        productId: input.productId,
        variantId: variantIdClean,
        notifiedAt: null,
        createdAt: new Date().toISOString(),
      };
      list.unshift(created);
      await supabase.from('store_settings').upsert({
        key: 'stock_alerts_fallback',
        value: list,
        updated_at: new Date().toISOString(),
      });
      return { alert: created, alreadySubscribed: false };
    },

    async removeStockAlertByProduct(params) {
      try {
        let q = supabase
          .from('stock_alerts')
          .delete()
          .eq('product_id', params.productId)
          .is('notified_at', null);
        if (params.userId) {
          q = q.eq('user_id', params.userId);
        } else if (params.email) {
          q = q.eq('email', params.email.trim().toLowerCase());
        }
        const { error } = await q;
        if (!error) return true;
        if (!isMissingRelationError(error)) {
          throw new Error(`Supabase delete stock alert failed: ${error.message}`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Supabase delete stock alert failed:')) {
          throw err;
        }
      }
      const { data: fbRow } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'stock_alerts_fallback')
        .maybeSingle();
      const list = Array.isArray(fbRow?.value) ? [...(fbRow.value as StockAlertDTO[])] : [];
      const filtered = list.filter((a) => {
        if (a.productId !== params.productId || a.notifiedAt) return true;
        if (params.userId && a.userId === params.userId) return false;
        if (!params.userId && params.email && a.email === params.email.trim().toLowerCase()) return false;
        return true;
      });
      if (filtered.length !== list.length) {
        await supabase.from('store_settings').upsert({
          key: 'stock_alerts_fallback',
          value: filtered,
          updated_at: new Date().toISOString(),
        });
        return true;
      }
      return false;
    },

    async findPendingStockAlerts(productId: string, variantId?: string | null) {
      try {
        const { data, error } = await supabase
          .from('stock_alerts')
          .select('*')
          .eq('product_id', productId)
          .is('notified_at', null);
        if (!error && Array.isArray(data)) {
          return data
            .map((r: Record<string, unknown>) => ({
              id: String(r.id),
              userId: r.user_id ? String(r.user_id) : null,
              email: String(r.email || ''),
              productId: String(r.product_id || ''),
              variantId: r.variant_id ? String(r.variant_id) : null,
              notifiedAt: null,
              createdAt: String(r.created_at || new Date().toISOString()),
            }))
            .filter((a) => !variantId || !a.variantId || a.variantId === variantId);
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'stock_alerts_fallback')
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          return (data.value as StockAlertDTO[]).filter(
            (a) =>
              a.productId === productId &&
              !a.notifiedAt &&
              (!variantId || !a.variantId || a.variantId === variantId)
          );
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async markStockAlertsNotified(alertIds: string[]) {
      if (alertIds.length === 0) return;
      const nowIso = new Date().toISOString();
      try {
        const { error } = await supabase
          .from('stock_alerts')
          .update({ notified_at: nowIso })
          .in('id', alertIds);
        if (!error) return;
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'stock_alerts_fallback')
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          const idSet = new Set(alertIds);
          const next = (data.value as StockAlertDTO[]).map((a) =>
            idSet.has(a.id) ? { ...a, notifiedAt: nowIso } : a
          );
          await supabase.from('store_settings').upsert({
            key: 'stock_alerts_fallback',
            value: next,
            updated_at: nowIso,
          });
        }
      } catch {
        // Ignore
      }
    },

    async listUserNotifications(userId: string) {
      try {
        const { data, error } = await supabase
          .from('user_notifications')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(80);
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            userId: String(r.user_id),
            type: String(r.type || 'system'),
            category: r.category ? (String(r.category) as NotificationCategory) : undefined,
            title: String(r.title || ''),
            message: String(r.message || ''),
            link: r.link ? String(r.link) : null,
            channels: Array.isArray(r.channels)
              ? (r.channels.map(String) as NotificationChannel[])
              : ['in_site'],
            metadata:
              r.metadata && typeof r.metadata === 'object'
                ? (r.metadata as Record<string, unknown>)
                : undefined,
            isRead: r.is_read === true,
            createdAt: String(r.created_at || new Date().toISOString()),
          }));
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', `user_notifications_${userId}`)
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          return data.value as UserNotificationDTO[];
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async createUserNotification(input) {
      const nowIso = new Date().toISOString();
      try {
        const payloadWithExtras: Record<string, unknown> = {
          user_id: input.userId,
          type: input.type,
          title: input.title,
          message: input.message,
          link: input.link ?? null,
          is_read: false,
          ...(input.category ? { category: input.category } : {}),
          ...(input.channels ? { channels: input.channels } : {}),
          ...(input.metadata ? { metadata: input.metadata } : {}),
        };
        let { data, error } = await supabase
          .from('user_notifications')
          .insert(payloadWithExtras)
          .select('*')
          .single();
        if (error) {
          // Retry with base columns in case schema migration 17 has not run yet
          const fallbackInsert = await supabase
            .from('user_notifications')
            .insert({
              user_id: input.userId,
              type: input.type,
              title: input.title,
              message: input.message,
              link: input.link ?? null,
              is_read: false,
            })
            .select('*')
            .single();
          data = fallbackInsert.data;
          error = fallbackInsert.error;
        }
        if (!error && data) {
          return {
            id: String(data.id),
            userId: String(data.user_id),
            type: String(data.type || 'system'),
            category: data.category ? (String(data.category) as NotificationCategory) : input.category,
            title: String(data.title || ''),
            message: String(data.message || ''),
            link: data.link ? String(data.link) : null,
            channels: Array.isArray(data.channels)
              ? (data.channels.map(String) as NotificationChannel[])
              : input.channels || ['in_site'],
            metadata:
              data.metadata && typeof data.metadata === 'object'
                ? (data.metadata as Record<string, unknown>)
                : input.metadata,
            isRead: data.is_read === true,
            createdAt: String(data.created_at || nowIso),
          };
        }
      } catch {
        // Fallback below
      }
      const key = `user_notifications_${input.userId}`;
      const existing = await this.listUserNotifications(input.userId);
      const created: UserNotificationDTO = {
        id: crypto.randomUUID(),
        userId: input.userId,
        type: input.type,
        category: input.category,
        title: input.title,
        message: input.message,
        link: input.link ?? null,
        channels: input.channels || ['in_site'],
        metadata: input.metadata,
        isRead: false,
        createdAt: nowIso,
      };
      await supabase.from('store_settings').upsert({
        key,
        value: [created, ...existing].slice(0, 80),
        updated_at: nowIso,
      });
      return created;
    },

    async markNotificationRead(userId: string, notificationId: string) {
      try {
        const { data, error } = await supabase
          .from('user_notifications')
          .update({ is_read: true })
          .eq('id', notificationId)
          .eq('user_id', userId)
          .select('*')
          .maybeSingle();
        if (!error) {
          return data
            ? {
                id: String(data.id),
                userId: String(data.user_id),
                type: String(data.type || 'system'),
                category: data.category ? (String(data.category) as NotificationCategory) : undefined,
                title: String(data.title || ''),
                message: String(data.message || ''),
                link: data.link ? String(data.link) : null,
                channels: Array.isArray(data.channels)
                  ? (data.channels.map(String) as NotificationChannel[])
                  : ['in_site'],
                metadata:
                  data.metadata && typeof data.metadata === 'object'
                    ? (data.metadata as Record<string, unknown>)
                    : undefined,
                isRead: data.is_read === true,
                createdAt: String(data.created_at || new Date().toISOString()),
              }
            : null;
        }
      } catch {
        // Fallback below
      }
      const key = `user_notifications_${userId}`;
      const list = await this.listUserNotifications(userId);
      const target = list.find((n) => n.id === notificationId);
      if (!target) return null;
      const updated = { ...target, isRead: true };
      await supabase.from('store_settings').upsert({
        key,
        value: list.map((n) => (n.id === notificationId ? updated : n)),
        updated_at: new Date().toISOString(),
      });
      return updated;
    },

    async markAllNotificationsRead(userId: string) {
      try {
        const { data, error } = await supabase
          .from('user_notifications')
          .update({ is_read: true })
          .eq('user_id', userId)
          .eq('is_read', false)
          .select('id');
        if (!error) {
          return Array.isArray(data) ? data.length : 0;
        }
      } catch {
        // Fallback below
      }
      const key = `user_notifications_${userId}`;
      const list = await this.listUserNotifications(userId);
      const unreadCount = list.filter((n) => !n.isRead).length;
      if (unreadCount > 0) {
        await supabase.from('store_settings').upsert({
          key,
          value: list.map((n) => ({ ...n, isRead: true })),
          updated_at: new Date().toISOString(),
        });
      }
      return unreadCount;
    },

    async deleteUserNotification(userId: string, notificationId: string) {
      try {
        const { data, error } = await supabase
          .from('user_notifications')
          .delete()
          .eq('id', notificationId)
          .eq('user_id', userId)
          .select('id');
        if (!error) {
          return Array.isArray(data) && data.length > 0;
        }
      } catch {
        // Fallback below
      }
      const key = `user_notifications_${userId}`;
      const list = await this.listUserNotifications(userId);
      const next = list.filter((n) => n.id !== notificationId);
      if (next.length === list.length) return false;
      await supabase.from('store_settings').upsert({
        key,
        value: next,
        updated_at: new Date().toISOString(),
      });
      return true;
    },

    async deleteReadNotifications(userId: string) {
      try {
        const { data, error } = await supabase
          .from('user_notifications')
          .delete()
          .eq('user_id', userId)
          .eq('is_read', true)
          .select('id');
        if (!error) {
          return Array.isArray(data) ? data.length : 0;
        }
      } catch {
        // Fallback below
      }
      const key = `user_notifications_${userId}`;
      const list = await this.listUserNotifications(userId);
      const next = list.filter((n) => !n.isRead);
      const deletedCount = list.length - next.length;
      if (deletedCount > 0) {
        await supabase.from('store_settings').upsert({
          key,
          value: next,
          updated_at: new Date().toISOString(),
        });
      }
      return deletedCount;
    },

    async deleteAllNotifications(userId: string) {
      try {
        const { data, error } = await supabase
          .from('user_notifications')
          .delete()
          .eq('user_id', userId)
          .select('id');
        if (!error) {
          return Array.isArray(data) ? data.length : 0;
        }
      } catch {
        // Fallback below
      }
      const key = `user_notifications_${userId}`;
      const list = await this.listUserNotifications(userId);
      if (list.length > 0) {
        await supabase.from('store_settings').upsert({
          key,
          value: [],
          updated_at: new Date().toISOString(),
        });
      }
      return list.length;
    },

    async getNotificationPreferences(userId: string) {
      try {
        const { data, error } = await supabase
          .from('notification_preferences')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();
        if (!error && data) {
          return {
            channels: {
              ...DEFAULT_NOTIFICATION_PREFERENCES.channels,
              ...(typeof data.channels === 'object' && data.channels ? data.channels : {}),
            },
            categories: {
              ...DEFAULT_NOTIFICATION_PREFERENCES.categories,
              ...(typeof data.categories === 'object' && data.categories ? data.categories : {}),
            },
            updatedAt: data.updated_at ? String(data.updated_at) : undefined,
          };
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', `notification_prefs_${userId}`)
          .maybeSingle();
        if (data?.value && typeof data.value === 'object') {
          const val = data.value as Partial<NotificationPreferencesDTO>;
          return {
            channels: { ...DEFAULT_NOTIFICATION_PREFERENCES.channels, ...(val.channels || {}) },
            categories: { ...DEFAULT_NOTIFICATION_PREFERENCES.categories, ...(val.categories || {}) },
            updatedAt: val.updatedAt,
          };
        }
      } catch {
        // Ignore
      }
      return {
        channels: { ...DEFAULT_NOTIFICATION_PREFERENCES.channels },
        categories: { ...DEFAULT_NOTIFICATION_PREFERENCES.categories },
      };
    },

    async saveNotificationPreferences(userId: string, prefs: NotificationPreferencesDTO) {
      const nowIso = new Date().toISOString();
      const normalized: NotificationPreferencesDTO = {
        channels: {
          inSite: prefs.channels?.inSite !== false,
          email: prefs.channels?.email !== false,
          sms: prefs.channels?.sms !== false,
          push: prefs.channels?.push !== false,
        },
        categories: {
          ordersAndPayments: prefs.categories?.ordersAndPayments !== false,
          priceAndStock: prefs.categories?.priceAndStock !== false,
          specialDiscounts: prefs.categories?.specialDiscounts !== false,
          reviewsAndQuestions: prefs.categories?.reviewsAndQuestions !== false,
          broadcasts: prefs.categories?.broadcasts !== false,
        },
        updatedAt: nowIso,
      };
      try {
        const { error } = await supabase.from('notification_preferences').upsert({
          user_id: userId,
          channels: normalized.channels,
          categories: normalized.categories,
          updated_at: nowIso,
        });
        if (!error) return normalized;
      } catch {
        // Fallback below
      }
      await supabase.from('store_settings').upsert({
        key: `notification_prefs_${userId}`,
        value: normalized,
        updated_at: nowIso,
      });
      return normalized;
    },

    async listUserPriceAlerts(userId: string) {
      try {
        const { data, error } = await supabase
          .from('price_alerts')
          .select('*')
          .eq('user_id', userId)
          .is('notified_at', null)
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            email: String(r.email || ''),
            phone: r.phone ? String(r.phone) : null,
            productId: String(r.product_id || ''),
            targetPriceToman: r.target_price_toman != null ? Number(r.target_price_toman) : null,
            notifiedAt: null,
            createdAt: String(r.created_at || new Date().toISOString()),
          }));
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'price_alerts_fallback')
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          return (data.value as PriceAlertDTO[]).filter((a) => a.userId === userId && !a.notifiedAt);
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async subscribePriceAlert(input) {
      const cleanEmail = input.email.trim().toLowerCase();
      const nowIso = new Date().toISOString();
      try {
        let q = supabase
          .from('price_alerts')
          .select('*')
          .eq('product_id', input.productId)
          .is('notified_at', null);
        if (input.userId) q = q.eq('user_id', input.userId);
        else q = q.eq('email', cleanEmail);
        const { data: existingList, error: checkErr } = await q.limit(1);
        if (!checkErr && Array.isArray(existingList) && existingList.length > 0) {
          const r = existingList[0] as Record<string, unknown>;
          return {
            alert: {
              id: String(r.id),
              userId: r.user_id ? String(r.user_id) : null,
              email: String(r.email || ''),
              phone: r.phone ? String(r.phone) : null,
              productId: String(r.product_id || ''),
              targetPriceToman: r.target_price_toman != null ? Number(r.target_price_toman) : null,
              notifiedAt: null,
              createdAt: String(r.created_at || nowIso),
            },
            alreadySubscribed: true,
          };
        }
        const { data: inserted, error: insErr } = await supabase
          .from('price_alerts')
          .insert({
            user_id: input.userId && isUuid(input.userId) ? input.userId : null,
            email: cleanEmail,
            phone: input.phone ?? null,
            product_id: input.productId,
            target_price_toman: input.targetPriceToman ?? null,
          })
          .select('*')
          .single();
        if (!insErr && inserted) {
          return {
            alert: {
              id: String(inserted.id),
              userId: inserted.user_id ? String(inserted.user_id) : null,
              email: String(inserted.email || cleanEmail),
              phone: inserted.phone ? String(inserted.phone) : null,
              productId: String(inserted.product_id || input.productId),
              targetPriceToman: inserted.target_price_toman != null ? Number(inserted.target_price_toman) : null,
              notifiedAt: null,
              createdAt: String(inserted.created_at || nowIso),
            },
            alreadySubscribed: false,
          };
        }
      } catch {
        // Fallback below
      }
      const { data: fbRow } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'price_alerts_fallback')
        .maybeSingle();
      const list = Array.isArray(fbRow?.value) ? [...(fbRow.value as PriceAlertDTO[])] : [];
      const dup = list.find(
        (a) =>
          a.productId === input.productId &&
          !a.notifiedAt &&
          (input.userId ? a.userId === input.userId : a.email === cleanEmail)
      );
      if (dup) return { alert: dup, alreadySubscribed: true };
      const created: PriceAlertDTO = {
        id: crypto.randomUUID(),
        userId: input.userId ?? null,
        email: cleanEmail,
        phone: input.phone ?? null,
        productId: input.productId,
        targetPriceToman: input.targetPriceToman ?? null,
        notifiedAt: null,
        createdAt: nowIso,
      };
      list.unshift(created);
      await supabase.from('store_settings').upsert({
        key: 'price_alerts_fallback',
        value: list,
        updated_at: nowIso,
      });
      return { alert: created, alreadySubscribed: false };
    },

    async removePriceAlertByProduct(params) {
      const cleanEmail = params.email ? params.email.trim().toLowerCase() : '';
      try {
        let q = supabase
          .from('price_alerts')
          .delete()
          .eq('product_id', params.productId)
          .is('notified_at', null);
        if (params.userId) q = q.eq('user_id', params.userId);
        else if (cleanEmail) q = q.eq('email', cleanEmail);
        const { error } = await q;
        if (!error) return true;
      } catch {
        // Fallback below
      }
      const { data: fbRow } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'price_alerts_fallback')
        .maybeSingle();
      const list = Array.isArray(fbRow?.value) ? [...(fbRow.value as PriceAlertDTO[])] : [];
      const filtered = list.filter((a) => {
        if (a.productId !== params.productId || a.notifiedAt) return true;
        if (params.userId && a.userId === params.userId) return false;
        if (!params.userId && cleanEmail && a.email === cleanEmail) return false;
        return true;
      });
      if (filtered.length !== list.length) {
        await supabase.from('store_settings').upsert({
          key: 'price_alerts_fallback',
          value: filtered,
          updated_at: new Date().toISOString(),
        });
        return true;
      }
      return false;
    },

    async findPendingPriceAlerts(productId: string) {
      try {
        const { data, error } = await supabase
          .from('price_alerts')
          .select('*')
          .eq('product_id', productId)
          .is('notified_at', null);
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            email: String(r.email || ''),
            phone: r.phone ? String(r.phone) : null,
            productId: String(r.product_id || ''),
            targetPriceToman: r.target_price_toman != null ? Number(r.target_price_toman) : null,
            notifiedAt: null,
            createdAt: String(r.created_at || new Date().toISOString()),
          }));
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'price_alerts_fallback')
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          return (data.value as PriceAlertDTO[]).filter(
            (a) => a.productId === productId && !a.notifiedAt
          );
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async markPriceAlertsNotified(alertIds: string[]) {
      if (alertIds.length === 0) return;
      const nowIso = new Date().toISOString();
      try {
        const { error } = await supabase
          .from('price_alerts')
          .update({ notified_at: nowIso })
          .in('id', alertIds);
        if (!error) return;
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'price_alerts_fallback')
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          const idSet = new Set(alertIds);
          const next = (data.value as PriceAlertDTO[]).map((a) =>
            idSet.has(a.id) ? { ...a, notifiedAt: nowIso } : a
          );
          await supabase.from('store_settings').upsert({
            key: 'price_alerts_fallback',
            value: next,
            updated_at: nowIso,
          });
        }
      } catch {
        // Ignore
      }
    },

    async listWishlistSubscribers(productId: string) {
      try {
        const { data, error } = await supabase.from('app_users').select('*');
        if (!error && Array.isArray(data)) {
          return data
            .map((r) => mapSupabaseUserRow(r as Record<string, unknown>))
            .filter((u) => u.wishlist.includes(productId));
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async listBroadcastRecipients(audience, userIds) {
      const resultUsers: StoredUserRecord[] = [];
      const newsletterContacts: Array<{ contact: string; type: 'email' | 'phone' }> = [];
      try {
        const { data: userRows } = await supabase.from('app_users').select('*');
        const allUsers = Array.isArray(userRows)
          ? userRows.map((r) => mapSupabaseUserRow(r as Record<string, unknown>))
          : [];
        if (audience === 'selected' && Array.isArray(userIds) && userIds.length > 0) {
          const idSet = new Set(userIds);
          resultUsers.push(...allUsers.filter((u) => idSet.has(u.id)));
        } else if (audience === 'with_orders') {
          const { data: orderRows } = await supabase.from('orders').select('user_id');
          const buyerIds = new Set(
            (orderRows || []).map((o) => (o.user_id ? String(o.user_id) : '')).filter(Boolean)
          );
          resultUsers.push(...allUsers.filter((u) => buyerIds.has(u.id)));
        } else if (audience === 'newsletter') {
          resultUsers.push(...allUsers.filter((u) => u.newsletterOptIn));
          const { data: nlRows } = await supabase
            .from('newsletter_subscribers')
            .select('contact, contact_type, status');
          if (Array.isArray(nlRows)) {
            for (const row of nlRows as Array<Record<string, unknown>>) {
              if (row.status === 'unsubscribed') continue;
              const contact = String(row.contact || '').trim();
              if (!contact) continue;
              const type: 'email' | 'phone' =
                row.contact_type === 'phone' || /^09\d{9}$/.test(contact) ? 'phone' : 'email';
              newsletterContacts.push({ contact, type });
            }
          }
        } else {
          resultUsers.push(...allUsers);
        }
      } catch {
        // Ignore partial failure
      }
      return { users: resultUsers, newsletterContacts };
    },

    async saveUserPushSubscription(userId: string, sub) {
      const nowIso = new Date().toISOString();
      const record: PushSubscriptionRecordDTO = {
        id: crypto.randomUUID(),
        userId,
        endpoint: sub.endpoint,
        p256dh: sub.p256dh ?? null,
        auth: sub.auth ?? null,
        userAgent: sub.userAgent ?? null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      try {
        const { data, error } = await supabase
          .from('push_subscriptions')
          .upsert(
            {
              user_id: userId,
              endpoint: sub.endpoint,
              p256dh: sub.p256dh ?? null,
              auth: sub.auth ?? null,
              user_agent: sub.userAgent ?? null,
              updated_at: nowIso,
            },
            { onConflict: 'user_id,endpoint' }
          )
          .select('*')
          .single();
        if (!error && data) {
          return {
            id: String(data.id),
            userId: String(data.user_id),
            endpoint: String(data.endpoint),
            p256dh: data.p256dh ? String(data.p256dh) : null,
            auth: data.auth ? String(data.auth) : null,
            userAgent: data.user_agent ? String(data.user_agent) : null,
            createdAt: String(data.created_at || nowIso),
            updatedAt: String(data.updated_at || nowIso),
          };
        }
      } catch {
        // Fallback below
      }
      const key = `push_subs_${userId}`;
      const existing = await this.getUserPushSubscriptions(userId);
      const filtered = existing.filter((s) => s.endpoint !== sub.endpoint);
      await supabase.from('store_settings').upsert({
        key,
        value: [record, ...filtered].slice(0, 10),
        updated_at: nowIso,
      });
      return record;
    },

    async removeUserPushSubscription(userId: string, endpoint?: string) {
      try {
        let q = supabase.from('push_subscriptions').delete().eq('user_id', userId);
        if (endpoint) q = q.eq('endpoint', endpoint);
        const { error } = await q;
        if (!error) return true;
      } catch {
        // Fallback below
      }
      const key = `push_subs_${userId}`;
      const existing = await this.getUserPushSubscriptions(userId);
      const next = endpoint ? existing.filter((s) => s.endpoint !== endpoint) : [];
      await supabase.from('store_settings').upsert({
        key,
        value: next,
        updated_at: new Date().toISOString(),
      });
      return existing.length !== next.length;
    },

    async getUserPushSubscriptions(userId: string) {
      try {
        const { data, error } = await supabase
          .from('push_subscriptions')
          .select('*')
          .eq('user_id', userId);
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            userId: String(r.user_id),
            endpoint: String(r.endpoint),
            p256dh: r.p256dh ? String(r.p256dh) : null,
            auth: r.auth ? String(r.auth) : null,
            userAgent: r.user_agent ? String(r.user_agent) : null,
            createdAt: String(r.created_at || new Date().toISOString()),
            updatedAt: String(r.updated_at || new Date().toISOString()),
          }));
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', `push_subs_${userId}`)
          .maybeSingle();
        if (Array.isArray(data?.value)) return data.value as PushSubscriptionRecordDTO[];
      } catch {
        // Ignore
      }
      return [];
    },

    async createDeliveryLog(log) {
      const nowIso = new Date().toISOString();
      const entry: NotificationDeliveryLogDTO = {
        id: crypto.randomUUID(),
        ...log,
        createdAt: nowIso,
      };
      try {
        const { data, error } = await supabase
          .from('notification_delivery_logs')
          .insert({
            user_id: log.userId && isUuid(log.userId) ? log.userId : null,
            recipient_email: log.recipientEmail ?? null,
            recipient_phone: log.recipientPhone ?? null,
            recipient_name: log.recipientName ?? null,
            channel: log.channel,
            type: log.type,
            category: log.category,
            title: log.title,
            message: log.message,
            status: log.status,
            provider: log.provider ?? null,
            external_id: log.externalId ?? null,
            error_message: log.errorMessage ?? null,
            broadcast_id: log.broadcastId ?? null,
          })
          .select('*')
          .single();
        if (!error && data) {
          return {
            id: String(data.id),
            userId: data.user_id ? String(data.user_id) : null,
            recipientEmail: data.recipient_email ? String(data.recipient_email) : null,
            recipientPhone: data.recipient_phone ? String(data.recipient_phone) : null,
            recipientName: data.recipient_name ? String(data.recipient_name) : null,
            channel: String(data.channel) as NotificationChannel,
            type: String(data.type),
            category: String(data.category) as NotificationCategory,
            title: String(data.title),
            message: String(data.message),
            status: String(data.status) as NotificationDeliveryLogDTO['status'],
            provider: data.provider ? String(data.provider) : null,
            externalId: data.external_id ? String(data.external_id) : null,
            errorMessage: data.error_message ? String(data.error_message) : null,
            broadcastId: data.broadcast_id ? String(data.broadcast_id) : null,
            createdAt: String(data.created_at || nowIso),
          };
        }
      } catch {
        // Fallback below
      }
      const { data: fbRow } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'notification_delivery_logs')
        .maybeSingle();
      const prev = Array.isArray(fbRow?.value)
        ? (fbRow.value as NotificationDeliveryLogDTO[])
        : [];
      await supabase.from('store_settings').upsert({
        key: 'notification_delivery_logs',
        value: [entry, ...prev].slice(0, 200),
        updated_at: nowIso,
      });
      return entry;
    },

    async listDeliveryLogs(params = {}) {
      const limit = Math.min(200, Math.max(1, Number(params.limit || 60)));
      try {
        let q = supabase
          .from('notification_delivery_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(limit);
        if (params.channel) q = q.eq('channel', params.channel);
        const { data, error } = await q;
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            recipientEmail: r.recipient_email ? String(r.recipient_email) : null,
            recipientPhone: r.recipient_phone ? String(r.recipient_phone) : null,
            recipientName: r.recipient_name ? String(r.recipient_name) : null,
            channel: String(r.channel) as NotificationChannel,
            type: String(r.type),
            category: String(r.category) as NotificationCategory,
            title: String(r.title),
            message: String(r.message),
            status: String(r.status) as NotificationDeliveryLogDTO['status'],
            provider: r.provider ? String(r.provider) : null,
            externalId: r.external_id ? String(r.external_id) : null,
            errorMessage: r.error_message ? String(r.error_message) : null,
            broadcastId: r.broadcast_id ? String(r.broadcast_id) : null,
            createdAt: String(r.created_at || new Date().toISOString()),
          }));
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', 'notification_delivery_logs')
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          let list = data.value as NotificationDeliveryLogDTO[];
          if (params.channel) list = list.filter((l) => l.channel === params.channel);
          return list.slice(0, limit);
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async listAllProductQuestions(params = {}) {
      try {
        let q = supabase
          .from('product_questions')
          .select('*')
          .order('created_at', { ascending: false });
        if (params.productId) q = q.eq('product_id', params.productId);
        const { data, error } = await q;
        if (!error && Array.isArray(data)) {
          let list = data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            productId: String(r.product_id),
            userId: r.user_id ? String(r.user_id) : null,
            authorName: String(r.author_name || 'کاربر'),
            question: String(r.question || ''),
            answer: r.answer ? String(r.answer) : null,
            answeredAt: r.answered_at ? String(r.answered_at) : null,
            isApproved: r.is_approved !== false,
            createdAt: formatPersianTimestamp(r.created_at),
          }));
          if (params.unansweredOnly) list = list.filter((item) => !item.answer);
          return list;
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async listProductQuestions(productId: string, includeUnapproved = false) {
      try {
        let q = supabase
          .from('product_questions')
          .select('*')
          .eq('product_id', productId)
          .order('created_at', { ascending: false });
        if (!includeUnapproved) {
          q = q.eq('is_approved', true);
        }
        const { data, error } = await q;
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            productId: String(r.product_id),
            userId: r.user_id ? String(r.user_id) : null,
            authorName: String(r.author_name || 'کاربر'),
            question: String(r.question || ''),
            answer: r.answer ? String(r.answer) : null,
            answeredAt: r.answered_at ? String(r.answered_at) : null,
            isApproved: r.is_approved !== false,
            createdAt: formatPersianTimestamp(r.created_at),
          }));
        }
      } catch {
        // Fallback below
      }
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('value')
          .eq('key', `product_questions_${productId}`)
          .maybeSingle();
        if (Array.isArray(data?.value)) {
          const list = data.value as ProductQuestionDTO[];
          return includeUnapproved ? list : list.filter((item) => item.isApproved !== false);
        }
      } catch {
        // Ignore
      }
      return [];
    },

    async createProductQuestion(input) {
      const nowIso = new Date().toISOString();
      const nextApproved = Boolean(input.isApproved);
      try {
        const { data, error } = await supabase
          .from('product_questions')
          .insert({
            product_id: input.productId,
            user_id: input.userId && isUuid(input.userId) ? input.userId : null,
            author_name: input.authorName,
            question: input.question,
            answer: input.answer ?? null,
            answered_at: input.answeredAt ?? null,
            is_approved: nextApproved,
          })
          .select('*')
          .single();
        if (!error && data) {
          return {
            id: String(data.id),
            productId: String(data.product_id),
            userId: data.user_id ? String(data.user_id) : null,
            authorName: String(data.author_name || 'کاربر'),
            question: String(data.question || ''),
            answer: data.answer ? String(data.answer) : null,
            answeredAt: data.answered_at ? String(data.answered_at) : null,
            isApproved: data.is_approved === true,
            createdAt: formatPersianTimestamp(data.created_at),
          };
        }
        if (error && !isMissingRelationError(error)) {
          throw new Error(`Supabase product question failed: ${error.message}`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Supabase product question failed:')) {
          throw err;
        }
      }
      const key = `product_questions_${input.productId}`;
      const existing = await this.listProductQuestions(input.productId, true);
      const created: ProductQuestionDTO = {
        id: crypto.randomUUID(),
        productId: input.productId,
        userId: input.userId ?? null,
        authorName: input.authorName,
        question: input.question,
        answer: input.answer ?? null,
        answeredAt: input.answeredAt ?? null,
        isApproved: nextApproved,
        createdAt: formatPersianTimestamp(nowIso),
      };
      await supabase.from('store_settings').upsert({
        key,
        value: [created, ...existing],
        updated_at: nowIso,
      });
      return created;
    },

    async listBlogPosts(params = {}) {
      const page = Math.max(1, Math.floor(Number(params.page) || 1));
      const limit = Math.min(50, Math.max(1, Math.floor(Number(params.limit) || 9)));
      const includeUnpublished = Boolean(params.includeUnpublished);

      let allPosts: BlogPostDTO[] | null = null;
      try {
        let query = supabase
          .from('blog_posts')
          .select('*')
          .order('published_at', { ascending: false });
        if (!includeUnpublished) {
          query = query.eq('is_published', true);
        }
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          allPosts = data.map((row) => ({
            id: String(row.id),
            slug: String(row.slug),
            title: String(row.title || ''),
            excerpt: String(row.excerpt || ''),
            content: String(row.content || ''),
            coverImage: String(row.cover_image || ''),
            category: String(row.category || 'راهنمای خرید'),
            tags: Array.isArray(row.tags) ? row.tags.map((t: unknown) => String(t)) : [],
            authorName: String(row.author_name || 'تحریریه موبایل امیر'),
            readingTimeMinutes: Math.max(1, Number(row.reading_time_minutes) || 5),
            isPublished: row.is_published !== false,
            publishedAt: String(row.published_at || row.created_at || new Date().toISOString()),
            createdAt: String(row.created_at || row.published_at || new Date().toISOString()),
            updatedAt: String(row.updated_at || row.published_at || new Date().toISOString()),
          }));
        } else if (error && !isMissingRelationError(error)) {
          throw new Error(`Supabase blog query failed: ${error.message}`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Supabase blog query failed:')) {
          throw err;
        }
      }

      const sourcePosts =
        allPosts ??
        DEFAULT_DEV_BLOG_POSTS.filter((p) => includeUnpublished || p.isPublished).map((p) => ({
          ...p,
          tags: [...p.tags],
        }));

      return filterAndPaginateBlogPosts(sourcePosts, { ...params, page, limit, includeUnpublished });
    },

    async findBlogPostBySlug(slug: string, includeUnpublished = false) {
      const cleanSlug = String(slug || '').trim();
      if (!cleanSlug) return null;
      try {
        let query = supabase
          .from('blog_posts')
          .select('*')
          .eq('slug', cleanSlug)
          .limit(1);
        if (!includeUnpublished) {
          query = query.eq('is_published', true);
        }
        const { data, error } = await query.maybeSingle();
        if (!error && data) {
          return {
            id: String(data.id),
            slug: String(data.slug),
            title: String(data.title || ''),
            excerpt: String(data.excerpt || ''),
            content: String(data.content || ''),
            coverImage: String(data.cover_image || ''),
            category: String(data.category || 'راهنمای خرید'),
            tags: Array.isArray(data.tags) ? data.tags.map((t: unknown) => String(t)) : [],
            authorName: String(data.author_name || 'تحریریه موبایل امیر'),
            readingTimeMinutes: Math.max(1, Number(data.reading_time_minutes) || 5),
            isPublished: data.is_published !== false,
            publishedAt: String(data.published_at || data.created_at || new Date().toISOString()),
            createdAt: String(data.created_at || data.published_at || new Date().toISOString()),
            updatedAt: String(data.updated_at || data.published_at || new Date().toISOString()),
          };
        }
        if (!error && !data) {
          return null;
        }
        if (error && !isMissingRelationError(error)) {
          throw new Error(`Supabase blog detail failed: ${error.message}`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Supabase blog detail failed:')) {
          throw err;
        }
      }

      const fallback = DEFAULT_DEV_BLOG_POSTS.find(
        (p) => p.slug === cleanSlug && (includeUnpublished || p.isPublished)
      );
      return fallback ? { ...fallback, tags: [...fallback.tags] } : null;
    },

    async answerProductQuestion(questionId: string, patch) {
      const nowIso = new Date().toISOString();
      const updateObj: Record<string, unknown> = {};
      if (patch.answer !== undefined) {
        updateObj.answer = patch.answer;
        updateObj.answered_at = patch.answer ? nowIso : null;
      }
      if (typeof patch.isApproved === 'boolean') {
        updateObj.is_approved = patch.isApproved;
      }
      try {
        const { data, error } = await supabase
          .from('product_questions')
          .update(updateObj)
          .eq('id', questionId)
          .select('*')
          .maybeSingle();
        if (!error && data) {
          return {
            id: String(data.id),
            productId: String(data.product_id),
            userId: data.user_id ? String(data.user_id) : null,
            authorName: String(data.author_name || 'کاربر'),
            question: String(data.question || ''),
            answer: data.answer ? String(data.answer) : null,
            answeredAt: data.answered_at ? String(data.answered_at) : null,
            isApproved: data.is_approved !== false,
            createdAt: formatPersianTimestamp(data.created_at),
          };
        }
      } catch {
        // Fallback below
      }
      return null;
    },

    async exportBackupSnapshot(): Promise<BackupSnapshotDTO> {
      const [products, categories, brands, coupons, warranties, warehouses, homeSlides, seoSettings, ordersRes, usersRes] =
        await Promise.all([
          this.listProducts({}),
          this.listCategories(true),
          this.listBrands(),
          supabase.from('coupons').select('*').then(({ data }) => data || []),
          this.listWarranties(true),
          this.listWarehouses(true),
          this.listHomeSlides(),
          this.getSeoSettings(),
          this.listAllOrders({ limit: 500, offset: 0 }),
          supabase.from('app_users').select('*').limit(500).then(({ data }) => data || []),
        ]);

      const safeUsers = (usersRes as Array<Record<string, unknown>>).map((row) => {
        const mapped = mapSupabaseUserRow(row);
        const { passwordHash: _ph, activeSessionIds: _as, ...rest } = mapped;
        return rest;
      });

      const mappedCoupons: CouponRuleDTO[] = (coupons as Array<Record<string, unknown>>).map((row) => ({
        code: String(row.code),
        discountType: (row.discount_type === 'percent' ? 'percent' : 'fixed') as 'fixed' | 'percent',
        discountValue: Number(row.discount_value || 0),
        maxDiscount: row.max_discount ? Number(row.max_discount) : undefined,
        minOrderAmount: row.min_order_amount ? Number(row.min_order_amount) : 0,
        isActive: row.is_active !== false,
        startsAt: row.starts_at ? String(row.starts_at) : null,
        expiresAt: row.expires_at ? String(row.expires_at) : null,
        usageLimit: row.usage_limit != null ? Number(row.usage_limit) : null,
        perUserLimit: row.per_user_limit != null ? Number(row.per_user_limit) : null,
        usedCount: row.used_count != null ? Number(row.used_count) : 0,
        firstPurchaseOnly: Boolean(row.first_purchase_only),
        allowedUserIds: Array.isArray(row.allowed_user_ids)
          ? row.allowed_user_ids.map((id: unknown) => String(id).trim()).filter(Boolean)
          : undefined,
        descriptionFa: row.description_fa ? String(row.description_fa) : undefined,
      }));

      return {
        version: 1,
        createdAt: new Date().toISOString(),
        mode: 'supabase',
        data: {
          products,
          categories,
          brands,
          coupons: mappedCoupons,
          warranties,
          warehouses,
          homeSlides,
          seoSettings,
          orders: ordersRes.orders,
          users: safeUsers,
        },
      };
    },

    async restoreBackupSnapshot(snapshot: BackupSnapshotDTO) {
      const counts: Record<string, number> = {
        products: 0,
        categories: 0,
        brands: 0,
        coupons: 0,
        warranties: 0,
        warehouses: 0,
        homeSlides: 0,
      };
      const d = snapshot.data;

      for (const cat of d.categories || []) {
        await this.upsertCategory(cat);
        counts.categories += 1;
      }
      for (const brand of d.brands || []) {
        await this.upsertBrand(brand);
        counts.brands += 1;
      }
      for (const warranty of d.warranties || []) {
        await this.upsertWarranty(warranty);
        counts.warranties += 1;
      }
      for (const warehouse of d.warehouses || []) {
        await this.upsertWarehouse(warehouse);
        counts.warehouses += 1;
      }
      for (const product of d.products || []) {
        const existing = await this.findProductByIdOrSlug(product.id);
        if (existing) {
          await this.updateProduct(existing.id, product);
        } else {
          await this.createProduct(product);
        }
        counts.products += 1;
      }
      if (Array.isArray(d.coupons) && d.coupons.length > 0) {
        for (const c of d.coupons) {
          await supabase.from('coupons').upsert({
            code: String(c.code || '').trim().toUpperCase(),
            discount_type: c.discountType === 'percent' ? 'percent' : 'fixed',
            discount_value: Math.max(0, Number(c.discountValue || 0)),
            max_discount: c.maxDiscount ?? null,
            min_order_amount: Math.max(0, Number(c.minOrderAmount || 0)),
            is_active: c.isActive !== false,
            starts_at: c.startsAt ?? null,
            expires_at: c.expiresAt ?? null,
            usage_limit: c.usageLimit ?? null,
            per_user_limit: c.perUserLimit ?? null,
            description_fa: c.descriptionFa ?? null,
          });
          counts.coupons += 1;
        }
      }
      if (Array.isArray(d.homeSlides) && d.homeSlides.length > 0) {
        const savedSlides = await this.saveHomeSlides(d.homeSlides);
        counts.homeSlides = savedSlides.length;
      }
      if (d.seoSettings) {
        await this.saveSeoSettings(d.seoSettings);
      }

      return { restoredCounts: counts };
    },
  };
}

export function createMemoryAuthStorage(options?: {
  seedProducts?: ProductDTO[];
  seedCoupons?: CouponRuleDTO[];
}): AuthStorageAdapter {
  const users = new Map<string, StoredUserRecord>();
  const otps = new Map<string, OtpChallengeRecord>();
  const orders: Array<{ userId: string | null; order: StoredOrderRecord }> = [];
  const products: ProductDTO[] = (options?.seedProducts ?? DEFAULT_DEV_PRODUCTS).map((p) => ({
    ...p,
    colors: p.colors.map((c) => ({ ...c })),
    storageOptions: p.storageOptions.map((s) => ({ ...s })),
    specs: { ...p.specs },
    images: p.images ? [...p.images] : undefined,
    customSpecs: p.customSpecs ? p.customSpecs.map((cs) => ({ ...cs })) : undefined,
  }));
  const categories: CategoryDTO[] = DEFAULT_DEV_CATEGORIES.map((c) => ({ ...c }));
  const brands: BrandDTO[] = DEFAULT_DEV_BRANDS.map((b) => ({ ...b }));
  const coupons: CouponRuleDTO[] = (options?.seedCoupons ?? DEFAULT_DEV_COUPONS).map((c) => ({
    ...c,
    usedCount: c.usedCount ?? 0,
  }));
  const couponRedemptions: Array<{
    couponCode: string;
    orderCode: string;
    userId: string | null;
    customerPhone: string;
    status: 'applied' | 'cancelled';
  }> = [];
  let seoSettingsStore: SeoSettingsDTO = normalizeSeoSettings(DEFAULT_DEV_SEO_SETTINGS);
  let settings: StoreSettingsDTO = normalizeStoreSettingsServer({
    ...DEFAULT_GENERAL_STORE_SETTINGS,
    ...DEFAULT_DEV_SETTINGS,
    seoSettings: seoSettingsStore,
  });
  const webVitalsSamples: CoreWebVitalsSampleDTO[] = [];
  let homeSlidesStore: HomeHeroSlideDTO[] = DEFAULT_DEV_HOME_SLIDES.map((s) => ({ ...s }));
  const reviewsByProduct = new Map<string, ProductReviewDTO[]>();
  const cartByUser = new Map<string, StoredCartItemRecord[]>();
  const tickets: SupportTicketDTO[] = [];
  const newsletter = new Map<
    string,
    { contact: string; status: 'active' | 'unsubscribed'; unsubscribeToken: string }
  >();
  const auditLogs: AdminAuditLogDTO[] = [];
  const roles: AuthRoleDTO[] = DEFAULT_DEV_ROLES.map((r) => ({ ...r }));
  const warranties: WarrantyDTO[] = DEFAULT_DEV_WARRANTIES.map((w) => ({ ...w }));
  const attributes: AttributeDefinitionDTO[] = DEFAULT_DEV_ATTRIBUTES.map((a) => ({
    ...a,
    categoryIds: a.categoryIds ? [...a.categoryIds] : [],
  }));
  const productAttributes = new Map<
    string,
    Array<{ attributeId: string; valueText?: string | null; valueNumber?: number | null; valueBoolean?: boolean | null }>
  >();
  for (const [prodId, entries] of Object.entries(DEFAULT_DEV_PRODUCT_ATTRIBUTES)) {
    const mapped = entries
      .map((entry) => {
        const def = attributes.find((a) => a.code === entry.code);
        return def
          ? {
              attributeId: def.id,
              valueText: entry.valueText ?? null,
              valueNumber: entry.valueNumber ?? null,
              valueBoolean: entry.valueBoolean ?? null,
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    productAttributes.set(prodId, mapped);
  }
  const variants: ProductVariantDTO[] = DEFAULT_DEV_VARIANTS.map((v) => ({ ...v }));
  const warehouses: WarehouseDTO[] = DEFAULT_DEV_WAREHOUSES.map((w) => ({ ...w }));
  const warehouseStocks: WarehouseStockDTO[] = DEFAULT_DEV_WAREHOUSE_STOCK.map((s) => ({ ...s }));
  const stockMovements: StockMovementDTO[] = [];
  const stockAlerts: StockAlertDTO[] = [];
  const priceAlerts: PriceAlertDTO[] = [];
  const notificationsByUser = new Map<string, UserNotificationDTO[]>();
  const preferencesByUser = new Map<string, NotificationPreferencesDTO>();
  const pushSubscriptionsByUser = new Map<string, PushSubscriptionRecordDTO[]>();
  const deliveryLogs: NotificationDeliveryLogDTO[] = [];
  const productQuestions: ProductQuestionDTO[] = [];
  const blogPosts: BlogPostDTO[] = DEFAULT_DEV_BLOG_POSTS.map((p) => ({
    ...p,
    tags: [...p.tags],
  }));

  return {
    mode: 'dev-memory',

    async checkHealth() {
      return {
        ok: true,
        mode: 'dev-memory',
        detail: 'In-memory dev/test adapter (non-production only)',
      };
    },

    async findUserByEmail(email: string) {
      for (const user of users.values()) {
        if (user.email === email) {
          return {
            ...user,
            addresses: [...user.addresses],
            wishlist: [...user.wishlist],
            activeSessionIds: [...user.activeSessionIds],
          };
        }
      }
      return null;
    },

    async findUserByUsername(username: string) {
      const normalized = normalizeUsernameServer(username);
      if (!normalized) return null;
      for (const user of users.values()) {
        if (user.username && normalizeUsernameServer(user.username) === normalized) {
          return {
            ...user,
            addresses: [...user.addresses],
            wishlist: [...user.wishlist],
            activeSessionIds: [...user.activeSessionIds],
          };
        }
      }
      return null;
    },

    async findUserById(userId: string) {
      const user = users.get(userId);
      return user
        ? {
            ...user,
            addresses: [...user.addresses],
            wishlist: [...user.wishlist],
            activeSessionIds: [...user.activeSessionIds],
          }
        : null;
    },

    async findUserByPhone(phone: string) {
      const cleanPhone = normalizePhone(phone);
      if (!/^09\d{9}$/.test(cleanPhone)) return null;
      for (const user of users.values()) {
        if (normalizePhone(user.phone) === cleanPhone) {
          return {
            ...user,
            addresses: [...user.addresses],
            wishlist: [...user.wishlist],
            activeSessionIds: [...user.activeSessionIds],
          };
        }
      }
      return null;
    },

    async createUser(params) {
      const cleanUsername = params.username ? normalizeUsernameServer(params.username) : undefined;
      if (cleanUsername) {
        for (const existing of users.values()) {
          if (existing.username && normalizeUsernameServer(existing.username) === cleanUsername) {
            throw new Error('این نام کاربری قبلاً استفاده شده است.');
          }
        }
      }
      const nowIso = new Date().toISOString();
      const record: StoredUserRecord = {
        id: crypto.randomUUID(),
        username: cleanUsername,
        email: params.email,
        fullName: params.fullName.trim(),
        phone: params.phone.trim(),
        role: params.role ? normalizeRole(params.role) : 'customer',
        newsletterOptIn: true,
        emailVerified: true,
        twoFactorEnabled: false,
        passwordHash: params.passwordHash,
        isBlocked: false,
        isActive: true,
        addresses: [],
        wishlist: [],
        activeSessionIds: [],
        createdAt: nowIso,
        lastLoginAt: nowIso,
      };
      users.set(record.id, record);
      return { ...record, addresses: [], wishlist: [], activeSessionIds: [] };
    },

    async updateUser(userId, updater) {
      const existing = users.get(userId);
      if (!existing) return null;
      const updated = updater({
        ...existing,
        addresses: [...existing.addresses],
        wishlist: [...existing.wishlist],
        activeSessionIds: [...existing.activeSessionIds],
      });
      const cleanUsername = updated.username ? normalizeUsernameServer(updated.username) : undefined;
      if (cleanUsername) {
        for (const other of users.values()) {
          if (other.id !== userId && other.username && normalizeUsernameServer(other.username) === cleanUsername) {
            throw new Error('این نام کاربری قبلاً استفاده شده است.');
          }
        }
      }
      updated.username = cleanUsername;
      users.set(userId, updated);
      return {
        ...updated,
        addresses: [...updated.addresses],
        wishlist: [...updated.wishlist],
        activeSessionIds: [...updated.activeSessionIds],
      };
    },

    async deleteUser(userId: string) {
      return users.delete(userId);
    },

    async getOtpChallenge(challengeKey: string) {
      const item = otps.get(challengeKey);
      return item ? { ...item } : null;
    },

    async upsertOtpChallenge(challenge: OtpChallengeRecord) {
      otps.set(challenge.challengeKey, { ...challenge });
    },

    async deleteOtpChallenge(challengeKey: string) {
      otps.delete(challengeKey);
    },

    async listUserOrders(userId: string) {
      return orders.filter((entry) => entry.userId === userId).map((entry) => ({ ...entry.order }));
    },

    async createOrder(userId: string | null, order: StoredOrderRecord) {
      const copy: StoredOrderRecord = {
        ...order,
        userId,
        paymentStatus: order.paymentStatus ?? 'unpaid',
        stockRestored: Boolean(order.stockRestored),
        createdAt: formatPersianTimestamp(order.createdAt),
        items: order.items.map((item) => ({ ...item })),
      };
      orders.unshift({ userId, order: copy });
      return copy;
    },

    async placeOrderAtomic(input: AtomicOrderPlacementInput) {
      const cleanIdemp = input.idempotencyKey ? input.idempotencyKey.trim() : '';
      if (cleanIdemp) {
        const existingEntry = orders.find((entry) => entry.order.idempotencyKey === cleanIdemp);
        if (existingEntry) {
          return {
            order: {
              ...existingEntry.order,
              items: existingEntry.order.items.map((i) => ({ ...i })),
            },
            deduplicated: true,
          };
        }
      }

      // 1. Validate coupon lifecycle & redemption limits atomically
      const couponCodeUpper = input.order.couponCode ? input.order.couponCode.trim().toUpperCase() : '';
      let matchedCouponIdx = -1;
      if (couponCodeUpper) {
        matchedCouponIdx = coupons.findIndex(
          (c) => c.code.toUpperCase() === couponCodeUpper && c.isActive !== false
        );
        if (matchedCouponIdx < 0) {
          throw new StoreOperationError('کد تخفیف معتبر یا فعال نیست.', 400);
        }
        const coupon = coupons[matchedCouponIdx];
        const nowMs = Date.now();
        if (coupon.startsAt && nowMs < new Date(coupon.startsAt).getTime()) {
          throw new StoreOperationError('زمان فعال‌سازی این کد تخفیف هنوز فرا نرسیده است.', 400);
        }
        if (coupon.expiresAt && nowMs > new Date(coupon.expiresAt).getTime()) {
          throw new StoreOperationError('مهلت استفاده از این کد تخفیف به پایان رسیده است.', 400);
        }
        if (
          typeof coupon.usageLimit === 'number' &&
          (coupon.usedCount ?? 0) >= coupon.usageLimit
        ) {
          throw new StoreOperationError('سقف مجاز استفاده از این کد تخفیف تکمیل شده است.', 400);
        }
        if (typeof coupon.perUserLimit === 'number') {
          const cleanPhone = normalizePhone(input.order.customerPhone);
          const redCount = couponRedemptions.filter(
            (r) =>
              r.couponCode.toUpperCase() === couponCodeUpper &&
              r.status === 'applied' &&
              ((input.userId && r.userId === input.userId) ||
                (cleanPhone && normalizePhone(r.customerPhone) === cleanPhone))
          ).length;
          if (redCount >= coupon.perUserLimit) {
            throw new StoreOperationError(
              'شما پیش‌تر به حداکثر دفعات مجاز از این کد تخفیف استفاده کرده‌اید.',
              400
            );
          }
        }
      }

      // 2. Validate ALL stock before applying any mutation
      const plannedVariantUpdates: Array<{ stockIdx: number; qty: number; productId: string; variantId: string }> = [];
      const productRemainingQty = new Map<string, number>();

      for (const dec of input.stockDecrements) {
        if (dec.qty <= 0) continue;
        if (dec.variantId) {
          const matchingIndices: number[] = [];
          for (let i = 0; i < warehouseStocks.length; i++) {
            if (warehouseStocks[i].variantId === dec.variantId) matchingIndices.push(i);
          }
          if (matchingIndices.length > 0) {
            matchingIndices.sort((a, b) => {
              const avA = warehouseStocks[a].quantityOnHand - warehouseStocks[a].reservedQty;
              const avB = warehouseStocks[b].quantityOnHand - warehouseStocks[b].reservedQty;
              return avB - avA;
            });
            const bestIdx = matchingIndices[0];
            const bestAvail =
              warehouseStocks[bestIdx].quantityOnHand - warehouseStocks[bestIdx].reservedQty;
            if (bestAvail < dec.qty) {
              throw new StoreOperationError('موجودی تنوع انتخاب‌شده در انبار کافی نیست.', 409);
            }
            plannedVariantUpdates.push({
              stockIdx: bestIdx,
              qty: dec.qty,
              productId: dec.productId,
              variantId: dec.variantId,
            });
            continue;
          }
        }
        productRemainingQty.set(
          dec.productId,
          (productRemainingQty.get(dec.productId) || 0) + dec.qty
        );
      }

      const plannedProductUpdates: Array<{ prodIdx: number; qty: number }> = [];
      for (const [productId, neededQty] of productRemainingQty.entries()) {
        const prodIdx = products.findIndex((p) => p.id === productId || p.slug === productId);
        if (prodIdx < 0) {
          throw new StoreOperationError('محصول انتخاب‌شده در کاتالوگ یافت نشد.', 400);
        }
        if (!products[prodIdx].inStock || products[prodIdx].stockCount < neededQty) {
          throw new StoreOperationError(
            `موجودی کالای «${products[prodIdx].nameFa}» کافی نیست (موجودی فعلی: ${products[prodIdx].stockCount} عدد).`,
            409
          );
        }
        plannedProductUpdates.push({ prodIdx, qty: neededQty });
      }

      // 3. Commit stock, coupon redemption, and order atomically (no await inside)
      const nowIso = new Date().toISOString();
      for (const vu of plannedVariantUpdates) {
        const currentStock = warehouseStocks[vu.stockIdx];
        const balanceAfter = currentStock.quantityOnHand - vu.qty;
        const availableQty = Math.max(0, balanceAfter - currentStock.reservedQty);
        warehouseStocks[vu.stockIdx] = {
          ...currentStock,
          quantityOnHand: balanceAfter,
          availableQty,
          isLowStock: availableQty <= currentStock.minStockAlert,
          updatedAt: nowIso,
        };
        stockMovements.unshift({
          id: crypto.randomUUID(),
          warehouseId: currentStock.warehouseId,
          variantId: vu.variantId,
          movementType: 'order_sale',
          quantityChange: -vu.qty,
          balanceAfter,
          referenceType: 'order',
          referenceId: input.order.orderCode,
          idempotencyKey: `order-sale:${input.order.orderCode}:${vu.variantId}`,
          noteFa: `کسر موجودی بابت سفارش ${input.order.orderCode}`,
          createdBy: input.userId,
          createdAt: nowIso,
        });
        const prodVariants = variants.filter((v) => v.productId === vu.productId);
        const prodVarIds = new Set(prodVariants.map((v) => v.id));
        const totalProdAvail = warehouseStocks
          .filter((s) => prodVarIds.has(s.variantId))
          .reduce((acc, s) => acc + Math.max(0, s.quantityOnHand - s.reservedQty), 0);
        const pIdx = products.findIndex((p) => p.id === vu.productId);
        if (pIdx >= 0) {
          products[pIdx] = {
            ...products[pIdx],
            stockCount: totalProdAvail,
            inStock: totalProdAvail > 0,
            updatedAt: nowIso,
          };
        }
      }

      for (const pu of plannedProductUpdates) {
        const nextStock = Math.max(0, products[pu.prodIdx].stockCount - pu.qty);
        products[pu.prodIdx] = {
          ...products[pu.prodIdx],
          stockCount: nextStock,
          inStock: nextStock > 0,
          updatedAt: nowIso,
        };
      }

      if (matchedCouponIdx >= 0) {
        coupons[matchedCouponIdx] = {
          ...coupons[matchedCouponIdx],
          usedCount: (coupons[matchedCouponIdx].usedCount ?? 0) + 1,
        };
        couponRedemptions.push({
          couponCode: coupons[matchedCouponIdx].code,
          orderCode: input.order.orderCode,
          userId: input.userId,
          customerPhone: input.order.customerPhone,
          status: 'applied',
        });
      }

      const resolvedPaymentStatus = input.order.paymentStatus ?? 'unpaid';
      const resolvedExpiresAt = input.order.expiresAt ?? null;

      const savedOrder: StoredOrderRecord = {
        ...input.order,
        userId: input.userId,
        paymentStatus: resolvedPaymentStatus,
        ...(cleanIdemp ? { idempotencyKey: cleanIdemp } : {}),
        stockRestored: false,
        expiresAt: resolvedExpiresAt,
        expiredAt: null,
        createdAt: formatPersianTimestamp(input.order.createdAt),
        items: input.order.items.map((item) => ({ ...item })),
      };
      orders.unshift({ userId: input.userId, order: savedOrder });
      return {
        order: { ...savedOrder, items: savedOrder.items.map((i) => ({ ...i })) },
        deduplicated: false,
      };
    },

    async cancelOrderAtomic(orderCode: string, adminNote?: string) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const match = orders.find((entry) => entry.order.orderCode.toUpperCase() === normalized);
      if (!match) return null;
      if (!['pending_payment', 'paid', 'preparing'].includes(match.order.status)) {
        throw new StoreOperationError(
          match.order.status === 'expired'
            ? 'این سفارش منقضی شده و قابل لغو نیست؛ موجودی پیش‌تر بازگردانده شده است.'
            : match.order.status === 'cancelled'
            ? 'این سفارش قبلاً لغو شده است.'
            : 'سفارش پس از ارسال یا تحویل قابل لغو نیست.',
          409
        );
      }

      const nowIso = new Date().toISOString();
      if (!match.order.stockRestored) {
        for (const item of match.order.items) {
          if (item.variantId) {
            const saleMov = stockMovements.find(
              (m) =>
                m.referenceType === 'order' &&
                m.referenceId === match.order.orderCode &&
                m.variantId === item.variantId &&
                m.movementType === 'order_sale'
            );
            const returnIdempKey = `order-cancel:${match.order.orderCode}:${item.variantId}:${item.key}`;
            const alreadyReturned = stockMovements.some(
              (m) => m.idempotencyKey === returnIdempKey
            );
            if (saleMov) {
              const sIdx = warehouseStocks.findIndex(
                (s) => s.warehouseId === saleMov.warehouseId && s.variantId === item.variantId
              );
              if (sIdx >= 0) {
                if (!alreadyReturned) {
                  const cur = warehouseStocks[sIdx];
                  const balanceAfter = cur.quantityOnHand + item.qty;
                  const availableQty = Math.max(0, balanceAfter - cur.reservedQty);
                  warehouseStocks[sIdx] = {
                    ...cur,
                    quantityOnHand: balanceAfter,
                    availableQty,
                    isLowStock: availableQty <= cur.minStockAlert,
                    updatedAt: nowIso,
                  };
                  stockMovements.unshift({
                    id: crypto.randomUUID(),
                    warehouseId: cur.warehouseId,
                    variantId: item.variantId,
                    movementType: 'customer_return',
                    quantityChange: item.qty,
                    balanceAfter,
                    referenceType: 'order',
                    referenceId: match.order.orderCode,
                    idempotencyKey: returnIdempKey,
                    noteFa: `بازگشت موجودی بابت لغو سفارش ${match.order.orderCode}`,
                    createdAt: nowIso,
                  });
                }
                const prodVariants = variants.filter((v) => v.productId === item.productId);
                const prodVarIds = new Set(prodVariants.map((v) => v.id));
                const totalProdAvail = warehouseStocks
                  .filter((s) => prodVarIds.has(s.variantId))
                  .reduce((acc, s) => acc + Math.max(0, s.quantityOnHand - s.reservedQty), 0);
                const pIdx = products.findIndex((p) => p.id === item.productId);
                if (pIdx >= 0) {
                  products[pIdx] = {
                    ...products[pIdx],
                    stockCount: totalProdAvail,
                    inStock: totalProdAvail > 0,
                    updatedAt: nowIso,
                  };
                }
                continue;
              }
            }
          }
          const pIdx = products.findIndex((p) => p.id === item.productId || p.slug === item.productId);
          if (pIdx >= 0) {
            const nextStock = products[pIdx].stockCount + item.qty;
            products[pIdx] = {
              ...products[pIdx],
              stockCount: nextStock,
              inStock: nextStock > 0,
              updatedAt: nowIso,
            };
          }
        }

        if (match.order.couponCode) {
          const red = couponRedemptions.find(
            (r) =>
              r.orderCode.toUpperCase() === match.order.orderCode.toUpperCase() &&
              r.status === 'applied'
          );
          if (red) {
            red.status = 'cancelled';
            const cIdx = coupons.findIndex(
              (c) => c.code.toUpperCase() === match.order.couponCode!.toUpperCase()
            );
            if (cIdx >= 0) {
              coupons[cIdx] = {
                ...coupons[cIdx],
                usedCount: Math.max(0, (coupons[cIdx].usedCount ?? 0) - 1),
              };
            }
          }
        }
      }

      match.order = {
        ...match.order,
        status: 'cancelled',
        stockRestored: true,
        adminNote: adminNote !== undefined ? adminNote : match.order.adminNote,
      };
      return { ...match.order, userId: match.userId };
    },

    async findOrderByCode(orderCode: string) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const match = orders.find((entry) => entry.order.orderCode.toUpperCase() === normalized);
      return match ? { ...match.order, userId: match.userId } : null;
    },

    async listAllOrders(params = {}) {
      let list = orders.map((entry) => ({ ...entry.order, userId: entry.userId }));
      if (params.status && params.status !== 'all') {
        list = list.filter((o) => o.status === params.status);
      }
      if (params.search && params.search.trim()) {
        const q = params.search.trim().toLowerCase();
        list = list.filter(
          (o) =>
            o.orderCode.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            normalizePhone(o.customerPhone).includes(normalizePhone(q))
        );
      }
      const total = list.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      return { orders: list.slice(offset, offset + limit), total };
    },

    async updateOrderStatus(orderCode: string, status: OrderStatus, adminNote?: string) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const match = orders.find((entry) => entry.order.orderCode.toUpperCase() === normalized);
      if (!match) return null;
      match.order = {
        ...match.order,
        status,
        adminNote: adminNote !== undefined ? adminNote : match.order.adminNote,
      };
      return { ...match.order, userId: match.userId };
    },

    async updateOrderPayment(orderCode: string, paymentPatch) {
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      const match = orders.find((entry) => entry.order.orderCode.toUpperCase() === normalized);
      if (!match) return null;
      match.order = {
        ...match.order,
        status: paymentPatch.status,
        paymentStatus: paymentPatch.paymentStatus,
        ...(paymentPatch.paymentMethod !== undefined
          ? { paymentMethod: paymentPatch.paymentMethod }
          : {}),
        ...(paymentPatch.shaparakRef !== undefined
          ? { shaparakRef: paymentPatch.shaparakRef }
          : {}),
        ...(paymentPatch.adminNote !== undefined ? { adminNote: paymentPatch.adminNote } : {}),
      };
      return { ...match.order, userId: match.userId };
    },

    async listProducts(query = {}) {
      let productAttributesMap = query.productAttributesMap;
      const needsAttributes =
        Boolean(query.includeAttributes) ||
        Boolean(query.attributes && Object.keys(query.attributes).length > 0);
      const defs = needsAttributes
        ? query.allAttributes ?? (await this.listAttributes())
        : undefined;
      if (!productAttributesMap && needsAttributes && defs) {
        productAttributesMap = new Map<string, ProductAttributeValueDTO[]>();
        for (const p of products) {
          const explicit = await this.listProductAttributes(p.id);
          const enriched = deriveProductAttributeValues(p, defs, explicit);
          if (enriched.length > 0) {
            productAttributesMap.set(p.id, enriched);
          }
        }
      }
      return filterAndSortProducts(
        products.map((p) => ({
          ...p,
          colors: p.colors.map((c) => ({ ...c })),
          storageOptions: p.storageOptions.map((s) => ({ ...s })),
          specs: { ...p.specs },
          images: p.images ? [...p.images] : undefined,
          customSpecs: p.customSpecs ? p.customSpecs.map((cs) => ({ ...cs })) : undefined,
          attributeValues: query.includeAttributes
            ? productAttributesMap?.get(p.id)
            : p.attributeValues,
        })),
        { ...query, categories: query.categories ?? categories, productAttributesMap }
      );
    },

    async findProductByIdOrSlug(idOrSlug: string) {
      const clean = idOrSlug.trim();
      const found = products.find((p) => p.slug === clean || p.id === clean);
      return found
        ? {
            ...found,
            colors: found.colors.map((c) => ({ ...c })),
            storageOptions: found.storageOptions.map((s) => ({ ...s })),
            specs: { ...found.specs },
            images: found.images ? [...found.images] : undefined,
            customSpecs: found.customSpecs ? found.customSpecs.map((cs) => ({ ...cs })) : undefined,
          }
        : null;
    },

    async createProduct(product: ProductDTO) {
      const nowIso = new Date().toISOString();
      const copy: ProductDTO = {
        ...product,
        createdAt: product.createdAt || nowIso,
        updatedAt: product.updatedAt || nowIso,
        priceUpdatedAt: product.priceUpdatedAt || nowIso,
        colors: product.colors.map((c) => ({ ...c })),
        storageOptions: product.storageOptions.map((s) => ({ ...s })),
        specs: { ...product.specs },
        images: product.images ? [...product.images] : undefined,
        customSpecs: product.customSpecs ? product.customSpecs.map((cs) => ({ ...cs })) : undefined,
      };
      products.push(copy);
      return copy;
    },

    async updateProduct(id: string, patch: Partial<ProductDTO>) {
      const idx = products.findIndex((p) => p.id === id || p.slug === id);
      if (idx < 0) return null;
      const current = products[idx];
      const nowIso = new Date().toISOString();
      const priceChanged = typeof patch.price === 'number' && patch.price !== current.price;
      const next: ProductDTO = {
        ...current,
        ...patch,
        id: current.id,
        specs: patch.specs ? { ...current.specs, ...patch.specs } : current.specs,
        colors: patch.colors ?? current.colors,
        storageOptions: patch.storageOptions ?? current.storageOptions,
        images: patch.images !== undefined ? patch.images : current.images,
        customSpecs: patch.customSpecs !== undefined ? patch.customSpecs : current.customSpecs,
        priceUpdatedAt: priceChanged
          ? nowIso
          : patch.priceUpdatedAt ?? current.priceUpdatedAt,
        updatedAt: nowIso,
      };
      if (typeof patch.stockCount === 'number' && patch.inStock === undefined) {
        next.inStock = patch.stockCount > 0;
      }
      products[idx] = next;
      return { ...next };
    },

    async updateProductInventory(id: string, stockCount: number, inStock?: boolean) {
      const idx = products.findIndex((p) => p.id === id || p.slug === id);
      if (idx < 0) return null;
      const safeStock = Math.max(0, Math.floor(stockCount));
      const nextInStock = typeof inStock === 'boolean' ? inStock : safeStock > 0;
      products[idx] = {
        ...products[idx],
        stockCount: safeStock,
        inStock: nextInStock,
      };
      return { ...products[idx] };
    },

    async deleteProduct(id: string) {
      const idx = products.findIndex((p) => p.id === id || p.slug === id);
      if (idx < 0) return false;
      products.splice(idx, 1);
      return true;
    },

    async decrementProductStock(productId: string, qty: number) {
      const idx = products.findIndex((p) => p.id === productId || p.slug === productId);
      if (idx < 0) return;
      const nextStock = Math.max(0, products[idx].stockCount - Math.max(0, Math.floor(qty)));
      products[idx] = {
        ...products[idx],
        stockCount: nextStock,
        inStock: nextStock > 0,
      };
    },

    async listCategories(includeInactive = false) {
      const list = categories.map((c) => ({ ...c })).sort((a, b) => a.sortOrder - b.sortOrder);
      return includeInactive ? list : list.filter((c) => c.isActive);
    },

    async upsertCategory(category: CategoryDTO) {
      const idx = categories.findIndex((c) => c.id === category.id || c.slug === category.slug);
      const copy = { ...category };
      if (idx >= 0) {
        categories[idx] = copy;
      } else {
        categories.push(copy);
      }
      return { ...copy };
    },

    async deleteCategory(idOrSlug: string) {
      const clean = idOrSlug.trim().toLowerCase();
      const idx = categories.findIndex((c) => c.id.toLowerCase() === clean || c.slug.toLowerCase() === clean);
      if (idx < 0) return false;
      const removed = categories[idx];
      categories.splice(idx, 1);
      for (let i = 0; i < categories.length; i += 1) {
        if (categories[i].parentId === removed.id || categories[i].parentId === removed.slug) {
          categories[i] = { ...categories[i], parentId: null };
        }
      }
      return true;
    },

    async listBrands() {
      return brands.map((b) => ({ ...b }));
    },

    async upsertBrand(brand: BrandDTO) {
      const idx = brands.findIndex(
        (b) => b.id.toLowerCase() === brand.id.toLowerCase() || b.name.toLowerCase() === brand.name.toLowerCase()
      );
      const copy = { ...brand };
      if (idx >= 0) {
        brands[idx] = copy;
      } else {
        brands.push(copy);
      }
      return { ...copy };
    },

    async deleteBrand(idOrName: string) {
      const clean = idOrName.trim().toLowerCase();
      const idx = brands.findIndex(
        (b) => b.id.toLowerCase() === clean || b.name.toLowerCase() === clean
      );
      if (idx < 0) return false;
      brands.splice(idx, 1);
      return true;
    },

    async listActiveCoupons() {
      return coupons.filter((c) => c.isActive !== false).map((c) => ({ ...c }));
    },

    async getCouponRedemptionCount(
      couponCode: string,
      params: { userId?: string | null; customerPhone?: string }
    ) {
      const cleanCode = couponCode.trim().toUpperCase();
      if (!cleanCode) return 0;
      const cleanPhone = params.customerPhone ? normalizePhone(params.customerPhone) : '';
      return couponRedemptions.filter(
        (r) =>
          r.couponCode.toUpperCase() === cleanCode &&
          r.status === 'applied' &&
          ((params.userId && r.userId === params.userId) ||
            (cleanPhone && normalizePhone(r.customerPhone) === cleanPhone))
      ).length;
    },

    async hasCustomerPriorOrder(params: {
      userId?: string | null;
      customerPhone?: string;
    }) {
      const cleanPhone = params.customerPhone ? normalizePhone(params.customerPhone) : '';
      if (!params.userId && !cleanPhone) return false;
      return orders.some((entry) => {
        if (entry.order.status === 'cancelled' || entry.order.status === 'expired') return false;
        if (params.userId && entry.userId === params.userId) return true;
        if (cleanPhone && normalizePhone(entry.order.customerPhone) === cleanPhone) return true;
        return false;
      });
    },

    async getStoreSettings() {
      return {
        ...normalizeStoreSettingsServer(settings, settings),
        homeSlides: homeSlidesStore
          .filter((s) => s.isActive !== false)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((s) => ({ ...s })),
        seoSettings: {
          ...seoSettingsStore,
          robotsDisallowPaths: [...seoSettingsStore.robotsDisallowPaths],
          organization: { ...seoSettingsStore.organization },
          redirects: seoSettingsStore.redirects.map((r) => ({ ...r })),
        },
      };
    },

    async saveStoreSettings(patch: Partial<StoreSettingsDTO>) {
      if (patch.seoSettings) {
        await this.saveSeoSettings(patch.seoSettings);
      }
      settings = normalizeStoreSettingsServer(
        {
          ...patch,
          seoSettings: seoSettingsStore,
        },
        settings
      );
      return this.getStoreSettings();
    },

    async resetGeneralStoreSettings() {
      settings = normalizeStoreSettingsServer(
        {
          ...DEFAULT_GENERAL_STORE_SETTINGS,
          seoSettings: seoSettingsStore,
        },
        DEFAULT_GENERAL_STORE_SETTINGS
      );
      return this.getStoreSettings();
    },

    async getSeoSettings() {
      return {
        ...seoSettingsStore,
        robotsDisallowPaths: [...seoSettingsStore.robotsDisallowPaths],
        organization: { ...seoSettingsStore.organization },
        redirects: seoSettingsStore.redirects.map((r) => ({ ...r })),
      };
    },

    async saveSeoSettings(patch: Partial<SeoSettingsDTO>) {
      seoSettingsStore = normalizeSeoSettings({
        ...seoSettingsStore,
        ...patch,
        organization: patch.organization
          ? { ...seoSettingsStore.organization, ...patch.organization }
          : seoSettingsStore.organization,
        updatedAt: new Date().toISOString(),
      });
      settings.seoSettings = seoSettingsStore;
      return this.getSeoSettings();
    },

    async recordWebVital(sample) {
      const entry: CoreWebVitalsSampleDTO = {
        id: crypto.randomUUID(),
        name: sample.name,
        value: Number(sample.value),
        rating: sample.rating,
        path: String(sample.path || '/').slice(0, 200),
        deviceType: sample.deviceType || 'desktop',
        recordedAt: new Date().toISOString(),
      };
      webVitalsSamples.unshift(entry);
      if (webVitalsSamples.length > 250) {
        webVitalsSamples.length = 250;
      }
      return entry;
    },

    async listWebVitals() {
      return webVitalsSamples.map((s) => ({ ...s }));
    },

    async listHomeSlides() {
      return homeSlidesStore
        .map((s) => ({ ...s }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
    },

    async saveHomeSlides(slides) {
      homeSlidesStore = normalizeHomeSlidesList(slides);
      return homeSlidesStore.map((s) => ({ ...s }));
    },

    async listProductReviews(productId: string, includeUnapproved = false) {
      const saved = reviewsByProduct.get(productId) || [];
      const filteredSaved = includeUnapproved
        ? saved
        : saved.filter((r) => r.isApproved !== false);
      return [
        ...filteredSaved.map((r) => ({ ...r })),
        ...DEFAULT_DEV_REVIEWS.map((r) => ({ ...r, productId })),
      ];
    },

    async createProductReview(review: ProductReviewDTO) {
      const existing = reviewsByProduct.get(review.productId) || [];
      if (review.userId && existing.some((r) => r.userId === review.userId)) {
        throw new StoreOperationError('شما قبلاً دیدگاه خود را برای این محصول ثبت کرده‌اید.', 409);
      }
      const created = { ...review, id: review.id || crypto.randomUUID() };
      reviewsByProduct.set(review.productId, [created, ...existing]);
      if (created.isApproved) {
        await this.recalculateProductRating(review.productId);
      }
      return created;
    },

    async listAllReviews(params = {}) {
      let list: ProductReviewDTO[] = [];
      for (const arr of reviewsByProduct.values()) {
        for (const r of arr) {
          list.push({ ...r });
        }
      }
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (typeof params.isApproved === 'boolean') {
        list = list.filter((r) => Boolean(r.isApproved) === params.isApproved);
      }
      if (params.productId && params.productId.trim()) {
        const pid = params.productId.trim();
        list = list.filter((r) => r.productId === pid);
      }
      const total = list.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      return { reviews: list.slice(offset, offset + limit), total };
    },

    async findProductReviewById(reviewId: string) {
      for (const arr of reviewsByProduct.values()) {
        const found = arr.find((r) => r.id === reviewId);
        if (found) return { ...found };
      }
      return null;
    },

    async moderateProductReview(reviewId: string, isApproved: boolean) {
      for (const [pid, arr] of reviewsByProduct.entries()) {
        const idx = arr.findIndex((r) => r.id === reviewId);
        if (idx >= 0) {
          const updated = { ...arr[idx], isApproved };
          arr[idx] = updated;
          reviewsByProduct.set(pid, arr);
          await this.recalculateProductRating(pid);
          return { ...updated };
        }
      }
      return null;
    },

    async deleteProductReview(reviewId: string) {
      for (const [pid, arr] of reviewsByProduct.entries()) {
        const idx = arr.findIndex((r) => r.id === reviewId);
        if (idx >= 0) {
          arr.splice(idx, 1);
          reviewsByProduct.set(pid, arr);
          await this.recalculateProductRating(pid);
          return true;
        }
      }
      return false;
    },

    async recalculateProductRating(productId: string) {
      const idx = products.findIndex((p) => p.id === productId || p.slug === productId);
      if (idx < 0) return null;
      const prod = products[idx];
      const approved = (reviewsByProduct.get(prod.id) || []).filter(
        (r) => r.isApproved !== false
      );
      const reviewCount = approved.length;
      const rating =
        reviewCount > 0
          ? Math.round((approved.reduce((acc, r) => acc + r.rating, 0) / reviewCount) * 10) / 10
          : 0;
      products[idx] = {
        ...prod,
        rating,
        reviewCount,
        updatedAt: new Date().toISOString(),
      };
      return { rating, reviewCount };
    },

    async getUserCart(userId: string) {
      return (cartByUser.get(userId) || []).map((item) => ({ ...item }));
    },

    async replaceUserCart(userId: string, items: StoredCartItemRecord[]) {
      const normalized = normalizeStoredCartItems(items).map((item) => ({
        ...item,
        userId,
        id: item.id || crypto.randomUUID(),
        updatedAt: new Date().toISOString(),
      }));
      cartByUser.set(userId, normalized);
      return normalized.map((item) => ({ ...item }));
    },

    async mergeUserCart(userId: string, guestItems: StoredCartItemRecord[]) {
      const existing = cartByUser.get(userId) || [];
      const merged = mergeStoredCartItems(existing, guestItems);
      return this.replaceUserCart(userId, merged);
    },

    async createSupportTicket(ticket: SupportTicketDTO) {
      const cleanEmail = ticket.email ? String(ticket.email).trim().toLowerCase() : null;
      const created: SupportTicketDTO = {
        ...ticket,
        id: crypto.randomUUID(),
        userId: ticket.userId ?? null,
        email: cleanEmail,
      };
      tickets.unshift(created);
      return created;
    },

    async listUserSupportTickets(userId: string, phone?: string) {
      const cleanPhone = phone ? normalizePhone(phone) : '';
      return tickets
        .filter(
          (t) =>
            (t.userId && t.userId === userId) ||
            (cleanPhone && normalizePhone(t.phone) === cleanPhone)
        )
        .map((t) => ({ ...t }));
    },

    async listSupportTickets(params = {}) {
      const search = String(params.search || '').trim().toLowerCase();
      const status = String(params.status || '').trim();
      const page = Math.max(1, Number(params.page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 12));

      let rows = tickets.map((t) => ({ ...t }));
      if (status) rows = rows.filter((t) => t.status === status);
      if (search) {
        rows = rows.filter((t) =>
          `${t.ticketCode} ${t.fullName} ${t.phone} ${t.email || ''} ${t.orderCode || ''} ${t.message}`
            .toLowerCase()
            .includes(search)
        );
      }
      const total = rows.length;
      return {
        tickets: rows.slice((page - 1) * pageSize, page * pageSize),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      };
    },

    async findSupportTicketByIdOrCode(idOrCode: string) {
      const clean = String(idOrCode || '').trim();
      if (!clean) return null;
      const found = tickets.find(
        (t) => t.id === clean || t.ticketCode.toUpperCase() === clean.toUpperCase()
      );
      return found ? { ...found } : null;
    },

    async updateSupportTicket(idOrCode: string, patchInput) {
      const clean = String(idOrCode || '').trim();
      const idx = tickets.findIndex(
        (t) => t.id === clean || t.ticketCode.toUpperCase() === clean.toUpperCase()
      );
      if (idx === -1) return null;
      const prev = tickets[idx];
      const updated: SupportTicketDTO = {
        ...prev,
        ...(patchInput.status !== undefined ? { status: patchInput.status } : {}),
        ...(patchInput.priority !== undefined ? { priority: patchInput.priority } : {}),
        ...(patchInput.assignedTo !== undefined ? { assignedTo: patchInput.assignedTo } : {}),
        ...(patchInput.internalNote !== undefined ? { internalNote: patchInput.internalNote } : {}),
        ...(patchInput.slaDueAt !== undefined ? { slaDueAt: patchInput.slaDueAt } : {}),
        ...(patchInput.adminReply !== undefined ? { adminReply: patchInput.adminReply } : {}),
        updatedAt: new Date().toISOString(),
      };
      tickets[idx] = updated;
      return { ...updated };
    },

    async listUserStockAlerts(userId: string) {
      return stockAlerts
        .filter((a) => a.userId === userId && !a.notifiedAt)
        .map((a) => ({ ...a }));
    },

    async subscribeStockAlert(input) {
      const emailClean = input.email.trim().toLowerCase();
      const variantIdClean = input.variantId ?? null;
      const existing = stockAlerts.find(
        (a) =>
          a.productId === input.productId &&
          !a.notifiedAt &&
          (a.variantId ?? null) === variantIdClean &&
          (input.userId ? a.userId === input.userId : a.email === emailClean)
      );
      if (existing) {
        return { alert: { ...existing }, alreadySubscribed: true };
      }
      const created: StockAlertDTO = {
        id: crypto.randomUUID(),
        userId: input.userId ?? null,
        email: emailClean,
        productId: input.productId,
        variantId: variantIdClean,
        notifiedAt: null,
        createdAt: new Date().toISOString(),
      };
      stockAlerts.unshift(created);
      return { alert: { ...created }, alreadySubscribed: false };
    },

    async removeStockAlertByProduct(params) {
      const emailClean = params.email ? params.email.trim().toLowerCase() : '';
      let removed = false;
      for (let i = stockAlerts.length - 1; i >= 0; i -= 1) {
        const a = stockAlerts[i];
        if (a.productId !== params.productId || a.notifiedAt) continue;
        if (params.userId && a.userId === params.userId) {
          stockAlerts.splice(i, 1);
          removed = true;
        } else if (!params.userId && emailClean && a.email === emailClean) {
          stockAlerts.splice(i, 1);
          removed = true;
        }
      }
      return removed;
    },

    async findPendingStockAlerts(productId: string, variantId?: string | null) {
      return stockAlerts
        .filter(
          (a) =>
            a.productId === productId &&
            !a.notifiedAt &&
            (!variantId || !a.variantId || a.variantId === variantId)
        )
        .map((a) => ({ ...a }));
    },

    async markStockAlertsNotified(alertIds: string[]) {
      const idSet = new Set(alertIds);
      const nowIso = new Date().toISOString();
      for (let i = 0; i < stockAlerts.length; i += 1) {
        if (idSet.has(stockAlerts[i].id)) {
          stockAlerts[i] = { ...stockAlerts[i], notifiedAt: nowIso };
        }
      }
    },

    async listUserNotifications(userId: string) {
      return (notificationsByUser.get(userId) || []).map((n) => ({ ...n }));
    },

    async createUserNotification(input) {
      const created: UserNotificationDTO = {
        id: crypto.randomUUID(),
        userId: input.userId,
        type: input.type,
        category: input.category,
        title: input.title,
        message: input.message,
        link: input.link ?? null,
        channels: input.channels ? [...input.channels] : ['in_site'],
        metadata: input.metadata ? { ...input.metadata } : undefined,
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      const existing = notificationsByUser.get(input.userId) || [];
      notificationsByUser.set(input.userId, [created, ...existing].slice(0, 80));
      return { ...created };
    },

    async markNotificationRead(userId: string, notificationId: string) {
      const list = notificationsByUser.get(userId) || [];
      const idx = list.findIndex((n) => n.id === notificationId);
      if (idx < 0) return null;
      const updated = { ...list[idx], isRead: true };
      list[idx] = updated;
      notificationsByUser.set(userId, list);
      return { ...updated };
    },

    async markAllNotificationsRead(userId: string) {
      const list = notificationsByUser.get(userId) || [];
      let count = 0;
      const next = list.map((n) => {
        if (!n.isRead) {
          count += 1;
          return { ...n, isRead: true };
        }
        return n;
      });
      notificationsByUser.set(userId, next);
      return count;
    },

    async deleteUserNotification(userId: string, notificationId: string) {
      const list = notificationsByUser.get(userId) || [];
      const next = list.filter((n) => n.id !== notificationId);
      if (next.length === list.length) return false;
      notificationsByUser.set(userId, next);
      return true;
    },

    async deleteReadNotifications(userId: string) {
      const list = notificationsByUser.get(userId) || [];
      const next = list.filter((n) => !n.isRead);
      const removed = list.length - next.length;
      notificationsByUser.set(userId, next);
      return removed;
    },

    async deleteAllNotifications(userId: string) {
      const list = notificationsByUser.get(userId) || [];
      notificationsByUser.set(userId, []);
      return list.length;
    },

    async getNotificationPreferences(userId: string) {
      const existing = preferencesByUser.get(userId);
      if (existing) {
        return {
          channels: { ...existing.channels },
          categories: { ...existing.categories },
          updatedAt: existing.updatedAt,
        };
      }
      return {
        channels: { ...DEFAULT_NOTIFICATION_PREFERENCES.channels },
        categories: { ...DEFAULT_NOTIFICATION_PREFERENCES.categories },
      };
    },

    async saveNotificationPreferences(userId: string, prefs: NotificationPreferencesDTO) {
      const saved: NotificationPreferencesDTO = {
        channels: {
          inSite: prefs.channels?.inSite !== false,
          email: prefs.channels?.email !== false,
          sms: prefs.channels?.sms !== false,
          push: prefs.channels?.push !== false,
        },
        categories: {
          ordersAndPayments: prefs.categories?.ordersAndPayments !== false,
          priceAndStock: prefs.categories?.priceAndStock !== false,
          specialDiscounts: prefs.categories?.specialDiscounts !== false,
          reviewsAndQuestions: prefs.categories?.reviewsAndQuestions !== false,
          broadcasts: prefs.categories?.broadcasts !== false,
        },
        updatedAt: new Date().toISOString(),
      };
      preferencesByUser.set(userId, saved);
      return {
        channels: { ...saved.channels },
        categories: { ...saved.categories },
        updatedAt: saved.updatedAt,
      };
    },

    async listUserPriceAlerts(userId: string) {
      return priceAlerts
        .filter((a) => a.userId === userId && !a.notifiedAt)
        .map((a) => ({ ...a }));
    },

    async subscribePriceAlert(input) {
      const cleanEmail = input.email.trim().toLowerCase();
      const existing = priceAlerts.find(
        (a) =>
          a.productId === input.productId &&
          !a.notifiedAt &&
          (input.userId ? a.userId === input.userId : a.email === cleanEmail)
      );
      if (existing) {
        return { alert: { ...existing }, alreadySubscribed: true };
      }
      const created: PriceAlertDTO = {
        id: crypto.randomUUID(),
        userId: input.userId ?? null,
        email: cleanEmail,
        phone: input.phone ?? null,
        productId: input.productId,
        targetPriceToman: input.targetPriceToman ?? null,
        notifiedAt: null,
        createdAt: new Date().toISOString(),
      };
      priceAlerts.unshift(created);
      return { alert: { ...created }, alreadySubscribed: false };
    },

    async removePriceAlertByProduct(params) {
      const cleanEmail = params.email ? params.email.trim().toLowerCase() : '';
      let removed = false;
      for (let i = priceAlerts.length - 1; i >= 0; i -= 1) {
        const a = priceAlerts[i];
        if (a.productId !== params.productId || a.notifiedAt) continue;
        if (params.userId && a.userId === params.userId) {
          priceAlerts.splice(i, 1);
          removed = true;
        } else if (!params.userId && cleanEmail && a.email === cleanEmail) {
          priceAlerts.splice(i, 1);
          removed = true;
        }
      }
      return removed;
    },

    async findPendingPriceAlerts(productId: string) {
      return priceAlerts
        .filter((a) => a.productId === productId && !a.notifiedAt)
        .map((a) => ({ ...a }));
    },

    async markPriceAlertsNotified(alertIds: string[]) {
      const idSet = new Set(alertIds);
      const nowIso = new Date().toISOString();
      for (let i = 0; i < priceAlerts.length; i += 1) {
        if (idSet.has(priceAlerts[i].id)) {
          priceAlerts[i] = { ...priceAlerts[i], notifiedAt: nowIso };
        }
      }
    },

    async listWishlistSubscribers(productId: string) {
      return [...users.values()]
        .filter((u) => u.wishlist.includes(productId))
        .map((u) => ({
          ...u,
          addresses: [...u.addresses],
          wishlist: [...u.wishlist],
          activeSessionIds: [...u.activeSessionIds],
        }));
    },

    async listBroadcastRecipients(audience, userIds) {
      const allUsers = [...users.values()].map((u) => ({
        ...u,
        addresses: [...u.addresses],
        wishlist: [...u.wishlist],
        activeSessionIds: [...u.activeSessionIds],
      }));
      const newsletterContacts: Array<{ contact: string; type: 'email' | 'phone' }> = [];
      if (audience === 'selected' && Array.isArray(userIds) && userIds.length > 0) {
        const idSet = new Set(userIds);
        return { users: allUsers.filter((u) => idSet.has(u.id)), newsletterContacts };
      }
      if (audience === 'with_orders') {
        const buyerIds = new Set(orders.map((o) => o.userId).filter((id): id is string => Boolean(id)));
        return { users: allUsers.filter((u) => buyerIds.has(u.id)), newsletterContacts };
      }
      if (audience === 'newsletter') {
        for (const entry of newsletter.values()) {
          if (entry.status !== 'active') continue;
          const type: 'email' | 'phone' = /^09\d{9}$/.test(entry.contact) ? 'phone' : 'email';
          newsletterContacts.push({ contact: entry.contact, type });
        }
        return { users: allUsers.filter((u) => u.newsletterOptIn), newsletterContacts };
      }
      return { users: allUsers, newsletterContacts };
    },

    async saveUserPushSubscription(userId: string, sub) {
      const nowIso = new Date().toISOString();
      const existing = pushSubscriptionsByUser.get(userId) || [];
      const found = existing.find((s) => s.endpoint === sub.endpoint);
      const record: PushSubscriptionRecordDTO = {
        id: found?.id || crypto.randomUUID(),
        userId,
        endpoint: sub.endpoint,
        p256dh: sub.p256dh ?? null,
        auth: sub.auth ?? null,
        userAgent: sub.userAgent ?? null,
        createdAt: found?.createdAt || nowIso,
        updatedAt: nowIso,
      };
      const next = [record, ...existing.filter((s) => s.endpoint !== sub.endpoint)].slice(0, 10);
      pushSubscriptionsByUser.set(userId, next);
      return { ...record };
    },

    async removeUserPushSubscription(userId: string, endpoint?: string) {
      const existing = pushSubscriptionsByUser.get(userId) || [];
      const next = endpoint ? existing.filter((s) => s.endpoint !== endpoint) : [];
      pushSubscriptionsByUser.set(userId, next);
      return existing.length !== next.length;
    },

    async getUserPushSubscriptions(userId: string) {
      return (pushSubscriptionsByUser.get(userId) || []).map((s) => ({ ...s }));
    },

    async createDeliveryLog(log) {
      const entry: NotificationDeliveryLogDTO = {
        id: crypto.randomUUID(),
        ...log,
        createdAt: new Date().toISOString(),
      };
      deliveryLogs.unshift(entry);
      if (deliveryLogs.length > 300) deliveryLogs.length = 300;
      return { ...entry };
    },

    async listDeliveryLogs(params = {}) {
      const limit = Math.min(200, Math.max(1, Number(params.limit || 60)));
      let list = [...deliveryLogs];
      if (params.channel) list = list.filter((l) => l.channel === params.channel);
      return list.slice(0, limit).map((l) => ({ ...l }));
    },

    async listProductQuestions(productId: string, includeUnapproved = false) {
      return productQuestions
        .filter((q) => q.productId === productId && (includeUnapproved || q.isApproved === true))
        .map((q) => ({ ...q }));
    },

    async listAllProductQuestions(params = {}) {
      let list = [...productQuestions];
      if (params.productId) list = list.filter((q) => q.productId === params.productId);
      if (params.unansweredOnly) list = list.filter((q) => !q.answer);
      return list.map((q) => ({ ...q }));
    },

    async createProductQuestion(input) {
      const created: ProductQuestionDTO = {
        id: crypto.randomUUID(),
        productId: input.productId,
        userId: input.userId ?? null,
        authorName: input.authorName,
        question: input.question,
        answer: input.answer ?? null,
        answeredAt: input.answeredAt ?? null,
        isApproved: Boolean(input.isApproved),
        createdAt: formatPersianTimestamp(new Date().toISOString()),
      };
      productQuestions.unshift(created);
      return { ...created };
    },

    async answerProductQuestion(questionId: string, patch) {
      const idx = productQuestions.findIndex((q) => q.id === questionId);
      if (idx < 0) return null;
      const current = productQuestions[idx];
      const next: ProductQuestionDTO = {
        ...current,
        answer: patch.answer !== undefined ? patch.answer : current.answer,
        answeredAt:
          patch.answer !== undefined
            ? patch.answer
              ? new Date().toISOString()
              : null
            : current.answeredAt,
        isApproved: typeof patch.isApproved === 'boolean' ? patch.isApproved : current.isApproved,
      };
      productQuestions[idx] = next;
      return { ...next };
    },

    async listBlogPosts(params = {}) {
      const page = Math.max(1, Math.floor(Number(params.page) || 1));
      const limit = Math.min(50, Math.max(1, Math.floor(Number(params.limit) || 9)));
      return filterAndPaginateBlogPosts(blogPosts, {
        ...params,
        page,
        limit,
      });
    },

    async findBlogPostBySlug(slug: string, includeUnpublished = false) {
      const cleanSlug = String(slug || '').trim();
      if (!cleanSlug) return null;
      const match = blogPosts.find(
        (p) => p.slug === cleanSlug && (includeUnpublished || p.isPublished)
      );
      return match ? { ...match, tags: [...match.tags] } : null;
    },

    async subscribeNewsletter(contact: string) {
      const existing = newsletter.get(contact);
      if (existing) {
        if (existing.status === 'unsubscribed') {
          existing.status = 'active';
          return { alreadySubscribed: false, unsubscribeToken: existing.unsubscribeToken };
        }
        return { alreadySubscribed: true, unsubscribeToken: existing.unsubscribeToken };
      }
      const token = crypto.randomBytes(16).toString('hex');
      newsletter.set(contact, { contact, status: 'active', unsubscribeToken: token });
      return { alreadySubscribed: false, unsubscribeToken: token };
    },

    async unsubscribeNewsletter(tokenOrContact: string) {
      const clean = tokenOrContact.trim();
      if (!clean) return false;
      for (const entry of newsletter.values()) {
        if (entry.unsubscribeToken === clean || entry.contact === clean) {
          if (entry.status === 'unsubscribed') return false;
          entry.status = 'unsubscribed';
          return true;
        }
      }
      return false;
    },

    async listCustomers(params = {}) {
      const statsMap = buildCustomerStatsMap(orders.map((o) => ({ ...o.order, userId: o.userId })));
      let list = [...users.values()].map((u) => toAdminCustomer(u, statsMap.get(u.id)));
      if (params.search && params.search.trim()) {
        const q = params.search.trim().toLowerCase().replace(/^@+/, '');
        list = list.filter(
          (c) =>
            c.email.toLowerCase().includes(q) ||
            (c.username && c.username.toLowerCase().includes(q)) ||
            c.fullName.toLowerCase().includes(q) ||
            normalizePhone(c.phone).includes(normalizePhone(q))
        );
      }
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const total = list.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      return { customers: list.slice(offset, offset + limit), total };
    },

    async getCustomerByIdWithOrders(userId: string) {
      const user = users.get(userId);
      if (!user) return null;
      const userOrders = orders
        .filter((o) => o.userId === userId)
        .map((o) => ({ ...o.order, userId: o.userId }));
      const totalSpent = userOrders
        .filter((o) => o.status !== 'cancelled' && o.status !== 'expired')
        .reduce((acc, o) => acc + o.totalAmount, 0);
      return {
        customer: toAdminCustomer(user, { count: userOrders.length, totalSpent }),
        orders: userOrders,
      };
    },

    async createAuditLog(entry: AuditLogInput) {
      const log: AdminAuditLogDTO = {
        id: crypto.randomUUID(),
        adminUserId: entry.adminUserId,
        adminEmail: entry.adminEmail,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        details: sanitizeAuditDetails(entry.details),
        createdAt: new Date().toISOString(),
      };
      auditLogs.unshift(log);
      return log;
    },

    async listAuditLogs(params = {}) {
      let logs = [...auditLogs];
      if (params.action && params.action.trim()) {
        const act = params.action.trim().toLowerCase();
        logs = logs.filter((l) => l.action.toLowerCase().includes(act));
      }
      if (params.entityType && params.entityType.trim()) {
        const et = params.entityType.trim().toLowerCase();
        logs = logs.filter((l) => l.entityType.toLowerCase() === et);
      }
      const total = logs.length;
      const offset = Math.max(0, Number(params.offset || 0));
      const limit = Math.min(200, Math.max(1, Number(params.limit || 50)));
      return { logs: logs.slice(offset, offset + limit), total };
    },

    async getDashboardStats() {
      let totalRevenue = 0;
      let pendingOrders = 0;
      let preparingOrders = 0;
      let shippedOrders = 0;
      let deliveredOrders = 0;
      let cancelledOrders = 0;
      let expiredOrders = 0;

      for (const entry of orders) {
        const s = entry.order.status;
        if (s !== 'cancelled' && s !== 'expired') totalRevenue += entry.order.totalAmount;
        if (s === 'paid') pendingOrders += 1;
        if (s === 'preparing') preparingOrders += 1;
        if (s === 'shipped') shippedOrders += 1;
        if (s === 'delivered') deliveredOrders += 1;
        if (s === 'cancelled') cancelledOrders += 1;
        if (s === 'expired') expiredOrders += 1;
      }

      let outOfStockProducts = 0;
      let lowStockProducts = 0;
      for (const p of products) {
        if (!p.inStock || p.stockCount <= 0) outOfStockProducts += 1;
        else if (p.stockCount <= 3) lowStockProducts += 1;
      }

      let adminUsersCount = 0;
      for (const u of users.values()) {
        if (normalizeRole(u.role) === 'admin') adminUsersCount += 1;
      }

      return {
        totalRevenue,
        totalOrders: orders.length,
        pendingOrders,
        preparingOrders,
        shippedOrders,
        deliveredOrders,
        cancelledOrders,
        expiredOrders,
        totalProducts: products.length,
        outOfStockProducts,
        lowStockProducts,
        totalCustomers: users.size,
        adminUsersCount,
        recentOrders: orders.slice(0, 5).map((entry) => ({
          orderCode: entry.order.orderCode,
          customerName: entry.order.customerName,
          totalAmount: entry.order.totalAmount,
          status: entry.order.status,
          createdAt: entry.order.createdAt,
        })),
      };
    },

    async listRoles() {
      return roles.map((r) => ({ ...r }));
    },

    async listWarranties(includeInactive = false) {
      return warranties.filter((w) => includeInactive || w.isActive).map((w) => ({ ...w }));
    },

    async upsertWarranty(warranty: WarrantyDTO) {
      const id = warranty.id || crypto.randomUUID();
      const idx = warranties.findIndex(
        (w) => w.id === id || w.providerName.toLowerCase() === warranty.providerName.toLowerCase()
      );
      const copy: WarrantyDTO = { ...warranty, id };
      if (idx >= 0) {
        warranties[idx] = { ...copy, id: warranties[idx].id };
        return { ...warranties[idx] };
      }
      warranties.push(copy);
      return { ...copy };
    },

    async deleteWarranty(id: string) {
      const idx = warranties.findIndex((w) => w.id === id);
      if (idx < 0) return false;
      warranties.splice(idx, 1);
      return true;
    },

    async listAttributes(categoryId?: string) {
      const sorted = attributes
        .map((a) => ({ ...a, categoryIds: a.categoryIds ? [...a.categoryIds] : [] }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      return mergeDefaultAttributeDefinitions(sorted, categoryId);
    },

    async upsertAttribute(attr: AttributeDefinitionDTO) {
      const id = attr.id || crypto.randomUUID();
      const idx = attributes.findIndex(
        (a) => a.id === id || a.code.toLowerCase() === attr.code.toLowerCase()
      );
      const copy: AttributeDefinitionDTO = {
        ...attr,
        id,
        categoryIds: attr.categoryIds ? [...attr.categoryIds] : [],
      };
      if (idx >= 0) {
        attributes[idx] = { ...copy, id: attributes[idx].id };
        return { ...attributes[idx] };
      }
      attributes.push(copy);
      return { ...copy };
    },

    async deleteAttribute(idOrCode: string) {
      const clean = idOrCode.trim().toLowerCase();
      const idx = attributes.findIndex(
        (a) => a.id.toLowerCase() === clean || a.code.toLowerCase() === clean
      );
      if (idx < 0) return false;
      const removed = attributes[idx];
      attributes.splice(idx, 1);
      for (const [pid, list] of productAttributes.entries()) {
        productAttributes.set(
          pid,
          list.filter((item) => item.attributeId !== removed.id)
        );
      }
      return true;
    },

    async listProductAttributes(productId: string) {
      const entries = productAttributes.get(productId) || [];
      const defMap = new Map(attributes.map((a) => [a.id, a]));
      const out: ProductAttributeValueDTO[] = [];
      for (const entry of entries) {
        const def = defMap.get(entry.attributeId);
        if (!def) continue;
        out.push({
          productId,
          attributeId: def.id,
          code: def.code,
          nameFa: def.nameFa,
          nameEn: def.nameEn,
          dataType: def.dataType,
          unit: def.unit,
          valueText: entry.valueText ?? null,
          valueNumber: entry.valueNumber ?? null,
          valueBoolean: entry.valueBoolean ?? null,
          displayValue: formatAttributeDisplayValue(def, entry),
        });
      }
      out.sort((a, b) => {
        const da = defMap.get(a.attributeId)?.sortOrder ?? 99;
        const db = defMap.get(b.attributeId)?.sortOrder ?? 99;
        return da - db;
      });
      return out;
    },

    async setProductAttributes(productId, values) {
      const next: Array<{
        attributeId: string;
        valueText?: string | null;
        valueNumber?: number | null;
        valueBoolean?: boolean | null;
      }> = [];
      for (const item of values) {
        const def =
          (item.attributeId ? attributes.find((a) => a.id === item.attributeId) : undefined) ||
          (item.attributeCode
            ? attributes.find((a) => a.code.toLowerCase() === item.attributeCode!.trim().toLowerCase())
            : undefined);
        if (!def) continue;
        next.push({
          attributeId: def.id,
          valueText: item.valueText ?? null,
          valueNumber:
            typeof item.valueNumber === 'number' && Number.isFinite(item.valueNumber) ? item.valueNumber : null,
          valueBoolean: typeof item.valueBoolean === 'boolean' ? item.valueBoolean : null,
        });
      }
      productAttributes.set(productId, next);
      return this.listProductAttributes(productId);
    },

    async listProductVariants(productId: string, includeUnpublished = false) {
      return variants
        .filter((v) => v.productId === productId && (includeUnpublished || v.isPublished))
        .map((v) => {
          const w = v.warrantyId ? warranties.find((item) => item.id === v.warrantyId) : undefined;
          const matchingStocks = warehouseStocks.filter((s) => s.variantId === v.id);
          const availableStock =
            matchingStocks.length > 0
              ? matchingStocks.reduce((acc, s) => acc + s.availableQty, 0)
              : v.availableStock;
          return {
            ...v,
            warrantyName: w?.providerName ?? v.warrantyName,
            warrantyDurationMonths: w?.durationMonths ?? v.warrantyDurationMonths,
            warrantyCoverageFa: w?.coverageFa ?? v.warrantyCoverageFa,
            availableStock,
          };
        })
        .sort((a, b) => a.priceToman - b.priceToman);
    },

    async findVariantByIdOrSku(idOrSku: string) {
      const clean = idOrSku.trim().toLowerCase();
      const match = variants.find((v) => v.id.toLowerCase() === clean || v.sku.toLowerCase() === clean);
      if (!match) return null;
      const list = await this.listProductVariants(match.productId, true);
      return list.find((v) => v.id === match.id) || null;
    },

    async upsertProductVariant(variant: ProductVariantDTO) {
      const id = variant.id || crypto.randomUUID();
      const skuUpper = variant.sku.trim().toUpperCase();
      const idx = variants.findIndex((v) => v.id === id || v.sku.toUpperCase() === skuUpper);
      const w = variant.warrantyId ? warranties.find((item) => item.id === variant.warrantyId) : undefined;
      const copy: ProductVariantDTO = {
        ...variant,
        id: idx >= 0 ? variants[idx].id : id,
        sku: skuUpper,
        warrantyName: w?.providerName ?? variant.warrantyName,
        warrantyDurationMonths: w?.durationMonths ?? variant.warrantyDurationMonths,
        warrantyCoverageFa: w?.coverageFa ?? variant.warrantyCoverageFa,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) {
        variants[idx] = copy;
      } else {
        copy.createdAt = new Date().toISOString();
        variants.push(copy);
      }
      return (await this.findVariantByIdOrSku(copy.id)) || { ...copy };
    },

    async deleteProductVariant(variantId: string) {
      const idx = variants.findIndex((v) => v.id === variantId);
      if (idx < 0) return false;
      variants.splice(idx, 1);
      for (let i = warehouseStocks.length - 1; i >= 0; i -= 1) {
        if (warehouseStocks[i].variantId === variantId) {
          warehouseStocks.splice(i, 1);
        }
      }
      return true;
    },

    async listWarehouses(includeInactive = false) {
      return warehouses.filter((w) => includeInactive || w.isActive).map((w) => ({ ...w }));
    },

    async upsertWarehouse(warehouse: WarehouseDTO) {
      const id = warehouse.id || crypto.randomUUID();
      const codeUpper = warehouse.code.trim().toUpperCase();
      const idx = warehouses.findIndex((w) => w.id === id || w.code.toUpperCase() === codeUpper);
      const copy: WarehouseDTO = {
        ...warehouse,
        id: idx >= 0 ? warehouses[idx].id : id,
        code: codeUpper,
      };
      if (idx >= 0) {
        warehouses[idx] = copy;
      } else {
        copy.createdAt = new Date().toISOString();
        warehouses.push(copy);
      }
      return { ...copy };
    },

    async listWarehouseStock(filters = {}) {
      let list = warehouseStocks.map((s) => {
        const wh = warehouses.find((w) => w.id === s.warehouseId);
        const vr = variants.find((v) => v.id === s.variantId);
        const availableQty = Math.max(0, s.quantityOnHand - s.reservedQty);
        return {
          ...s,
          warehouseCode: wh?.code ?? s.warehouseCode,
          warehouseNameFa: wh?.nameFa ?? s.warehouseNameFa,
          productId: vr?.productId ?? s.productId,
          sku: vr?.sku ?? s.sku,
          availableQty,
          isLowStock: availableQty <= s.minStockAlert,
        };
      });
      if (filters.warehouseId) list = list.filter((s) => s.warehouseId === filters.warehouseId);
      if (filters.variantId) list = list.filter((s) => s.variantId === filters.variantId);
      if (filters.productId) list = list.filter((s) => s.productId === filters.productId);
      if (filters.lowStockOnly) list = list.filter((s) => s.isLowStock);
      return list;
    },

    async recordStockMovement(input: StockMovementInput) {
      const idempKey = input.idempotencyKey?.trim() || null;
      if (idempKey) {
        const existingMov = stockMovements.find((m) => m.idempotencyKey === idempKey);
        if (existingMov) {
          const matchingStock = (
            await this.listWarehouseStock({
              warehouseId: existingMov.warehouseId,
              variantId: existingMov.variantId,
            })
          )[0];
          return {
            movement: { ...existingMov },
            stock: matchingStock || {
              id: '',
              warehouseId: existingMov.warehouseId,
              variantId: existingMov.variantId,
              quantityOnHand: existingMov.balanceAfter,
              reservedQty: 0,
              availableQty: existingMov.balanceAfter,
              minStockAlert: 3,
              isLowStock: false,
            },
            deduplicated: true,
          };
        }
      }

      const wh = warehouses.find((w) => w.id === input.warehouseId || w.code === input.warehouseId);
      if (!wh) {
        throw new StockMovementError('انبار مورد نظر یافت نشد.', 404);
      }
      const vr = variants.find((v) => v.id === input.variantId || v.sku === input.variantId);
      if (!vr) {
        throw new StockMovementError('تنوع کالا (SKU) مورد نظر یافت نشد.', 404);
      }

      const idx = warehouseStocks.findIndex(
        (s) => s.warehouseId === wh.id && s.variantId === vr.id
      );
      const currentOnHand = idx >= 0 ? warehouseStocks[idx].quantityOnHand : 0;
      const reservedQty = idx >= 0 ? warehouseStocks[idx].reservedQty : 0;

      const calc = applyStockMovementDelta(currentOnHand, reservedQty, input.quantityChange);
      if (!calc.ok) {
        throw new StockMovementError(calc.error, calc.statusCode);
      }

      const minAlert =
        typeof input.minStockAlert === 'number'
          ? Math.max(0, Math.floor(input.minStockAlert))
          : idx >= 0
          ? warehouseStocks[idx].minStockAlert
          : 3;
      const availableQty = Math.max(0, calc.balanceAfter - reservedQty);
      const nowIso = new Date().toISOString();

      const updatedStock: WarehouseStockDTO = {
        id: idx >= 0 ? warehouseStocks[idx].id : crypto.randomUUID(),
        warehouseId: wh.id,
        warehouseCode: wh.code,
        warehouseNameFa: wh.nameFa,
        variantId: vr.id,
        productId: vr.productId,
        sku: vr.sku,
        shelfLocation:
          input.shelfLocation !== undefined
            ? input.shelfLocation
            : idx >= 0
            ? warehouseStocks[idx].shelfLocation ?? null
            : null,
        quantityOnHand: calc.balanceAfter,
        reservedQty,
        availableQty,
        minStockAlert: minAlert,
        isLowStock: availableQty <= minAlert,
        updatedAt: nowIso,
      };
      if (idx >= 0) {
        warehouseStocks[idx] = updatedStock;
      } else {
        warehouseStocks.push(updatedStock);
      }

      const movement: StockMovementDTO = {
        id: crypto.randomUUID(),
        warehouseId: wh.id,
        variantId: vr.id,
        movementType: input.movementType,
        quantityChange: Math.trunc(input.quantityChange),
        balanceAfter: calc.balanceAfter,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
        idempotencyKey: idempKey,
        noteFa: input.noteFa ?? null,
        createdBy: input.createdBy ?? null,
        createdAt: nowIso,
      };
      stockMovements.unshift(movement);

      // Sync parent product stock_count across all variants/warehouses
      const prodVariants = variants.filter((v) => v.productId === vr.productId);
      const prodVarIds = new Set(prodVariants.map((v) => v.id));
      const totalProdAvail = warehouseStocks
        .filter((s) => prodVarIds.has(s.variantId))
        .reduce((acc, s) => acc + Math.max(0, s.quantityOnHand - s.reservedQty), 0);
      await this.updateProductInventory(vr.productId, totalProdAvail, totalProdAvail > 0);

      return {
        movement: { ...movement },
        stock: { ...updatedStock },
        deduplicated: false,
      };
    },

    async listStockMovements(filters = {}) {
      let list = [...stockMovements];
      if (filters.warehouseId) list = list.filter((m) => m.warehouseId === filters.warehouseId);
      if (filters.variantId) list = list.filter((m) => m.variantId === filters.variantId);
      if (filters.movementType) list = list.filter((m) => m.movementType === filters.movementType);
      const limit = Math.min(200, Math.max(1, Number(filters.limit || 50)));
      return list.slice(0, limit).map((m) => ({ ...m }));
    },

    async exportBackupSnapshot(): Promise<BackupSnapshotDTO> {
      const safeUsers = Array.from(users.values()).map((user) => {
        const { passwordHash: _ph, activeSessionIds: _as, ...rest } = user;
        return {
          ...rest,
          addresses: rest.addresses.map((a) => ({ ...a })),
          wishlist: [...rest.wishlist],
        };
      });
      return {
        version: 1,
        createdAt: new Date().toISOString(),
        mode: 'dev-memory',
        data: {
          products: products.map((p) => ({
            ...p,
            colors: p.colors.map((c) => ({ ...c })),
            storageOptions: p.storageOptions.map((s) => ({ ...s })),
            specs: { ...p.specs },
            images: p.images ? [...p.images] : undefined,
          })),
          categories: categories.map((c) => ({ ...c })),
          brands: brands.map((b) => ({ ...b })),
          coupons: coupons.map((c) => ({ ...c })),
          warranties: warranties.map((w) => ({ ...w })),
          warehouses: warehouses.map((w) => ({ ...w })),
          homeSlides: homeSlidesStore.map((s) => ({ ...s })),
          seoSettings: normalizeSeoSettings(seoSettingsStore),
          orders: orders.map((entry) => ({
            ...entry.order,
            items: entry.order.items.map((item) => ({ ...item })),
          })),
          users: safeUsers,
        },
      };
    },

    async restoreBackupSnapshot(snapshot: BackupSnapshotDTO) {
      const counts: Record<string, number> = {
        products: 0,
        categories: 0,
        brands: 0,
        coupons: 0,
        warranties: 0,
        warehouses: 0,
        homeSlides: 0,
      };
      const d = snapshot.data;

      if (Array.isArray(d.categories)) {
        categories.splice(0, categories.length, ...d.categories.map((c) => ({ ...c })));
        counts.categories = categories.length;
      }
      if (Array.isArray(d.brands)) {
        brands.splice(0, brands.length, ...d.brands.map((b) => ({ ...b })));
        counts.brands = brands.length;
      }
      if (Array.isArray(d.coupons)) {
        coupons.splice(0, coupons.length, ...d.coupons.map((c) => ({ ...c })));
        counts.coupons = coupons.length;
      }
      if (Array.isArray(d.warranties)) {
        warranties.splice(0, warranties.length, ...d.warranties.map((w) => ({ ...w })));
        counts.warranties = warranties.length;
      }
      if (Array.isArray(d.warehouses)) {
        warehouses.splice(0, warehouses.length, ...d.warehouses.map((w) => ({ ...w })));
        counts.warehouses = warehouses.length;
      }
      if (Array.isArray(d.products)) {
        products.splice(
          0,
          products.length,
          ...d.products.map((p) => ({
            ...p,
            colors: p.colors.map((c) => ({ ...c })),
            storageOptions: p.storageOptions.map((s) => ({ ...s })),
            specs: { ...p.specs },
            images: p.images ? [...p.images] : undefined,
          }))
        );
        counts.products = products.length;
      }
      if (Array.isArray(d.homeSlides)) {
        homeSlidesStore = normalizeHomeSlidesList(d.homeSlides);
        counts.homeSlides = homeSlidesStore.length;
      }
      if (d.seoSettings) {
        seoSettingsStore = normalizeSeoSettings(d.seoSettings);
        settings.seoSettings = seoSettingsStore;
      }

      return { restoredCounts: counts };
    },
  };
}

export function createDefaultAuthStorage(env: NodeJS.ProcessEnv = process.env): AuthStorageAdapter {
  const supaCfg = resolveSupabaseAdminConfig(env);
  if (supaCfg.configured && supaCfg.url && supaCfg.serviceRoleKey) {
    const client = createClient(supaCfg.url, supaCfg.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    return createSupabaseAuthStorage(client);
  }
  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase();
  const isExplicitDevOrTest = nodeEnv === 'development' || nodeEnv === 'test';
  const isLocalImplicitDev = !nodeEnv && env.RENDER !== 'true';
  if (!isExplicitDevOrTest && !isLocalImplicitDev) {
    throw new Error(
      'FATAL: In-memory auth storage is restricted to explicit development/test environments.'
    );
  }
  return createMemoryAuthStorage();
}

export class AuthService {
  private readonly storage: AuthStorageAdapter;
  private readonly sessionSecret: string;
  private readonly loginFailures = new Map<string, { failures: number; lockedUntil: number }>();
  private readonly otpHourlyBuckets = new Map<string, { count: number; windowStart: number }>();

  constructor(storage: AuthStorageAdapter, sessionSecret?: string) {
    this.storage = storage;
    this.sessionSecret = sessionSecret || resolveSessionSecret();
  }

  get storageMode() {
    return this.storage.mode;
  }

  checkHealth() {
    return this.storage.checkHealth();
  }

  getLoginLockStatus(identifier: string): { locked: boolean; retryAfterSeconds: number; failures: number } {
    const key = identifier.trim().toLowerCase();
    const record = this.loginFailures.get(key);
    if (!record) return { locked: false, retryAfterSeconds: 0, failures: 0 };
    const now = Date.now();
    if (record.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((record.lockedUntil - now) / 1000)),
        failures: record.failures,
      };
    }
    if (record.lockedUntil > 0 && record.lockedUntil <= now) {
      this.loginFailures.delete(key);
      return { locked: false, retryAfterSeconds: 0, failures: 0 };
    }
    return { locked: false, retryAfterSeconds: 0, failures: record.failures };
  }

  recordFailedPasswordLogin(identifier: string): {
    failures: number;
    locked: boolean;
    retryAfterSeconds: number;
  } {
    const key = identifier.trim().toLowerCase();
    const now = Date.now();
    const prev = this.loginFailures.get(key);
    const active = prev && (prev.lockedUntil === 0 || prev.lockedUntil > now) ? prev : { failures: 0, lockedUntil: 0 };
    const failures = active.failures + 1;
    const locked = failures >= 12;
    const lockedUntil = locked ? now + 15 * 60 * 1000 : 0;
    this.loginFailures.set(key, { failures, lockedUntil });
    return {
      failures,
      locked,
      retryAfterSeconds: locked ? 15 * 60 : 0,
    };
  }

  clearFailedPasswordLogins(identifier: string): void {
    this.loginFailures.delete(identifier.trim().toLowerCase());
  }

  findUserByEmail(email: string) {
    return this.storage.findUserByEmail(email);
  }

  findUserByUsername(username: string) {
    return this.storage.findUserByUsername(username);
  }

  findUserById(userId: string) {
    return this.storage.findUserById(userId);
  }

  createUserAccount(params: {
    email: string;
    username?: string;
    fullName: string;
    phone: string;
    passwordHash?: string;
    role?: UserRole;
  }) {
    return this.storage.createUser({ ...params, role: 'customer' });
  }

  updateUserRecord(userId: string, updater: (user: StoredUserRecord) => StoredUserRecord) {
    return this.storage.updateUser(userId, updater);
  }

  deleteUserAccount(userId: string) {
    return this.storage.deleteUser(userId);
  }

  listUserOrders(userId: string) {
    return this.storage.listUserOrders(userId);
  }

  createOrder(userId: string | null, order: StoredOrderRecord) {
    return this.storage.createOrder(userId, order);
  }

  findOrderByCode(orderCode: string) {
    return this.storage.findOrderByCode(orderCode);
  }

  getUserCart(userId: string) {
    return this.storage.getUserCart(userId);
  }

  replaceUserCart(userId: string, items: StoredCartItemRecord[]) {
    return this.storage.replaceUserCart(userId, items);
  }

  mergeUserCart(userId: string, guestItems: StoredCartItemRecord[]) {
    return this.storage.mergeUserCart(userId, guestItems);
  }

  async createOtpChallenge(params: {
    email: string;
    purpose: OtpPurpose;
    pendingUserId?: string;
    pendingSignup?: {
      fullName: string;
      username?: string;
      phone: string;
      passwordHash?: string;
    };
  }): Promise<
    | { ok: true; code: string; challengeId: string; cooldownSeconds: number }
    | { ok: false; retryAfterSeconds: number; reason?: 'cooldown' | 'hourly_limit' }
  > {
    const key = otpKey(params.email, params.purpose);
    const existing = await this.storage.getOtpChallenge(key);
    const now = Date.now();

    if (existing && existing.resendAvailableAt > now) {
      return {
        ok: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resendAvailableAt - now) / 1000)),
        reason: 'cooldown',
      };
    }

    const emailKey = params.email.trim().toLowerCase();
    const hourWindowMs = 60 * 60 * 1000;
    const bucket = this.otpHourlyBuckets.get(emailKey);
    if (bucket && now - bucket.windowStart < hourWindowMs) {
      if (bucket.count >= 6) {
        return {
          ok: false,
          retryAfterSeconds: Math.max(60, Math.ceil((bucket.windowStart + hourWindowMs - now) / 1000)),
          reason: 'hourly_limit',
        };
      }
      this.otpHourlyBuckets.set(emailKey, { count: bucket.count + 1, windowStart: bucket.windowStart });
    } else {
      this.otpHourlyBuckets.set(emailKey, { count: 1, windowStart: now });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const challengeId = crypto.randomUUID();

    await this.storage.upsertOtpChallenge({
      challengeKey: key,
      id: challengeId,
      email: params.email,
      purpose: params.purpose,
      codeHash: hashOtpCode(code, params.email, this.sessionSecret),
      expiresAt: now + 10 * 60 * 1000,
      resendAvailableAt: now + 60 * 1000,
      attempts: 0,
      pendingUserId: params.pendingUserId,
      pendingSignup: params.pendingSignup,
    });

    return { ok: true, code, challengeId, cooldownSeconds: 60 };
  }

  async clearOtpChallenge(email: string, purpose: OtpPurpose): Promise<void> {
    await this.storage.deleteOtpChallenge(otpKey(email, purpose));
  }

  async verifyOtpChallenge(
    email: string,
    purpose: OtpPurpose,
    code: string
  ): Promise<
    | { ok: true; challenge: OtpChallengeRecord }
    | { ok: false; messageFa: string }
  > {
    const key = otpKey(email, purpose);
    const challenge = await this.storage.getOtpChallenge(key);

    if (!challenge) {
      return {
        ok: false,
        messageFa: 'کد تاییدی برای این ایمیل صادر نشده یا منقضی شده است. لطفاً دوباره درخواست کد دهید.',
      };
    }

    if (Date.now() > challenge.expiresAt) {
      await this.storage.deleteOtpChallenge(key);
      return {
        ok: false,
        messageFa: 'مدت اعتبار کد تایید (۱۰ دقیقه) به پایان رسیده است. لطفاً کد جدید دریافت کنید.',
      };
    }

    if (challenge.attempts >= 5) {
      await this.storage.deleteOtpChallenge(key);
      return {
        ok: false,
        messageFa: 'تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.',
      };
    }

    const candidateHash = hashOtpCode(code, email, this.sessionSecret);
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(challenge.codeHash, 'hex');

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      const nextAttempts = challenge.attempts + 1;
      await this.storage.upsertOtpChallenge({
        ...challenge,
        attempts: nextAttempts,
      });
      return {
        ok: false,
        messageFa: `کد تایید نادرست است (${5 - nextAttempts} تلاش باقی‌مانده).`,
      };
    }

    await this.storage.deleteOtpChallenge(key);
    return { ok: true, challenge };
  }

  private signSessionPayload(sessionId: string, userId: string, issuedAt: number): string {
    const payload = `${sessionId}.${userId}.${issuedAt}`;
    const signature = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(payload)
      .digest('hex');
    return `${payload}.${signature}`;
  }

  async issueSessionToken(
    userId: string
  ): Promise<{ token: string; sessionId: string; expiresAt: number } | null> {
    const sessionId = crypto.randomUUID();
    const issuedAt = Date.now();
    const expiresAt = issuedAt + 7 * 24 * 60 * 60 * 1000;
    const updated = await this.storage.updateUser(userId, (user) => ({
      ...user,
      lastLoginAt: new Date().toISOString(),
      activeSessionIds: [...user.activeSessionIds.slice(-9), sessionId],
    }));
    if (!updated) return null;

    return {
      token: this.signSessionPayload(sessionId, userId, issuedAt),
      sessionId,
      expiresAt,
    };
  }

  async rotateSessionToken(
    userId: string,
    oldSessionId: string
  ): Promise<{ token: string; sessionId: string; expiresAt: number } | null> {
    const existing = await this.storage.findUserById(userId);
    if (!existing || existing.isBlocked || existing.isActive === false) {
      return null;
    }
    if (!existing.activeSessionIds.includes(oldSessionId)) {
      return null;
    }
    const nextSessionId = crypto.randomUUID();
    const issuedAt = Date.now();
    const expiresAt = issuedAt + 7 * 24 * 60 * 60 * 1000;
    const updated = await this.storage.updateUser(userId, (user) => ({
      ...user,
      activeSessionIds: [
        ...user.activeSessionIds.filter((id) => id !== oldSessionId).slice(-9),
        nextSessionId,
      ],
    }));
    if (!updated) return null;

    return {
      token: this.signSessionPayload(nextSessionId, userId, issuedAt),
      sessionId: nextSessionId,
      expiresAt,
    };
  }

  async verifySessionToken(
    token: string | undefined
  ): Promise<{ user: StoredUserRecord; sessionId: string; issuedAt: number; expiresAt: number } | null> {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 4) return null;

    const [sessionId, userId, issuedAtStr, signature] = parts;
    if (!sessionId || !userId || !issuedAtStr || !signature) return null;

    const issuedAt = Number(issuedAtStr);
    if (!Number.isFinite(issuedAt)) return null;

    const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
    const expiresAt = issuedAt + maxAgeMs;
    if (Date.now() > expiresAt) return null;

    const payload = `${sessionId}.${userId}.${issuedAtStr}`;
    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(payload)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'hex');
    const expBuf = Buffer.from(expectedSig, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const user = await this.storage.findUserById(userId);
    if (
      !user ||
      user.isBlocked === true ||
      user.isActive === false ||
      !user.activeSessionIds.includes(sessionId)
    ) {
      return null;
    }
    return { user, sessionId, issuedAt, expiresAt };
  }

  async revokeSession(userId: string, sessionId: string, allDevices = false): Promise<void> {
    await this.storage.updateUser(userId, (user) => ({
      ...user,
      activeSessionIds: allDevices
        ? []
        : user.activeSessionIds.filter((id) => id !== sessionId),
    }));
  }

  async revokeOtherSessions(userId: string, keepSessionId: string): Promise<void> {
    await this.storage.updateUser(userId, (user) => ({
      ...user,
      activeSessionIds: user.activeSessionIds.filter((id) => id === keepSessionId),
    }));
  }

  issueTwoFactorToken(userId: string, email: string): string {
    const payloadObj = {
      nonce: crypto.randomUUID(),
      userId,
      email,
      issuedAt: Date.now(),
    };
    const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(`2fa.${encoded}`)
      .digest('hex');
    return `${encoded}.${signature}`;
  }

  verifyTwoFactorToken(
    token: string | undefined
  ): { userId: string; email: string } | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, signature] = parts;
    if (!encoded || !signature) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(`2fa.${encoded}`)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'hex');
    const expBuf = Buffer.from(expectedSig, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
        userId?: string;
        email?: string;
        issuedAt?: number;
      };
      if (!parsed.userId || !parsed.email || typeof parsed.issuedAt !== 'number') {
        return null;
      }
      const maxAgeMs = 10 * 60 * 1000;
      if (Date.now() - parsed.issuedAt > maxAgeMs) {
        return null;
      }
      return { userId: parsed.userId, email: parsed.email };
    } catch {
      return null;
    }
  }
}
