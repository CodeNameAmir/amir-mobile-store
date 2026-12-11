import { DIGIKALA_EXTRA_BRANDS, DIGIKALA_EXTRA_PRODUCTS } from '../src/data/digikalaProducts.ts';

export type UserRole = 'customer' | 'admin';

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'expired';

export type PaymentStatus = 'unpaid' | 'pending_gateway' | 'paid' | 'not_required';

export type CategoryId = 'all' | 'offers' | (string & {});

export type ProductCategory = string;

export interface ProductColorDTO {
  id: string;
  name: string;
  hex: string;
}

export interface StorageVariantDTO {
  label: string;
  subtitle: string;
  priceDelta: number;
}

export interface CustomSpecItemDTO {
  label: string;
  value: string;
}

export interface CategoryDTO {
  id: string;
  slug: string;
  label: string;
  titleEn?: string;
  subtitle: string;
  descriptionFa?: string;
  iconName?: string;
  parentId: string | null;
  isActive: boolean;
  image: string;
  seoTitle: string;
  seoDescription: string;
  noindex?: boolean;
  sortOrder: number;
}

export interface BrandDTO {
  id: string;
  name: string;
  labelFa?: string;
  slug?: string;
  logoUrl?: string;
  websiteUrl?: string;
  descriptionFa?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoContentFa?: string;
  noindex?: boolean;
  isFeatured?: boolean;
  isActive: boolean;
}

export interface AuthRoleDTO {
  id: string;
  name: string;
  titleFa: string;
  description?: string;
  isSystem: boolean;
  createdAt?: string;
}

export interface WarrantyDTO {
  id: string;
  providerName: string;
  durationMonths: number;
  coverageFa: string;
  termsUrl?: string | null;
  isActive: boolean;
}

export type AttributeDataType = 'text' | 'number' | 'boolean' | 'select';

export interface AttributeDefinitionDTO {
  id: string;
  code: string;
  nameFa: string;
  nameEn: string;
  dataType: AttributeDataType;
  unit?: string | null;
  isFilterable: boolean;
  sortOrder: number;
  categoryIds?: string[];
}

export interface ProductAttributeValueDTO {
  id?: string;
  productId: string;
  attributeId: string;
  code: string;
  nameFa: string;
  nameEn: string;
  dataType: AttributeDataType;
  unit?: string | null;
  valueText?: string | null;
  valueNumber?: number | null;
  valueBoolean?: boolean | null;
  displayValue: string;
}

export interface ProductImageDTO {
  id: string;
  productId: string;
  imageUrl: string;
  altTextFa?: string | null;
  isCover: boolean;
  sortOrder: number;
}

export interface ProductVariantDTO {
  id: string;
  productId: string;
  warrantyId?: string | null;
  warrantyName?: string;
  warrantyDurationMonths?: number;
  warrantyCoverageFa?: string;
  sku: string;
  barcode?: string | null;
  partNumber?: string | null;
  colorId?: string;
  colorNameFa: string;
  colorNameEn?: string | null;
  colorHex: string;
  storage?: string | null;
  ram?: string | null;
  simType?: string | null;
  priceToman: number;
  originalPriceToman?: number | null;
  costPriceToman?: number | null;
  availableStock?: number;
  reservedInCartCount?: number;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type PublicProductVariantDTO = Omit<ProductVariantDTO, 'costPriceToman'>;

export interface WarehouseDTO {
  id: string;
  code: string;
  nameFa: string;
  city: string;
  addressFa?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface WarehouseStockDTO {
  id: string;
  warehouseId: string;
  warehouseCode?: string;
  warehouseNameFa?: string;
  variantId: string;
  productId?: string;
  sku?: string;
  shelfLocation?: string | null;
  quantityOnHand: number;
  reservedQty: number;
  availableQty: number;
  minStockAlert: number;
  isLowStock: boolean;
  updatedAt?: string;
}

export type StockMovementType =
  | 'opening_balance'
  | 'purchase_inflow'
  | 'order_sale'
  | 'customer_return'
  | 'transfer_out'
  | 'transfer_in'
  | 'inventory_adjustment';

export interface StockMovementDTO {
  id: string;
  warehouseId: string;
  variantId: string;
  movementType: StockMovementType;
  quantityChange: number;
  balanceAfter: number;
  referenceType?: string | null;
  referenceId?: string | null;
  idempotencyKey?: string | null;
  noteFa?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface StockMovementInput {
  warehouseId: string;
  variantId: string;
  movementType: StockMovementType;
  quantityChange: number;
  referenceType?: string | null;
  referenceId?: string | null;
  idempotencyKey?: string | null;
  noteFa?: string | null;
  createdBy?: string | null;
  shelfLocation?: string | null;
  minStockAlert?: number;
}

export interface ProductSpecsDTO {
  display: string;
  displayDetails: string;
  chipset: string;
  chipsetDetails: string;
  camera: string;
  cameraDetails: string;
  battery: string;
  batteryDetails: string;
  storageDefault: string;
  ram: string;
  os: string;
}

export interface ProductDTO {
  id: string;
  slug: string;
  nameFa: string;
  nameEn: string;
  modelName?: string;
  descriptionFa?: string;
  editorialReview?: string;
  brand: string;
  category: ProductCategory;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  inStock: boolean;
  stockCount: number;
  reservedInCartCount?: number;
  expressDelivery: boolean;
  warranty: string;
  warrantyId?: string | null;
  badgeText?: string;
  rating: number;
  reviewCount: number;
  recommendPercent: number;
  image: string;
  images?: string[];
  colorLabel: string;
  colors: ProductColorDTO[];
  storageOptions: StorageVariantDTO[];
  specs: ProductSpecsDTO;
  customSpecs?: CustomSpecItemDTO[];
  variants?: ProductVariantDTO[];
  attributeValues?: ProductAttributeValueDTO[];
  priceUpdatedAt?: string;
  isPublished?: boolean;
  isFeaturedDeal?: boolean;
  isPopular?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  imageAlt?: string;
  noindex?: boolean;
  salesRank: number;
  releaseOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CouponRuleDTO {
  code: string;
  discountType: 'fixed' | 'percent';
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount?: number;
  isActive?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
  usageLimit?: number | null;
  perUserLimit?: number | null;
  usedCount?: number;
  firstPurchaseOnly?: boolean;
  allowedUserIds?: string[];
  descriptionFa?: string;
}

export interface HomeHeroSlideDTO {
  id: string;
  productId?: string | null;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  image: string;
  discountBadge?: string;
  captionTitle: string;
  captionSub: string;
  sortOrder: number;
  isActive: boolean;
  updatedAt?: string;
}

export interface SeoRedirectRuleDTO {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  isActive: boolean;
}

export interface SeoOrganizationConfigDTO {
  name: string;
  alternateName?: string;
  url: string;
  phone: string;
  email?: string;
  addressFa?: string;
  logoUrl?: string;
  sameAs?: string[];
}

export interface SeoSettingsDTO {
  siteTitle: string;
  siteDescription: string;
  defaultOgImage: string;
  googleSearchConsoleVerification: string;
  googleAnalyticsId: string;
  robotsDisallowPaths: string[];
  organization: SeoOrganizationConfigDTO;
  redirects: SeoRedirectRuleDTO[];
  updatedAt?: string;
}

export type CoreWebVitalsMetricNameDTO = 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB';

export interface CoreWebVitalsSampleDTO {
  id: string;
  name: CoreWebVitalsMetricNameDTO;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  path: string;
  deviceType?: 'mobile' | 'desktop';
  recordedAt: string;
}

export interface StoreIdentityDTO {
  storeName: string;
  storeNameEn: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
}

export interface StoreSocialLinksDTO {
  instagram: string;
  telegram: string;
  whatsapp: string;
  aparat: string;
  youtube: string;
  linkedin: string;
  twitter: string;
  website: string;
}

export interface StoreContactDTO {
  phone: string;
  secondaryPhone: string;
  email: string;
  supportEmail: string;
  addressFa: string;
  postalCode: string;
  mapUrl: string;
  socialLinks: StoreSocialLinksDTO;
}

export type PriceDisplayUnit = 'toman' | 'thousand_toman' | 'million_toman' | 'rial';

export interface StoreTaxConfigDTO {
  enabled: boolean;
  ratePercent: number;
  labelFa: string;
  includedInPrices: boolean;
}

export interface CurrencyAndTaxSettingsDTO {
  currencyCode: 'IRT' | 'IRR';
  currencyLabel: string;
  priceDisplayUnit: PriceDisplayUnit;
  priceDisplaySuffix: string;
  defaultNumeralMode: 'fa' | 'en';
  tax: StoreTaxConfigDTO;
}

export interface StoreHolidayItemDTO {
  id: string;
  dateJalali: string;
  title: string;
  isActive: boolean;
}

export interface StoreScheduleSettingsDTO {
  workingDaysFa: string;
  workingHoursFa: string;
  supportHoursFa: string;
  holidayNotice: string;
  holidays: StoreHolidayItemDTO[];
}

export interface PaymentMethodConfigDTO {
  id: PaymentMethodDTO;
  label: string;
  description: string;
  badgeText?: string;
  isActive: boolean;
  minAmount?: number | null;
  maxAmount?: number | null;
}

export interface ShippingMethodConfigDTO {
  id: ShippingCarrierDTO;
  code: string;
  label: string;
  description: string;
  deliverySlot: 'express' | 'standard';
  baseCostToman: number;
  freeAboveToman?: number | null;
  estimatedDays: string;
  tehranOnly: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface StoreCheckoutSettingsDTO {
  minOrderAmount: number;
  freeShippingThreshold: number;
  allowGuestCheckout: boolean;
  paymentMethods: PaymentMethodConfigDTO[];
  shippingMethods: ShippingMethodConfigDTO[];
}

export interface SmsNotificationSettingsDTO {
  enabled: boolean;
  provider: 'kavenegar' | 'smsir' | 'webhook' | 'disabled';
  senderNumber: string;
  sendOnOrderPlaced: boolean;
  sendOnPaymentResult: boolean;
  sendOnStatusChanged: boolean;
  sendOnBackInStock: boolean;
  orderPlacedTemplate: string;
  statusChangedTemplate: string;
}

export interface EmailNotificationSettingsDTO {
  enabled: boolean;
  senderName: string;
  fromEmail: string;
  replyToEmail: string;
  sendOnOrderPlaced: boolean;
  sendOnPaymentResult: boolean;
  sendOnStatusChanged: boolean;
  sendOnWelcome: boolean;
  sendOnTicketCreated: boolean;
  sendOnTicketStatusChanged: boolean;
  sendOnTicketReply: boolean;
  footerSignature: string;
}

export interface StoreNotificationSettingsDTO {
  sms: SmsNotificationSettingsDTO;
  email: EmailNotificationSettingsDTO;
}

export interface HomePageSettingsDTO {
  showHeroSlider: boolean;
  heroAutoplaySeconds: number;
  showCategoryStrip: boolean;
  showFeaturedDeals: boolean;
  featuredDealsTitle: string;
  featuredDealsSubtitle: string;
  showSpecialDiscountBanner: boolean;
  specialDiscountBannerBadge: string;
  specialDiscountBannerTitle: string;
  specialDiscountBannerBody: string;
  showPopularProducts: boolean;
  popularProductsTitle: string;
  showBrandsSection: boolean;
  brandsTitle: string;
  showAnkerBanner: boolean;
  showInstallmentsBanner: boolean;
  showWhyUsSection: boolean;
  showRecentlyViewed: boolean;
  showBlogSection: boolean;
  blogTitle: string;
  showTestimonials: boolean;
}

export type StoreBannerPlacement = 'top_bar' | 'home_middle' | 'home_bottom' | 'catalog_top';

export interface StoreBannerDTO {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  ctaLabel: string;
  placement: StoreBannerPlacement;
  sortOrder: number;
  isActive: boolean;
  badgeText?: string;
}

export interface MenuLinkItemDTO {
  id: string;
  label: string;
  href: string;
  categoryId?: string;
  accent?: boolean;
  isActive: boolean;
  sortOrder: number;
  openInNewTab?: boolean;
}

export interface StoreMenusSettingsDTO {
  headerLinks: MenuLinkItemDTO[];
}

export interface FooterLinkItemDTO {
  id: string;
  label: string;
  href: string;
  isActive: boolean;
}

export interface StoreFooterSettingsDTO {
  aboutTitle: string;
  aboutText: string;
  copyrightText: string;
  rightTagline: string;
  showTrustPillars: boolean;
  showNewsletter: boolean;
  newsletterTitle: string;
  newsletterDescription: string;
  quickLinks: FooterLinkItemDTO[];
  customerServiceLinks: FooterLinkItemDTO[];
}

export interface MaintenanceSettingsDTO {
  enabled: boolean;
  title: string;
  message: string;
  expectedReturnLabel: string;
  allowAdminBypass: boolean;
}

export interface StoreMessagesSettingsDTO {
  announcementText: string;
  announcementLink: string;
  announcementActive: boolean;
  topSecurityBadgeText: string;
  cartNotice: string;
  checkoutNotice: string;
  emptyCartMessage: string;
  orderSuccessMessage: string;
  holidayBannerMessage: string;
  outOfStockMessage: string;
}

export interface StoreSettingsDTO {
  announcementText: string;
  freeShippingThreshold: number;
  supportPhone: string;
  homeSlides?: HomeHeroSlideDTO[];
  seoSettings?: SeoSettingsDTO;
  identity?: StoreIdentityDTO;
  contact?: StoreContactDTO;
  currencyAndTax?: CurrencyAndTaxSettingsDTO;
  schedule?: StoreScheduleSettingsDTO;
  checkout?: StoreCheckoutSettingsDTO;
  notifications?: StoreNotificationSettingsDTO;
  homepage?: HomePageSettingsDTO;
  banners?: StoreBannerDTO[];
  menus?: StoreMenusSettingsDTO;
  footer?: StoreFooterSettingsDTO;
  maintenance?: MaintenanceSettingsDTO;
  messages?: StoreMessagesSettingsDTO;
  updatedAt?: string;
}

export interface ProductReviewDTO {
  id: string;
  productId: string;
  userId?: string | null;
  author: string;
  authorUsername?: string;
  dateLabel: string;
  rating: number;
  comment: string;
  verified: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface SupportTicketDTO {
  id?: string;
  userId?: string | null;
  ticketCode: string;
  fullName: string;
  phone: string;
  email?: string | null;
  department: string;
  orderCode: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  priority?: string;
  assignedTo?: string | null;
  internalNote?: string | null;
  slaDueAt?: string | null;
  adminReply?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface StockAlertDTO {
  id: string;
  userId?: string | null;
  email: string;
  productId: string;
  variantId?: string | null;
  notifiedAt?: string | null;
  createdAt: string;
}

export type NotificationChannel = 'in_site' | 'email' | 'sms' | 'push';

export type NotificationCategory =
  | 'ordersAndPayments'
  | 'priceAndStock'
  | 'specialDiscounts'
  | 'reviewsAndQuestions'
  | 'broadcasts';

export type NotificationEventType =
  | 'order_placed'
  | 'payment_success'
  | 'payment_failed'
  | 'order_status_changed'
  | 'order_shipped'
  | 'order_delivered'
  | 'price_drop'
  | 'back_in_stock'
  | 'stock_alert'
  | 'special_discount'
  | 'review_submitted'
  | 'review_approved'
  | 'question_answered'
  | 'ticket_created'
  | 'ticket_status_changed'
  | 'ticket_reply'
  | 'broadcast'
  | 'order_update'
  | 'system';

export interface NotificationPreferencesDTO {
  channels: {
    inSite: boolean;
    email: boolean;
    sms: boolean;
    push: boolean;
  };
  categories: {
    ordersAndPayments: boolean;
    priceAndStock: boolean;
    specialDiscounts: boolean;
    reviewsAndQuestions: boolean;
    broadcasts: boolean;
  };
  updatedAt?: string;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferencesDTO = {
  channels: {
    inSite: true,
    email: true,
    sms: true,
    push: true,
  },
  categories: {
    ordersAndPayments: true,
    priceAndStock: true,
    specialDiscounts: true,
    reviewsAndQuestions: true,
    broadcasts: true,
  },
};

export interface PriceAlertDTO {
  id: string;
  userId?: string | null;
  email: string;
  phone?: string | null;
  productId: string;
  targetPriceToman?: number | null;
  notifiedAt?: string | null;
  createdAt: string;
}

export interface PushSubscriptionRecordDTO {
  id: string;
  userId: string;
  endpoint: string;
  p256dh?: string | null;
  auth?: string | null;
  userAgent?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationDeliveryLogDTO {
  id: string;
  userId?: string | null;
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  recipientName?: string | null;
  channel: NotificationChannel;
  type: NotificationEventType | string;
  category: NotificationCategory;
  title: string;
  message: string;
  status: 'sent' | 'sandbox-preview' | 'skipped' | 'failed';
  provider?: string | null;
  externalId?: string | null;
  errorMessage?: string | null;
  broadcastId?: string | null;
  createdAt: string;
}

export interface UserNotificationDTO {
  id: string;
  userId: string;
  type: NotificationEventType | string;
  category?: NotificationCategory;
  title: string;
  message: string;
  link?: string | null;
  channels?: NotificationChannel[];
  metadata?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

export interface ProductQuestionDTO {
  id: string;
  productId: string;
  userId?: string | null;
  authorName: string;
  question: string;
  answer?: string | null;
  answeredAt?: string | null;
  isApproved: boolean;
  createdAt: string;
}

export interface BlogPostDTO {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  tags: string[];
  authorName: string;
  readingTimeMinutes: number;
  isPublished: boolean;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethodDTO = 'online_demo' | 'snappay_demo' | 'cod_demo';
export type ShippingCarrierDTO = 'tehran_courier' | 'tipax' | 'pishtaz';

export interface OrderSummaryDTO {
  orderCode: string;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethodDTO;
  expiresAt?: string | null;
  deliverySlot: 'express' | 'standard';
  shippingCarrier?: ShippingCarrierDTO;
  createdAt: string;
  requiresVerification: true;
  isGuestOrder: boolean;
}

export interface CatalogFacetBrandDTO {
  name: string;
  count: number;
}

export interface CatalogFacetColorDTO {
  id: string;
  label: string;
  hex: string;
  count: number;
}

export interface CatalogFacetAttributeOptionDTO {
  value: string;
  label: string;
  count: number;
}

export interface CatalogFacetAttributeDTO {
  id: string;
  code: string;
  nameFa: string;
  nameEn: string;
  dataType: AttributeDataType;
  unit?: string | null;
  sortOrder: number;
  options: CatalogFacetAttributeOptionDTO[];
}

export interface CatalogFacetsDTO {
  brands: CatalogFacetBrandDTO[];
  colors: CatalogFacetColorDTO[];
  storages: string[];
  rams: string[];
  minPrice: number;
  maxPrice: number;
  attributes?: CatalogFacetAttributeDTO[];
}

export interface AdminAuditLogDTO {
  id: string;
  adminUserId: string;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface AdminCustomerDTO {
  id: string;
  username?: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  newsletterOptIn: boolean;
  addressesCount: number;
  wishlistCount: number;
  ordersCount: number;
  totalSpent: number;
  createdAt: string;
  lastLoginAt: string;
}

export interface AdminStatsDTO {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  preparingOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  expiredOrders?: number;
  totalProducts: number;
  outOfStockProducts: number;
  lowStockProducts: number;
  totalCustomers: number;
  adminUsersCount: number;
  recentOrders: Array<{
    orderCode: string;
    customerName: string;
    totalAmount: number;
    status: OrderStatus;
    createdAt: string;
  }>;
}

export const FREE_SHIPPING_THRESHOLD_DEFAULT = 1_000_000;
export const TEHRAN_EXPRESS_SHIPPING_FEE_DEFAULT = 150_000;
export const NATIONAL_POST_SHIPPING_FEE_DEFAULT = 95_000;
export const STANDARD_SHIPPING_FEE_DEFAULT = TEHRAN_EXPRESS_SHIPPING_FEE_DEFAULT;

export function isTehranCityServer(city?: string): boolean {
  const clean = toEnglishDigitsServer(String(city ?? '')).trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === 'تهران' ||
    clean === 'tehran' ||
    clean === 'استان تهران' ||
    clean === 'تهران بزرگ' ||
    /^تهران(\s|[-،,]|$)/.test(clean)
  );
}

export function resolveShippingServer(
  afterDiscounts: number,
  freeShippingThreshold: number,
  city?: string,
  deliverySlot?: 'express' | 'standard',
  shippingMethods?: ShippingMethodConfigDTO[],
  requestedCarrier?: ShippingCarrierDTO
): {
  deliverySlot: 'express' | 'standard';
  shippingCost: number;
  shippingCarrier?: ShippingCarrierDTO;
  error?: string;
} {
  const isTehran = isTehranCityServer(city);
  const activeMethods = Array.isArray(shippingMethods)
    ? shippingMethods.filter((m) => m.isActive !== false)
    : [];

  if (activeMethods.length > 0) {
    let selected: ShippingMethodConfigDTO | undefined;
    if (requestedCarrier) {
      const explicit = activeMethods.find(
        (m) => m.id === requestedCarrier || m.code === requestedCarrier
      );
      if (!explicit) {
        return {
          deliverySlot: 'standard',
          shippingCost: 0,
          error: 'روش ارسال انتخاب‌شده در حال حاضر غیرفعال است.',
        };
      }
      if (explicit.tehranOnly && !isTehran) {
        selected = activeMethods.find((m) => !m.tehranOnly) || explicit;
      } else {
        selected = explicit;
      }
    }

    if (!selected) {
      const wantSlot: 'express' | 'standard' =
        isTehran && deliverySlot !== 'standard' ? 'express' : 'standard';
      selected =
        activeMethods.find(
          (m) => m.deliverySlot === wantSlot && (!m.tehranOnly || isTehran)
        ) ||
        activeMethods.find((m) => !m.tehranOnly || isTehran) ||
        activeMethods[0];
    }

    if (selected.tehranOnly && !isTehran) {
      return {
        deliverySlot: 'standard',
        shippingCost: 0,
        error: 'این روش ارسال فقط برای شهر تهران فعال است.',
      };
    }

    const effectiveThreshold =
      typeof selected.freeAboveToman === 'number' && selected.freeAboveToman >= 0
        ? selected.freeAboveToman
        : freeShippingThreshold;
    const isFree = effectiveThreshold > 0 ? afterDiscounts >= effectiveThreshold : effectiveThreshold === 0;
    const resolvedSlot = selected.deliverySlot;
    return {
      deliverySlot: resolvedSlot,
      shippingCarrier: selected.id,
      shippingCost: isFree ? 0 : Math.max(0, Math.round(selected.baseCostToman)),
    };
  }

  const resolvedSlot: 'express' | 'standard' =
    isTehran && deliverySlot !== 'standard' ? 'express' : 'standard';
  if (afterDiscounts >= freeShippingThreshold) {
    return { deliverySlot: resolvedSlot, shippingCost: 0 };
  }
  const shippingCost =
    resolvedSlot === 'express'
      ? TEHRAN_EXPRESS_SHIPPING_FEE_DEFAULT
      : NATIONAL_POST_SHIPPING_FEE_DEFAULT;
  return { deliverySlot: resolvedSlot, shippingCost };
}

export const DEFAULT_DEV_CATEGORIES: CategoryDTO[] = [
  {
    id: 'phones',
    slug: 'phones',
    label: 'گوشی موبایل',
    subtitle: 'اپل، سامسونگ، شیائومی، هواوی',
    parentId: null,
    isActive: true,
    image: '',
    seoTitle: 'خرید گوشی موبایل اصل با گارانتی و رجیستری | فروشگاه موبایل امیر',
    seoDescription: 'جدیدترین گوشی‌های آیفون، سامسونگ، شیائومی و هواوی با گارانتی ۱۸ ماهه مدیا پردازش و کد رجیستری همتا.',
    sortOrder: 1,
  },
  {
    id: 'flagship-phones',
    slug: 'flagship-phones',
    label: 'پرچمداران عکاسی و پرو',
    subtitle: 'مدل‌های Ultra و Pro Max',
    parentId: 'phones',
    isActive: true,
    image: '',
    seoTitle: 'گوشی‌های پرچمدار و حرفه‌ای | فروشگاه موبایل امیر',
    seoDescription: 'بررسی و خرید پرچمداران اپل، سامسونگ، شیائومی لایکا و هواوی پورا با ارسال اکسپرس.',
    sortOrder: 2,
  },
  {
    id: 'tablets',
    slug: 'tablets',
    label: 'تبلت',
    subtitle: 'آیپد و گلکسی تب',
    parentId: null,
    isActive: true,
    image: '',
    seoTitle: 'خرید تبلت و آیپد پرو M4 | فروشگاه موبایل امیر',
    seoDescription: 'تبلت‌های حرفه‌ای اپل و سامسونگ با گارانتی معتبر و ارسال سریع به سراسر ایران.',
    sortOrder: 3,
  },
  {
    id: 'smartwatches',
    slug: 'smartwatches',
    label: 'ساعت هوشمند',
    subtitle: 'اپل واچ و گلکسی واچ',
    parentId: null,
    isActive: true,
    image: '',
    seoTitle: 'خرید ساعت هوشمند اورجینال | فروشگاه موبایل امیر',
    seoDescription: 'اپل واچ اولترا ۲ و ساعت‌های هوشمند ورزشی با ضمانت اصالت.',
    sortOrder: 4,
  },
  {
    id: 'audio',
    slug: 'audio',
    label: 'هدفون و ایرپاد',
    subtitle: 'ایرپاد و استودیویی',
    parentId: null,
    isActive: true,
    image: '',
    seoTitle: 'خرید هندزفری بی‌سیم و ایرپاد اصل | فروشگاه موبایل امیر',
    seoDescription: 'انواع ایرپاد پرو و هندزفری‌های حذف نویز فعال با گارانتی اصلی.',
    sortOrder: 5,
  },
  {
    id: 'chargers',
    slug: 'chargers',
    label: 'شارژر و پاوربانک',
    subtitle: 'فست شارژ GaN اورجینال',
    parentId: null,
    isActive: true,
    image: '',
    seoTitle: 'خرید شارژر فست GaN و پاوربانک انکر | فروشگاه موبایل امیر',
    seoDescription: 'آداپتورهای اورجینال اپل، سامسونگ و پاوربانک‌های پرقدرت انکر.',
    sortOrder: 6,
  },
  {
    id: 'cases',
    slug: 'cases',
    label: 'قاب و محافظ صفحه',
    subtitle: 'ضد ضربه و کاور مگ‌سیف',
    parentId: null,
    isActive: true,
    image: '',
    seoTitle: 'خرید قاب مگ‌سیف و گلس محافظ | فروشگاه موبایل امیر',
    seoDescription: 'قاب‌های اورجینال و ضدضربه برای آیفون و گوشی‌های پرچمدار.',
    sortOrder: 7,
  },
  {
    id: 'gaming',
    slug: 'gaming',
    label: 'لوازم گیمینگ',
    subtitle: 'دسته بازی و خنک‌کننده',
    parentId: null,
    isActive: true,
    image: '',
    seoTitle: 'خرید تجهیزات گیمینگ موبایل | فروشگاه موبایل امیر',
    seoDescription: 'فن خنک‌کننده مغناطیسی، تریگر و لوازم حرفه‌ای موبایل گیمینگ.',
    sortOrder: 8,
  },
];

export const CATEGORY_ITEMS = DEFAULT_DEV_CATEGORIES;

export const DEFAULT_DEV_BRANDS: BrandDTO[] = [
  { id: 'apple', name: 'Apple', labelFa: 'اپل', isActive: true },
  { id: 'samsung', name: 'Samsung', labelFa: 'سامسونگ', isActive: true },
  { id: 'xiaomi', name: 'Xiaomi', labelFa: 'شیائومی', isActive: true },
  { id: 'huawei', name: 'Huawei', labelFa: 'هواوی', isActive: true },
  { id: 'honor', name: 'Honor', labelFa: 'آنر', isActive: true },
  { id: 'anker', name: 'Anker', labelFa: 'انکر', isActive: true },
  { id: 'motorola', name: 'Motorola', labelFa: 'موتورولا', isActive: true },
  ...DIGIKALA_EXTRA_BRANDS,
];

export const DEFAULT_DEV_COUPONS: CouponRuleDTO[] = [
  {
    code: 'AMIR-OFF',
    discountType: 'fixed',
    discountValue: 500_000,
    maxDiscount: 500_000,
    minOrderAmount: 0,
    isActive: true,
    descriptionFa: 'کد تخفیف خوش‌آمدگویی ۵۰۰ هزار تومانی',
  },
  {
    code: 'VIP-10',
    discountType: 'percent',
    discountValue: 10,
    maxDiscount: 2_000_000,
    minOrderAmount: 1_000_000,
    isActive: true,
    descriptionFa: 'تخفیف ۱۰ درصدی ویژه تا سقف ۲ میلیون تومان',
  },
];

export const DEFAULT_DEV_HOME_SLIDES: HomeHeroSlideDTO[] = [
  {
    id: 'slide-iphone-18-pro-max',
    productId: 'iphone-18-pro-max-zaa-256',
    badge: 'پرچمدار جدید اپل · نسخه ZAA',
    title: 'آیفون ۱۸ پرو مکس ZAA با تراشه A20 Pro و نمایشگر ۶.۹ اینچی',
    subtitle:
      'حافظه ۲۵۶ گیگابایت و رم ۱۲ گیگابایت، دوربین ۴۸ مگاپیکسلی با دیافراگم متغیر و ۱۸ ماه گارانتی مدیا پردازش (نات اکتیو بدون کد رجیستری).',
    ctaLabel: 'خرید iPhone 18 Pro Max',
    ctaHref: '/product/iphone-18-pro-max-zaa-256',
    secondaryLabel: 'مشاهده تمام گوشی‌ها',
    secondaryHref: '/catalog?cat=phones',
    image:
      'https://dkstatics-public.digikala.com/digikala-products/ebc7743211c9981e056c1ee468895d226d5179fd_1795349921.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    discountBadge: '۲۵٪ تخفیف',
    captionTitle: 'iPhone 18 Pro Max ZAA · ۲۵۶ گیگ',
    captionSub: '',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'slide-galaxy-s26-ultra',
    productId: 'galaxy-s26-ultra-256-vietnam',
    badge: 'پرچمدار سامسونگ · ساخت ویتنام',
    title: 'گلکسی S26 اولترا با دوربین ۲۰۰ مگاپیکسلی و قلم S-Pen',
    subtitle:
      'نسخه ۲۵۶ گیگابایت و رم ۱۲ گیگابایت با پردازنده Snapdragon 8 Elite Gen 5، نمایشگر ۶.۹ اینچی AMOLED 120Hz و گارانتی ۱۸ ماهه صدرتل + کد همتا.',
    ctaLabel: 'خرید Galaxy S26 Ultra',
    ctaHref: '/product/galaxy-s26-ultra-256-vietnam',
    secondaryLabel: 'مشاهده گوشی‌های سامسونگ',
    secondaryHref: '/catalog?brand=Samsung',
    image:
      'https://dkstatics-public.digikala.com/digikala-products/f763c68074bc2007562135176a588d2324593b63_1779812739.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    discountBadge: '۸٪ تخفیف',
    captionTitle: 'Galaxy S26 Ultra · ویتنام',
    captionSub: '',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'slide-apple-airpods-pro-3',
    productId: 'apple-airpods-pro-3',
    badge: 'نسل سوم ایرپاد پرو · ۱۰ ساعت باتری',
    title: 'هدفون بی‌سیم AirPods Pro 3 با حذف نویز فعال پیشرفته',
    subtitle:
      'پخش صدای محیطی Transparency، ۵ سایز سری سیلیکونی، کیس شارژ USB-C مقاوم در برابر رطوبت و عرق همراه با ۱۸ ماه گارانتی شرکتی.',
    ctaLabel: 'خرید AirPods Pro 3',
    ctaHref: '/product/apple-airpods-pro-3',
    secondaryLabel: 'مشاهده هدفون و ایرپاد',
    secondaryHref: '/catalog?cat=audio',
    image:
      'https://dkstatics-public.digikala.com/digikala-products/c260af43bb31e5ca486bcd92f80df4c7b3e7cef4_1786571908.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    discountBadge: '۲٪ تخفیف',
    captionTitle: 'Apple AirPods Pro 3 · USB-C',
    captionSub: '',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'slide-apple-watch-ultra-2',
    productId: 'apple-watch-ultra-2',
    badge: 'ساعت هوشمند تیتانیوم · ۴۹ میلی‌متر',
    title: 'اپل واچ اولترا ۲ با بدنه تیتانیوم و ۷۲ ساعت شارژدهی',
    subtitle:
      'نمایشگر Retina OLED با روشنایی ۳۰۰۰ نیت، GPS دوفرکانسه دقیق، سنسور ECG و مقاومت تا عمق ۱۰۰ متر همراه با گارانتی ۱۸ ماهه داریا همراه پایتخت.',
    ctaLabel: 'خرید Apple Watch Ultra 2',
    ctaHref: '/product/apple-watch-ultra-2',
    secondaryLabel: 'مشاهده ساعت‌های هوشمند',
    secondaryHref: '/catalog?cat=smartwatches',
    image: '',
    discountBadge: '۱۰٪ تخفیف',
    captionTitle: 'Apple Watch Ultra 2 · تیتانیوم',
    captionSub: '',
    sortOrder: 4,
    isActive: true,
  },
];

export const DEFAULT_DEV_SEO_SETTINGS: SeoSettingsDTO = {
  siteTitle: 'فروشگاه موبایل امیر | خرید گوشی موبایل، تبلت و لوازم جانبی اصل',
  siteDescription:
    'فروشگاه اینترنتی تخصصی موبایل و لوازم جانبی اورجینال با تضمین اصالت، رجیستری قانونی همتا و گارانتی ۱۸ ماهه شرکتی معتبر (مدیا پردازش، داریا همراه و هماهنگ).',
  defaultOgImage: '/assets/aistudio/logo_9d83163d.png',
  googleSearchConsoleVerification: '',
  googleAnalyticsId: '',
  robotsDisallowPaths: [
    '/admin',
    '/account',
    '/cart',
    '/checkout',
    '/order-confirmed',
    '/tracking',
    '/status',
    '/api',
  ],
  organization: {
    name: 'فروشگاه موبایل امیر | Amir Mobile Store',
    alternateName: 'موبایل امیر',
    url: 'https://amir-mobile-store.codenameamir.ir/',
    phone: '۰۲۱-۸۸۸۸۹۹۹۹',
    email: 'support@codenameamir.ir',
    addressFa: 'تهران، خیابان ولیعصر، بالاتر از میدان ونک، مجتمع فناوری موبایل امیر',
    logoUrl: '/assets/aistudio/logo_9d83163d.png',
    sameAs: [],
  },
  redirects: [],
};

export const DEFAULT_PAYMENT_METHODS_CONFIG: PaymentMethodConfigDTO[] = [
  {
    id: 'online_demo',
    label: 'پرداخت آنلاین اینترنتی',
    description: 'شبیه‌سازی درگاه بانکی عضو شتاب (نمایشی و بدون تراکنش واقعی)',
    badgeText: 'پیشنهادی',
    isActive: true,
    minAmount: null,
    maxAmount: null,
  },
  {
    id: 'snappay_demo',
    label: 'اسنپ‌پی (۴ قسط ماهانه)',
    description: 'پرداخت در ۴ قسط مساوی بدون سود · فقط پیش‌نمایش',
    badgeText: 'اقساطی',
    isActive: true,
    minAmount: null,
    maxAmount: null,
  },
  {
    id: 'cod_demo',
    label: 'پرداخت در محل هنگام تحویل',
    description: 'شبیه‌سازی تسویه با کارت‌خوان سیار هنگام تحویل مرسوله (فقط نمایشی)',
    badgeText: '',
    isActive: true,
    minAmount: null,
    maxAmount: null,
  },
];

export const DEFAULT_SHIPPING_METHODS_CONFIG: ShippingMethodConfigDTO[] = [
  {
    id: 'tehran_courier',
    code: 'tehran_courier',
    label: 'پیک موتوری فوری شهر تهران',
    description: 'تحویل امروز (حداکثر ۳ ساعت در تهران)',
    deliverySlot: 'express',
    baseCostToman: TEHRAN_EXPRESS_SHIPPING_FEE_DEFAULT,
    freeAboveToman: null,
    estimatedDays: '۳ ساعت (تهران)',
    tehranOnly: true,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'tipax',
    code: 'tipax',
    label: 'تیپاکس (ارسال سریع بین‌شهری)',
    description: 'تحویل ۱ تا ۲ روز کاری به سراسر کشور با رهگیری آنلاین',
    deliverySlot: 'standard',
    baseCostToman: NATIONAL_POST_SHIPPING_FEE_DEFAULT,
    freeAboveToman: null,
    estimatedDays: '۱ تا ۲ روز کاری',
    tehranOnly: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'pishtaz',
    code: 'pishtaz',
    label: 'پست پیشتاز شرکت ملی پست',
    description: 'بیمه‌شده به تمام شهرها و نقاط ایران',
    deliverySlot: 'standard',
    baseCostToman: NATIONAL_POST_SHIPPING_FEE_DEFAULT,
    freeAboveToman: null,
    estimatedDays: '۲ تا ۴ روز کاری',
    tehranOnly: false,
    isActive: true,
    sortOrder: 3,
  },
];

export const DEFAULT_HEADER_MENU_LINKS: MenuLinkItemDTO[] = [
  { id: 'home', label: 'صفحه اصلی', href: '/', isActive: true, sortOrder: 1 },
  { id: 'shop', label: 'فروشگاه', href: '/catalog', categoryId: 'all', isActive: true, sortOrder: 2 },
  { id: 'brands', label: 'برندها', href: '/brands', isActive: true, sortOrder: 3 },
  {
    id: 'offers',
    label: 'پیشنهادات طلایی',
    href: '/catalog?cat=offers',
    categoryId: 'offers',
    accent: true,
    isActive: true,
    sortOrder: 4,
  },
  { id: 'installments', label: 'خرید اقساطی', href: '/installments', isActive: true, sortOrder: 5 },
  { id: 'compare', label: 'مقایسه', href: '/compare', isActive: true, sortOrder: 6 },
  { id: 'blog', label: 'مجله تخصصی', href: '/blog', isActive: true, sortOrder: 7 },
  { id: 'tracking', label: 'پیگیری سفارش', href: '/tracking', isActive: true, sortOrder: 8 },
  { id: 'faq', label: 'پرسش‌های متداول', href: '/faq', isActive: true, sortOrder: 9 },
];

export const DEFAULT_FOOTER_QUICK_LINKS: FooterLinkItemDTO[] = [
  { id: 'phones', label: 'گوشی‌های پرچمدار', href: '/category/phones', isActive: true },
  { id: 'chargers', label: 'شارژر و پاوربانک GaN', href: '/category/chargers', isActive: true },
  { id: 'audio', label: 'هدفون و ایرپاد', href: '/category/audio', isActive: true },
  { id: 'brands', label: 'برندهای رسمی', href: '/brands', isActive: true },
  { id: 'offers', label: 'تخفیف‌های شگفت‌انگیز', href: '/catalog?cat=offers', isActive: true },
  { id: 'compare', label: 'مقایسه تخصصی موبایل‌ها', href: '/compare', isActive: true },
  { id: 'installments', label: 'محاسبه‌گر خرید اقساطی و تعویض', href: '/installments', isActive: true },
  { id: 'tracking', label: 'پیگیری سفارش‌ها', href: '/tracking', isActive: true },
  { id: 'blog', label: 'مجله تخصصی موبایل', href: '/blog', isActive: true },
];

export const DEFAULT_FOOTER_CUSTOMER_LINKS: FooterLinkItemDTO[] = [
  { id: 'about', label: 'درباره فروشگاه امیر', href: '/about', isActive: true },
  { id: 'terms', label: 'شرایط گارانتی و قوانین خرید', href: '/terms', isActive: true },
  { id: 'privacy', label: 'سیاست حفظ حریم خصوصی', href: '/privacy', isActive: true },
  { id: 'faq', label: 'پرسش‌های متداول (FAQ)', href: '/faq', isActive: true },
  { id: 'contact', label: 'تماس و ثبت تیکت پشتیبانی', href: '/contact', isActive: true },
  { id: 'account', label: 'حساب کاربری و سفارش‌ها', href: '/account', isActive: true },
];

export const DEFAULT_GENERAL_STORE_SETTINGS: Omit<StoreSettingsDTO, 'homeSlides' | 'seoSettings'> = {
  announcementText: 'ارسال رایگان برای خریدهای بالای ۱ میلیون تومان به سراسر ایران',
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD_DEFAULT,
  supportPhone: '۰۲۱-۸۸۸۸۹۹۹۹',
  identity: {
    storeName: 'فروشگاه موبایل امیر',
    storeNameEn: 'Amir Mobile Store',
    tagline: 'تخصصی موبایل و تجهیزات شارژ',
    logoUrl: '/assets/logo-nobg-96.webp',
    faviconUrl: '/assets/aistudio/logo_9d83163d.png',
  },
  contact: {
    phone: '۰۲۱-۸۸۸۸۹۹۹۹',
    secondaryPhone: '',
    email: 'info@amirmobile.ir',
    supportEmail: 'support@codenameamir.ir',
    addressFa: 'تهران، خیابان میرداماد، مجتمع کامپیوتر پایتخت، طبقه همکف، واحد ۱۰۴',
    postalCode: '',
    mapUrl: '',
    socialLinks: {
      instagram: '',
      telegram: '',
      whatsapp: '',
      aparat: '',
      youtube: '',
      linkedin: '',
      twitter: '',
      website: '',
    },
  },
  currencyAndTax: {
    currencyCode: 'IRT',
    currencyLabel: 'تومان',
    priceDisplayUnit: 'toman',
    priceDisplaySuffix: 'تومان',
    defaultNumeralMode: 'fa',
    tax: {
      enabled: false,
      ratePercent: 9,
      labelFa: 'مالیات بر ارزش افزوده',
      includedInPrices: true,
    },
  },
  schedule: {
    workingDaysFa: 'شنبه تا پنجشنبه',
    workingHoursFa: '۹:۰۰ الی ۲۱:۰۰',
    supportHoursFa: 'شنبه تا پنجشنبه ۹ الی ۲۱',
    holidayNotice:
      'در روزهای تعطیل رسمی، ثبت سفارش آنلاین به‌صورت ۲۴ ساعته فعال است و پردازش و ارسال مرسولات در اولین روز کاری انجام می‌شود.',
    holidays: [],
  },
  checkout: {
    minOrderAmount: 0,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD_DEFAULT,
    allowGuestCheckout: true,
    paymentMethods: DEFAULT_PAYMENT_METHODS_CONFIG.map((m) => ({ ...m })),
    shippingMethods: DEFAULT_SHIPPING_METHODS_CONFIG.map((s) => ({ ...s })),
  },
  notifications: {
    sms: {
      enabled: true,
      provider: 'kavenegar',
      senderNumber: '',
      sendOnOrderPlaced: true,
      sendOnPaymentResult: true,
      sendOnStatusChanged: true,
      sendOnBackInStock: true,
      orderPlacedTemplate: 'سفارش {orderCode} در {storeName} ثبت شد. مبلغ قابل پرداخت: {total} تومان.',
      statusChangedTemplate: 'وضعیت سفارش {orderCode} در {storeName} به «{status}» تغییر یافت.',
    },
    email: {
      enabled: true,
      senderName: 'فروشگاه موبایل امیر',
      fromEmail: 'support@codenameamir.ir',
      replyToEmail: 'support@codenameamir.ir',
      sendOnOrderPlaced: true,
      sendOnPaymentResult: true,
      sendOnStatusChanged: true,
      sendOnWelcome: true,
      sendOnTicketCreated: true,
      sendOnTicketStatusChanged: true,
      sendOnTicketReply: true,
      footerSignature: 'با احترام، تیم پشتیبانی فروشگاه موبایل امیر',
    },
  },
  homepage: {
    showHeroSlider: true,
    heroAutoplaySeconds: 6,
    showCategoryStrip: true,
    showFeaturedDeals: true,
    featuredDealsTitle: 'پیشنهادات شگفت‌انگیز امروز',
    featuredDealsSubtitle: 'تخفیف‌های محدود روی پرچمداران و اکسسوری‌های پرفروش',
    showSpecialDiscountBanner: true,
    specialDiscountBannerBadge: 'تخفیف‌های فصلی فروشگاه امیر',
    specialDiscountBannerTitle: 'تا ۱۵٪ تخفیف نقدی روی پرچمداران و تجهیزات جانبی منتخب',
    specialDiscountBannerBody:
      'تمامی محصولات دارای برچسب پیشنهاد شگفت‌انگیز با ارسال رایگان بالای سقف سفارش، گارانتی ۱۸ ماهه و تضمین اصالت عرضه می‌شوند.',
    showPopularProducts: true,
    popularProductsTitle: 'پرطرفدارترین گوشی‌های هوشمند',
    showBrandsSection: true,
    brandsTitle: 'برندهای محبوب',
    showAnkerBanner: true,
    showInstallmentsBanner: true,
    showWhyUsSection: true,
    showRecentlyViewed: true,
    showBlogSection: true,
    blogTitle: 'مجله تخصصی موبایل امیر',
    showTestimonials: true,
  },
  banners: [],
  menus: {
    headerLinks: DEFAULT_HEADER_MENU_LINKS.map((l) => ({ ...l })),
  },
  footer: {
    aboutTitle: 'فروشگاه موبایل امیر',
    aboutText:
      'مرجع تخصصی فروش گوشی‌های هوشمند پرچمدار، تبلت‌ها، ساعت‌های هوشمند و لوازم جانبی اورجینال برندهای اپل، سامسونگ، شیائومی، هواوی و انکر با گارانتی معتبر ۱۸ ماهه شرکتی و شفافیت کامل رجیستری همتا.',
    copyrightText: 'فروشگاه موبایل امیر — تمامی حقوق مادی و معنوی محفوظ است.',
    rightTagline: 'تضمین اصالت کالا و شفافیت قیمت‌گذاری',
    showTrustPillars: true,
    showNewsletter: true,
    newsletterTitle: 'خبرنامه تخفیف‌ها',
    newsletterDescription:
      'از جدیدترین موجودی‌های پرچمداران، جشنواره‌های فصلی و اطلاع‌رسانی تخفیف‌ها مطلع شوید.',
    quickLinks: DEFAULT_FOOTER_QUICK_LINKS.map((l) => ({ ...l })),
    customerServiceLinks: DEFAULT_FOOTER_CUSTOMER_LINKS.map((l) => ({ ...l })),
  },
  maintenance: {
    enabled: false,
    title: 'فروشگاه در حال به‌روزرسانی است',
    message:
      'در حال ارتقای سیستم و به‌روزرسانی اطلاعات قیمت و موجودی هستیم. لطفاً ساعاتی دیگر دوباره سر بزنید.',
    expectedReturnLabel: 'بازگشت در کوتاه‌ترین زمان',
    allowAdminBypass: true,
  },
  messages: {
    announcementText: 'ارسال رایگان برای خریدهای بالای ۱ میلیون تومان به سراسر ایران',
    announcementLink: '/catalog',
    announcementActive: true,
    topSecurityBadgeText: 'ضمانت اصالت ۱۰۰٪ و کد رجیستری همتا',
    cartNotice: '',
    checkoutNotice: '',
    emptyCartMessage:
      'می‌توانید جدیدترین گوشی‌های پرچمدار و لوازم جانبی اورجینال را در فروشگاه مشاهده کنید و به سبد خرید خود بیفزایید.',
    orderSuccessMessage: 'سفارش شما با موفقیت ثبت شد و کد رهگیری در حساب کاربری قابل مشاهده است.',
    holidayBannerMessage: '',
    outOfStockMessage: 'این کالا در حال حاضر ناموجود است؛ می‌توانید اعلان موجودی را فعال کنید.',
  },
};

export const DEFAULT_DEV_SETTINGS: StoreSettingsDTO = {
  ...DEFAULT_GENERAL_STORE_SETTINGS,
  homeSlides: DEFAULT_DEV_HOME_SLIDES,
  seoSettings: DEFAULT_DEV_SEO_SETTINGS,
};

export const DEFAULT_DEV_REVIEWS: ProductReviewDTO[] = [
  {
    id: 'r1',
    productId: 'default',
    author: 'مهرداد رضایی',
    dateLabel: '۲ روز پیش',
    rating: 5,
    comment:
      'گوشی از نظر رجیستری و پلمپ کاملاً رسمی بود. رنگ تیتانیوم کویری در واقعیت بسیار شیک‌تر از تصاویر است. بسته‌بندی و ارسال اکسپرس فروشگاه موبایل امیر عالی بود.',
    verified: true,
    isApproved: true,
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  },
  {
    id: 'r2',
    productId: 'default',
    author: 'سارا میرزایی',
    dateLabel: 'هفته پیش',
    rating: 4,
    comment:
      'دوربین فوق‌العاده‌ست به‌خصوص برای فیلمبرداری. کلید کمرا کنترل خیلی روان کار می‌کنه و ارسال در تهران دقیقاً ظرف ۳ ساعت انجام شد.',
    verified: true,
    isApproved: true,
    createdAt: new Date(Date.now() - 7 * 86_400_000).toISOString(),
  },
];

export const DEFAULT_DEV_PRODUCTS: ProductDTO[] = [
  {
    id: 'iphone-16-pro-max',
    slug: 'iphone-16-pro-max',
    nameFa:
      'گوشی موبایل اپل مدل iPhone 16 Pro Max ZAA دو سیم کارت ظرفیت 512 گیگابایت و رم 8 گیگابایت - به همراه شارژر',
    nameEn:
      'Apple iPhone 16 Pro Max ZAA Dual SIM Storage 512GB And RAM 8GB Mobile Phone - With Charger',
    modelName: 'iPhone 16 Pro Max ZAA · ۵۱۲ گیگ',
    descriptionFa:
      'گوشی موبایل اپل مدل iPhone 16 Pro Max پارت‌نامبر ZAA سنگاپور دو سیم‌کارت فیزیکی با ظرفیت ۵۱۲ گیگابایت، رم ۸ گیگابایت و آداپتور شارژر همراه است. این پرچمدار با فریم تیتانیوم گرید ۵ و گواهی IP68، نمایشگر ۶.۹ اینچی LTPO Super Retina XDR OLED با روشنایی ۲۰۰۰ نیت و نرخ نوسازی ۱۲۰ هرتز، تراشه ۳ نانومتری Apple A18 Pro، دکمه اختصاصی Camera Control، دوربین سه‌گانه ۴۸+۴۸+۱۲ مگاپیکسلی با اسکنر LiDAR و زوم اپتیکال ۵ برابری، فیلمبرداری 4K Dolby Vision 120fps و باتری ۴۶۸۵ میلی‌آمپرساعتی با پشتیبانی از شارژ بی‌سیم ۲۵ وات MagSafe عرضه می‌شود.',
    editorialReview:
      'نگاه کلی\nگوشی موبایل اپل مدل iPhone 16 Pro Max ZAA با ظرفیت ۵۱۲ گیگابایت و رم ۸ گیگابایت (به همراه شارژر) یکی از کامل‌ترین پرچمداران اپل است که با ریجن سنگاپور و پشتیبانی از دو سیم‌کارت فیزیکی عرضه می‌شود.\n\nطراحی، ساخت و نمایشگر\nفریم تیتانیوم گرید ۵ در کنار شیشه مقاوم Ceramic Shield و پنل پشتی کورنینگ ضمن حفظ استحکام بالا و استاندارد IP68 (مقاومت تا عمق ۶ متری آب به مدت ۳۰ دقیقه)، وزن گوشی را روی ۲۲۷ گرم با ضخامت ۸.۳ میلی‌متر نگه داشته است. نمایشگر ۶.۹ اینچی LTPO Super Retina XDR OLED با رزولوشن ۱۳۲۰×۲۸۶۸ پیکسل، تراکم ۴۶۰ پیکسل بر اینچ، نرخ نوسازی تطبیقی ۱۲۰ هرتز ProMotion و روشنایی ۲۰۰۰ نیت، تجربه بصری کم‌نظیری ارائه می‌دهد.\n\nدکمه Camera Control و سخت‌افزار A18 Pro\nدکمه اختصاصی Camera Control با تشخیص میزان فشار، دسترسی فوری و حرفه‌ای به عکاسی و فیلمبرداری را ممکن می‌کند. تراشه ۳ نانومتری Apple A18 Pro با پردازنده ۶ هسته‌ای تا ۴.۰۵ گیگاهرتز، گرافیک ۶ هسته‌ای و رم ۸ گیگابایت در کنار حافظه سریع ۵۱۲ گیگابایتی، اجرای سنگین‌ترین بازی‌ها و پردازش‌های ویدیویی ProRes را بدون افت سرعت تضمین می‌کند.\n\nدوربین و باتری\nسیستم دوربین سه‌گانه شامل سنسور اصلی ۴۸ مگاپیکسلی f/1.8، دوربین اولتراواید ۴۸ مگاپیکسلی جدید و لنز پریسکوپی تله‌فوتو ۱۲ مگاپیکسلی با زوم اپتیکال ۵ برابری و اسکنر LiDAR، امکان فیلمبرداری 4K@120fps و 1080p@240fps با پشتیبانی از Dolby Vision HDR را فراهم کرده است. باتری ۴۶۸۵ میلی‌آمپرساعتی با قابلیت شارژ ۵۰ درصدی در ۳۰ دقیقه، شارژ بی‌سیم ۲۵ وات MagSafe، شارژ Qi2 و شارژ معکوس سیمی ۴.۵ وات در کنار آداپتور و کابل USB Type-C داخل جعبه ارائه می‌شود.',
    brand: 'Apple',
    category: 'phones',
    price: 518_000_000,
    originalPrice: 539_000_000,
    discountPercent: 4,
    inStock: true,
    stockCount: 5,
    expressDelivery: true,
    warranty: '۱۸ ماهه مدیا پردازش + کد رجیستری همتا',
    badgeText: '۴٪ تخفیف · ZAA با شارژر',
    rating: 4.3,
    reviewCount: 3,
    recommendPercent: 95,
    image:
      'https://dkstatics-public.digikala.com/digikala-products/38cc0c2bda1816e2cc4ec70870e06a046d22a17d_1732035132.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    images: [
      'https://dkstatics-public.digikala.com/digikala-products/38cc0c2bda1816e2cc4ec70870e06a046d22a17d_1732035132.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/ab33d359b274b1e3d36b1c31b767924d68f5424f_1736688538.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/5e18bc993b53bf4d95219b665a76902b07ec5b79_1745320445.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/4cf26e567625e44d902bd8a03b62457e9bc47068_1736688538.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/3a74e2f2a65b42f2102516b0cdf8c06817696e3e_1742051052.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/87bd2020cf7a88d4364508a436a46b4d20c40a6a_1742051055.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/75f5f5fe5f6f6dd1e74bc6ba58f448fcbc15ef49_1742051052.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/9a66de63d2a942fa7122bd09f7b6a28a51c2b8f6_1742051055.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/810bc5485fcf24f44731aefacf3680b3345a246d_1742051053.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/fa55c16c51779e579547722fe40523eaabc35070_1742051056.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/0e9d74518d6d44c1601eaa8d308a60f5b997e07c_1736688541.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/969e9c3dece8920424398b59f9964b974815751b_1736688540.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/95a795aaf355d496f6235c771dd9a87fe099e1cf_1732035019.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/204fdf1afdb43ed9c9f19c9dd334656507472781_1732035021.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/761309d308b76960ed8f8156c508f58d7614ca9c_1736688541.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/70f006df64cc11f51ad78d89c76bf46ab2273414_1759575178.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/a0bcb7b0f7aca4e373971feabca698c0d0603aef_1763482731.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    ],
    colorLabel: 'تیتانیوم کویری',
    colors: [
      { id: 'desert', name: 'تیتانیوم کویری (Desert Titanium)', hex: '#C5B4A0' },
      { id: 'midnight', name: 'تیتانیوم مشکی (Black Titanium)', hex: '#2A2B2D' },
      { id: 'silver', name: 'تیتانیوم سفید (White Titanium)', hex: '#E3E4E5' },
      { id: 'titanium', name: 'تیتانیوم طبیعی (Natural Titanium)', hex: '#8E8B82' },
    ],
    storageOptions: [
      { label: '۵۱۲ گیگابایت', subtitle: 'رم ۸ گیگابایت · پارت ZAA به همراه شارژر', priceDelta: 0 },
      { label: '۲۵۶ گیگابایت', subtitle: 'نسخه پایه ZAA', priceDelta: -58_000_000 },
      { label: '۱ ترابایت', subtitle: 'فیلمبرداری ProRes', priceDelta: 48_000_000 },
    ],
    specs: {
      display: '۶.۹ اینچ LTPO Super Retina XDR OLED',
      displayDetails: '۱۲۰Hz ProMotion · ۱۳۲۰×۲۸۶۸ · ۴۶۰ppi · ۲۰۰۰ نیت',
      chipset: 'Apple A18 Pro (۳nm)',
      chipsetDetails: 'پردازنده ۶ هسته‌ای تا ۴.۰۵GHz + گرافیک ۶ هسته‌ای',
      camera: '۴۸ + ۴۸ + ۱۲ MP + LiDAR',
      cameraDetails: 'زوم اپتیکال ۵x · فیلمبرداری 4K@120fps Dolby Vision · سلفی ۱۲ MP',
      battery: '۴۶۸۵ میلی‌آمپر ساعت',
      batteryDetails: '۵۰٪ در ۳۰ دقیقه · ۲۵W MagSafe · ۱۵W Qi2 · ۴.۵W معکوس',
      storageDefault: '۵۱۲ گیگابایت',
      ram: '۸ گیگابایت',
      os: 'iOS 18',
    },
    isFeaturedDeal: false,
    isPopular: true,
    salesRank: 1,
    releaseOrder: 1,
    customSpecs: [
      { label: 'کد مرجع دیجی‌کالا', value: 'DKP-17457865' },
      { label: 'ریجن و اقلام همراه', value: 'پارت‌نامبر سنگاپور (ZAA) دو سیم‌کارت · آداپتور شارژر + کابل USB-C' },
      { label: 'ابعاد و جنس بدنه', value: '۱۶۳×۷۷.۶×۸.۳ میلی‌متر · ۲۲۷ گرم · تیتانیوم گرید ۵ · IP68' },
      { label: 'کنترل دوربین و ارتباطات', value: 'دکمه Camera Control · USB-C 3.2 · DisplayPort · Ultra Wideband' },
    ],
    priceUpdatedAt: '2026-11-30T08:00:00.000Z',
  },
  {
    id: 'huawei-pura-70-ultra',
    slug: 'huawei-pura-70-ultra',
    nameFa: 'گوشی موبایل هواوی مدل Pura 70 Ultra ظرفیت ۵۱۲ گیگابایت',
    nameEn: 'Huawei Pura 70 Ultra 512GB XMAGE Retractable Lens',
    brand: 'Huawei',
    category: 'phones',
    price: 61_500_000,
    originalPrice: 65_000_000,
    discountPercent: 5,
    inStock: true,
    stockCount: 4,
    expressDelivery: true,
    warranty: '۱۸ ماهه داریا همراه پایتخت + کد رجیستری همتا',
    badgeText: 'لنز تلسکوپی XMAGE',
    rating: 4.9,
    reviewCount: 44,
    recommendPercent: 95,
    image: '',
    colorLabel: 'سفید مرواریدی',
    colors: [
      { id: 'silver', name: 'سفید مرواریدی', hex: '#f1f5f9' },
      { id: 'midnight', name: 'مشکی چرمی', hex: '#1e293b' },
    ],
    storageOptions: [
      { label: '۵۱۲ گیگابایت', subtitle: 'رم ۱۶ گیگابایت', priceDelta: 0 },
    ],
    specs: {
      display: '۶.۸ اینچ LTPO OLED',
      displayDetails: '۱۲۰Hz · محافظ Kunlun Glass',
      chipset: 'Kirin 9010',
      chipsetDetails: 'معماری اختصاصی ۸ هسته‌ای',
      camera: '۵۰ + ۵۰ + ۴۰ MP XMAGE',
      cameraDetails: 'سنسور ۱ اینچی جمع‌شونده مکانیکی',
      battery: '۵۲۰۰ میلی‌آمپر',
      batteryDetails: 'فست شارژ ۱۰۰ وات سیمی · ۸۰ وات بی‌سیم',
      storageDefault: '۵۱۲ گیگابایت',
      ram: '۱۶ گیگ',
      os: 'EMUI 14.2 گلوبال',
    },
    customSpecs: [
      { label: 'دیافراگم متغیر', value: 'f/1.6 تا f/4.0 مکانیکی' },
      { label: 'شیشه محافظ', value: 'Basalt Tempered Kunlun Glass' },
    ],
    priceUpdatedAt: '2026-11-18T11:00:00.000Z',
    isFeaturedDeal: false,
    isPopular: true,
    salesRank: 3,
    releaseOrder: 2,
  },
  {
    id: 'galaxy-s24-ultra',
    slug: 'galaxy-s24-ultra',
    nameFa:
      'گوشی موبایل سامسونگ مدل Galaxy S24 Ultra دو سیم کارت ظرفیت 256 گیگابایت و رم 12 گیگابایت - ویتنام',
    nameEn:
      'Samsung Galaxy S24 Ultra Dual SIM 256GB And 12GB RAM Mobile Phone - Vietnam',
    modelName: 'Galaxy S24 Ultra · ویتنام',
    descriptionFa:
      'گوشی موبایل سامسونگ مدل Galaxy S24 Ultra مونتاژ ویتنام با بدنه تیتانیوم مقاوم در برابر آب، نمایشگر تخت ۶.۸ اینچی Dynamic LTPO AMOLED 2X با نرخ نوسازی ۱۲۰ هرتز و روشنایی ۲۶۰۰ نیت، قلم S-Pen یکپارچه، تراشه Snapdragon 8 Gen 3، دوربین چهارگانه ۲۰۰+۵۰+۱۰+۱۲ مگاپیکسلی با زوم اپتیکال ۵x و ۳x و فیلمبرداری 8K و باتری ۵۰۰۰ میلی‌آمپرساعتی با شارژ سریع ۴۵ وات است.',
    editorialReview:
      'معرفی و طراحی\nگوشی موبایل سامسونگ مدل Galaxy S24 Ultra دو سیم‌کارت ظرفیت ۲۵۶ گیگابایت و رم ۱۲ گیگابایت (ساخت ویتنام) با بدنه تیتانیوم مقاوم در برابر آب، ابعاد ۸.۶×۷۹×۱۶۲.۳ میلی‌متر و وزن ۲۳۳ گرم، یکی از قدرتمندترین پرچمداران اندرویدی محسوب می‌شود که با نمایشگر تخت و قلم S-Pen تجربه‌ای حرفه‌ای ارائه می‌دهد.\n\nصفحه‌نمایش و سخت‌افزار\nنمایشگر ۶.۸ اینچی Dynamic LTPO AMOLED 2X با رزولوشن ۱۴۴۰×۳۱۲۰ پیکسل، تراکم ۵۰۵ پیکسل بر اینچ، نرخ نوسازی ۱۲۰ هرتز و حداکثر روشنایی ۲۶۰۰ نیت وضوح فوق‌العاده‌ای حتی زیر نور مستقیم آفتاب دارد. در قلب دستگاه تراشه هشت‌هسته‌ای Qualcomm Snapdragon 8 Gen 3 با پردازنده گرافیکی Adreno 750 در کنار ۱۲ گیگابایت رم و ۲۵۶ گیگابایت حافظه سریع قرار گرفته است.\n\nدوربین چهارگانه ۲۰۰ مگاپیکسلی و باتری\nماژول دوربین پشتی شامل سنسور اصلی ۲۰۰ مگاپیکسلی f/1.7 با لرزشگیر OIS و فوکوس لیزری، تله‌فوتو پریسکوپ ۵۰ مگاپیکسلی با زوم اپتیکال ۵ برابر، تله‌فوتو ۱۰ مگاپیکسلی با زوم اپتیکال ۳ برابر و دوربین فوق عریض ۱۲ مگاپیکسلی با امکان فیلمبرداری 8K@30fps و 4K@120fps است. باتری ۵۰۰۰ میلی‌آمپرساعتی با شارژ سریع ۴۵ وات سیمی، شارژ بی‌سیم ۱۵ وات Qi و شارژ معکوس ۴.۵ وات نیاز یک روز کامل استفاده سنگین را پوشش می‌دهد.',
    brand: 'Samsung',
    category: 'phones',
    price: 399_000_000,
    originalPrice: 415_000_000,
    discountPercent: 4,
    inStock: true,
    stockCount: 4,
    expressDelivery: true,
    warranty: '۱۸ ماهه هماهنگ + کد رجیستری همتا',
    badgeText: '۴٪ تخفیف · مونتاژ ویتنام',
    rating: 4.6,
    reviewCount: 3005,
    recommendPercent: 95,
    image:
      'https://dkstatics-public.digikala.com/digikala-products/c23b49b0be1c4ae5b2a3d7a3281d2f1731065243_1726037574.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    images: [
      'https://dkstatics-public.digikala.com/digikala-products/c23b49b0be1c4ae5b2a3d7a3281d2f1731065243_1726037574.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/88157b793d6917465ea6e47f66d3c23a0cd42fd2_1751272980.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/414219adb5184930327e4e15b0fdf7cb7c76fbb2_1708415472.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/05d7cdead4af1a3221bc05e098b91a81056bfb55_1705821691.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/c8d48d6e8837fbc7b4e89f7242574d96ad6f07c1_1705907614.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/bab3397fb599c050f24b9fa7277b708f0ccd6f42_1727516157.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/99adf3ff60680944eb80d1201791af5af6f64a67_1705751970.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/cac5338408efad4d09ce2c1df8e85b8845ff84f2_1705751970.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/df8fc9a87cfc58d9eee35c6b6a1c4f4e0bf89b17_1727515386.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/7ccb38d3b0c7ddbe1003f9f5a6037606da5f49a4_1705751971.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/3fae5851b41dc74716e01de5b9c50d040de65fbb_1705751972.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/2b95ff8f5246bfaa452a190e8fa880fb7ed78aef_1705751970.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/63109b2b1d62e5ced816f5e3dd6042b0faa93f07_1705751972.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/e43437f2536785a478e421eca9efb90050675962_1705821688.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/042f7e8d6d32811d9448d3638f1ee01c2d60a43f_1705907614.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    ],
    colorLabel: 'مشکی تیتانیوم',
    colors: [
      { id: 'midnight', name: 'مشکی تیتانیوم', hex: '#1e293b' },
      { id: 'titanium', name: 'خاکستری تیتانیوم', hex: '#9c9589' },
      { id: 'purple', name: 'بنفش تیتانیوم', hex: '#581c87' },
    ],
    storageOptions: [
      { label: '۲۵۶ گیگابایت', subtitle: 'رم ۱۲ گیگابایت · ساخت ویتنام', priceDelta: 0 },
      { label: '۵۱۲ گیگابایت', subtitle: 'رم ۱۲ گیگابایت', priceDelta: 24_000_000 },
    ],
    specs: {
      display: '۶.۸ اینچ Dynamic LTPO AMOLED 2X',
      displayDetails: '۱۲۰Hz · ۱۴۴۰×۳۱۲۰ · ۵۰۵ppi · ۲۶۰۰ نیت',
      chipset: 'Snapdragon 8 Gen 3',
      chipsetDetails: 'Adreno 750 · پشتیبانی از Galaxy AI و قلم S-Pen',
      camera: '۲۰۰ + ۵۰ + ۱۰ + ۱۲ MP',
      cameraDetails: 'زوم اپتیکال ۵x و ۳x · فیلمبرداری 8K@30fps · سلفی ۱۲ MP',
      battery: '۵۰۰۰ میلی‌آمپر ساعت',
      batteryDetails: 'فست شارژ ۴۵ وات · ۱۵ وات بی‌سیم Qi · ۴.۵ وات معکوس',
      storageDefault: '۲۵۶ گیگابایت',
      ram: '۱۲ گیگابایت',
      os: 'Android 14 · Galaxy AI',
    },
    customSpecs: [
      { label: 'کد مرجع دیجی‌کالا', value: 'DKP-13714776' },
      { label: 'کشور سازنده', value: 'ویتنام (Vietnam) · دو سیم‌کارت نانو 5G' },
      { label: 'ابعاد و وزن', value: '۸.۶×۷۹×۱۶۲.۳ میلی‌متر · ۲۳۳ گرم · فریم تیتانیوم' },
      { label: 'قلم و مقاومت', value: 'قلم داخلی S-Pen · مقاوم در برابر نفوذ آب' },
    ],
    priceUpdatedAt: '2026-11-30T08:00:00.000Z',
    isFeaturedDeal: true,
    isPopular: true,
    salesRank: 2,
    releaseOrder: 2,
  },
  {
    id: 'xiaomi-14-ultra',
    slug: 'xiaomi-14-ultra',
    nameFa:
      'گوشی موبایل شیائومی مدل 14 Ultra 5G دو سیم کارت ظرفیت 512 گیگابایت و رم 16 گیگابایت - پک گلوبال',
    nameEn:
      'Xiaomi 14 Ultra 5G Dual SIM 512GB And 16GB RAM Mobile Phone - Global Pack',
    modelName: 'Xiaomi 14 Ultra 5G · گلوبال',
    descriptionFa:
      'گوشی موبایل شیائومی مدل 14 Ultra 5G پک گلوبال با ظرفیت ۵۱۲ گیگابایت و رم ۱۶ گیگابایت، پرچمدار تخصصی عکاسی با همکاری مهندسی اپتیک لایکا (Leica) است. این دستگاه به بدنه چرمی با گواهی IP68، نمایشگر ۶.۷۳ اینچی LTPO AMOLED با تراکم ۵۲۲ پیکسل بر اینچ و روشنایی ۳۰۰۰ نیت، تراشه Snapdragon 8 Gen 3، دوربین چهارگانه ۵۰ مگاپیکسلی با لنزهای Leica Summilux و باتری ۵۰۰۰ میلی‌آمپرساعتی با شارژ سریع ۹۰ وات سیمی و ۸۰ وات بی‌سیم مجهز است.',
    editorialReview:
      'مقدمه و طراحی\nگوشی موبایل شیائومی مدل Xiaomi 14 Ultra 5G پک گلوبال یک پرچمدار کاملاً حرفه‌ای برای علاقه‌مندان به عکاسی و سخت‌افزار است. قاب پشتی با روکش چرم گیاهی مقاوم و فریم مستحکم در کنار استاندارد IP68 (مقاومت تا عمق ۱.۵ متری آب به مدت ۳۰ دقیقه) و شیشه محافظ Xiaomi Shield Glass ترکیبی لوکس و بادوام پدید آورده است.\n\nنمایشگر و سخت‌افزار\nنمایشگر ۶.۷۳ اینچی LTPO AMOLED با رزولوشن ۱۴۴۰×۳۲۰۰ پیکسل، تراکم ۵۲۲ پیکسل بر اینچ، نرخ نوسازی ۱۲۰ هرتز، پشتیبانی از Dolby Vision و +HDR10 و حداکثر روشنایی ۳۰۰۰ نیت شفافیت خیره‌کننده‌ای دارد. تراشه ۴ نانومتری Snapdragon 8 Gen 3 به همراه پردازنده گرافیکی Adreno 750، رم ۱۶ گیگابایتی و ۵۱۲ گیگابایت حافظه داخلی اجرای بی‌نقص و پایدار سنگین‌ترین پردازش‌ها را تضمین می‌کند.\n\nدوربین چهارگانه ۵۰ مگاپیکسلی لایکا و باتری\nسیستم دوربین چهارگانه ساخت شرکت لایکا شامل حسگر اصلی ۱ اینچی ۵۰ مگاپیکسلی با دیافراگم متغیر f/1.63 تا f/4.0 و OIS، تله‌فوتو ۵۰ مگاپیکسلی با زوم ۳.۲ برابری، پریسکوپ تله‌فوتو ۵۰ مگاپیکسلی با زوم اپتیکال ۵ برابری و لنز اولتراواید ۱۲۲ درجه‌ای ۵۰ مگاپیکسلی با پشتیبانی از فیلمبرداری 8K@30fps و 4K@120fps Dolby Vision است. باتری ۵۰۰۰ میلی‌آمپرساعتی با شارژ سریع ۹۰ وات سیمی (شارژ کامل در ۳۳ دقیقه)، ۸۰ وات بی‌سیم و ۱۰ وات معکوس به همراه شارژر و قاب داخل جعبه عرضه می‌شود.',
    brand: 'Xiaomi',
    category: 'phones',
    price: 148_900_000,
    originalPrice: 156_900_000,
    discountPercent: 5,
    inStock: true,
    stockCount: 4,
    expressDelivery: true,
    warranty: '۱۸ ماهه شرکتی + کد رجیستری همتا',
    badgeText: '۵٪ تخفیف · پک گلوبال لایکا',
    rating: 4.9,
    reviewCount: 43,
    recommendPercent: 96,
    image:
      'https://dkstatics-public.digikala.com/digikala-products/7e88ddb8f4f51e96a3d45f961437f89b49bb099f_1718020585.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    images: [
      'https://dkstatics-public.digikala.com/digikala-products/7e88ddb8f4f51e96a3d45f961437f89b49bb099f_1718020585.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/69e8f6aa42e3b64102c8a2b8640108d03c16e44d_1718020585.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/3993d5a43d9d0eecc24317421a2abe6dc34ad5f9_1718020586.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/053e454a942d65d609d31787ff371b301c5712fc_1718020586.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/80361e5b8004e5126bf6b2c87398ed961b528395_1718020586.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/aad25f18db19084d95c91337a05f1aa1bad1fc11_1718020586.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/b5706fe923d91eb7c15d66087ce0f6e17a322d06_1735992119.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/5f110c40e5fad6a70c22f786c4640a96463a7a9f_1736750529.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/8799aa2f936a669df37f379949d70eb8e0331d59_1736750531.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/4a4aa118c58a0214be218dff605f4c6c2b487933_1736750530.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/2b53d62ee76657780ca30acb05eeadddc0e3498f_1736750531.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    ],
    colorLabel: 'مشکی چرمی',
    colors: [
      { id: 'midnight', name: 'مشکی چرمی', hex: '#1f2937' },
      { id: 'silver', name: 'سفید', hex: '#e2e8f0' },
    ],
    storageOptions: [{ label: '۵۱۲ گیگابایت', subtitle: 'رم ۱۶ گیگابایت · پک گلوبال', priceDelta: 0 }],
    specs: {
      display: '۶.۷۳ اینچ LTPO AMOLED',
      displayDetails: '۱۲۰Hz · ۱۴۴۰×۳۲۰۰ · ۵۲۲ppi · ۳۰۰۰ نیت · Dolby Vision',
      chipset: 'Snapdragon 8 Gen 3 (۴nm)',
      chipsetDetails: 'Adreno 750 · سیستم خنک‌کننده IceLoop',
      camera: '۵۰ + ۵۰ + ۵۰ + ۵۰ MP Leica',
      cameraDetails: 'سنسور ۱ اینچی · زوم ۳.۲x و ۵x · سلفی ۳۲ MP',
      battery: '۵۰۰۰ میلی‌آمپر ساعت',
      batteryDetails: 'فست شارژ ۹۰ وات سیمی (۳۳ دقیقه) · ۸۰ وات بی‌سیم',
      storageDefault: '۵۱۲ گیگابایت',
      ram: '۱۶ گیگابایت',
      os: 'Android 14 · HyperOS گلوبال',
    },
    customSpecs: [
      { label: 'کد مرجع دیجی‌کالا', value: 'DKP-15744927' },
      { label: 'ریجن و اقلام همراه', value: 'پک گلوبال (Global Pack) · شارژر ۹۰ وات + کابل USB + قاب ژله‌ای' },
      { label: 'مقاومت و بدنه', value: 'گواهی IP68 · شیشه Xiaomi Shield Glass · قاب پشت چرم' },
      { label: 'فیلمبرداری و صدا', value: '8K@30fps · 4K@120fps Dolby Vision · صدای 24-bit/192kHz Hi-Res' },
    ],
    priceUpdatedAt: '2026-11-30T08:00:00.000Z',
    isFeaturedDeal: false,
    isPopular: true,
    salesRank: 4,
    releaseOrder: 3,
  },
  {
    id: 'iphone-15-pro',
    slug: 'iphone-15-pro',
    nameFa: 'گوشی موبایل اپل مدل iPhone 15 Pro تیتانیوم',
    nameEn: 'Apple iPhone 15 Pro 256GB ZAA Dual SIM',
    brand: 'Apple',
    category: 'phones',
    price: 78_500_000,
    originalPrice: 82_000_000,
    discountPercent: 4,
    inStock: true,
    stockCount: 6,
    expressDelivery: true,
    warranty: '۱۸ ماهه مدیا پردازش',
    badgeText: 'پرفروش',
    rating: 4.8,
    reviewCount: 190,
    recommendPercent: 95,
    image: '',
    colorLabel: 'تیتانیوم طبیعی',
    colors: [
      { id: 'titanium', name: 'تیتانیوم طبیعی', hex: '#9c9589' },
      { id: 'midnight', name: 'آبی تیتانیوم', hex: '#1e293b' },
    ],
    storageOptions: [
      { label: '۲۵۶ گیگابایت', subtitle: 'دو سیم‌کارت ZAA', priceDelta: 0 },
      { label: '۱۲۸ گیگابایت', subtitle: 'نسخه پایه', priceDelta: -8_000_000 },
    ],
    specs: {
      display: '۶.۱ اینچ Super Retina XDR',
      displayDetails: '۱۲۰Hz ProMotion',
      chipset: 'Apple A17 Pro',
      chipsetDetails: 'پردازنده ۶ هسته‌ای',
      camera: '۴۸ + ۱۲ + ۱۲ MP',
      cameraDetails: 'زوم اپتیکال ۳ برابری',
      battery: '۳۲۷۴ میلی‌آمپر',
      batteryDetails: 'پورت Type-C',
      storageDefault: '۲۵۶ گیگابایت',
      ram: '۸ گیگ',
      os: 'iOS 18',
    },
    isPopular: true,
    salesRank: 3,
    releaseOrder: 4,
  },
  {
    id: 'galaxy-a55-5g',
    slug: 'galaxy-a55-5g',
    nameFa: 'گوشی موبایل سامسونگ مدل Galaxy A55 5G دو سیم‌کارت',
    nameEn: 'Samsung Galaxy A55 5G 256GB',
    brand: 'Samsung',
    category: 'phones',
    price: 20_600_000,
    originalPrice: 21_800_000,
    discountPercent: 5,
    inStock: true,
    stockCount: 14,
    expressDelivery: true,
    warranty: '۱۸ ماهه داریا همراه',
    badgeText: '۵٪ تخفیف',
    rating: 4.7,
    reviewCount: 210,
    recommendPercent: 93,
    image: '',
    colorLabel: 'یاسی روشن',
    colors: [
      { id: 'purple', name: 'یاسی روشن', hex: '#a855f7' },
      { id: 'midnight', name: 'سرمه‌ای تیره', hex: '#1e293b' },
    ],
    storageOptions: [
      { label: '۲۵۶ گیگابایت', subtitle: 'رم ۸ گیگابایت', priceDelta: 0 },
      { label: '۱۲۸ گیگابایت', subtitle: 'رم ۸ گیگابایت', priceDelta: -1_900_000 },
    ],
    specs: {
      display: '۶.۶ اینچ Super AMOLED',
      displayDetails: '۱۲۰Hz · گوریلا گلس ویکتوس',
      chipset: 'Exynos 1480',
      chipsetDetails: 'معماری ۴ نانومتری',
      camera: '۵۰ + ۱۲ + ۵ MP',
      cameraDetails: 'لرزشگیر اپتیکال OIS',
      battery: '۵۰۰۰ میلی‌آمپر',
      batteryDetails: 'شارژ سریع ۲۵ وات',
      storageDefault: '۲۵۶ گیگابایت',
      ram: '۸ گیگ',
      os: 'Android 14',
    },
    isPopular: true,
    salesRank: 5,
    releaseOrder: 5,
  },
  {
    id: 'poco-x6-pro-5g',
    slug: 'poco-x6-pro-5g',
    nameFa: 'گوشی موبایل شیائومی مدل POCO X6 Pro 5G ظرفیت ۵۱۲',
    nameEn: 'Xiaomi Poco X6 Pro 5G 512GB RAM 12',
    brand: 'Xiaomi',
    category: 'phones',
    price: 18_900_000,
    originalPrice: 19_700_000,
    discountPercent: 4,
    inStock: true,
    stockCount: 9,
    expressDelivery: true,
    warranty: '۱۸ ماهه شرکتی',
    badgeText: 'گیمینگ اقتصادی',
    rating: 4.8,
    reviewCount: 84,
    recommendPercent: 92,
    image: '',
    colorLabel: 'مشکی اسپرت',
    colors: [
      { id: 'midnight', name: 'مشکی اسپرت', hex: '#1e293b' },
      { id: 'gold', name: 'زرد ریسینگ', hex: '#d4af37' },
    ],
    storageOptions: [{ label: '۵۱۲ گیگابایت', subtitle: 'رم ۱۲ گیگابایت', priceDelta: 0 }],
    specs: {
      display: '۶.۶۷ اینچ Flow AMOLED',
      displayDetails: '۱۲۰Hz · رزولوشن 1.5K',
      chipset: 'Dimensity 8300 Ultra',
      chipsetDetails: 'مناسب بازی‌های سنگین',
      camera: '۶۴ + ۸ + ۲ MP',
      cameraDetails: 'لرزشگیر OIS',
      battery: '۵۰۰۰ میلی‌آمپر',
      batteryDetails: 'شارژر ۶۷ وات توربو داخل جعبه',
      storageDefault: '۵۱۲ گیگابایت',
      ram: '۱۲ گیگ',
      os: 'HyperOS',
    },
    isPopular: true,
    salesRank: 6,
    releaseOrder: 6,
  },
  {
    id: 'airpods-pro-2-usbc',
    slug: 'airpods-pro-2-usbc',
    nameFa:
      'هدفون بلوتوثی اپل مدل AirPods Pro 2nd Generation با نویز کنسلینگ فعال (ANC)، نویز کنسلینگ میکروفون (ENC)، درگاه شارژ USB Type-C و قابلیت شارژ بی‌سیم',
    nameEn: 'Apple AirPods Pro 2nd Generation Type-C Bluetooth Headphones',
    modelName: 'AirPods Pro 2nd Gen USB-C',
    descriptionFa:
      'هدفون بلوتوثی اپل مدل AirPods Pro 2nd Generation نسخه USB-C مجهز به تراشه Apple H2 با حذف نویز فعال (ANC) دو برابر قوی‌تر تا ۴۸,۰۰۰ بار در ثانیه، حذف نویز میکروفون (ENC) دوگانه Beamforming، حالت Adaptive Transparency و Adaptive EQ، تراشه U1 و اسپیکر داخلی در محفظه شارژ برای Find My، شارژ بی‌سیم MagSafe و استاندارد مقاومت در برابر رطوبت و عرق IPX4 است.',
    editorialReview:
      'بررسی AirPods Pro 2nd Generation Type-C\nنسخه جدید ایرپاد پرو ۲ با درگاه USB Type-C علاوه بر تغییر پورت شارژ، ترکیبی کامل از ارگونومی دقیق با سرگوشی‌های سیلیکونی در ۴ سایز و کیفیت صدای استودیویی را ارائه می‌دهد.\n\nتراشه Apple H2 و حذف نویز دو برابری\nتراشه قدرتمند H2 میزان حذف نویز فعال (ANC) را نسبت به نسل اول تا دو برابر بهبود داده و تا ۴۸,۰۰۰ بار در ثانیه صدای محیط را پردازش و خنثی می‌کند. همچنین میکروفون دوگانه Beamforming با فناوری ENC و قابلیت Conversation Awareness هنگام شروع مکالمه به‌صورت هوشمند صدای موسیقی را کاهش داده و صدای فرد مقابل را شفاف‌تر منتقل می‌کند.\n\nکیس شارژ هوشمند و شارژدهی\nمحفظه شارژ مجهز به تراشه U1 و اسپیکر داخلی برای ردیابی دقیق در شبکه Find My بوده و از استاندارد مقاومت IPX4 در برابر عرق و رطوبت پشتیبانی می‌کند. هر بار شارژ گوشی‌ها تا ۶ ساعت پخش موسیقی و تا ۴.۵ ساعت مکالمه را پوشش می‌دهد و همراه با کیس شارژ بی‌سیم/USB-C مجموعاً تا ۳۰ ساعت شارژدهی دارد.',
    brand: 'Apple',
    category: 'audio',
    price: 55_690_000,
    discountPercent: 0,
    inStock: true,
    stockCount: 11,
    expressDelivery: true,
    warranty: '۱۸ ماهه شرکتی با ضمانت اصالت اپل',
    badgeText: 'ANC دوگانه · USB-C و MagSafe',
    rating: 4.5,
    reviewCount: 1556,
    recommendPercent: 95,
    image:
      'https://dkstatics-public.digikala.com/digikala-products/306bc86010b379789efd00415d9103cc70d4f48a_1786533654.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    images: [
      'https://dkstatics-public.digikala.com/digikala-products/306bc86010b379789efd00415d9103cc70d4f48a_1786533654.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    ],
    colorLabel: 'سفید',
    colors: [{ id: 'white-1', name: 'سفید', hex: '#FFFFFF' }],
    storageOptions: [{ label: 'نسخه USB-C', subtitle: 'کیس MagSafe + اسپیکر Find My', priceDelta: 0 }],
    specs: {
      display: 'محفظه شارژ هوشمند USB-C',
      displayDetails: 'تراشه U1 + اسپیکر داخلی Find My · ۵۰.۸ گرم',
      chipset: 'Apple H2',
      chipsetDetails: 'حذف نویز فعال ۲ برابری (ANC) + میکروفون دوگانه ENC Beamforming',
      camera: 'کنترل لمسی ساقه + تشخیص پوست',
      cameraDetails: 'Adaptive Transparency · Adaptive EQ · مقاومت IPX4',
      battery: '۶ ساعت پخش (۳۰ ساعت با کیس)',
      batteryDetails: '۴.۵ ساعت مکالمه · شارژ باسیم USB-C و بی‌سیم MagSafe',
      storageDefault: 'پورت Type-C',
      ram: 'بلوتوث ۵.۳',
      os: 'سازگار با iOS، macOS و اندروید',
    },
    customSpecs: [
      { label: 'کد مرجع دیجی‌کالا', value: 'DKP-12946785' },
      { label: 'فناوری حذف نویز', value: 'ANC تا ۴۸,۰۰۰ بار در ثانیه + ENC میکروفون Beamforming' },
      { label: 'اقلام همراه', value: '۴ جفت سرگوشی سیلیکونی (XS/S/M/L) · کابل USB-C · دفترچه' },
      { label: 'مقاومت و ابعاد', value: 'گواهی IPX4 مقاوم در برابر رطوبت و عرق · وزن هر گوشی ۵.۳ گرم' },
    ],
    priceUpdatedAt: '2026-11-30T08:00:00.000Z',
    isFeaturedDeal: true,
    salesRank: 7,
    releaseOrder: 7,
  },
  {
    id: 'apple-watch-ultra-2',
    slug: 'apple-watch-ultra-2',
    nameFa:
      'ساعت هوشمند اپل مدل Ultra 2 2024 Black Titanium Case Milanese Loop 49mm',
    nameEn:
      'Apple Ultra 2 2024 Black Titanium Case Milanese Loop 49mm Smart Watch',
    modelName: 'Watch Ultra 2 Black Titanium 49mm',
    descriptionFa:
      'ساعت هوشمند اپل واچ اولترا ۲ نسخه ۲۰۲۴ با قاب تیتانیوم مشکی ۴۹ میلی‌متری و بند Milanese Loop، مجهز به نمایشگر ۱.۹۲ اینچی Retina LTPO OLED با رزولوشن ۴۱۰×۵۰۲ و روشنایی ۳۰۰۰ نیت، شیشه محافظ یاقوت کبود، پردازنده Apple S9، حافظه داخلی ۶۴ گیگابایت، پایش اکسیژن خون و مکالمه بلوتوثی و باتری ۵۴۲ میلی‌آمپرساعتی مناسب ورزش‌های حرفه‌ای و ماجراجویی است.',
    editorialReview:
      'بررسی Apple Watch Ultra 2 Black Titanium Case Milanese Loop 49mm\nاپل واچ اولترا ۲ نسخه ۲۰۲۴ با قاب تیتانیوم مشکی مات ۴۹ میلی‌متری و بند میلانی (Milanese Loop) برای ورزشکاران، کوهنوردان و کاربران حرفه‌ای طراحی شده که به دنبال بالاترین دوام و خوانایی صفحه هستند.\n\nطراحی و نمایشگر ۳۰۰۰ نیتی\nبدنه تیتانیومی با ابعاد ۱۴.۴×۴۴×۴۹ میلی‌متر و وزن ۶۱.۴ گرم با شیشه محافظ یاقوت کبود (Sapphire) ترکیب شده است. نمایشگر ۱.۹۲ اینچی Retina LTPO OLED با وضوح ۴۱۰×۵۰۲ پیکسل، تراکم ۳۳۸ پیکسل بر اینچ و حداکثر روشنایی ۳۰۰۰ نیت زیر تابش مستقیم خورشید کاملاً خواناست.\n\nتراشه S9، قابلیت‌های ورزشی و باتری\nتراشه Apple S9 در کنار ۶۴ گیگابایت حافظه داخلی امکان اجرای روان برنامه‌ها، کنترل موسیقی، مکالمه از طریق بلوتوث و پایش سطح اکسیژن خون را فراهم می‌کند. این مدل با آیفون XS و جدیدتر (مجهز به iOS 18 به بالا) سازگار بوده و به باتری لیتیوم‌یون ۵۴۲ میلی‌آمپرساعتی مجهز شده است.',
    brand: 'Apple',
    category: 'smartwatches',
    price: 168_900_000,
    originalPrice: 179_500_000,
    discountPercent: 6,
    inStock: true,
    stockCount: 3,
    expressDelivery: true,
    warranty: '۱۸ ماهه داریا همراه پایتخت',
    badgeText: '۶٪ تخفیف · تیتانیوم مشکی ۲۰۲۴',
    rating: 4.9,
    reviewCount: 53,
    recommendPercent: 97,
    image:
      'https://dkstatics-public.digikala.com/digikala-products/285b9719c1f0d1924c8ef599a4a8c611300fd576_1737820297.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    images: [
      'https://dkstatics-public.digikala.com/digikala-products/285b9719c1f0d1924c8ef599a4a8c611300fd576_1737820297.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/5cbf9eeef0ae64c0742aa314b110d403d1abdd73_1737820297.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/5a2c525c497b1d35d6553e4038dd516a4d0174f3_1737820297.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/52da3436fc765d4482c21794d33115f033464b6d_1737820297.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
      'https://dkstatics-public.digikala.com/digikala-products/00027be45aa47592a6b4993539ef3d70f692d52b_1737820297.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90',
    ],
    colorLabel: 'تیتانیوم مشکی',
    colors: [{ id: 'black-titanium', name: 'تیتانیوم مشکی', hex: '#1e293b' }],
    storageOptions: [
      { label: '۴۹ میلی‌متر · Milanese Loop', subtitle: 'تیتانیوم مشکی ۲۰۲۴ · ۶۴ گیگابایت', priceDelta: 0 },
    ],
    specs: {
      display: '۱.۹۲ اینچ Retina LTPO OLED',
      displayDetails: '۴۱۰×۵۰۲ · ۳۳۸ppi · روشنایی ۳۰۰۰ نیت · شیشه یاقوت',
      chipset: 'Apple S9 SiP',
      chipsetDetails: '۶۴ گیگابایت حافظه داخلی · کنترل با ژست Double Tap',
      camera: 'پایش ورزش، اکسیژن خون و مکالمه',
      cameraDetails: 'GPS دوفرکانسه · کنترل موسیقی و سلامت',
      battery: '۵۴۲ میلی‌آمپر ساعت',
      batteryDetails: 'لیتیوم‌یون · شارژدهی طولانی تا ۷۲ ساعت',
      storageDefault: '۶۴ گیگابایت',
      ram: 'بند Milanese Loop قابل تعویض',
      os: 'watchOS · سازگار با iOS 18 به بالا',
    },
    customSpecs: [
      { label: 'کد مرجع دیجی‌کالا', value: 'DKP-18123659' },
      { label: 'ابعاد و وزن قاب', value: '۱۴.۴×۴۴×۴۹ میلی‌متر · ۶۱.۴ گرم' },
      { label: 'جنس بدنه و شیشه', value: 'قاب تیتانیوم مشکی · شیشه یاقوت کبود' },
      { label: 'سازگاری و بند', value: 'سازگار با آیفون XS به بعد (iOS 18+) · قابلیت تعویض بند' },
    ],
    priceUpdatedAt: '2026-11-30T08:00:00.000Z',
    isFeaturedDeal: true,
    salesRank: 8,
    releaseOrder: 8,
  },
  {
    id: 'anker-prime-powerbank-24000',
    slug: 'anker-prime-powerbank-24000',
    nameFa: 'پاوربانک ۲۴۰۰۰ انکر مدل Prime با توان خروجی 140W',
    nameEn: 'Anker 737 Power Bank (PowerCore 24K) 140W GaN',
    brand: 'Anker',
    category: 'chargers',
    price: 6_970_000,
    originalPrice: 8_500_000,
    discountPercent: 18,
    inStock: true,
    stockCount: 5,
    expressDelivery: true,
    warranty: '۱۸ ماهه گارانتی تعویض انکر',
    badgeText: '۱۸٪ تخفیف',
    rating: 4.9,
    reviewCount: 92,
    recommendPercent: 96,
    image: '',
    colorLabel: 'خاکستری متالیک',
    colors: [{ id: 'midnight', name: 'خاکستری متالیک', hex: '#334155' }],
    storageOptions: [{ label: '۲۴۰۰۰ میلی‌آمپر', subtitle: 'نمایشگر دیجیتال', priceDelta: 0 }],
    specs: {
      display: 'نمایشگر دیجیتال هوشمند',
      displayDetails: 'نمایش لحظه‌ای توان وات',
      chipset: 'PowerIQ 3.0 + PD 3.1',
      chipsetDetails: 'پشتیبانی شارژ مک‌بوک',
      camera: '۲ پورت USB-C + ۱ USB-A',
      cameraDetails: 'توزیع هوشمند انرژی',
      battery: '۲۴۰۰۰ میلی‌آمپر',
      batteryDetails: 'توان خروجی ۱۴۰ وات',
      storageDefault: '۲۴۰۰۰ میلی‌آمپر',
      ram: '۸ گیگ',
      os: 'ActiveShield 2.0',
    },
    isFeaturedDeal: true,
    salesRank: 9,
    releaseOrder: 9,
  },
  {
    id: 'anker-gan-65w-charger',
    slug: 'anker-gan-65w-charger',
    nameFa: 'آداپتور شارژ سریع ۶۵ وات انکر سری GaNPrime',
    nameEn: 'Anker Nano II 65W GaN Fast Charger USB-C',
    brand: 'Anker',
    category: 'chargers',
    price: 2_890_000,
    originalPrice: 3_200_000,
    discountPercent: 10,
    inStock: true,
    stockCount: 20,
    expressDelivery: true,
    warranty: '۱۸ ماهه گارانتی رسمی',
    badgeText: 'تاییدیه MFi',
    rating: 4.8,
    reviewCount: 130,
    recommendPercent: 97,
    image: '',
    colorLabel: 'سرمه‌ای متالیک',
    colors: [{ id: 'midnight', name: 'سرمه‌ای متالیک', hex: '#1e293b' }],
    storageOptions: [{ label: '۶۵ وات', subtitle: 'تکنولوژی GaN', priceDelta: 0 }],
    specs: {
      display: 'ابعاد فوق‌العاده جمع‌وجور',
      displayDetails: 'پلاگ تاشو',
      chipset: 'تراشه GaN II',
      chipsetDetails: 'کاهش حرارت ۳۰ درصدی',
      camera: 'پورت Type-C پرسرعت',
      cameraDetails: 'سازگار با آیفون، سامسونگ و لپ‌تاپ',
      battery: 'توان خروجی ۶۵ وات',
      batteryDetails: 'محافظت نوسان برق',
      storageDefault: '۶۵ وات',
      ram: '۸ گیگ',
      os: 'PowerIQ 4.0',
    },
    salesRank: 10,
    releaseOrder: 10,
  },
  {
    id: 'ipad-pro-m4-11',
    slug: 'ipad-pro-m4-11',
    nameFa: 'تبلت اپل مدل iPad Pro M4 2024 ظرفیت ۲۵۶ گیگابایت',
    nameEn: 'Apple iPad Pro 11-inch M4 Tandem OLED 256GB',
    brand: 'Apple',
    category: 'tablets',
    price: 68_400_000,
    originalPrice: 71_000_000,
    discountPercent: 4,
    inStock: true,
    stockCount: 4,
    expressDelivery: true,
    warranty: '۱۸ ماهه آواژنگ سرویس',
    badgeText: 'تراشه M4',
    rating: 4.9,
    reviewCount: 34,
    recommendPercent: 98,
    image: '',
    colorLabel: 'مشکی فضایی',
    colors: [
      { id: 'midnight', name: 'مشکی فضایی', hex: '#1e293b' },
      { id: 'silver', name: 'نقره‌ای', hex: '#e2e8f0' },
    ],
    storageOptions: [
      { label: '۲۵۶ گیگابایت', subtitle: 'Wi-Fi', priceDelta: 0 },
      { label: '۵۱۲ گیگابایت', subtitle: 'Wi-Fi', priceDelta: 11_000_000 },
    ],
    specs: {
      display: '۱۱ اینچ Tandem OLED',
      displayDetails: '۱۲۰Hz Ultra Retina XDR',
      chipset: 'Apple M4',
      chipsetDetails: 'موتور عصبی قدرتمند',
      camera: '۱۲ مگاپیکسل + LiDAR',
      cameraDetails: 'فیلمبرداری ProRes',
      battery: '۱۰ ساعت کار مداوم',
      batteryDetails: 'ضخامت ۵.۳ میلی‌متر',
      storageDefault: '۲۵۶ گیگابایت',
      ram: '۸ گیگ',
      os: 'iPadOS 18',
    },
    salesRank: 11,
    releaseOrder: 11,
  },
  {
    id: 'magsafe-clear-case-16pm',
    slug: 'magsafe-clear-case-16pm',
    nameFa: 'قاب محافظ شفاف مگ‌سیف اصل آیفون ۱۶ پرو مکس',
    nameEn: 'Apple Clear Case with MagSafe for iPhone 16 Pro Max',
    brand: 'Apple',
    category: 'cases',
    price: 3_250_000,
    originalPrice: 3_500_000,
    discountPercent: 7,
    inStock: true,
    stockCount: 18,
    expressDelivery: true,
    warranty: 'تضمین اصالت اورجینال',
    badgeText: 'اورجینال',
    rating: 4.7,
    reviewCount: 41,
    recommendPercent: 91,
    image: '',
    colorLabel: 'شفاف کریستالی',
    colors: [{ id: 'silver', name: 'شفاف کریستالی', hex: '#f8fafc' }],
    storageOptions: [{ label: 'آیفون ۱۶ پرو مکس', subtitle: 'سازگار با Camera Control', priceDelta: 0 }],
    specs: {
      display: 'پلی‌کربنات مقاوم در برابر زردشدگی',
      displayDetails: 'پوشش ضد خش',
      chipset: 'حلقه آهنربایی MagSafe',
      chipsetDetails: 'شارژ بی‌سیم ۱۵ وات',
      camera: 'لبه برجسته محافظ لنز',
      cameraDetails: 'پوشش یاقوت روی دکمه دوربین',
      battery: 'طراحی فوق باریک',
      batteryDetails: 'نصب آسان',
      storageDefault: '۱۲۸ گیگابایت',
      ram: '۸ گیگ',
      os: 'لوازم جانبی اپل',
    },
    salesRank: 12,
    releaseOrder: 12,
  },
  {
    id: 'poco-cooler-gaming-kit',
    slug: 'poco-cooler-gaming-kit',
    nameFa: 'فن خنک‌کننده مغناطیسی موبایل و تریگر گیمینگ حرفه‌ای',
    nameEn: 'Magnetic Peltier Phone Cooler + Pro Gaming Triggers',
    brand: 'Xiaomi',
    category: 'gaming',
    price: 2_450_000,
    originalPrice: 2_900_000,
    discountPercent: 15,
    inStock: true,
    stockCount: 8,
    expressDelivery: true,
    warranty: '۱۲ ماهه تسکو سرویس',
    badgeText: '۱۵٪ تخفیف',
    rating: 4.8,
    reviewCount: 29,
    recommendPercent: 93,
    image: '',
    colorLabel: 'مشکی مات',
    colors: [{ id: 'midnight', name: 'مشکی مات', hex: '#0f172a' }],
    storageOptions: [{ label: 'نسخه Pro مگنتی', subtitle: 'نمایشگر دما', priceDelta: 0 }],
    specs: {
      display: 'نمایشگر دیجیتال دما',
      displayDetails: 'کاهش دما تا ۱۸ درجه',
      chipset: 'تراشه خنک‌کننده TEC Peltier',
      chipsetDetails: 'کم‌صدا زیر ۲۸ دسی‌بل',
      camera: 'پشتیبانی مگ‌سیف و گیره',
      cameraDetails: 'نورپردازی RGB قابل تنظیم',
      battery: 'تغذیه USB-C مستقیم',
      batteryDetails: 'توان ۱۵ وات',
      storageDefault: '۱۲۸ گیگابایت',
      ram: '۸ گیگ',
      os: 'مناسب آیفون و اندروید',
    },
    salesRank: 13,
    releaseOrder: 13,
  },
  {
    id: 'iphone-15-pro-blue-oos',
    slug: 'iphone-15-pro-blue-oos',
    nameFa: 'گوشی موبایل اپل مدل iPhone 15 Pro تیتانیوم آبی ۱۲۸ گیگابایت',
    nameEn: 'Apple iPhone 15 Pro 128GB Blue Titanium',
    brand: 'Apple',
    category: 'phones',
    price: 64_200_000,
    inStock: false,
    stockCount: 0,
    expressDelivery: false,
    warranty: '۱۸ ماهه هماهنگ',
    badgeText: 'ناموجود در انبار',
    rating: 4.8,
    reviewCount: 87,
    recommendPercent: 94,
    image: '',
    colorLabel: 'آبی تیتانیوم',
    colors: [{ id: 'midnight', name: 'آبی تیتانیوم', hex: '#1e293b' }],
    storageOptions: [{ label: '۱۲۸ گیگابایت', subtitle: 'تک سیم‌کارت', priceDelta: 0 }],
    specs: {
      display: '۶.۱ اینچ Super Retina XDR',
      displayDetails: '۱۲۰Hz ProMotion',
      chipset: 'Apple A17 Pro',
      chipsetDetails: '۳ نانومتری',
      camera: '۴۸ + ۱۲ + ۱۲ MP',
      cameraDetails: 'زوم اپتیکال ۳x',
      battery: '۳۲۷۴ میلی‌آمپر',
      batteryDetails: 'MagSafe',
      storageDefault: '۱۲۸ گیگابایت',
      ram: '۸ گیگ',
      os: 'iOS 18',
    },
    salesRank: 14,
    releaseOrder: 14,
  },
  ...DIGIKALA_EXTRA_PRODUCTS,
];

export const VALID_STOCK_MOVEMENT_TYPES: StockMovementType[] = [
  'opening_balance',
  'purchase_inflow',
  'order_sale',
  'customer_return',
  'transfer_out',
  'transfer_in',
  'inventory_adjustment',
];

export const DEFAULT_DEV_ROLES: AuthRoleDTO[] = [
  {
    id: 'role-customer',
    name: 'customer',
    titleFa: 'مشتری فروشگاه',
    description: 'دسترسی استاندارد خریدار برای سفارش، آدرس‌ها و علاقه‌مندی‌ها',
    isSystem: true,
  },
  {
    id: 'role-admin',
    name: 'admin',
    titleFa: 'مدیر کل فروشگاه',
    description: 'دسترسی کامل به محصولات، انبارها، سفارش‌ها، کاربران و گزارش‌های ممیزی',
    isSystem: true,
  },
  {
    id: 'role-warehouse',
    name: 'warehouse_manager',
    titleFa: 'مدیر انبار و موجودی',
    description: 'ثبت ورود/خروج کالا، حواله‌های انبار و مدیریت موجودی تنوع‌ها (SKU)',
    isSystem: true,
  },
  {
    id: 'role-sales',
    name: 'sales_operator',
    titleFa: 'اپراتور فروش و پیگیری سفارش',
    description: 'بررسی سفارش‌ها، تغییر وضعیت ارسال و پاسخگویی به تیکت‌ها',
    isSystem: true,
  },
  {
    id: 'role-content',
    name: 'content_editor',
    titleFa: 'کارشناس محتوا و کاتالوگ',
    description: 'ویرایش مشخصات فنی، تصاویر، دسته‌بندی‌ها و برندها',
    isSystem: true,
  },
];

export const DEFAULT_DEV_WARRANTIES: WarrantyDTO[] = [
  {
    id: 'w-mediapardazesh-18',
    providerName: 'مدیا پردازش (۱۸ ماهه رسمی + کد همتا)',
    durationMonths: 18,
    coverageFa: '۱۸ ماه گارانتی رسمی شرکتی + تضمین اصالت و کد رجیستری سامانه همتا + ۷ روز ضمانت تعویض سخت‌افزاری',
    termsUrl: null,
    isActive: true,
  },
  {
    id: 'w-hamahang-18',
    providerName: 'هماهنگ (۱۸ ماهه رسمی)',
    durationMonths: 18,
    coverageFa: '۱۸ ماه گارانتی هماهنگ با پوشش قطعات اصلی و رجیستری قانونی همتا',
    termsUrl: null,
    isActive: true,
  },
  {
    id: 'w-daria-18',
    providerName: 'داریا همراه پایتخت (۱۸ ماهه)',
    durationMonths: 18,
    coverageFa: '۱۸ ماه گارانتی معتبر داریا همراه با شبکه خدمات پس از فروش سراسری',
    termsUrl: null,
    isActive: true,
  },
  {
    id: 'w-tesco-18',
    providerName: 'تسکو / حامی (۱۸ ماهه)',
    durationMonths: 18,
    coverageFa: '۱۸ ماه گارانتی رسمی قطعات و خدمات تخصصی شیائومی و لوازم جانبی',
    termsUrl: null,
    isActive: true,
  },
  {
    id: 'w-avajang-12',
    providerName: 'آواژنگ سرویس (۱۲ ماهه لوازم جانبی)',
    durationMonths: 12,
    coverageFa: '۱۲ ماه ضمانت تعویض و اصالت برای ایرپاد، شارژر GaN و پاوربانک‌های اورجینال',
    termsUrl: null,
    isActive: true,
  },
  {
    id: 'w-original',
    providerName: 'تضمین اصالت اورجینال شرکتی',
    durationMonths: 6,
    coverageFa: 'ضمانت اصالت و سلامت فیزیکی کالا در زمان تحویل برای قاب و محافظ صفحه',
    termsUrl: null,
    isActive: true,
  },
];

export const DEFAULT_DEV_ATTRIBUTES: AttributeDefinitionDTO[] = [
  { id: 'attr-screen-size', code: 'screen_size', nameFa: 'اندازه نمایشگر', nameEn: 'Screen Size', dataType: 'number', unit: 'اینچ', isFilterable: true, sortOrder: 1, categoryIds: ['phones', 'flagship-phones', 'tablets'] },
  { id: 'attr-refresh-rate', code: 'refresh_rate', nameFa: 'نرخ نوسازی نمایشگر', nameEn: 'Refresh Rate', dataType: 'number', unit: 'Hz', isFilterable: true, sortOrder: 2, categoryIds: ['phones', 'flagship-phones', 'tablets'] },
  { id: 'attr-chipset', code: 'chipset', nameFa: 'تراشه مرکزی', nameEn: 'Chipset', dataType: 'text', unit: null, isFilterable: true, sortOrder: 3, categoryIds: ['phones', 'flagship-phones', 'tablets'] },
  { id: 'attr-main-cam', code: 'main_camera_mp', nameFa: 'رزولوشن دوربین اصلی', nameEn: 'Main Camera', dataType: 'number', unit: 'مگاپیکسل', isFilterable: true, sortOrder: 4, categoryIds: ['phones', 'flagship-phones'] },
  { id: 'attr-battery', code: 'battery_mah', nameFa: 'ظرفیت باتری', nameEn: 'Battery Capacity', dataType: 'number', unit: 'میلی‌آمپر', isFilterable: true, sortOrder: 5, categoryIds: ['phones', 'flagship-phones', 'tablets'] },
  { id: 'attr-fast-charge', code: 'fast_charge_w', nameFa: 'توان شارژ سریع', nameEn: 'Fast Charging', dataType: 'number', unit: 'وات', isFilterable: true, sortOrder: 6, categoryIds: ['phones', 'flagship-phones', 'tablets'] },
  { id: 'attr-5g', code: 'network_5g', nameFa: 'پشتیبانی از شبکه 5G', nameEn: '5G Support', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 7, categoryIds: ['phones', 'flagship-phones'] },
  { id: 'attr-sim', code: 'sim_type', nameFa: 'نوع سیم‌کارت', nameEn: 'SIM Configuration', dataType: 'select', unit: null, isFilterable: true, sortOrder: 8, categoryIds: ['phones', 'flagship-phones'] },
  { id: 'attr-os', code: 'os', nameFa: 'سیستم‌عامل', nameEn: 'Operating System', dataType: 'select', unit: null, isFilterable: true, sortOrder: 9, categoryIds: ['phones', 'flagship-phones', 'tablets'] },
  { id: 'attr-ip', code: 'water_resistance', nameFa: 'مقاومت در برابر آب و گردوغبار', nameEn: 'Water Resistance', dataType: 'select', unit: null, isFilterable: true, sortOrder: 10, categoryIds: ['phones', 'flagship-phones', 'smartwatches', 'audio'] },
  // Smartwatches
  { id: 'attr-watch-case-size', code: 'watch_case_size', nameFa: 'سایز قاب ساعت', nameEn: 'Case Size', dataType: 'select', unit: null, isFilterable: true, sortOrder: 11, categoryIds: ['smartwatches'] },
  { id: 'attr-watch-display', code: 'watch_display_type', nameFa: 'نوع نمایشگر', nameEn: 'Watch Display Type', dataType: 'select', unit: null, isFilterable: true, sortOrder: 12, categoryIds: ['smartwatches'] },
  { id: 'attr-watch-os', code: 'watch_os', nameFa: 'سیستم‌عامل ساعت', nameEn: 'Watch OS', dataType: 'select', unit: null, isFilterable: true, sortOrder: 13, categoryIds: ['smartwatches'] },
  { id: 'attr-watch-bt-call', code: 'bluetooth_calling', nameFa: 'قابلیت مکالمه بلوتوثی', nameEn: 'Bluetooth Calling', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 14, categoryIds: ['smartwatches'] },
  { id: 'attr-watch-gps', code: 'gps_support', nameFa: 'مسیریاب GPS داخلی', nameEn: 'Built-in GPS', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 15, categoryIds: ['smartwatches'] },
  { id: 'attr-watch-ecg', code: 'health_ecg', nameFa: 'سنسور ECG و فشار خون', nameEn: 'ECG & Blood Pressure', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 16, categoryIds: ['smartwatches'] },
  { id: 'attr-watch-aod', code: 'always_on_display', nameFa: 'صفحه همیشه روشن (AOD)', nameEn: 'Always-on Display', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 17, categoryIds: ['smartwatches'] },
  // Audio
  { id: 'attr-audio-anc', code: 'anc_support', nameFa: 'حذف نویز فعال (ANC)', nameEn: 'Active Noise Cancellation', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 20, categoryIds: ['audio'] },
  { id: 'attr-audio-transp', code: 'transparency_mode', nameFa: 'پخش صدای محیطی', nameEn: 'Transparency Mode', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 21, categoryIds: ['audio'] },
  { id: 'attr-audio-bt', code: 'bluetooth_version', nameFa: 'نسخه بلوتوث', nameEn: 'Bluetooth Version', dataType: 'select', unit: null, isFilterable: true, sortOrder: 22, categoryIds: ['audio'] },
  { id: 'attr-audio-multi', code: 'multipoint_connect', nameFa: 'اتصال همزمان چند دستگاه', nameEn: 'Multipoint Connection', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 23, categoryIds: ['audio'] },
  // Chargers & Powerbanks
  { id: 'attr-chg-cap', code: 'powerbank_capacity_mah', nameFa: 'ظرفیت پاوربانک', nameEn: 'Powerbank Capacity', dataType: 'select', unit: null, isFilterable: true, sortOrder: 30, categoryIds: ['chargers'] },
  { id: 'attr-chg-watt', code: 'output_power_w', nameFa: 'توان خروجی', nameEn: 'Output Power', dataType: 'select', unit: null, isFilterable: true, sortOrder: 31, categoryIds: ['chargers'] },
  { id: 'attr-chg-cable', code: 'builtin_cable', nameFa: 'دارای کابل متصل داخلی', nameEn: 'Built-in Cable', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 32, categoryIds: ['chargers'] },
  { id: 'attr-chg-disp', code: 'digital_display', nameFa: 'نمایشگر دیجیتال شارژ', nameEn: 'Digital Display', dataType: 'boolean', unit: null, isFilterable: true, sortOrder: 33, categoryIds: ['chargers'] },
];

export function mergeDefaultAttributeDefinitions(
  dbAttributes: AttributeDefinitionDTO[],
  categoryId?: string
): AttributeDefinitionDTO[] {
  const defaultByCode = new Map(DEFAULT_DEV_ATTRIBUTES.map((d) => [d.code.toLowerCase(), d]));
  const seenCodes = new Set<string>();
  const merged: AttributeDefinitionDTO[] = [];

  for (const attr of dbAttributes) {
    const codeKey = attr.code.toLowerCase();
    seenCodes.add(codeKey);
    const builtIn = defaultByCode.get(codeKey);
    if (builtIn) {
      const mergedCats = Array.from(
        new Set([...(attr.categoryIds || []), ...(builtIn.categoryIds || [])])
      );
      merged.push({
        ...attr,
        isFilterable: builtIn.code === 'water_resistance' ? true : attr.isFilterable,
        categoryIds: mergedCats,
      });
    } else {
      merged.push({
        ...attr,
        categoryIds: attr.categoryIds ? [...attr.categoryIds] : [],
      });
    }
  }

  for (const builtIn of DEFAULT_DEV_ATTRIBUTES) {
    if (!seenCodes.has(builtIn.code.toLowerCase())) {
      merged.push({
        ...builtIn,
        categoryIds: builtIn.categoryIds ? [...builtIn.categoryIds] : [],
      });
    }
  }

  merged.sort((a, b) => a.sortOrder - b.sortOrder);

  if (categoryId && categoryId.trim()) {
    const cleanCat = categoryId.trim().toLowerCase();
    return merged.filter(
      (a) =>
        !a.categoryIds ||
        a.categoryIds.length === 0 ||
        a.categoryIds.some((c) => c.toLowerCase() === cleanCat)
    );
  }
  return merged;
}

export const DEFAULT_DEV_WAREHOUSES: WarehouseDTO[] = [
  {
    id: 'wh-thr-central',
    code: 'WH-THR-CENTRAL',
    nameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)',
    city: 'تهران',
    addressFa: 'تهران، خیابان جمهوری، مرکز توزیع اکسپرس موبایل امیر',
    isActive: true,
  },
  {
    id: 'wh-isf-hub',
    code: 'WH-ISF-HUB',
    nameFa: 'انبار منطقه‌ای اصفهان',
    city: 'اصفهان',
    addressFa: 'اصفهان، خیابان فردوسی، مرکز لجستیک موبایل امیر',
    isActive: true,
  },
];

export const DEFAULT_DEV_VARIANTS: ProductVariantDTO[] = [
  // iPhone 16 Pro Max
  {
    id: 'var-16pm-desert-256',
    productId: 'iphone-16-pro-max',
    warrantyId: 'w-mediapardazesh-18',
    warrantyName: 'مدیا پردازش (۱۸ ماهه رسمی + کد همتا)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی رسمی شرکتی + تضمین اصالت و کد رجیستری سامانه همتا + ۷ روز ضمانت تعویض سخت‌افزاری',
    sku: 'APL-16PM-256-DSRT-ZAA',
    barcode: '0195949722103',
    partNumber: 'ZA/A',
    colorId: 'desert',
    colorNameFa: 'تیتانیوم کویری (Desert Titanium)',
    colorNameEn: 'Desert Titanium',
    colorHex: '#C5B4A0',
    storage: '۲۵۶ گیگابایت',
    ram: '۸ گیگ',
    simType: 'دو سیم‌کارت فیزیکی (Dual Nano-SIM)',
    priceToman: 460_000_000,
    originalPriceToman: 480_000_000,
    costPriceToman: 440_000_000,
    availableStock: 3,
    isPublished: true,
  },
  {
    id: 'var-16pm-black-256',
    productId: 'iphone-16-pro-max',
    warrantyId: 'w-mediapardazesh-18',
    warrantyName: 'مدیا پردازش (۱۸ ماهه رسمی + کد همتا)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی رسمی شرکتی + تضمین اصالت و کد رجیستری سامانه همتا + ۷ روز ضمانت تعویض سخت‌افزاری',
    sku: 'APL-16PM-256-BLK-ZAA',
    barcode: '0195949722110',
    partNumber: 'ZA/A',
    colorId: 'midnight',
    colorNameFa: 'تیتانیوم مشکی (Black Titanium)',
    colorNameEn: 'Black Titanium',
    colorHex: '#2A2B2D',
    storage: '۲۵۶ گیگابایت',
    ram: '۸ گیگ',
    simType: 'دو سیم‌کارت فیزیکی (Dual Nano-SIM)',
    priceToman: 460_000_000,
    originalPriceToman: 480_000_000,
    costPriceToman: 440_000_000,
    availableStock: 2,
    isPublished: true,
  },
  {
    id: 'var-16pm-desert-512',
    productId: 'iphone-16-pro-max',
    warrantyId: 'w-mediapardazesh-18',
    warrantyName: 'مدیا پردازش (۱۸ ماهه رسمی + کد همتا)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی رسمی شرکتی + تضمین اصالت و کد رجیستری سامانه همتا + ۷ روز ضمانت تعویض سخت‌افزاری',
    sku: 'APL-16PM-512-DSRT-ZAA',
    barcode: '0195949722127',
    partNumber: 'ZA/A',
    colorId: 'desert',
    colorNameFa: 'تیتانیوم کویری (Desert Titanium)',
    colorNameEn: 'Desert Titanium',
    colorHex: '#C5B4A0',
    storage: '۵۱۲ گیگابایت',
    ram: '۸ گیگ',
    simType: 'دو سیم‌کارت فیزیکی (Dual Nano-SIM)',
    priceToman: 518_000_000,
    originalPriceToman: 539_000_000,
    costPriceToman: 495_000_000,
    availableStock: 2,
    isPublished: true,
  },
  {
    id: 'var-16pm-natural-1tb',
    productId: 'iphone-16-pro-max',
    warrantyId: 'w-mediapardazesh-18',
    warrantyName: 'مدیا پردازش (۱۸ ماهه رسمی + کد همتا)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی رسمی شرکتی + تضمین اصالت و کد رجیستری سامانه همتا + ۷ روز ضمانت تعویض سخت‌افزاری',
    sku: 'APL-16PM-1TB-NAT-ZAA',
    barcode: '0195949722134',
    partNumber: 'ZA/A',
    colorId: 'titanium',
    colorNameFa: 'تیتانیوم طبیعی (Natural Titanium)',
    colorNameEn: 'Natural Titanium',
    colorHex: '#8E8B82',
    storage: '۱ ترابایت',
    ram: '۸ گیگ',
    simType: 'دو سیم‌کارت فیزیکی (Dual Nano-SIM)',
    priceToman: 566_000_000,
    originalPriceToman: 590_000_000,
    costPriceToman: 540_000_000,
    availableStock: 1,
    isPublished: true,
  },
  // Galaxy S24 Ultra
  {
    id: 'var-s24u-gray-256',
    productId: 'galaxy-s24-ultra',
    warrantyId: 'w-hamahang-18',
    warrantyName: 'هماهنگ (۱۸ ماهه رسمی)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی هماهنگ با پوشش قطعات اصلی و رجیستری قانونی همتا',
    sku: 'SAM-S24U-256-GRY-VN',
    barcode: '8806095306780',
    partNumber: 'Vietnam · SM-S928B',
    colorId: 'titanium',
    colorNameFa: 'خاکستری تیتانیوم',
    colorNameEn: 'Titanium Gray',
    colorHex: '#9c9589',
    storage: '۲۵۶ گیگابایت',
    ram: '۱۲ گیگابایت',
    simType: 'دو سیم‌کارت + eSIM',
    priceToman: 399_000_000,
    originalPriceToman: 415_000_000,
    costPriceToman: 382_000_000,
    availableStock: 2,
    isPublished: true,
  },
  {
    id: 'var-s24u-black-512',
    productId: 'galaxy-s24-ultra',
    warrantyId: 'w-hamahang-18',
    warrantyName: 'هماهنگ (۱۸ ماهه رسمی)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی هماهنگ با پوشش قطعات اصلی و رجیستری قانونی همتا',
    sku: 'SAM-S24U-512-BLK-VN',
    barcode: '8806095306797',
    partNumber: 'Vietnam · SM-S928B',
    colorId: 'midnight',
    colorNameFa: 'مشکی تیتانیوم',
    colorNameEn: 'Titanium Black',
    colorHex: '#1e293b',
    storage: '۵۱۲ گیگابایت',
    ram: '۱۲ گیگابایت',
    simType: 'دو سیم‌کارت + eSIM',
    priceToman: 423_000_000,
    originalPriceToman: 439_000_000,
    costPriceToman: 405_000_000,
    availableStock: 1,
    isPublished: true,
  },
  // Huawei Pura 70 Ultra
  {
    id: 'var-pura70u-white-512',
    productId: 'huawei-pura-70-ultra',
    warrantyId: 'w-mediapardazesh-18',
    warrantyName: 'مدیا پردازش (۱۸ ماهه رسمی + کد همتا)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی رسمی شرکتی + تضمین اصالت و کد رجیستری سامانه همتا + ۷ روز ضمانت تعویض سخت‌افزاری',
    sku: 'HUA-P70U-512-WHT-GLB',
    barcode: '6942103121104',
    partNumber: 'Global · HBP-LX9',
    colorId: 'silver',
    colorNameFa: 'سفید مرواریدی',
    colorNameEn: 'Pearl White',
    colorHex: '#f1f5f9',
    storage: '۵۱۲ گیگابایت',
    ram: '۱۶ گیگ',
    simType: 'دو سیم‌کارت 5G',
    priceToman: 61_500_000,
    originalPriceToman: 65_000_000,
    costPriceToman: 56_800_000,
    availableStock: 4,
    isPublished: true,
  },
  // Xiaomi 14 Ultra
  {
    id: 'var-x14u-black-512',
    productId: 'xiaomi-14-ultra',
    warrantyId: 'w-tesco-18',
    warrantyName: 'تسکو / حامی (۱۸ ماهه)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی رسمی قطعات و خدمات تخصصی شیائومی و لوازم جانبی',
    sku: 'XIA-14U-512-BLK-GLB',
    barcode: '6941812771020',
    partNumber: 'Global · 24030PN60G',
    colorId: 'midnight',
    colorNameFa: 'مشکی چرمی',
    colorNameEn: 'Black Vegan Leather',
    colorHex: '#1f2937',
    storage: '۵۱۲ گیگابایت',
    ram: '۱۶ گیگابایت',
    simType: 'دو سیم‌کارت 5G',
    priceToman: 148_900_000,
    originalPriceToman: 156_900_000,
    costPriceToman: 139_500_000,
    availableStock: 4,
    isPublished: true,
  },
  // iPhone 15 Pro
  {
    id: 'var-15p-natural-256',
    productId: 'iphone-15-pro',
    warrantyId: 'w-mediapardazesh-18',
    warrantyName: 'مدیا پردازش (۱۸ ماهه رسمی + کد همتا)',
    warrantyDurationMonths: 18,
    warrantyCoverageFa: '۱۸ ماه گارانتی رسمی شرکتی + تضمین اصالت و کد رجیستری سامانه همتا + ۷ روز ضمانت تعویض سخت‌افزاری',
    sku: 'APL-15P-256-NAT-ZAA',
    barcode: '0195949019807',
    partNumber: 'ZA/A',
    colorId: 'titanium',
    colorNameFa: 'تیتانیوم طبیعی',
    colorNameEn: 'Natural Titanium',
    colorHex: '#9c9589',
    storage: '۲۵۶ گیگابایت',
    ram: '۸ گیگ',
    simType: 'دو سیم‌کارت فیزیکی (Dual Nano-SIM)',
    priceToman: 78_500_000,
    originalPriceToman: 82_000_000,
    costPriceToman: 73_900_000,
    availableStock: 6,
    isPublished: true,
  },
];

export const DEFAULT_DEV_WAREHOUSE_STOCK: WarehouseStockDTO[] = [
  { id: 'ws-1', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-16pm-desert-256', productId: 'iphone-16-pro-max', sku: 'APL-16PM-256-DSRT-ZAA', shelfLocation: 'A-01-01', quantityOnHand: 3, reservedQty: 0, availableQty: 3, minStockAlert: 2, isLowStock: false },
  { id: 'ws-2', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-16pm-black-256', productId: 'iphone-16-pro-max', sku: 'APL-16PM-256-BLK-ZAA', shelfLocation: 'A-01-02', quantityOnHand: 2, reservedQty: 0, availableQty: 2, minStockAlert: 2, isLowStock: true },
  { id: 'ws-3', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-16pm-desert-512', productId: 'iphone-16-pro-max', sku: 'APL-16PM-512-DSRT-ZAA', shelfLocation: 'A-01-03', quantityOnHand: 2, reservedQty: 0, availableQty: 2, minStockAlert: 1, isLowStock: false },
  { id: 'ws-4', warehouseId: 'wh-isf-hub', warehouseCode: 'WH-ISF-HUB', warehouseNameFa: 'انبار منطقه‌ای اصفهان', variantId: 'var-16pm-natural-1tb', productId: 'iphone-16-pro-max', sku: 'APL-16PM-1TB-NAT-ZAA', shelfLocation: 'B-02-01', quantityOnHand: 1, reservedQty: 0, availableQty: 1, minStockAlert: 1, isLowStock: true },
  { id: 'ws-5', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-s24u-gray-256', productId: 'galaxy-s24-ultra', sku: 'SAM-S24U-256-GRY-VN', shelfLocation: 'A-02-01', quantityOnHand: 2, reservedQty: 0, availableQty: 2, minStockAlert: 2, isLowStock: true },
  { id: 'ws-6', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-s24u-black-512', productId: 'galaxy-s24-ultra', sku: 'SAM-S24U-512-BLK-VN', shelfLocation: 'A-02-02', quantityOnHand: 1, reservedQty: 0, availableQty: 1, minStockAlert: 1, isLowStock: true },
  { id: 'ws-7', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-pura70u-white-512', productId: 'huawei-pura-70-ultra', sku: 'HUA-P70U-512-WHT-GLB', shelfLocation: 'A-03-01', quantityOnHand: 4, reservedQty: 0, availableQty: 4, minStockAlert: 2, isLowStock: false },
  { id: 'ws-8', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-x14u-black-512', productId: 'xiaomi-14-ultra', sku: 'XIA-14U-512-BLK-GLB', shelfLocation: 'A-03-02', quantityOnHand: 4, reservedQty: 0, availableQty: 4, minStockAlert: 2, isLowStock: false },
  { id: 'ws-9', warehouseId: 'wh-thr-central', warehouseCode: 'WH-THR-CENTRAL', warehouseNameFa: 'انبار مرکزی تهران (پاساژ علاءالدین / چارسو)', variantId: 'var-15p-natural-256', productId: 'iphone-15-pro', sku: 'APL-15P-256-NAT-ZAA', shelfLocation: 'A-01-05', quantityOnHand: 6, reservedQty: 0, availableQty: 6, minStockAlert: 2, isLowStock: false },
];

export const DEFAULT_DEV_PRODUCT_ATTRIBUTES: Record<
  string,
  Array<{ code: string; valueText?: string | null; valueNumber?: number | null; valueBoolean?: boolean | null }>
> = {
  'iphone-16-pro-max': [
    { code: 'screen_size', valueNumber: 6.9 },
    { code: 'refresh_rate', valueNumber: 120 },
    { code: 'chipset', valueText: 'Apple A18 Pro (3nm)' },
    { code: 'main_camera_mp', valueNumber: 48 },
    { code: 'battery_mah', valueNumber: 4685 },
    { code: 'fast_charge_w', valueNumber: 45 },
    { code: 'network_5g', valueBoolean: true },
    { code: 'sim_type', valueText: 'دو سیم‌کارت فیزیکی (ZA/A)' },
    { code: 'os', valueText: 'iOS 18' },
    { code: 'water_resistance', valueText: 'IP68 (عمق ۶ متر تا ۳۰ دقیقه)' },
  ],
  'galaxy-s24-ultra': [
    { code: 'screen_size', valueNumber: 6.8 },
    { code: 'refresh_rate', valueNumber: 120 },
    { code: 'chipset', valueText: 'Snapdragon 8 Gen 3 for Galaxy' },
    { code: 'main_camera_mp', valueNumber: 200 },
    { code: 'battery_mah', valueNumber: 5000 },
    { code: 'fast_charge_w', valueNumber: 45 },
    { code: 'network_5g', valueBoolean: true },
    { code: 'sim_type', valueText: 'دو سیم‌کارت + eSIM' },
    { code: 'os', valueText: 'Android 14 · One UI 6.1' },
    { code: 'water_resistance', valueText: 'IP68' },
  ],
  'huawei-pura-70-ultra': [
    { code: 'screen_size', valueNumber: 6.8 },
    { code: 'refresh_rate', valueNumber: 120 },
    { code: 'chipset', valueText: 'Kirin 9010' },
    { code: 'main_camera_mp', valueNumber: 50 },
    { code: 'battery_mah', valueNumber: 5200 },
    { code: 'fast_charge_w', valueNumber: 100 },
    { code: 'network_5g', valueBoolean: true },
    { code: 'sim_type', valueText: 'دو سیم‌کارت 5G' },
    { code: 'os', valueText: 'EMUI 14.2 گلوبال' },
    { code: 'water_resistance', valueText: 'IP68' },
  ],
  'xiaomi-14-ultra': [
    { code: 'screen_size', valueNumber: 6.73 },
    { code: 'refresh_rate', valueNumber: 120 },
    { code: 'chipset', valueText: 'Snapdragon 8 Gen 3' },
    { code: 'main_camera_mp', valueNumber: 50 },
    { code: 'battery_mah', valueNumber: 5000 },
    { code: 'fast_charge_w', valueNumber: 90 },
    { code: 'network_5g', valueBoolean: true },
    { code: 'sim_type', valueText: 'دو سیم‌کارت 5G' },
    { code: 'os', valueText: 'HyperOS' },
    { code: 'water_resistance', valueText: 'IP68' },
  ],
  'iphone-15-pro': [
    { code: 'screen_size', valueNumber: 6.1 },
    { code: 'refresh_rate', valueNumber: 120 },
    { code: 'chipset', valueText: 'Apple A17 Pro (3nm)' },
    { code: 'main_camera_mp', valueNumber: 48 },
    { code: 'battery_mah', valueNumber: 3274 },
    { code: 'fast_charge_w', valueNumber: 27 },
    { code: 'network_5g', valueBoolean: true },
    { code: 'sim_type', valueText: 'دو سیم‌کارت فیزیکی (ZA/A)' },
    { code: 'os', valueText: 'iOS 18' },
    { code: 'water_resistance', valueText: 'IP68' },
  ],
};

export function stripPrivateVariantFields(v: ProductVariantDTO): PublicProductVariantDTO {
  const { costPriceToman: _omitted, ...publicVariant } = v;
  return publicVariant;
}

export function formatAttributeDisplayValue(
  attr: Pick<AttributeDefinitionDTO, 'dataType' | 'unit'>,
  val: { valueText?: string | null; valueNumber?: number | null; valueBoolean?: boolean | null }
): string {
  if (attr.dataType === 'boolean' && typeof val.valueBoolean === 'boolean') {
    return val.valueBoolean ? 'دارد' : 'ندارد';
  }
  if (attr.dataType === 'number' && typeof val.valueNumber === 'number' && Number.isFinite(val.valueNumber)) {
    const formatted = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(val.valueNumber);
    return attr.unit ? `${formatted} ${attr.unit}` : formatted;
  }
  const text = String(val.valueText ?? '').trim();
  if (text) {
    return attr.unit && !text.includes(attr.unit) ? `${text} ${attr.unit}` : text;
  }
  if (typeof val.valueNumber === 'number' && Number.isFinite(val.valueNumber)) {
    const formatted = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(val.valueNumber);
    return attr.unit ? `${formatted} ${attr.unit}` : formatted;
  }
  if (typeof val.valueBoolean === 'boolean') {
    return val.valueBoolean ? 'دارد' : 'ندارد';
  }
  return '—';
}

export function applyStockMovementDelta(
  currentOnHand: number,
  reservedQty: number,
  quantityChange: number
): { ok: true; balanceAfter: number } | { ok: false; statusCode: number; error: string } {
  const delta = Math.trunc(Number(quantityChange));
  if (!Number.isFinite(delta) || delta === 0) {
    return {
      ok: false,
      statusCode: 400,
      error: 'مقدار تغییر موجودی (quantityChange) باید عدد صحیح غیرصفر باشد.',
    };
  }
  const safeCurrent = Math.max(0, Math.trunc(Number(currentOnHand) || 0));
  const safeReserved = Math.max(0, Math.trunc(Number(reservedQty) || 0));
  const balanceAfter = safeCurrent + delta;
  if (balanceAfter < 0) {
    return {
      ok: false,
      statusCode: 409,
      error: `موجودی انبار کافی نیست (موجودی فعلی: ${safeCurrent} عدد، تغییر درخواستی: ${delta}).`,
    };
  }
  if (balanceAfter < safeReserved) {
    return {
      ok: false,
      statusCode: 409,
      error: `موجودی پس از کسر (${balanceAfter}) نمی‌تواند کمتر از تعداد رزروشده (${safeReserved}) باشد.`,
    };
  }
  return { ok: true, balanceAfter };
}

export function toEnglishDigitsServer(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
}

export function normalizeRole(raw: unknown): UserRole {
  return String(raw ?? '').trim().toLowerCase() === 'admin' ? 'admin' : 'customer';
}

export function normalizeOrderStatus(raw: unknown): OrderStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (
    s === 'pending_payment' ||
    s === 'paid' ||
    s === 'preparing' ||
    s === 'shipped' ||
    s === 'delivered' ||
    s === 'cancelled' ||
    s === 'expired'
  ) {
    return s;
  }
  return 'pending_payment';
}

export function normalizePaymentStatus(raw: unknown): PaymentStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'unpaid' || s === 'pending_gateway' || s === 'paid' || s === 'not_required') {
    return s;
  }
  return 'unpaid';
}

export function normalizePhone(raw: unknown): string {
  return toEnglishDigitsServer(raw).replace(/[\s\-().]/g, '').trim();
}

const PERSIAN_SEARCH_ALIASES: Record<string, string> = {
  ایفون: 'iphone',
  اپل: 'apple',
  ایپد: 'ipad',
  ایرپاد: 'airpods',
  ایرپادز: 'airpods',
  واچ: 'watch',
  ساعت: 'watch',
  سامسونگ: 'samsung',
  گلکسی: 'galaxy',
  شیائومی: 'xiaomi',
  شیامی: 'xiaomi',
  هواوی: 'huawei',
  هوآوی: 'huawei',
  پورا: 'pura',
  میت: 'mate',
  انر: 'honor',
  موتورولا: 'motorola',
  انکر: 'anker',
  اولترا: 'ultra',
  پرو: 'pro',
  مکس: 'max',
  پرومکس: 'pro max',
  پرمکس: 'pro max',
  پلاس: 'plus',
  پاوربانک: 'power bank',
  شارژر: 'charger',
  هدفون: 'headphone',
  قاب: 'case',
};

function normalizeSearchTextServer(raw: string): string {
  return toEnglishDigitsServer(raw)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/آ/g, 'ا')
    .replace(/أ|إ/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .toLowerCase()
    .trim();
}

function isFlagshipPhoneProductServer(p: ProductDTO): boolean {
  const cat = String(p.category || '').trim().toLowerCase();
  if (cat === 'flagship-phones') return true;
  if (cat !== 'phones') return false;
  const text = normalizeSearchTextServer(`${p.nameFa || ''} ${p.nameEn || ''} ${p.slug || ''}`);
  if (
    /(pro\s*max|ultra|pura|\bpro\b|fold|flip|پرومکس|پرو\s*مکس|اولترا|پورا|پرچمدار)/.test(text)
  ) {
    return true;
  }
  return Number.isFinite(p.price) && p.price >= 55_000_000;
}

function scoreProductSearchMatchServer(p: ProductDTO, queryRaw: string): number {
  const normalizedQuery = normalizeSearchTextServer(queryRaw);
  if (!normalizedQuery) return 0;

  const titleText = normalizeSearchTextServer(`${p.nameFa} ${p.nameEn} ${p.slug}`);
  const brandText = normalizeSearchTextServer(p.brand);
  const customText = (p.customSpecs || []).map((s) => `${s.label} ${s.value}`).join(' ');
  const fullText = normalizeSearchTextServer(
    `${p.nameFa} ${p.nameEn} ${p.slug} ${p.brand} ${p.specs.chipset} ${p.specs.storageDefault} ${customText}`
  );

  let score = 0;
  if (titleText.includes(normalizedQuery)) score += 120;
  else if (fullText.includes(normalizedQuery)) score += 50;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const alias = PERSIAN_SEARCH_ALIASES[token];
    const terms = alias ? alias.split(/\s+/).filter(Boolean) : [token];
    if (terms.every((t) => brandText === t || brandText.includes(t))) score += 45;
    if (terms.every((t) => titleText.includes(t))) score += 35;
    else if (terms.every((t) => fullText.includes(t))) score += 12;
  }

  const queryMentionsAccessory = /(قاب|گلس|کیس|شارژر|کابل|محافظ|هدفون|هندزفری|پاوربانک|case|charger|cable|audio|headphone)/.test(
    normalizedQuery
  );
  const catLow = String(p.category || '').trim().toLowerCase();
  if (!queryMentionsAccessory && (catLow === 'phones' || catLow === 'flagship-phones' || catLow === 'tablets')) {
    score += 25;
  }
  if (p.inStock && p.stockCount > 0) score += 10;
  return score;
}

function levenshteinDistanceServer(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) dp[j] = j;
  for (let i = 1; i <= m; i += 1) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function fuzzyWordMatchServer(tokenRaw: string, haystack: string, words: string[]): boolean {
  const token = normalizeSearchTextServer(tokenRaw);
  if (!token) return true;
  if (haystack.includes(token)) return true;

  const alias = PERSIAN_SEARCH_ALIASES[token];
  if (alias) {
    const aliasParts = alias.split(/\s+/).filter(Boolean);
    if (aliasParts.length > 0 && aliasParts.every((part) => haystack.includes(part))) {
      return true;
    }
    return false;
  }

  const isPersian = /[\u0600-\u06FF]/.test(token);
  if (isPersian) {
    if (token.length < 5) return false;
    for (const w of words) {
      if (!/[\u0600-\u06FF]/.test(w)) continue;
      if (w[0] !== token[0]) continue;
      if (Math.abs(w.length - token.length) > 1) continue;
      if (levenshteinDistanceServer(token, w) <= 1) return true;
    }
    return false;
  }

  if (token.length < 4) return false;
  const maxDist = token.length <= 4 ? 1 : 2;
  for (const w of words) {
    if (/[\u0600-\u06FF]/.test(w)) continue;
    if (w[0] !== token[0]) continue;
    if (Math.abs(w.length - token.length) > maxDist) continue;
    if (levenshteinDistanceServer(token, w) <= maxDist) return true;
  }
  return false;
}

export function getDescendantCategoryIdsServer(
  categories: CategoryDTO[],
  targetSlugOrId: string
): Set<string> {
  const clean = targetSlugOrId.trim().toLowerCase();
  const result = new Set<string>([clean]);
  let added = true;
  while (added) {
    added = false;
    for (const c of categories) {
      const idLow = c.id.toLowerCase();
      const slugLow = c.slug.toLowerCase();
      const parentLow = c.parentId ? c.parentId.toLowerCase() : '';
      if (parentLow && result.has(parentLow)) {
        if (!result.has(idLow)) {
          result.add(idLow);
          added = true;
        }
        if (!result.has(slugLow)) {
          result.add(slugLow);
          added = true;
        }
      }
    }
  }
  return result;
}

function parseTimestampMsServer(raw?: string): number {
  if (!raw) return NaN;
  const normalized = raw
    .trim()
    .replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T')
    .replace(/(\.\d{3})\d+/, '$1')
    .replace(/([+-]\d{2})$/, '$1:00');
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : NaN;
}

function compareNewestProductsServer(a: ProductDTO, b: ProductDTO): number {
  const timeA = parseTimestampMsServer(a.createdAt);
  const timeB = parseTimestampMsServer(b.createdAt);
  const hasA = Number.isFinite(timeA);
  const hasB = Number.isFinite(timeB);
  if (hasA && !hasB) return -1;
  if (!hasA && hasB) return 1;
  if (hasA && hasB && Math.abs(timeB - timeA) > 60_000) {
    return timeB - timeA;
  }
  return a.releaseOrder - b.releaseOrder;
}

export interface ProductQueryParams {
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
  attributes?: Record<string, string>;
  productAttributesMap?: Map<string, ProductAttributeValueDTO[]>;
  includeAttributes?: boolean;
  allAttributes?: AttributeDefinitionDTO[];
  sort?: string;
  categories?: CategoryDTO[];
}

function matchesServerAttributeFilter(
  productAttrs: ProductAttributeValueDTO[] | undefined,
  code: string,
  expectedRaw: string
): boolean {
  const expected = toEnglishDigitsServer(expectedRaw).trim().toLowerCase();
  if (!expected) return true;
  if (!productAttrs || productAttrs.length === 0) return false;
  const match = productAttrs.find((a) => a.code.toLowerCase() === code.toLowerCase());
  if (!match) return false;
  if (
    match.dataType === 'number' &&
    typeof match.valueNumber === 'number' &&
    Number.isFinite(match.valueNumber) &&
    /^\d+(?:\.\d+)?$/.test(expected)
  ) {
    return match.valueNumber === Number(expected);
  }
  const candidates = [
    match.displayValue,
    match.valueText ?? '',
    match.valueNumber !== null && match.valueNumber !== undefined ? String(match.valueNumber) : '',
    typeof match.valueBoolean === 'boolean'
      ? match.valueBoolean
        ? 'true دارد بله'
        : 'false ندارد خیر'
      : '',
  ]
    .map((v) => toEnglishDigitsServer(String(v)).trim().toLowerCase())
    .filter(Boolean);
  return candidates.some((c) => c === expected || c.includes(expected));
}

function normalizeCapacityKeyServer(raw?: string | null): string {
  return toEnglishDigitsServer(String(raw || ''))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\s\u200c]+/g, '')
    .toLowerCase()
    .replace(/گیگابایت/g, 'gb')
    .replace(/گیگ/g, 'gb')
    .replace(/ترابایت/g, 'tb');
}

function normalizeColorKeyServer(raw?: string | null): string {
  return String(raw || '')
    .split('(')[0]
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\s\u200c]+/g, '')
    .trim()
    .toLowerCase();
}

export function filterAndSortProducts(
  products: ProductDTO[],
  query: ProductQueryParams = {}
): ProductDTO[] {
  const category = (query.category || 'all').trim().toLowerCase();
  const allowedCategories =
    category && category !== 'all' && category !== 'offers'
      ? getDescendantCategoryIdsServer(query.categories ?? DEFAULT_DEV_CATEGORIES, category)
      : null;
  const searchRaw = normalizeSearchTextServer(query.q || '');
  const brandFilter = (query.brand || '')
    .split(',')
    .map((b) => b.trim().toLowerCase())
    .filter(Boolean);
  const storageFilter = query.storage ? normalizeCapacityKeyServer(query.storage) : '';
  const ramFilter = query.ram ? normalizeCapacityKeyServer(query.ram) : '';
  const colorFilter = query.colorId ? query.colorId.trim().toLowerCase() : '';
  const colorFilterNorm = query.colorId ? normalizeColorKeyServer(query.colorId) : '';
  const attrEntries = query.attributes
    ? Object.entries(query.attributes).filter(([, val]) => String(val || '').trim().length > 0)
    : [];

  const filtered = products.filter((p) => {
    const prodCategory = String(p.category || '').trim().toLowerCase();
    if (category === 'offers') {
      if (!p.discountPercent || p.discountPercent <= 0) return false;
    } else if (category === 'flagship-phones') {
      const catMatch = allowedCategories ? allowedCategories.has(prodCategory) : false;
      if (!catMatch && !isFlagshipPhoneProductServer(p)) return false;
    } else if (allowedCategories && !allowedCategories.has(prodCategory)) {
      return false;
    }

    if (brandFilter.length > 0 && !brandFilter.includes(String(p.brand || '').trim().toLowerCase())) {
      return false;
    }

    if (query.inStock && (!p.inStock || p.stockCount <= 0)) {
      return false;
    }

    if (query.discounted && (!p.discountPercent || p.discountPercent <= 0)) {
      return false;
    }

    if (query.express && !p.expressDelivery) {
      return false;
    }

    if (typeof query.minPrice === 'number' && Number.isFinite(query.minPrice) && p.price < query.minPrice) {
      return false;
    }

    if (typeof query.maxPrice === 'number' && Number.isFinite(query.maxPrice) && p.price > query.maxPrice) {
      return false;
    }

    if (storageFilter) {
      const defStorage = normalizeCapacityKeyServer(p.specs.storageDefault);
      const optMatch = (p.storageOptions || []).some(
        (s) => normalizeCapacityKeyServer(s.label) === storageFilter
      );
      if (defStorage !== storageFilter && !optMatch) {
        return false;
      }
    }

    if (ramFilter) {
      const prodRam = normalizeCapacityKeyServer(p.specs.ram);
      if (prodRam !== ramFilter) {
        return false;
      }
    }

    if (colorFilter) {
      const hasColor = (p.colors || []).some(
        (c) =>
          c.id.toLowerCase() === colorFilter ||
          c.hex.toLowerCase() === colorFilter ||
          c.name.toLowerCase() === colorFilter ||
          (colorFilterNorm.length > 0 && normalizeColorKeyServer(c.name) === colorFilterNorm)
      );
      if (!hasColor) return false;
    }

    if (attrEntries.length > 0) {
      const prodAttrs = p.attributeValues ?? query.productAttributesMap?.get(p.id);
      for (const [code, val] of attrEntries) {
        if (!matchesServerAttributeFilter(prodAttrs, code, val)) {
          return false;
        }
      }
    }

    if (searchRaw) {
      const customText = (p.customSpecs || []).map((s) => `${s.label} ${s.value}`).join(' ');
      const haystack = normalizeSearchTextServer(
        `${p.nameFa} ${p.nameEn} ${p.slug} ${p.brand} ${p.specs.chipset} ${p.specs.storageDefault} ${customText}`
      );
      if (!haystack.includes(searchRaw)) {
        const words = haystack.split(/[\s\-_/.,·،()]+/).filter(Boolean);
        const tokens = searchRaw.split(/\s+/).filter(Boolean);
        const allMatch = tokens.every((token) => fuzzyWordMatchServer(token, haystack, words));
        if (!allMatch) return false;
      }
    }

    return true;
  });

  const stockOrder = (p: ProductDTO) => (p.inStock && p.stockCount > 0 ? 0 : 1);
  const discountMagnitude = (p: ProductDTO) => {
    const pct = p.discountPercent ?? 0;
    if (pct > 0) return pct;
    if (p.originalPrice && p.originalPrice > p.price) {
      return Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100);
    }
    return 0;
  };

  const sorted = [...filtered];
  switch (query.sort) {
    case 'cheapest':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'expensive':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'bestselling':
      sorted.sort((a, b) => stockOrder(a) - stockOrder(b) || a.salesRank - b.salesRank);
      break;
    case 'popular':
      sorted.sort(
        (a, b) => stockOrder(a) - stockOrder(b) || b.rating - a.rating || b.reviewCount - a.reviewCount
      );
      break;
    case 'biggest_discount':
      sorted.sort(
        (a, b) =>
          stockOrder(a) - stockOrder(b) ||
          discountMagnitude(b) - discountMagnitude(a) ||
          compareNewestProductsServer(a, b)
      );
      break;
    case 'newest':
    default:
      if (searchRaw) {
        sorted.sort(
          (a, b) =>
            scoreProductSearchMatchServer(b, searchRaw) -
              scoreProductSearchMatchServer(a, searchRaw) ||
            stockOrder(a) - stockOrder(b) ||
            compareNewestProductsServer(a, b)
        );
      } else {
        sorted.sort((a, b) => stockOrder(a) - stockOrder(b) || compareNewestProductsServer(a, b));
      }
      break;
  }

  return sorted;
}

function normalizeColorLabelServer(raw?: string | null): string {
  return String(raw || '')
    .split('(')[0]
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toPersianDigitsServer(input: number | string): string {
  const digits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

function deriveRawProductSpecMap(product: ProductDTO): Record<string, { valueText?: string | null; valueNumber?: number | null; valueBoolean?: boolean | null }> {
  const out: Record<string, { valueText?: string | null; valueNumber?: number | null; valueBoolean?: boolean | null }> = {};
  const cat = String(product.category || '').trim().toLowerCase();
  const customText = (product.customSpecs || []).map((c) => `${c.label} ${c.value}`).join(' ');
  const specs = product.specs || ({} as ProductSpecsDTO);
  const fullText = toEnglishDigitsServer(
    `${product.nameFa} ${product.nameEn} ${specs.display || ''} ${specs.displayDetails || ''} ${specs.chipset || ''} ${specs.chipsetDetails || ''} ${specs.camera || ''} ${specs.cameraDetails || ''} ${specs.battery || ''} ${specs.batteryDetails || ''} ${specs.storageDefault || ''} ${specs.ram || ''} ${specs.os || ''} ${customText}`
  );
  const fullLower = fullText.toLowerCase();

  // Water resistance (phones, smartwatches, audio)
  if (/10\s*atm|عمق\s*100\s*متر|تا\s*100\s*متر/i.test(fullLower)) {
    out.water_resistance = { valueText: '10ATM (۱۰۰ متر)' };
  } else if (/5\s*atm|iso\s*22810|عمق\s*50\s*متر|تا\s*50\s*متر/i.test(fullLower)) {
    out.water_resistance = { valueText: '5ATM (۵۰ متر)' };
  } else if (/ip68/i.test(fullLower)) {
    out.water_resistance = { valueText: 'IP68' };
  } else if (/ip64/i.test(fullLower)) {
    out.water_resistance = { valueText: 'IP64' };
  } else if (/ip57/i.test(fullLower)) {
    out.water_resistance = { valueText: 'IP57' };
  } else if (/ip55/i.test(fullLower)) {
    out.water_resistance = { valueText: 'IP55' };
  } else if (/ipx5/i.test(fullLower)) {
    out.water_resistance = { valueText: 'IPX5' };
  } else if (/ipx4/i.test(fullLower)) {
    out.water_resistance = { valueText: 'IPX4' };
  } else if (/مقاوم در برابر آب و گردوغبار|مقاوم در برابر رطوبت و عرق|مقاوم در برابر آب و تعریق|مقاوم در برابر آب/i.test(fullLower)) {
    out.water_resistance = { valueText: 'مقاوم در برابر رطوبت و آب' };
  }

  if (cat === 'smartwatches') {
    const sizeSources = toEnglishDigitsServer(
      `${product.nameFa} ${product.nameEn} ${specs.storageDefault || ''} ${specs.display || ''} ${specs.displayDetails || ''} ${customText}`
    );
    const mmMatch = sizeSources.match(/(?:^|\D)(38|40|41|42|44|45|46|47|49)\s*(?:میلی\s*متر|میلی‌متر|mm)/i);
    const dimMatch = sizeSources.match(/(?:^|\D)(40|42|44|46|47|49)(?:\.\d+)?\s*[×x]\s*\d{2}/i);
    const caseMm = mmMatch?.[1] || dimMatch?.[1];
    if (caseMm) {
      out.watch_case_size = { valueText: `${toPersianDigitsServer(caseMm)} میلی‌متر` };
    }

    const dispText = toEnglishDigitsServer(`${specs.display || ''} ${specs.displayDetails || ''}`);
    if (/super\s*amoled/i.test(dispText)) {
      out.watch_display_type = { valueText: 'Super AMOLED' };
    } else if (/retina\s*oled|ltpo\d*\s*oled/i.test(dispText)) {
      out.watch_display_type = { valueText: 'Retina / LTPO OLED' };
    } else if (/amoled/i.test(dispText)) {
      out.watch_display_type = { valueText: 'AMOLED' };
    } else if (/oled/i.test(dispText)) {
      out.watch_display_type = { valueText: 'OLED' };
    } else if (/lcd/i.test(dispText)) {
      out.watch_display_type = { valueText: 'LCD' };
    }

    const osText = `${specs.os || ''} ${specs.chipset || ''} ${product.brand || ''}`.toLowerCase();
    if (/watchos/i.test(osText) || product.brand.toLowerCase() === 'apple') {
      out.watch_os = { valueText: 'watchOS' };
    } else if (/wear\s*os|wearos/i.test(osText) || product.brand.toLowerCase() === 'samsung') {
      out.watch_os = { valueText: 'WearOS' };
    } else if (/hyperos/i.test(osText) || product.brand.toLowerCase() === 'xiaomi') {
      out.watch_os = { valueText: 'HyperOS' };
    }

    if (/مکالمه\s*(?:از\s*طریق\s*)?بلوتوث|اسپیکر\s*(?:و\s*)?میکروفون|میکروفون\s*و\s*اسپیکر/.test(fullLower)) {
      out.bluetooth_calling = { valueBoolean: true };
    }
    if (/\bgps\b|glonass|galileo|مسیریاب/i.test(fullLower)) {
      out.gps_support = { valueBoolean: true };
    }
    if (/\becg\b|فشار\s*خون|نوار\s*قلب/i.test(fullLower)) {
      out.health_ecg = { valueBoolean: true };
    }
    if (/always[\s-]*on|همیشه\s*روشن/i.test(fullLower)) {
      out.always_on_display = { valueBoolean: true };
    }
    return out;
  }

  if (cat === 'audio') {
    const noAnc = /(?:فاقد|بدون)\s*(?:قابلیت\s*)?نویز\s*کنسلینگ/.test(fullLower);
    if (!noAnc && (/\banc\b|نویز\s*کنسلینگ\s*فعال|حذف\s*نویز\s*فعال/i.test(fullLower))) {
      out.anc_support = { valueBoolean: true };
    }
    if (/transparency|صدای\s*محیطی/i.test(fullLower)) {
      out.transparency_mode = { valueBoolean: true };
    }
    const btMatch = fullText.match(/بلوتوث\s*(?:نسخه\s*)?(5\.\d)/i) || fullText.match(/bluetooth\s*(5\.\d)/i);
    if (btMatch?.[1]) {
      out.bluetooth_version = { valueText: `بلوتوث ${toPersianDigitsServer(btMatch[1])}` };
    }
    if (/چند\s*دستگاه|multipoint|دو\s*دستگاه\s*همزمان/i.test(fullLower)) {
      out.multipoint_connect = { valueBoolean: true };
    }
    return out;
  }

  if (cat === 'chargers') {
    const capMatch = toEnglishDigitsServer(`${specs.battery || ''} ${specs.storageDefault || ''} ${product.nameFa}`)
      .replace(/[,٬]/g, '')
      .match(/(\d{4,5})\s*میلی\s*آمپر/);
    if (capMatch?.[1]) {
      out.powerbank_capacity_mah = { valueText: `${toPersianDigitsServer(capMatch[1])} میلی‌آمپر` };
    }
    const wattSource = toEnglishDigitsServer(`${product.nameFa} ${specs.batteryDetails || ''} ${specs.ram || ''} ${customText}`);
    const wattMatch = wattSource.match(/(\d+(?:\.\d+)?)\s*(?:وات|w\b)/i);
    if (wattMatch?.[1]) {
      out.output_power_w = { valueText: `${toPersianDigitsServer(wattMatch[1])} وات` };
    }
    if (/کابل\s*متصل|کابل\s*داخلی|integrated\s*cable/i.test(fullLower)) {
      out.builtin_cable = { valueBoolean: true };
    }
    if (/نمایشگر\s*عددی|نمایشگر\s*دیجیتال/i.test(fullLower)) {
      out.digital_display = { valueBoolean: true };
    }
    return out;
  }

  if (cat === 'phones' || cat === 'flagship-phones' || cat === 'tablets') {
    const screenMatch = toEnglishDigitsServer(specs.display || '').match(/(\d+(?:\.\d+)?)\s*اینچ/);
    if (screenMatch?.[1]) {
      out.screen_size = { valueNumber: Number(screenMatch[1]) };
    }
    const hzMatch = toEnglishDigitsServer(`${specs.display || ''} ${specs.displayDetails || ''}`).match(/(\d{2,3})\s*hz/i);
    if (hzMatch?.[1]) {
      out.refresh_rate = { valueNumber: Number(hzMatch[1]) };
    }
    if (specs.chipset && specs.chipset.trim()) {
      out.chipset = { valueText: specs.chipset.trim() };
    }
    const camMatch = toEnglishDigitsServer(specs.camera || '').match(/(\d+)\s*(?:مگاپیکسل|mp)/i);
    if (camMatch?.[1]) {
      out.main_camera_mp = { valueNumber: Number(camMatch[1]) };
    }
    const batMatch = toEnglishDigitsServer(specs.battery || '').replace(/[,٬]/g, '').match(/(\d{3,5})\s*میلی/);
    if (batMatch?.[1]) {
      out.battery_mah = { valueNumber: Number(batMatch[1]) };
    }
    const chgMatch = toEnglishDigitsServer(specs.batteryDetails || '').match(/(\d+)\s*وات/);
    if (chgMatch?.[1]) {
      out.fast_charge_w = { valueNumber: Number(chgMatch[1]) };
    }
    if (/\b5g\b/i.test(fullLower)) {
      out.network_5g = { valueBoolean: true };
    }
    if (/دو\s*سیم/i.test(fullLower)) {
      out.sim_type = { valueText: /esim/i.test(fullLower) ? 'دو سیم‌کارت + eSIM' : 'دو سیم‌کارت' };
    }
    const osRaw = String(specs.os || '').trim();
    if (osRaw) {
      if (/ios/i.test(osRaw)) out.os = { valueText: 'iOS' };
      else if (/ipados/i.test(osRaw)) out.os = { valueText: 'iPadOS' };
      else if (/hyperos/i.test(osRaw) && !/android/i.test(osRaw)) out.os = { valueText: 'HyperOS' };
      else if (/android/i.test(osRaw)) out.os = { valueText: 'Android' };
      else if (/emui/i.test(osRaw)) out.os = { valueText: 'EMUI' };
      else out.os = { valueText: osRaw };
    }
  }

  return out;
}

export function deriveProductAttributeValues(
  product: ProductDTO,
  defs: AttributeDefinitionDTO[],
  existing: ProductAttributeValueDTO[] = []
): ProductAttributeValueDTO[] {
  const merged = [...existing];
  const presentCodes = new Set(existing.map((a) => a.code.toLowerCase()));
  const rawMap = deriveRawProductSpecMap(product);
  const prodCat = String(product.category || '').trim().toLowerCase();

  for (const def of defs) {
    const codeKey = def.code.toLowerCase();
    if (presentCodes.has(codeKey)) continue;
    if (def.categoryIds && def.categoryIds.length > 0 && !def.categoryIds.some((c) => c.toLowerCase() === prodCat)) {
      continue;
    }
    const derived = rawMap[def.code];
    if (!derived) continue;
    merged.push({
      productId: product.id,
      attributeId: def.id,
      code: def.code,
      nameFa: def.nameFa,
      nameEn: def.nameEn,
      dataType: def.dataType,
      unit: def.unit,
      valueText: derived.valueText ?? null,
      valueNumber: derived.valueNumber ?? null,
      valueBoolean: derived.valueBoolean ?? null,
      displayValue: formatAttributeDisplayValue(def, derived),
    });
    presentCodes.add(codeKey);
  }

  const sortOrderByCode = new Map(defs.map((d) => [d.code.toLowerCase(), d.sortOrder]));
  merged.sort((a, b) => (sortOrderByCode.get(a.code.toLowerCase()) ?? 99) - (sortOrderByCode.get(b.code.toLowerCase()) ?? 99));
  return merged;
}

const STORAGE_RAM_ELIGIBLE_CATEGORIES = new Set(['phones', 'flagship-phones', 'tablets']);

function getAttrFilterOption(
  val: ProductAttributeValueDTO
): { value: string; label: string } | null {
  if (val.dataType === 'boolean') {
    if (val.valueBoolean === true) {
      return { value: 'true', label: 'دارد' };
    }
    return null;
  }
  if (val.dataType === 'number' && typeof val.valueNumber === 'number' && Number.isFinite(val.valueNumber)) {
    const valueStr = String(val.valueNumber);
    const labelStr = val.displayValue && val.displayValue !== '—' ? val.displayValue : toPersianDigitsServer(valueStr);
    return { value: valueStr, label: labelStr };
  }
  const text = String(val.valueText ?? '').trim();
  if (!text) return null;
  return {
    value: text,
    label: val.displayValue && val.displayValue !== '—' ? val.displayValue : text,
  };
}

export function buildCatalogFacetsServer(
  products: ProductDTO[],
  options?: {
    allProducts?: ProductDTO[];
    query?: ProductQueryParams;
    attributes?: AttributeDefinitionDTO[];
  }
): CatalogFacetsDTO {
  const allProducts = options?.allProducts;
  const query = options?.query;
  const canCrossFilter = Boolean(allProducts && query);

  const brandSource = canCrossFilter
    ? filterAndSortProducts(allProducts!, { ...query!, brand: undefined })
    : products;
  const colorSource = canCrossFilter
    ? filterAndSortProducts(allProducts!, { ...query!, colorId: undefined })
    : products;
  const storageSource = canCrossFilter
    ? filterAndSortProducts(allProducts!, { ...query!, storage: undefined })
    : products;
  const ramSource = canCrossFilter
    ? filterAndSortProducts(allProducts!, { ...query!, ram: undefined })
    : products;
  const priceSource = canCrossFilter
    ? filterAndSortProducts(allProducts!, { ...query!, minPrice: undefined, maxPrice: undefined })
    : products;

  const brandCounts = new Map<string, { name: string; count: number }>();
  for (const p of brandSource) {
    const brandName = String(p.brand || '').trim();
    if (brandName) {
      const key = brandName.toLowerCase();
      const prev = brandCounts.get(key);
      if (prev) prev.count += 1;
      else brandCounts.set(key, { name: brandName, count: 1 });
    }
  }

  const colorCounts = new Map<string, CatalogFacetColorDTO>();
  for (const p of colorSource) {
    const seenColors = new Set<string>();
    for (const c of p.colors || []) {
      const cleanLabel = normalizeColorLabelServer(c.name) || String(c.id || c.hex || '').trim();
      const key = normalizeColorKeyServer(c.name) || String(c.id || c.hex || '').trim().toLowerCase();
      if (!key || seenColors.has(key)) continue;
      seenColors.add(key);
      const prev = colorCounts.get(key);
      if (prev) prev.count += 1;
      else {
        colorCounts.set(key, {
          id: String(c.id || key).trim(),
          label: cleanLabel,
          hex: c.hex || '#1e293b',
          count: 1,
        });
      }
    }
  }

  const storageMap = new Map<string, { label: string; gbScore: number }>();
  for (const p of storageSource) {
    if (!STORAGE_RAM_ELIGIBLE_CATEGORIES.has(String(p.category || '').trim().toLowerCase())) {
      continue;
    }
    const registerStorage = (raw?: string | null) => {
      const label = String(raw || '').trim();
      if (!label || label === 'ندارد' || label === '-' || label === '—') return;
      if (!/(گیگ|ترابایت|gb|tb)/i.test(label)) return;
      const norm = normalizeCapacityKeyServer(label);
      const numMatch = toEnglishDigitsServer(label).match(/(\d+(?:\.\d+)?)/);
      let score = numMatch ? Number(numMatch[1]) : 0;
      if (/ترابایت|tb/i.test(label)) score *= 1024;
      const prev = storageMap.get(norm);
      if (!prev) storageMap.set(norm, { label, gbScore: score });
      else if (/گیگابایت|ترابایت/.test(label) && !/گیگابایت|ترابایت/.test(prev.label)) {
        storageMap.set(norm, { label, gbScore: score });
      }
    };
    registerStorage(p.specs?.storageDefault);
    for (const s of p.storageOptions || []) registerStorage(s.label);
    for (const v of p.variants || []) registerStorage(v.storage);
  }

  const ramMap = new Map<string, { label: string; gbScore: number }>();
  for (const p of ramSource) {
    if (!STORAGE_RAM_ELIGIBLE_CATEGORIES.has(String(p.category || '').trim().toLowerCase())) {
      continue;
    }
    const registerRam = (raw?: string | null) => {
      const label = String(raw || '').trim();
      if (!label || label === 'ندارد' || label === '-' || label === '—') return;
      if (!/(گیگ|gb)/i.test(label)) return;
      const norm = normalizeCapacityKeyServer(label);
      const numMatch = toEnglishDigitsServer(label).match(/(\d+(?:\.\d+)?)/);
      const score = numMatch ? Number(numMatch[1]) : 0;
      const prev = ramMap.get(norm);
      if (!prev) ramMap.set(norm, { label, gbScore: score });
      else if (/گیگابایت/.test(label) && !/گیگابایت/.test(prev.label)) {
        ramMap.set(norm, { label, gbScore: score });
      }
    };
    registerRam(p.specs?.ram);
    for (const v of p.variants || []) registerRam(v.ram);
  }

  let minPrice = Infinity;
  let maxPrice = 0;
  for (const p of priceSource) {
    if (Number.isFinite(p.price) && p.price > 0) {
      if (p.price < minPrice) minPrice = p.price;
      if (p.price > maxPrice) maxPrice = p.price;
    }
  }

  const attributeFacets: CatalogFacetAttributeDTO[] = [];
  if (options?.attributes && options.attributes.length > 0) {
    const cleanCat = String(query?.category || '').trim().toLowerCase();
    const allowedCatIds =
      cleanCat && cleanCat !== 'all' && cleanCat !== 'offers'
        ? getDescendantCategoryIdsServer(query?.categories ?? DEFAULT_DEV_CATEGORIES, cleanCat)
        : null;

    const candidateAttrs = options.attributes
      .filter((a) => a.isFilterable !== false)
      .filter((a) => {
        if (!allowedCatIds) return true;
        if (!a.categoryIds || a.categoryIds.length === 0) return true;
        return a.categoryIds.some((c) => allowedCatIds.has(c.toLowerCase()));
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);

    for (const def of candidateAttrs) {
      let attrSource = products;
      if (canCrossFilter) {
        const remainingAttrs: Record<string, string> = {};
        for (const [k, v] of Object.entries(query?.attributes || {})) {
          if (k.toLowerCase() !== def.code.toLowerCase() && v) {
            remainingAttrs[k] = v;
          }
        }
        attrSource = filterAndSortProducts(allProducts!, {
          ...query!,
          attributes: Object.keys(remainingAttrs).length > 0 ? remainingAttrs : undefined,
        });
      }

      const optionMap = new Map<string, CatalogFacetAttributeOptionDTO>();
      for (const p of attrSource) {
        const val = p.attributeValues?.find((a) => a.code.toLowerCase() === def.code.toLowerCase());
        if (!val) continue;
        const opt = getAttrFilterOption(val);
        if (!opt) continue;
        const optKey = toEnglishDigitsServer(opt.value).trim().toLowerCase();
        const existing = optionMap.get(optKey);
        if (existing) {
          existing.count += 1;
        } else {
          optionMap.set(optKey, {
            value: opt.value,
            label: opt.label,
            count: 1,
          });
        }
      }

      if (optionMap.size > 0) {
        const sortedOptions = [...optionMap.values()].sort((a, b) => {
          const numA = Number(toEnglishDigitsServer(a.value).match(/(\d+(?:\.\d+)?)/)?.[1] ?? NaN);
          const numB = Number(toEnglishDigitsServer(b.value).match(/(\d+(?:\.\d+)?)/)?.[1] ?? NaN);
          if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
            return numA - numB;
          }
          return b.count - a.count || a.label.localeCompare(b.label, 'fa');
        });
        attributeFacets.push({
          id: def.id,
          code: def.code,
          nameFa: def.nameFa,
          nameEn: def.nameEn,
          dataType: def.dataType,
          unit: def.unit,
          sortOrder: def.sortOrder,
          options: sortedOptions,
        });
      }
    }
  }

  return {
    brands: [...brandCounts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    colors: [...colorCounts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fa')),
    storages: [...storageMap.values()]
      .sort((a, b) => a.gbScore - b.gbScore || a.label.localeCompare(b.label, 'fa'))
      .map((x) => x.label),
    rams: [...ramMap.values()]
      .sort((a, b) => a.gbScore - b.gbScore || a.label.localeCompare(b.label, 'fa'))
      .map((x) => x.label),
    minPrice: Number.isFinite(minPrice) ? minPrice : 0,
    maxPrice,
    attributes: attributeFacets,
  };
}

export interface CouponEvaluationContext {
  now?: Date;
  userId?: string | null;
  hasPriorOrders?: boolean;
  userRedemptionCountByCode?: Record<string, number>;
}

export function evaluateCouponServer(
  codeRaw: string,
  netSubtotal: number,
  rules: CouponRuleDTO[] = DEFAULT_DEV_COUPONS,
  ctx?: CouponEvaluationContext
): {
  valid: boolean;
  code: string | null;
  discountAmount: number;
  message: string;
} {
  let code = toEnglishDigitsServer(codeRaw).trim().toUpperCase();
  if (code === 'CNA-OFF' || code === 'تخفیف') {
    code = 'AMIR-OFF';
  }
  if (!code) {
    return { valid: false, code: null, discountAmount: 0, message: 'لطفاً کد تخفیف را وارد نمایید.' };
  }
  if (netSubtotal <= 0) {
    return { valid: false, code: null, discountAmount: 0, message: 'سبد خرید شما خالی است.' };
  }
  const rule = rules.find((r) => r.isActive !== false && r.code.toUpperCase() === code);
  if (!rule) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: 'کد تخفیف وارد شده معتبر نیست یا غیرفعال شده است.',
    };
  }

  const nowMs = (ctx?.now ?? new Date()).getTime();
  if (rule.startsAt) {
    const startMs = Date.parse(rule.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        valid: false,
        code: null,
        discountAmount: 0,
        message: `مهلت استفاده از کد تخفیف ${rule.code} هنوز آغاز نشده است.`,
      };
    }
  }
  if (rule.expiresAt) {
    const endMs = Date.parse(rule.expiresAt);
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return {
        valid: false,
        code: null,
        discountAmount: 0,
        message: `مهلت استفاده از کد تخفیف ${rule.code} به پایان رسیده است.`,
      };
    }
  }
  if (
    typeof rule.usageLimit === 'number' &&
    Number.isFinite(rule.usageLimit) &&
    rule.usageLimit >= 0 &&
    Number(rule.usedCount ?? 0) >= rule.usageLimit
  ) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: `سقف مجاز استفاده از کد تخفیف ${rule.code} تکمیل شده است.`,
    };
  }
  if (
    typeof rule.perUserLimit === 'number' &&
    Number.isFinite(rule.perUserLimit) &&
    rule.perUserLimit >= 0
  ) {
    const usedByUser = Number(ctx?.userRedemptionCountByCode?.[rule.code.toUpperCase()] ?? 0);
    if (usedByUser >= rule.perUserLimit) {
      return {
        valid: false,
        code: null,
        discountAmount: 0,
        message: `شما پیش‌تر به حداکثر دفعات مجاز از کد تخفیف ${rule.code} استفاده کرده‌اید.`,
      };
    }
  }
  if (Array.isArray(rule.allowedUserIds) && rule.allowedUserIds.length > 0) {
    if (!ctx?.userId || !rule.allowedUserIds.includes(ctx.userId)) {
      return {
        valid: false,
        code: null,
        discountAmount: 0,
        message: `کد تخفیف ${rule.code} فقط برای کاربران منتخب فعال است.`,
      };
    }
  }
  if (rule.firstPurchaseOnly && ctx?.hasPriorOrders) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: `کد تخفیف ${rule.code} فقط برای اولین خرید شما قابل استفاده است.`,
    };
  }

  if (rule.minOrderAmount && netSubtotal < rule.minOrderAmount) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: `حداقل مبلغ سفارش برای کد ${rule.code} برابر ${rule.minOrderAmount.toLocaleString('en-US')} تومان است.`,
    };
  }
  let discountAmount =
    rule.discountType === 'fixed'
      ? rule.discountValue
      : Math.round((netSubtotal * rule.discountValue) / 100);
  if (rule.maxDiscount && rule.maxDiscount > 0) {
    discountAmount = Math.min(rule.maxDiscount, discountAmount);
  }
  discountAmount = Math.min(netSubtotal, Math.max(0, discountAmount));
  return {
    valid: true,
    code: rule.code,
    discountAmount,
    message: `کد تخفیف ${rule.code} اعمال شد.`,
  };
}

export interface OrderItemInput {
  key?: unknown;
  productId?: unknown;
  slug?: unknown;
  variantId?: unknown;
  sku?: unknown;
  colorName?: unknown;
  colorHex?: unknown;
  storageLabel?: unknown;
  warranty?: unknown;
  qty?: unknown;
}

export interface ComputedOrderItem {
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

export function calculateOrderTotalsServer(params: {
  items: OrderItemInput[];
  products: ProductDTO[];
  couponCode?: string | null;
  couponRules?: CouponRuleDTO[];
  couponContext?: CouponEvaluationContext;
  strictCouponValidation?: boolean;
  freeShippingThreshold?: number;
  minOrderAmount?: number;
  taxConfig?: StoreTaxConfigDTO;
  shippingMethods?: ShippingMethodConfigDTO[];
  shippingCarrier?: ShippingCarrierDTO;
  city?: string;
  deliverySlot?: 'express' | 'standard';
}):
  | {
      ok: true;
      items: ComputedOrderItem[];
      couponCode: string | null;
      deliverySlot: 'express' | 'standard';
      shippingCarrier?: ShippingCarrierDTO;
      subtotal: number;
      productDiscount: number;
      couponDiscount: number;
      taxAmount: number;
      taxRatePercent: number;
      taxIncludedInPrices: boolean;
      shippingCost: number;
      totalAmount: number;
      stockDecrements: Array<{ productId: string; variantId?: string; qty: number }>;
    }
  | { ok: false; statusCode: number; error: string } {
  if (!Array.isArray(params.items) || params.items.length === 0) {
    return { ok: false, statusCode: 400, error: 'سبد خرید نمی‌تواند خالی باشد.' };
  }

  const byId = new Map<string, ProductDTO>();
  const bySlug = new Map<string, ProductDTO>();
  for (const p of params.products) {
    byId.set(p.id, p);
    bySlug.set(p.slug, p);
  }

  const requestedQtyPerProduct = new Map<string, number>();
  const requestedQtyPerVariant = new Map<string, { productId: string; variantId: string; qty: number }>();
  const computedItems: ComputedOrderItem[] = [];

  for (const rawItem of params.items) {
    const prodId = String(rawItem?.productId || '').trim();
    const slug = String(rawItem?.slug || '').trim();
    const product = byId.get(prodId) || bySlug.get(slug);
    if (!product) {
      return {
        ok: false,
        statusCode: 400,
        error: `محصول مورد نظر (${prodId || slug || 'نامشخص'}) در کاتالوگ فروشگاه یافت نشد.`,
      };
    }

    const qty = Math.floor(Number(rawItem?.qty || 0));
    if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
      return { ok: false, statusCode: 400, error: 'تعداد سفارش هر کالا باید بین ۱ تا ۵۰ عدد باشد.' };
    }

    const rawVariantId = String(rawItem?.variantId || '').trim();
    const rawSku = String(rawItem?.sku || '').trim().toUpperCase();
    const matchedProductVariant = (product.variants || []).find(
      (v) =>
        v.isPublished !== false &&
        ((rawVariantId && v.id === rawVariantId) || (rawSku && v.sku.toUpperCase() === rawSku))
    );

    if (matchedProductVariant) {
      const prevVar = requestedQtyPerVariant.get(matchedProductVariant.id);
      const nextVarQty = (prevVar?.qty || 0) + qty;
      requestedQtyPerVariant.set(matchedProductVariant.id, {
        productId: product.id,
        variantId: matchedProductVariant.id,
        qty: nextVarQty,
      });

      if (
        typeof matchedProductVariant.availableStock === 'number' &&
        matchedProductVariant.availableStock < nextVarQty
      ) {
        return {
          ok: false,
          statusCode: 409,
          error: `موجودی تنوع «${matchedProductVariant.sku}» کافی نیست (موجودی فعلی: ${matchedProductVariant.availableStock} عدد).`,
        };
      }
    }

    const totalForProduct = (requestedQtyPerProduct.get(product.id) || 0) + qty;
    requestedQtyPerProduct.set(product.id, totalForProduct);

    if (!matchedProductVariant && (!product.inStock || product.stockCount < totalForProduct)) {
      return {
        ok: false,
        statusCode: 409,
        error: `موجودی کالای «${product.nameFa}» کافی نیست (موجودی فعلی: ${product.stockCount} عدد).`,
      };
    }

    const storageLabel =
      matchedProductVariant?.storage ||
      String(rawItem?.storageLabel || '').trim() ||
      product.storageOptions[0]?.label ||
      product.specs.storageDefault;
    const storageOpt = product.storageOptions.find((v) => v.label === storageLabel);
    const delta = storageOpt ? storageOpt.priceDelta : 0;

    const unitPrice = matchedProductVariant
      ? Math.max(0, matchedProductVariant.priceToman)
      : Math.max(0, product.price + delta);
    const originalUnitPrice = matchedProductVariant
      ? Math.max(unitPrice, matchedProductVariant.originalPriceToman ?? matchedProductVariant.priceToman)
      : Math.max(unitPrice, (product.originalPrice ?? product.price) + delta);

    const colorName =
      matchedProductVariant?.colorNameFa ||
      String(rawItem?.colorName || '').trim() ||
      product.colors[0]?.name ||
      product.colorLabel;
    const matchedColor = product.colors.find((c) => c.name === colorName) || product.colors[0];
    const colorHex =
      matchedProductVariant?.colorHex ||
      String(rawItem?.colorHex || '').trim() ||
      matchedColor?.hex ||
      '#1e293b';
    const warranty = matchedProductVariant?.warrantyName || product.warranty;

    const key = `${product.id}__${matchedProductVariant?.id || colorName}__${storageLabel}__${warranty}`;

    computedItems.push({
      key,
      productId: product.id,
      ...(matchedProductVariant
        ? {
            variantId: matchedProductVariant.id,
            sku: matchedProductVariant.sku,
            partNumber: matchedProductVariant.partNumber || undefined,
            simType: matchedProductVariant.simType || undefined,
          }
        : {}),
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
      qty,
      stockCount:
        typeof matchedProductVariant?.availableStock === 'number'
          ? matchedProductVariant.availableStock
          : product.stockCount,
    });
  }

  let originalSubtotal = 0;
  let subtotal = 0;
  for (const item of computedItems) {
    originalSubtotal += item.originalUnitPrice * item.qty;
    subtotal += item.unitPrice * item.qty;
  }

  const minOrderAmount = Math.max(0, Math.round(Number(params.minOrderAmount || 0)));
  if (minOrderAmount > 0 && subtotal < minOrderAmount) {
    const formattedMin = new Intl.NumberFormat('fa-IR').format(minOrderAmount);
    return {
      ok: false,
      statusCode: 400,
      error: `حداقل مبلغ مجاز برای ثبت سفارش ${formattedMin} تومان است.`,
    };
  }

  const productDiscount = Math.max(0, originalSubtotal - subtotal);
  const rules = params.couponRules || DEFAULT_DEV_COUPONS;
  const rawCoupon = params.couponCode ? String(params.couponCode).trim() : '';
  let couponCode: string | null = null;
  let couponDiscount = 0;

  if (rawCoupon) {
    const evalRes = evaluateCouponServer(rawCoupon, subtotal, rules, params.couponContext);
    if (evalRes.valid && evalRes.code) {
      couponCode = evalRes.code;
      couponDiscount = evalRes.discountAmount;
    } else if (params.strictCouponValidation) {
      return { ok: false, statusCode: 400, error: evalRes.message };
    }
  }

  const threshold = params.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD_DEFAULT;
  const afterDiscounts = Math.max(0, subtotal - couponDiscount);
  const shippingRes = resolveShippingServer(
    afterDiscounts,
    threshold,
    params.city ?? 'تهران',
    params.deliverySlot ?? 'express',
    params.shippingMethods,
    params.shippingCarrier
  );
  if (shippingRes.error) {
    return { ok: false, statusCode: 400, error: shippingRes.error };
  }

  const taxCfg = params.taxConfig;
  const taxEnabled = Boolean(taxCfg?.enabled);
  const taxRatePercent = taxEnabled
    ? Math.min(50, Math.max(0, Number(taxCfg?.ratePercent ?? 0)))
    : 0;
  const taxIncludedInPrices = Boolean(taxCfg?.includedInPrices ?? true);
  const taxAmount =
    taxEnabled && taxRatePercent > 0 && !taxIncludedInPrices
      ? Math.round((afterDiscounts * taxRatePercent) / 100)
      : 0;

  const totalAmount = afterDiscounts + shippingRes.shippingCost + taxAmount;

  const stockDecrements: Array<{ productId: string; variantId?: string; qty: number }> = [];
  const variantCoveredQtyByProduct = new Map<string, number>();
  for (const vEntry of requestedQtyPerVariant.values()) {
    stockDecrements.push({
      productId: vEntry.productId,
      variantId: vEntry.variantId,
      qty: vEntry.qty,
    });
    variantCoveredQtyByProduct.set(
      vEntry.productId,
      (variantCoveredQtyByProduct.get(vEntry.productId) || 0) + vEntry.qty
    );
  }
  for (const [productId, totalQty] of requestedQtyPerProduct.entries()) {
    const remaining = totalQty - (variantCoveredQtyByProduct.get(productId) || 0);
    if (remaining > 0) {
      stockDecrements.push({ productId, qty: remaining });
    }
  }

  return {
    ok: true,
    items: computedItems,
    couponCode,
    deliverySlot: shippingRes.deliverySlot,
    ...(shippingRes.shippingCarrier ? { shippingCarrier: shippingRes.shippingCarrier } : {}),
    subtotal,
    productDiscount,
    couponDiscount,
    taxAmount,
    taxRatePercent,
    taxIncludedInPrices,
    shippingCost: shippingRes.shippingCost,
    totalAmount,
    stockDecrements,
  };
}

const SENSITIVE_KEY_RE = /password|otp|token|secret|hash|session|cookie|service_?role/i;

export function sanitizeAuditDetails(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const redact = (val: unknown, depth = 0): unknown => {
    if (depth > 4) return '[TRUNCATED]';
    if (Array.isArray(val)) {
      return val.slice(0, 20).map((item) => redact(item, depth + 1));
    }
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (SENSITIVE_KEY_RE.test(k)) {
          continue;
        }
        out[k] = redact(v, depth + 1);
      }
      return out;
    }
    if (typeof val === 'string' && val.length > 500) {
      return `${val.slice(0, 500)}…`;
    }
    return val;
  };
  return redact(input, 0) as Record<string, unknown>;
}

export function toSummaryOrderDTO(
  order: {
    orderCode: string;
    status: OrderStatus;
    paymentStatus?: PaymentStatus;
    paymentMethod?: PaymentMethodDTO;
    expiresAt?: string | null;
    deliverySlot: 'express' | 'standard';
    shippingCarrier?: ShippingCarrierDTO;
    createdAt: string;
  },
  isGuestOrder: boolean
): OrderSummaryDTO {
  return {
    orderCode: order.orderCode,
    status: order.status,
    ...(order.paymentStatus ? { paymentStatus: order.paymentStatus } : {}),
    ...(order.paymentMethod ? { paymentMethod: order.paymentMethod } : {}),
    ...(order.expiresAt !== undefined ? { expiresAt: order.expiresAt } : {}),
    deliverySlot: order.deliverySlot,
    ...(order.shippingCarrier ? { shippingCarrier: order.shippingCarrier } : {}),
    createdAt: order.createdAt,
    requiresVerification: true,
    isGuestOrder,
  };
}

export const RESERVED_USERNAMES = new Set<string>([
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'help',
  'api',
  'auth',
  'account',
  'profile',
  'user',
  'users',
  'u',
  'catalog',
  'cart',
  'checkout',
  'tracking',
  'orders',
  'order',
  'about',
  'contact',
  'terms',
  'status',
  'compare',
  'installments',
  'amirmobile',
  'amir_mobile',
  'amir.mobile',
  'staff',
  'moderator',
  'mod',
  'official',
  'verify',
  'security',
  'login',
  'signup',
  'register',
  'reset',
  'null',
  'undefined',
  'me',
  'www',
  'mail',
  'noreply',
]);

export function normalizeUsernameServer(raw: unknown): string {
  return toEnglishDigitsServer(String(raw ?? ''))
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function validateUsernameServer(raw: unknown): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeUsernameServer(raw);
  if (!normalized) {
    return { valid: false, normalized, error: 'لطفاً نام کاربری را وارد کنید.' };
  }
  if (normalized.length < 3) {
    return { valid: false, normalized, error: 'نام کاربری باید حداقل ۳ کاراکتر باشد.' };
  }
  if (normalized.length > 24) {
    return { valid: false, normalized, error: 'نام کاربری نمی‌تواند بیشتر از ۲۴ کاراکتر باشد.' };
  }
  if (!/^[a-z]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'نام کاربری باید با حروف انگلیسی (a-z) شروع شود.',
    };
  }
  if (!/^[a-z0-9_.]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد، نقطه (.) و خط زیر (_) باشد.',
    };
  }
  if (!/[a-z0-9]$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'نام کاربری باید با حرف یا عدد انگلیسی پایان یابد.',
    };
  }
  if (/[._]{2}/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'استفاده از دو نقطه یا خط زیر پشت‌سرهم مجاز نیست.',
    };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'این نام کاربری رزرو شده است و قابل انتخاب نیست.',
    };
  }
  return { valid: true, normalized };
}

export function buildUsernameCandidateListServer(baseRaw: string): string[] {
  const emailLocal = String(baseRaw || '').includes('@')
    ? String(baseRaw).split('@')[0]
    : String(baseRaw || '');
  let seed = normalizeUsernameServer(emailLocal)
    .replace(/[^a-z0-9_.]/g, '_')
    .replace(/[._]{2,}/g, '_')
    .replace(/^[._0-9]+/, '')
    .replace(/[._]+$/, '');

  if (seed.length < 3) {
    seed = seed ? `amir_${seed}` : 'amir_user';
  }
  if (seed.length > 18) {
    seed = seed.slice(0, 18).replace(/[._]+$/, '');
  }

  const rawCandidates = [
    seed,
    `${seed}_ir`,
    `${seed}98`,
    `${seed}_shop`,
    `${seed}2026`,
    `amir_${seed}`.slice(0, 24),
    `${seed}_1`,
    `${seed}_2`,
    `${seed}_7`,
  ];

  const unique: string[] = [];
  for (const cand of rawCandidates) {
    const clean = cand.slice(0, 24).replace(/[._]+$/, '');
    if (validateUsernameServer(clean).valid && !unique.includes(clean)) {
      unique.push(clean);
    }
  }
  return unique;
}

export function maskEmailServer(email: string): string {
  const clean = String(email || '').trim().toLowerCase();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0) return clean;
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx + 1);
  if (local.length <= 2) {
    return `${local[0] || '*'}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

const BLOG_NOW = Date.now();
const blogDaysAgo = (days: number) => new Date(BLOG_NOW - days * 86_400_000).toISOString();

export const DEFAULT_DEV_BLOG_POSTS: BlogPostDTO[] = [
  {
    id: 'blog-post-1',
    slug: 'iphone-16-pro-max-vs-s24-ultra-camera',
    title: 'مقایسه دوربین پرچمداران: آیفون ۱۶ پرو مکس در برابر گلکسی S24 اولترا',
    excerpt:
      'کدام گوشی در شب عکس‌های طبیعی‌تری ثبت می‌کند؟ بررسی دقیق سنسورهای پریسکوپی، داینامیک رنج و قدرت پردازش هوش مصنوعی.',
    content: [
      'انتخاب بین دو غول دنیای عکاسی موبایل یعنی آیفون ۱۶ پرو مکس و گلکسی S24 اولترا، بیش از هر زمان دیگری به سبک عکاسی و نیاز فیلم‌برداری شما وابسته است. در آزمایش‌های میدانی تحریریه موبایل امیر، هر دو دستگاه را در شرایط نوری سخت، عکاسی پرتره و زوم اپتیکال ۵ برابری زیر ذره‌بین قرار دادیم.',
      '## عملکرد در نور روز و بازتولید رنگ',
      'اپل با نسل جدید پردازش تصویر Photonic Engine و پروفایل‌های رنگی جدید، جزئیات سایه‌ها را بدون اغراق در کنتراست حفظ می‌کند و رنگ پوست را بسیار نزدیک به واقعیت ثبت می‌کند. در مقابل، گلکسی S24 اولترا با سنسور ۲۰۰ مگاپیکسلی اصلی خود، وضوح لبه‌ها و شفافیت بافت‌ها را در ثبت مناظر شهری و معماری به اوج می‌رساند.',
      '## عکاسی در شب و زوم تله‌فوتو',
      'هر دو گوشی به لنز تله‌فوتو پریسکوپی ۵ برابر مجهز هستند. در محیط‌های کم‌نور، آیفون به دلیل گشودگی دیافراگم مناسب‌تر و زمان نوردهی هوشمند، نویز کمتری ایجاد می‌کند؛ اما سامسونگ با قابلیت زوم ۱۰ و ۱۰۰ برابری دیجیتال مبتنی بر هوش مصنوعی، در فواصل بسیار دور دست بالا را دارد.',
      '## فیلم‌برداری و جمع‌بندی خرید',
      'اگر تولید محتوای ویدیویی، پشتیبانی از فرمت ProRes 4K با نرخ ۱۲۰ فریم بر ثانیه و کلید اختصاصی Camera Control برایتان اولویت دارد، آیفون ۱۶ پرو مکس انتخاب بی‌رقیب است. اما برای کاربرانی که نمایشگر ضدبازتاب، قلم S-Pen و زوم برد بلند می‌خواهند، گلکسی S24 اولترا ارزش خرید فوق‌العاده‌ای دارد.',
    ].join('\n\n'),
    coverImage: 'asset:iphoneCamera',
    category: 'مقایسه تخصصی',
    tags: ['آیفون ۱۶ پرو مکس', 'گلکسی S24 اولترا', 'مقایسه دوربین'],
    authorName: 'امیرحسین مرادی',
    readingTimeMinutes: 7,
    isPublished: true,
    publishedAt: blogDaysAgo(2),
    createdAt: blogDaysAgo(2),
    updatedAt: blogDaysAgo(2),
  },
  {
    id: 'blog-post-2',
    slug: 'fast-charging-gan-cable-buying-guide',
    title: 'راهنمای جامع خرید آداپتور و کابل فست شارژ؛ تشخیص شارژر اصلی از تقلبی',
    excerpt:
      'معرفی استانداردهای PD و PPS و نحوه تشخیص شارژرهای تقلبی که سلامت باتری گوشی گران‌قیمت شما را به خطر می‌اندازند.',
    content: [
      'بسیاری از کاربران پس از خرید گوشی‌های پرچمدار، برای تهیه آداپتور شارژ سریع با نمونه‌های غیر‌اصلی و مشابه روبه‌رو می‌شوند که نه‌تنها سرعت واقعی شارژ را ارائه نمی‌دهند، بلکه در درازمدت به مدار تغذیه (IC شارژ) و سلامت باتری آسیب جدی می‌زنند.',
      '## فناوری GaN چیست و چه تفاوتی ایجاد می‌کند؟',
      'شارژرهای مبتنی بر نیترید گالیوم (GaN) در مقایسه با نمونه‌های سیلیکونی قدیمی، حرارت بسیار کمتری تولید می‌کنند و در ابعادی کوچک‌تر، توان خروجی بالا مانند ۴۵ تا ۶۵ وات را به صورت پایدار تحویل می‌دهند. برندهایی نظیر انکر (Anker) و آداپتورهای رسمی اپل و سامسونگ از محافظ‌های چندلایه نوسان برق و کنترل دمای لحظه‌ای بهره می‌برند.',
      '## استانداردهای PD و PPS را بشناسید',
      'برای گوشی‌های آیفون سری ۱۵ و ۱۶، پشتیبانی آداپتور از پروتکل USB Power Delivery (PD 3.0) حیاتی است. در سوی دیگر، پرچمداران سامسونگ برای دستیابی به شارژ فوق‌سریع ۴۵ واتی نیازمند پروتکل PPS (تنظیم هوشمند ولتاژ و جریان) هستند تا دمای باتری در حین شارژ تحت کنترل بماند.',
      '## چطور شارژر اصل را تشخیص دهیم؟',
      'وزن متناسب و غیرعادی سبک نبودن بدنه، کیفیت چاپ لیزری شماره سریال، بسته‌بندی پلمپ با هولوگرام اصالت و خرید از فروشگاه دارای گارانتی تعویض واقعی، مهم‌ترین معیارها برای اطمینان از اصالت آداپتور و کابل Type-C هستند.',
    ].join('\n\n'),
    coverImage: 'asset:ankerCharger',
    category: 'راهنمای خرید',
    tags: ['فست شارژ', 'فناوری GaN', 'شارژر انکر', 'سلامت باتری'],
    authorName: 'سارا کاظمی',
    readingTimeMinutes: 5,
    isPublished: true,
    publishedAt: blogDaysAgo(4),
    createdAt: blogDaysAgo(4),
    updatedAt: blogDaysAgo(4),
  },
  {
    id: 'blog-post-3',
    slug: 'best-smartwatches-fitness-health-guide',
    title: 'بهترین ساعت‌های هوشمند برای پایش سلامت و ورزش در سال ۱۴۰۳',
    excerpt:
      'تحلیل دقت سنسورهای ضربان قلب، نوار قلب ECG و دوام باتری در ساعت‌های هوشمند اپل و سامسونگ برای استفاده روزمره و حرفه‌ای.',
    content: [
      'ساعت‌های هوشمند امروزی فراتر از نمایش اعلان‌های گوشی عمل می‌کنند و به یک دستیار دقیق پایش سلامت، کیفیت خواب و تحلیل تمرینات ورزشی تبدیل شده‌اند. در این راهنما معیارهای کلیدی انتخاب بهترین ساعت هوشمند متناسب با گوشی شما را بررسی می‌کنیم.',
      '## سازگاری اکوسیستم؛ اولین شرط انتخاب',
      'پیش از هر چیز باید توجه داشت که اپل واچ‌ها تنها با گوشی‌های آیفون جفت می‌شوند و بهترین هماهنگی را با iOS دارند. اگر از گوشی‌های اندرویدی استفاده می‌کنید، سری گلکسی واچ سامسونگ یا ساعت‌های مجهز به Wear OS امکانات کامل‌تری در پاسخ به پیام‌ها و پایش بدن ارائه می‌دهند.',
      '## دقت سنسورها و پایداری GPS',
      'برای ورزشکاران فضای باز، دوچرخه‌سواران و کوهنوردان، پشتیبانی از GPS دوفرکانسه (L1+L5) در مدل‌هایی مانند اپل واچ اولترا ۲ دقت ثبت مسیر را به شکل چشمگیری افزایش می‌دهد. همچنین وجود سنسور اکسیژن خون، نوار قلب و تشخیص سقوط می‌تواند در شرایط اضطراری بسیار کاربردی باشد.',
      '## باتری و مقاومت بدنه',
      'بسته به سبک استفاده، اگر دوام باتری چندروزه و بدنه تیتانیومی مقاوم در برابر ضربه و عمق آب برایتان مهم است، مدل‌های اولترا بهترین گزینه‌اند؛ در حالی که سری‌های استاندارد وزن سبک‌تر و راحتی بیشتری برای پایش خواب شبانه دارند.',
    ].join('\n\n'),
    coverImage: 'asset:audioWearables',
    category: 'بررسی گجت',
    tags: ['ساعت هوشمند', 'اپل واچ اولترا ۲', 'پایش سلامت'],
    authorName: 'کیوان رستگار',
    readingTimeMinutes: 8,
    isPublished: true,
    publishedAt: blogDaysAgo(7),
    createdAt: blogDaysAgo(7),
    updatedAt: blogDaysAgo(7),
  },
  {
    id: 'blog-post-4',
    slug: 'hamta-registry-and-original-seal-checklist',
    title: 'راهنمای کامل استعلام رجیستری همتا و تشخیص پلمپ اصلی پیش از خرید موبایل',
    excerpt:
      'چک‌لیست گام‌به‌گام برای اطمینان از آکبند بودن دستگاه، تطابق IMEI روی جعبه با سامانه همتا و نکات مهم فعال‌سازی.',
    content: [
      'یکی از دغدغه‌های اصلی هنگام خرید گوشی موبایل آنلاین یا حضوری، اطمینان از پلمپ کارخانه‌ای دستگاه و قانونی بودن رجیستری آن در شبکه ارتباطی کشور است. رعایت چند نکته ساده پیش از باز کردن پلمپ جعبه، ریسک خرید را به صفر می‌رساند.',
      '## تطابق شناسه IMEI روی جعبه و استعلام همتا',
      'پیش از باز کردن پلمپ، کد ۱۵ رقمی IMEI درج‌شده پشت جعبه را در سامانه همتا (از طریق کد دستوری #۷۷۷۷* یا اپلیکیشن همتا) استعلام بگیرید. در وضعیت قانونی باید مدل دقیق دستگاه و نام شرکت واردکننده رسمی نمایش داده شود.',
      '## بررسی پلمپ کارخانه و شماره سریال برند',
      'در آیفون‌های جدید، اپل به جای سلفون پلاستیکی از نوار کاغذی کشیدنی با برچسب امنیتی ماوراءبنفش استفاده می‌کند. همچنین شماره سریال روی جعبه را می‌توانید پیش از فعال‌سازی در وب‌سایت رسمی اپل یا سامسونگ بررسی کنید تا مطمئن شوید دستگاه قبلاً اکتیو نشده است.',
      '## انتقال مالکیت قانونی پس از تحویل',
      'در فروشگاه موبایل امیر، تمامی گوشی‌ها همراه با کد فعال‌سازی معتبر روی فاکتور رسمی و گارانتی شرکتی معتبر ۱۸ ماهه (مدیا پردازش، داریا همراه، هماهنگ و صدرتل) ارسال می‌شوند تا پس از دریافت بسته، بلافاصله دستگاه را به نام سیم‌کارت خود فعال کنید.',
    ].join('\n\n'),
    coverImage: 'asset:promoShowcase',
    category: 'آموزش و رجیستری',
    tags: ['رجیستری همتا', 'تشخیص پلمپ', 'خرید امن موبایل'],
    authorName: 'تحریریه موبایل امیر',
    readingTimeMinutes: 6,
    isPublished: true,
    publishedAt: blogDaysAgo(10),
    createdAt: blogDaysAgo(10),
    updatedAt: blogDaysAgo(10),
  },
];

export function sanitizeSlideHref(raw: unknown, fallback = '/catalog'): string {
  const value = String(raw ?? '').trim();
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//')) return value.slice(0, 300);
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return value.slice(0, 500);
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function normalizeLegacyStoreCopy(raw: string): string {
  if (!raw) return raw;
  return raw
    .replace(/جامع\s+امیر\s+سرویس/g, 'مدیا پردازش')
    .replace(/امیر\s+سرویس/g, 'مدیا پردازش')
    .replace(/پیک\s+اکسپرس\s+اختصاصی\s+امیر\s*\(تهران\)/g, 'پیک موتوری فوری شهر تهران')
    .replace(/پیک\s+اکسپرس\s+اختصاصی\s+امیر/g, 'پیک موتوری فوری شهر تهران')
    .replace(/ارسال\s+اکسپرس\s+امیر/g, 'ارسال سریع تیپاکس و پست پیشتاز')
    .replace(/ناوگان\s+ارسال\s+اختصاصی\s+تهران/g, 'پیک موتوری فوری شهر تهران');
}

export function sanitizeSlideImageUrl(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value.slice(0, 1000);
  }
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return value.slice(0, 1000);
      }
    } catch {
      return '';
    }
  }
  const lower = value.toLowerCase();
  if (
    (lower.startsWith('data:image/jpeg;base64,') ||
      lower.startsWith('data:image/png;base64,') ||
      lower.startsWith('data:image/webp;base64,')) &&
    value.length <= 1_200_000
  ) {
    return value;
  }
  return '';
}

export function normalizeHomeSlideInput(
  raw: unknown,
  index: number,
  fallbackId?: string
): HomeHeroSlideDTO | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const title = String(obj.title ?? '').trim().slice(0, 220);
  if (title.length < 2) return null;

  const rawId = String(obj.id ?? fallbackId ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  const id = rawId || `slide-${index + 1}-${Date.now()}`;

  const rawProductId = obj.productId ?? obj.product_id;
  const productId =
    typeof rawProductId === 'string' && rawProductId.trim()
      ? rawProductId.trim().slice(0, 120)
      : null;

  const badge = normalizeLegacyStoreCopy(String(obj.badge ?? '').trim()).slice(0, 120);
  const subtitle = normalizeLegacyStoreCopy(String(obj.subtitle ?? '').trim()).slice(0, 500);
  const ctaLabel = String(obj.ctaLabel ?? obj.cta_label ?? '').trim().slice(0, 80) || 'مشاهده محصول';
  const defaultProductHref = productId ? `/product/${encodeURIComponent(productId)}` : '/catalog';
  const ctaHref = sanitizeSlideHref(obj.ctaHref ?? obj.cta_href, defaultProductHref);
  const secondaryLabel =
    String(obj.secondaryLabel ?? obj.secondary_label ?? '').trim().slice(0, 80) || 'مشاهده کاتالوگ';
  const secondaryHref = sanitizeSlideHref(obj.secondaryHref ?? obj.secondary_href, '/catalog');
  const image = sanitizeSlideImageUrl(obj.image ?? obj.imageUrl ?? obj.image_url);
  const discountRaw = String(obj.discountBadge ?? obj.discount_badge ?? '').trim().slice(0, 60);
  const captionTitle =
    normalizeLegacyStoreCopy(String(obj.captionTitle ?? obj.caption_title ?? '').trim()).slice(0, 120) ||
    title.slice(0, 80);
  const captionSub = normalizeLegacyStoreCopy(String(obj.captionSub ?? obj.caption_sub ?? '').trim()).slice(0, 140);
  const sortOrderRaw = Number(obj.sortOrder ?? obj.sort_order ?? index + 1);
  const sortOrder = Number.isFinite(sortOrderRaw) ? Math.max(0, Math.round(sortOrderRaw)) : index + 1;
  const isActive = obj.isActive !== undefined ? Boolean(obj.isActive) : obj.is_active !== undefined ? Boolean(obj.is_active) : true;

  return {
    id,
    productId,
    badge,
    title,
    subtitle,
    ctaLabel,
    ctaHref,
    secondaryLabel,
    secondaryHref,
    image,
    ...(discountRaw ? { discountBadge: discountRaw } : {}),
    captionTitle,
    captionSub,
    sortOrder,
    isActive,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function normalizeHomeSlidesList(raw: unknown): HomeHeroSlideDTO[] {
  if (!Array.isArray(raw)) return DEFAULT_DEV_HOME_SLIDES.map((s) => ({ ...s }));
  const normalized: HomeHeroSlideDTO[] = [];
  const seenIds = new Set<string>();
  raw.slice(0, 20).forEach((item, idx) => {
    const slide = normalizeHomeSlideInput(item, idx);
    if (!slide) return;
    let uniqueId = slide.id;
    let suffix = 2;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${slide.id}-${suffix++}`;
    }
    seenIds.add(uniqueId);
    normalized.push({ ...slide, id: uniqueId });
  });
  return normalized.sort((a, b) => a.sortOrder - b.sortOrder);
}

export const UPDATED_DIGIKALA_FIVE_SLUGS = [
  'xiaomi-14-ultra',
  'airpods-pro-2-usbc',
  'apple-watch-ultra-2',
  'galaxy-s24-ultra',
  'iphone-16-pro-max',
] as const;

export function getUpdatedDigikalaFiveProducts(): ProductDTO[] {
  const targetSet = new Set<string>(UPDATED_DIGIKALA_FIVE_SLUGS);
  return DEFAULT_DEV_PRODUCTS.filter((p) => targetSet.has(p.id)).map((p) => ({
    ...p,
    colors: p.colors.map((c) => ({ ...c })),
    storageOptions: p.storageOptions.map((s) => ({ ...s })),
    specs: { ...p.specs },
    images: p.images ? [...p.images] : undefined,
    customSpecs: p.customSpecs ? p.customSpecs.map((cs) => ({ ...cs })) : undefined,
  }));
}

export function productNeedsDigikalaFiveSync(existing: ProductDTO): boolean {
  const hasDigikalaRef = Boolean(
    existing.customSpecs?.some((s) => s.label === 'کد مرجع دیجی‌کالا' && /^DKP-\d+/.test(s.value))
  );
  const hasDigikalaImage = Boolean(
    existing.image && existing.image.includes('dkstatics-public.digikala.com')
  );
  return !hasDigikalaRef || !hasDigikalaImage;
}

export async function syncUpdatedDigikalaFiveProducts(storage: {
  findProductByIdOrSlug: (id: string) => Promise<ProductDTO | null>;
  updateProduct: (id: string, patch: Partial<ProductDTO>) => Promise<ProductDTO | null>;
  createProduct: (product: ProductDTO) => Promise<ProductDTO>;
}): Promise<{ updatedIds: string[]; createdIds: string[]; skippedIds: string[] }> {
  const targets = getUpdatedDigikalaFiveProducts();
  const updatedIds: string[] = [];
  const createdIds: string[] = [];
  const skippedIds: string[] = [];

  for (const target of targets) {
    const existing = await storage.findProductByIdOrSlug(target.id);
    if (!existing) {
      await storage.createProduct(target);
      createdIds.push(target.id);
      continue;
    }
    if (!productNeedsDigikalaFiveSync(existing)) {
      skippedIds.push(existing.id);
      continue;
    }
    const { id: _ignoredId, ...patch } = target;
    await storage.updateProduct(existing.id, {
      ...patch,
      priceUpdatedAt: target.priceUpdatedAt || new Date().toISOString(),
    });
    updatedIds.push(existing.id);
  }

  return { updatedIds, createdIds, skippedIds };
}

function sanitizeOptionalHrefServer(raw: unknown, fallback = ''): string {
  const value = String(raw ?? '').trim();
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//')) return value.slice(0, 300);
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return value.slice(0, 600);
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function sanitizeOptionalMediaServer(raw: unknown, fallback = ''): string {
  const value = String(raw ?? '').trim();
  if (!value) return fallback;
  const checked = sanitizeSlideImageUrl(value);
  return checked || fallback;
}

export function normalizeStoreBannerItemServer(
  raw: unknown,
  index: number,
  fallbackId?: string
): StoreBannerDTO | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const title = String(obj.title ?? obj.titleFa ?? obj.title_fa ?? '').trim().slice(0, 180);
  if (title.length < 2) return null;

  const rawId = String(obj.id ?? fallbackId ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  const id = rawId || `banner-${index + 1}-${Date.now()}`;
  const placementRaw = String(obj.placement || 'home_middle').trim();
  const placement: StoreBannerPlacement =
    placementRaw === 'top_bar' ||
    placementRaw === 'home_middle' ||
    placementRaw === 'home_bottom' ||
    placementRaw === 'catalog_top'
      ? placementRaw
      : 'home_middle';

  const sortOrderNum = Number(obj.sortOrder ?? obj.sort_order ?? index + 1);
  return {
    id,
    title,
    subtitle: String(obj.subtitle ?? obj.subtitleFa ?? obj.subtitle_fa ?? '').trim().slice(0, 350),
    imageUrl: sanitizeOptionalMediaServer(obj.imageUrl ?? obj.image_url, ''),
    linkUrl: sanitizeOptionalHrefServer(obj.linkUrl ?? obj.link_url, '/catalog'),
    ctaLabel: String(obj.ctaLabel ?? obj.cta_label ?? '').trim().slice(0, 60) || 'مشاهده',
    placement,
    sortOrder: Number.isFinite(sortOrderNum) ? Math.max(0, Math.round(sortOrderNum)) : index + 1,
    isActive:
      obj.isActive !== undefined
        ? Boolean(obj.isActive)
        : obj.is_active !== undefined
        ? Boolean(obj.is_active)
        : true,
    ...(typeof obj.badgeText === 'string' && obj.badgeText.trim()
      ? { badgeText: obj.badgeText.trim().slice(0, 60) }
      : {}),
  };
}

export function normalizeStoreSettingsServer(
  rawInput: unknown,
  current?: StoreSettingsDTO
): StoreSettingsDTO {
  const base = current ? { ...DEFAULT_DEV_SETTINGS, ...current } : { ...DEFAULT_DEV_SETTINGS };
  const input =
    rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)
      ? (rawInput as Record<string, unknown>)
      : {};

  const rawIdentity = (input.identity as Record<string, unknown> | undefined) || {};
  const prevIdentity = base.identity || DEFAULT_GENERAL_STORE_SETTINGS.identity!;
  const identity: StoreIdentityDTO = {
    storeName:
      String(rawIdentity.storeName ?? prevIdentity.storeName).trim().slice(0, 120) ||
      DEFAULT_GENERAL_STORE_SETTINGS.identity!.storeName,
    storeNameEn: String(rawIdentity.storeNameEn ?? prevIdentity.storeNameEn).trim().slice(0, 120),
    tagline: String(rawIdentity.tagline ?? prevIdentity.tagline).trim().slice(0, 180),
    logoUrl:
      rawIdentity.logoUrl !== undefined
        ? sanitizeOptionalMediaServer(rawIdentity.logoUrl, '')
        : (prevIdentity.logoUrl ?? DEFAULT_GENERAL_STORE_SETTINGS.identity!.logoUrl),
    faviconUrl:
      rawIdentity.faviconUrl !== undefined
        ? sanitizeOptionalMediaServer(rawIdentity.faviconUrl, '')
        : (prevIdentity.faviconUrl ?? DEFAULT_GENERAL_STORE_SETTINGS.identity!.faviconUrl),
  };

  const rawContact = (input.contact as Record<string, unknown> | undefined) || {};
  const prevContact = base.contact || DEFAULT_GENERAL_STORE_SETTINGS.contact!;
  const rawSocial = (rawContact.socialLinks as Record<string, unknown> | undefined) || {};
  const prevSocial = prevContact.socialLinks || DEFAULT_GENERAL_STORE_SETTINGS.contact!.socialLinks;
  const phone =
    String(rawContact.phone ?? input.supportPhone ?? base.supportPhone ?? prevContact.phone)
      .trim()
      .slice(0, 40) || DEFAULT_GENERAL_STORE_SETTINGS.supportPhone;
  const contact: StoreContactDTO = {
    phone,
    secondaryPhone: String(rawContact.secondaryPhone ?? prevContact.secondaryPhone).trim().slice(0, 40),
    email: String(rawContact.email ?? prevContact.email).trim().slice(0, 140),
    supportEmail: String(rawContact.supportEmail ?? prevContact.supportEmail).trim().slice(0, 140),
    addressFa: String(rawContact.addressFa ?? prevContact.addressFa).trim().slice(0, 400),
    postalCode: toEnglishDigitsServer(String(rawContact.postalCode ?? prevContact.postalCode).trim()).slice(0, 20),
    mapUrl: sanitizeOptionalHrefServer(rawContact.mapUrl ?? prevContact.mapUrl, ''),
    socialLinks: {
      instagram: sanitizeOptionalHrefServer(rawSocial.instagram ?? prevSocial.instagram, ''),
      telegram: sanitizeOptionalHrefServer(rawSocial.telegram ?? prevSocial.telegram, ''),
      whatsapp: sanitizeOptionalHrefServer(rawSocial.whatsapp ?? prevSocial.whatsapp, ''),
      aparat: sanitizeOptionalHrefServer(rawSocial.aparat ?? prevSocial.aparat, ''),
      youtube: sanitizeOptionalHrefServer(rawSocial.youtube ?? prevSocial.youtube, ''),
      linkedin: sanitizeOptionalHrefServer(rawSocial.linkedin ?? prevSocial.linkedin, ''),
      twitter: sanitizeOptionalHrefServer(rawSocial.twitter ?? prevSocial.twitter, ''),
      website: sanitizeOptionalHrefServer(rawSocial.website ?? prevSocial.website, ''),
    },
  };

  const rawCurrency = (input.currencyAndTax as Record<string, unknown> | undefined) || {};
  const prevCurrency = base.currencyAndTax || DEFAULT_GENERAL_STORE_SETTINGS.currencyAndTax!;
  const rawTax = (rawCurrency.tax as Record<string, unknown> | undefined) || {};
  const prevTax = prevCurrency.tax;
  const currencyCode = rawCurrency.currencyCode === 'IRR' ? 'IRR' : rawCurrency.currencyCode === 'IRT' ? 'IRT' : prevCurrency.currencyCode;
  const unitRaw = String(rawCurrency.priceDisplayUnit ?? prevCurrency.priceDisplayUnit).trim();
  const priceDisplayUnit: PriceDisplayUnit =
    unitRaw === 'thousand_toman' || unitRaw === 'million_toman' || unitRaw === 'rial'
      ? unitRaw
      : 'toman';
  const defaultUnitSuffix =
    priceDisplayUnit === 'rial'
      ? 'ریال'
      : priceDisplayUnit === 'thousand_toman'
      ? 'هزار تومان'
      : priceDisplayUnit === 'million_toman'
      ? 'میلیون تومان'
      : 'تومان';
  const taxRateRaw = Number(rawTax.ratePercent ?? prevTax.ratePercent);
  const currencyAndTax: CurrencyAndTaxSettingsDTO = {
    currencyCode,
    currencyLabel:
      String(rawCurrency.currencyLabel ?? (currencyCode === 'IRR' ? 'ریال' : 'تومان'))
        .trim()
        .slice(0, 30) || (currencyCode === 'IRR' ? 'ریال' : 'تومان'),
    priceDisplayUnit,
    priceDisplaySuffix:
      String(rawCurrency.priceDisplaySuffix ?? defaultUnitSuffix).trim().slice(0, 40) || defaultUnitSuffix,
    defaultNumeralMode:
      rawCurrency.defaultNumeralMode === 'en'
        ? 'en'
        : rawCurrency.defaultNumeralMode === 'fa'
        ? 'fa'
        : prevCurrency.defaultNumeralMode,
    tax: {
      enabled: rawTax.enabled !== undefined ? Boolean(rawTax.enabled) : prevTax.enabled,
      ratePercent: Number.isFinite(taxRateRaw) ? Math.min(50, Math.max(0, Math.round(taxRateRaw * 100) / 100)) : prevTax.ratePercent,
      labelFa: String(rawTax.labelFa ?? prevTax.labelFa).trim().slice(0, 60) || 'مالیات بر ارزش افزوده',
      includedInPrices:
        rawTax.includedInPrices !== undefined ? Boolean(rawTax.includedInPrices) : prevTax.includedInPrices,
    },
  };

  const rawSchedule = (input.schedule as Record<string, unknown> | undefined) || {};
  const prevSchedule = base.schedule || DEFAULT_GENERAL_STORE_SETTINGS.schedule!;
  const rawHolidays = Array.isArray(rawSchedule.holidays) ? rawSchedule.holidays : prevSchedule.holidays;
  const holidays: StoreHolidayItemDTO[] = rawHolidays
    .slice(0, 60)
    .map((h, idx): StoreHolidayItemDTO | null => {
      if (!h || typeof h !== 'object') return null;
      const ho = h as Record<string, unknown>;
      const title = String(ho.title ?? '').trim().slice(0, 120);
      const dateJalali = String(ho.dateJalali ?? '').trim().slice(0, 40);
      if (!title && !dateJalali) return null;
      return {
        id: String(ho.id || `holiday-${idx + 1}`).trim().slice(0, 60),
        dateJalali,
        title: title || 'تعطیل رسمی',
        isActive: ho.isActive !== false,
      };
    })
    .filter((h): h is StoreHolidayItemDTO => Boolean(h));

  const schedule: StoreScheduleSettingsDTO = {
    workingDaysFa: String(rawSchedule.workingDaysFa ?? prevSchedule.workingDaysFa).trim().slice(0, 120),
    workingHoursFa: String(rawSchedule.workingHoursFa ?? prevSchedule.workingHoursFa).trim().slice(0, 120),
    supportHoursFa: String(rawSchedule.supportHoursFa ?? prevSchedule.supportHoursFa).trim().slice(0, 140),
    holidayNotice: String(rawSchedule.holidayNotice ?? prevSchedule.holidayNotice).trim().slice(0, 400),
    holidays,
  };

  const rawCheckout = (input.checkout as Record<string, unknown> | undefined) || {};
  const prevCheckout = base.checkout || DEFAULT_GENERAL_STORE_SETTINGS.checkout!;
  const minOrderRaw = Number(rawCheckout.minOrderAmount ?? prevCheckout.minOrderAmount);
  const freeShipRaw = Number(
    rawCheckout.freeShippingThreshold ??
      input.freeShippingThreshold ??
      base.freeShippingThreshold ??
      prevCheckout.freeShippingThreshold
  );
  const freeShippingThreshold = Number.isFinite(freeShipRaw)
    ? Math.max(0, Math.round(freeShipRaw))
    : FREE_SHIPPING_THRESHOLD_DEFAULT;

  const rawPayments = Array.isArray(rawCheckout.paymentMethods)
    ? rawCheckout.paymentMethods
    : prevCheckout.paymentMethods;
  const paymentMap = new Map<PaymentMethodDTO, PaymentMethodConfigDTO>(
    DEFAULT_PAYMENT_METHODS_CONFIG.map((d) => [d.id, { ...d }])
  );
  for (const item of rawPayments) {
    if (!item || typeof item !== 'object') continue;
    const po = item as Record<string, unknown>;
    const id = String(po.id || '').trim() as PaymentMethodDTO;
    if (id !== 'online_demo' && id !== 'snappay_demo' && id !== 'cod_demo') continue;
    const def = paymentMap.get(id)!;
    const minAmt = po.minAmount != null && Number.isFinite(Number(po.minAmount)) ? Math.max(0, Math.round(Number(po.minAmount))) : null;
    const maxAmt = po.maxAmount != null && Number.isFinite(Number(po.maxAmount)) ? Math.max(0, Math.round(Number(po.maxAmount))) : null;
    paymentMap.set(id, {
      id,
      label: String(po.label ?? def.label).trim().slice(0, 100) || def.label,
      description: String(po.description ?? def.description).trim().slice(0, 260),
      badgeText: String(po.badgeText ?? def.badgeText ?? '').trim().slice(0, 40),
      isActive: po.isActive !== false,
      minAmount: minAmt,
      maxAmount: maxAmt,
    });
  }

  const rawShippings = Array.isArray(rawCheckout.shippingMethods)
    ? rawCheckout.shippingMethods
    : prevCheckout.shippingMethods;
  const shippingMap = new Map<ShippingCarrierDTO, ShippingMethodConfigDTO>(
    DEFAULT_SHIPPING_METHODS_CONFIG.map((s) => [s.id, { ...s }])
  );
  for (const item of rawShippings) {
    if (!item || typeof item !== 'object') continue;
    const so = item as Record<string, unknown>;
    const id = String(so.id || so.code || '').trim() as ShippingCarrierDTO;
    if (id !== 'tehran_courier' && id !== 'tipax' && id !== 'pishtaz') continue;
    const def = shippingMap.get(id)!;
    const baseCostRaw = Number(so.baseCostToman ?? def.baseCostToman);
    const freeAbove =
      so.freeAboveToman !== undefined && so.freeAboveToman !== null && so.freeAboveToman !== ''
        ? Math.max(0, Math.round(Number(so.freeAboveToman)))
        : null;
    const sortOrderRaw = Number(so.sortOrder ?? def.sortOrder);
    shippingMap.set(id, {
      id,
      code: id,
      label: String(so.label ?? def.label).trim().slice(0, 120) || def.label,
      description: String(so.description ?? def.description).trim().slice(0, 260),
      deliverySlot:
        so.deliverySlot === 'express' || so.deliverySlot === 'standard'
          ? so.deliverySlot
          : def.deliverySlot,
      baseCostToman: Number.isFinite(baseCostRaw) ? Math.max(0, Math.round(baseCostRaw)) : def.baseCostToman,
      freeAboveToman: freeAbove !== null && Number.isFinite(freeAbove) ? freeAbove : null,
      estimatedDays: String(so.estimatedDays ?? def.estimatedDays).trim().slice(0, 80),
      tehranOnly: so.tehranOnly !== undefined ? Boolean(so.tehranOnly) : def.tehranOnly,
      isActive: so.isActive !== false,
      sortOrder: Number.isFinite(sortOrderRaw) ? Math.round(sortOrderRaw) : def.sortOrder,
    });
  }

  const checkout: StoreCheckoutSettingsDTO = {
    minOrderAmount: Number.isFinite(minOrderRaw) ? Math.max(0, Math.round(minOrderRaw)) : 0,
    freeShippingThreshold,
    allowGuestCheckout:
      rawCheckout.allowGuestCheckout !== undefined
        ? Boolean(rawCheckout.allowGuestCheckout)
        : prevCheckout.allowGuestCheckout,
    paymentMethods: [...paymentMap.values()],
    shippingMethods: [...shippingMap.values()].sort((a, b) => a.sortOrder - b.sortOrder),
  };

  const rawNotifications = (input.notifications as Record<string, unknown> | undefined) || {};
  const prevNotif = base.notifications || DEFAULT_GENERAL_STORE_SETTINGS.notifications!;
  const rawSms = (rawNotifications.sms as Record<string, unknown> | undefined) || {};
  const rawEmail = (rawNotifications.email as Record<string, unknown> | undefined) || {};
  const smsProviderRaw = String(rawSms.provider ?? prevNotif.sms.provider).trim();
  const smsProvider =
    smsProviderRaw === 'kavenegar' ||
    smsProviderRaw === 'smsir' ||
    smsProviderRaw === 'webhook' ||
    smsProviderRaw === 'disabled'
      ? smsProviderRaw
      : prevNotif.sms.provider;

  const notifications: StoreNotificationSettingsDTO = {
    sms: {
      enabled: rawSms.enabled !== undefined ? Boolean(rawSms.enabled) : prevNotif.sms.enabled,
      provider: smsProvider,
      senderNumber: String(rawSms.senderNumber ?? prevNotif.sms.senderNumber).trim().slice(0, 40),
      sendOnOrderPlaced:
        rawSms.sendOnOrderPlaced !== undefined
          ? Boolean(rawSms.sendOnOrderPlaced)
          : prevNotif.sms.sendOnOrderPlaced,
      sendOnPaymentResult:
        rawSms.sendOnPaymentResult !== undefined
          ? Boolean(rawSms.sendOnPaymentResult)
          : prevNotif.sms.sendOnPaymentResult,
      sendOnStatusChanged:
        rawSms.sendOnStatusChanged !== undefined
          ? Boolean(rawSms.sendOnStatusChanged)
          : prevNotif.sms.sendOnStatusChanged,
      sendOnBackInStock:
        rawSms.sendOnBackInStock !== undefined
          ? Boolean(rawSms.sendOnBackInStock)
          : prevNotif.sms.sendOnBackInStock,
      orderPlacedTemplate:
        String(rawSms.orderPlacedTemplate ?? prevNotif.sms.orderPlacedTemplate).trim().slice(0, 300) ||
        prevNotif.sms.orderPlacedTemplate,
      statusChangedTemplate:
        String(rawSms.statusChangedTemplate ?? prevNotif.sms.statusChangedTemplate).trim().slice(0, 300) ||
        prevNotif.sms.statusChangedTemplate,
    },
    email: {
      enabled: rawEmail.enabled !== undefined ? Boolean(rawEmail.enabled) : prevNotif.email.enabled,
      senderName:
        String(rawEmail.senderName ?? prevNotif.email.senderName).trim().slice(0, 100) ||
        prevNotif.email.senderName,
      fromEmail: String(rawEmail.fromEmail ?? prevNotif.email.fromEmail).trim().slice(0, 140),
      replyToEmail: String(rawEmail.replyToEmail ?? prevNotif.email.replyToEmail).trim().slice(0, 140),
      sendOnOrderPlaced:
        rawEmail.sendOnOrderPlaced !== undefined
          ? Boolean(rawEmail.sendOnOrderPlaced)
          : prevNotif.email.sendOnOrderPlaced,
      sendOnPaymentResult:
        rawEmail.sendOnPaymentResult !== undefined
          ? Boolean(rawEmail.sendOnPaymentResult)
          : prevNotif.email.sendOnPaymentResult,
      sendOnStatusChanged:
        rawEmail.sendOnStatusChanged !== undefined
          ? Boolean(rawEmail.sendOnStatusChanged)
          : prevNotif.email.sendOnStatusChanged,
      sendOnWelcome:
        rawEmail.sendOnWelcome !== undefined
          ? Boolean(rawEmail.sendOnWelcome)
          : prevNotif.email.sendOnWelcome,
      sendOnTicketCreated:
        rawEmail.sendOnTicketCreated !== undefined
          ? Boolean(rawEmail.sendOnTicketCreated)
          : prevNotif.email.sendOnTicketCreated !== false,
      sendOnTicketStatusChanged:
        rawEmail.sendOnTicketStatusChanged !== undefined
          ? Boolean(rawEmail.sendOnTicketStatusChanged)
          : prevNotif.email.sendOnTicketStatusChanged !== false,
      sendOnTicketReply:
        rawEmail.sendOnTicketReply !== undefined
          ? Boolean(rawEmail.sendOnTicketReply)
          : prevNotif.email.sendOnTicketReply !== false,
      footerSignature: String(rawEmail.footerSignature ?? prevNotif.email.footerSignature)
        .trim()
        .slice(0, 260),
    },
  };

  const rawHome = (input.homepage as Record<string, unknown> | undefined) || {};
  const prevHome = base.homepage || DEFAULT_GENERAL_STORE_SETTINGS.homepage!;
  const autoplayRaw = Number(rawHome.heroAutoplaySeconds ?? prevHome.heroAutoplaySeconds);
  const homepage: HomePageSettingsDTO = {
    showHeroSlider: rawHome.showHeroSlider !== undefined ? Boolean(rawHome.showHeroSlider) : prevHome.showHeroSlider,
    heroAutoplaySeconds: Number.isFinite(autoplayRaw) ? Math.min(30, Math.max(2, Math.round(autoplayRaw))) : prevHome.heroAutoplaySeconds,
    showCategoryStrip: rawHome.showCategoryStrip !== undefined ? Boolean(rawHome.showCategoryStrip) : prevHome.showCategoryStrip,
    showFeaturedDeals: rawHome.showFeaturedDeals !== undefined ? Boolean(rawHome.showFeaturedDeals) : prevHome.showFeaturedDeals,
    featuredDealsTitle: String(rawHome.featuredDealsTitle ?? prevHome.featuredDealsTitle).trim().slice(0, 120),
    featuredDealsSubtitle: String(rawHome.featuredDealsSubtitle ?? prevHome.featuredDealsSubtitle).trim().slice(0, 220),
    showSpecialDiscountBanner:
      rawHome.showSpecialDiscountBanner !== undefined
        ? Boolean(rawHome.showSpecialDiscountBanner)
        : prevHome.showSpecialDiscountBanner,
    specialDiscountBannerBadge: String(
      rawHome.specialDiscountBannerBadge ?? prevHome.specialDiscountBannerBadge
    )
      .trim()
      .slice(0, 100),
    specialDiscountBannerTitle: String(
      rawHome.specialDiscountBannerTitle ?? prevHome.specialDiscountBannerTitle
    )
      .trim()
      .slice(0, 180),
    specialDiscountBannerBody: String(
      rawHome.specialDiscountBannerBody ?? prevHome.specialDiscountBannerBody
    )
      .trim()
      .slice(0, 360),
    showPopularProducts:
      rawHome.showPopularProducts !== undefined ? Boolean(rawHome.showPopularProducts) : prevHome.showPopularProducts,
    popularProductsTitle: String(rawHome.popularProductsTitle ?? prevHome.popularProductsTitle).trim().slice(0, 120),
    showBrandsSection:
      rawHome.showBrandsSection !== undefined ? Boolean(rawHome.showBrandsSection) : prevHome.showBrandsSection,
    brandsTitle: String(rawHome.brandsTitle ?? prevHome.brandsTitle).trim().slice(0, 120),
    showAnkerBanner: rawHome.showAnkerBanner !== undefined ? Boolean(rawHome.showAnkerBanner) : prevHome.showAnkerBanner,
    showInstallmentsBanner:
      rawHome.showInstallmentsBanner !== undefined
        ? Boolean(rawHome.showInstallmentsBanner)
        : prevHome.showInstallmentsBanner,
    showWhyUsSection:
      rawHome.showWhyUsSection !== undefined ? Boolean(rawHome.showWhyUsSection) : prevHome.showWhyUsSection,
    showRecentlyViewed:
      rawHome.showRecentlyViewed !== undefined ? Boolean(rawHome.showRecentlyViewed) : prevHome.showRecentlyViewed,
    showBlogSection: rawHome.showBlogSection !== undefined ? Boolean(rawHome.showBlogSection) : prevHome.showBlogSection,
    blogTitle: String(rawHome.blogTitle ?? prevHome.blogTitle).trim().slice(0, 120),
    showTestimonials:
      rawHome.showTestimonials !== undefined ? Boolean(rawHome.showTestimonials) : prevHome.showTestimonials,
  };

  const rawBanners = Array.isArray(input.banners) ? input.banners : base.banners || [];
  const banners: StoreBannerDTO[] = rawBanners
    .slice(0, 30)
    .map((b, idx) => normalizeStoreBannerItemServer(b, idx))
    .filter((b): b is StoreBannerDTO => Boolean(b))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const rawMenus = (input.menus as Record<string, unknown> | undefined) || {};
  const prevMenus = base.menus || DEFAULT_GENERAL_STORE_SETTINGS.menus!;
  const rawHeaderLinks = Array.isArray(rawMenus.headerLinks) ? rawMenus.headerLinks : prevMenus.headerLinks;
  const headerLinks: MenuLinkItemDTO[] = rawHeaderLinks
    .slice(0, 20)
    .map((m, idx): MenuLinkItemDTO | null => {
      if (!m || typeof m !== 'object') return null;
      const mo = m as Record<string, unknown>;
      const label = String(mo.label ?? '').trim().slice(0, 60);
      if (!label) return null;
      const sortRaw = Number(mo.sortOrder ?? idx + 1);
      return {
        id: String(mo.id || `nav-${idx + 1}`).trim().slice(0, 60),
        label,
        href: sanitizeOptionalHrefServer(mo.href, '/'),
        ...(typeof mo.categoryId === 'string' && mo.categoryId.trim()
          ? { categoryId: mo.categoryId.trim().slice(0, 40) }
          : {}),
        accent: Boolean(mo.accent),
        isActive: mo.isActive !== false,
        sortOrder: Number.isFinite(sortRaw) ? Math.round(sortRaw) : idx + 1,
        openInNewTab: Boolean(mo.openInNewTab),
      };
    })
    .filter((m): m is MenuLinkItemDTO => Boolean(m))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const menus: StoreMenusSettingsDTO = {
    headerLinks: headerLinks.length > 0 ? headerLinks : DEFAULT_HEADER_MENU_LINKS.map((l) => ({ ...l })),
  };

  const rawFooter = (input.footer as Record<string, unknown> | undefined) || {};
  const prevFooter = base.footer || DEFAULT_GENERAL_STORE_SETTINGS.footer!;
  const normalizeFooterLinks = (arr: unknown, fallback: FooterLinkItemDTO[]): FooterLinkItemDTO[] => {
    if (!Array.isArray(arr)) return fallback.map((l) => ({ ...l }));
    const list = arr
      .slice(0, 20)
      .map((item, idx): FooterLinkItemDTO | null => {
        if (!item || typeof item !== 'object') return null;
        const fo = item as Record<string, unknown>;
        const label = String(fo.label ?? '').trim().slice(0, 80);
        if (!label) return null;
        return {
          id: String(fo.id || `fl-${idx + 1}`).trim().slice(0, 60),
          label,
          href: sanitizeOptionalHrefServer(fo.href, '/'),
          isActive: fo.isActive !== false,
        };
      })
      .filter((x): x is FooterLinkItemDTO => Boolean(x));
    return list;
  };

  const footer: StoreFooterSettingsDTO = {
    aboutTitle: String(rawFooter.aboutTitle ?? prevFooter.aboutTitle).trim().slice(0, 120) || prevFooter.aboutTitle,
    aboutText: String(rawFooter.aboutText ?? prevFooter.aboutText).trim().slice(0, 800),
    copyrightText: String(rawFooter.copyrightText ?? prevFooter.copyrightText).trim().slice(0, 220),
    rightTagline: String(rawFooter.rightTagline ?? prevFooter.rightTagline).trim().slice(0, 160),
    showTrustPillars:
      rawFooter.showTrustPillars !== undefined ? Boolean(rawFooter.showTrustPillars) : prevFooter.showTrustPillars,
    showNewsletter:
      rawFooter.showNewsletter !== undefined ? Boolean(rawFooter.showNewsletter) : prevFooter.showNewsletter,
    newsletterTitle: String(rawFooter.newsletterTitle ?? prevFooter.newsletterTitle).trim().slice(0, 100),
    newsletterDescription: String(rawFooter.newsletterDescription ?? prevFooter.newsletterDescription)
      .trim()
      .slice(0, 300),
    quickLinks: normalizeFooterLinks(rawFooter.quickLinks, prevFooter.quickLinks),
    customerServiceLinks: normalizeFooterLinks(rawFooter.customerServiceLinks, prevFooter.customerServiceLinks),
  };

  const rawMaintenance = (input.maintenance as Record<string, unknown> | undefined) || {};
  const prevMaintenance = base.maintenance || DEFAULT_GENERAL_STORE_SETTINGS.maintenance!;
  const maintenance: MaintenanceSettingsDTO = {
    enabled:
      rawMaintenance.enabled !== undefined ? Boolean(rawMaintenance.enabled) : prevMaintenance.enabled,
    title:
      String(rawMaintenance.title ?? prevMaintenance.title).trim().slice(0, 140) ||
      DEFAULT_GENERAL_STORE_SETTINGS.maintenance!.title,
    message:
      String(rawMaintenance.message ?? prevMaintenance.message).trim().slice(0, 500) ||
      DEFAULT_GENERAL_STORE_SETTINGS.maintenance!.message,
    expectedReturnLabel: String(
      rawMaintenance.expectedReturnLabel ?? prevMaintenance.expectedReturnLabel
    )
      .trim()
      .slice(0, 100),
    allowAdminBypass:
      rawMaintenance.allowAdminBypass !== undefined
        ? Boolean(rawMaintenance.allowAdminBypass)
        : prevMaintenance.allowAdminBypass,
  };

  const rawMessages = (input.messages as Record<string, unknown> | undefined) || {};
  const prevMessages = base.messages || DEFAULT_GENERAL_STORE_SETTINGS.messages!;
  const announcementText = normalizeLegacyStoreCopy(
    String(
      rawMessages.announcementText ??
        input.announcementText ??
        base.announcementText ??
        prevMessages.announcementText
    )
      .trim()
      .slice(0, 260)
  );
  const messages: StoreMessagesSettingsDTO = {
    announcementText,
    announcementLink: sanitizeOptionalHrefServer(
      rawMessages.announcementLink ?? prevMessages.announcementLink,
      '/catalog'
    ),
    announcementActive:
      rawMessages.announcementActive !== undefined
        ? Boolean(rawMessages.announcementActive)
        : prevMessages.announcementActive,
    topSecurityBadgeText: String(
      rawMessages.topSecurityBadgeText ?? prevMessages.topSecurityBadgeText
    )
      .trim()
      .slice(0, 140),
    cartNotice: String(rawMessages.cartNotice ?? prevMessages.cartNotice).trim().slice(0, 350),
    checkoutNotice: String(rawMessages.checkoutNotice ?? prevMessages.checkoutNotice).trim().slice(0, 350),
    emptyCartMessage: String(rawMessages.emptyCartMessage ?? prevMessages.emptyCartMessage)
      .trim()
      .slice(0, 350),
    orderSuccessMessage: String(rawMessages.orderSuccessMessage ?? prevMessages.orderSuccessMessage)
      .trim()
      .slice(0, 350),
    holidayBannerMessage: String(rawMessages.holidayBannerMessage ?? prevMessages.holidayBannerMessage)
      .trim()
      .slice(0, 260),
    outOfStockMessage: String(rawMessages.outOfStockMessage ?? prevMessages.outOfStockMessage)
      .trim()
      .slice(0, 260),
  };

  return {
    announcementText: messages.announcementText,
    freeShippingThreshold: checkout.freeShippingThreshold,
    supportPhone: contact.phone,
    ...(base.homeSlides ? { homeSlides: base.homeSlides } : {}),
    ...(base.seoSettings ? { seoSettings: base.seoSettings } : {}),
    identity,
    contact,
    currencyAndTax,
    schedule,
    checkout,
    notifications,
    homepage,
    banners,
    menus,
    footer,
    maintenance,
    messages,
    updatedAt:
      typeof input.updatedAt === 'string' && input.updatedAt.trim()
        ? input.updatedAt
        : new Date().toISOString(),
  };
}

export function toPublicStoreSettingsServer(full: StoreSettingsDTO): StoreSettingsDTO {
  const normalized = normalizeStoreSettingsServer(full, full);
  const { notifications: _omitAdminNotifs, ...publicFields } = normalized;
  return {
    ...publicFields,
    banners: (normalized.banners || [])
      .filter((b) => b.isActive !== false)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    ...(normalized.homeSlides ? { homeSlides: normalized.homeSlides } : {}),
    ...(normalized.seoSettings ? { seoSettings: normalized.seoSettings } : {}),
  };
}

