export type CategoryId = 'all' | 'offers' | (string & {});

export type BrandId =
  | 'Apple'
  | 'Samsung'
  | 'Xiaomi'
  | 'Huawei'
  | 'Honor'
  | 'Anker'
  | 'Motorola'
  | (string & {});

export type SortOption =
  | 'newest'
  | 'bestselling'
  | 'cheapest'
  | 'expensive'
  | 'popular'
  | 'biggest_discount';

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
}

export interface StorageVariant {
  label: string;
  subtitle: string;
  priceDelta: number;
}

export interface CustomSpecItem {
  label: string;
  value: string;
}

export interface ProductSpecs {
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

export interface CategoryItem {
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

export interface BrandItem {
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

export interface WarrantyItem {
  id: string;
  providerName: string;
  durationMonths: number;
  coverageFa: string;
  termsUrl?: string | null;
  isActive: boolean;
}

export interface AttributeDefinition {
  id: string;
  code: string;
  nameFa: string;
  nameEn: string;
  dataType: 'text' | 'number' | 'boolean' | 'select';
  unit?: string | null;
  isFilterable: boolean;
  sortOrder: number;
  categoryIds?: string[];
}

export interface ProductAttributeValue {
  id?: string;
  productId: string;
  attributeId: string;
  code: string;
  nameFa: string;
  nameEn: string;
  dataType: 'text' | 'number' | 'boolean' | 'select';
  unit?: string | null;
  valueText?: string | null;
  valueNumber?: number | null;
  valueBoolean?: boolean | null;
  displayValue: string;
}

export interface ProductVariant {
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
  availableStock?: number;
  reservedInCartCount?: number;
  isPublished: boolean;
}

export interface WarehouseItem {
  id: string;
  code: string;
  nameFa: string;
  city: string;
  addressFa?: string | null;
  isActive: boolean;
}

export interface WarehouseStockItem {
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

export interface StockMovementItem {
  id: string;
  warehouseId: string;
  variantId: string;
  movementType:
    | 'opening_balance'
    | 'purchase_inflow'
    | 'order_sale'
    | 'customer_return'
    | 'transfer_out'
    | 'transfer_in'
    | 'inventory_adjustment';
  quantityChange: number;
  balanceAfter: number;
  referenceType?: string | null;
  referenceId?: string | null;
  idempotencyKey?: string | null;
  noteFa?: string | null;
  createdAt: string;
}

export interface Product {
  id: string;
  slug: string;
  nameFa: string;
  nameEn: string;
  modelName?: string;
  descriptionFa?: string;
  editorialReview?: string;
  brand: BrandId;
  category: string;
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
  colors: ProductColor[];
  storageOptions: StorageVariant[];
  specs: ProductSpecs;
  customSpecs?: CustomSpecItem[];
  variants?: ProductVariant[];
  attributeValues?: ProductAttributeValue[];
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

export interface CartItem {
  key: string;
  productId: string;
  variantId?: string;
  sku?: string;
  partNumber?: string;
  simType?: string;
  slug: string;
  nameFa: string;
  brand: BrandId;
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

export interface FilterState {
  category: CategoryId;
  searchQuery: string;
  brands: BrandId[];
  inStockOnly: boolean;
  discountedOnly: boolean;
  expressOnly: boolean;
  minPrice: number;
  maxPrice: number;
  storage: string | null;
  ram: string | null;
  colorId: string | null;
  attributeFilters?: Record<string, string>;
  sortBy: SortOption;
}

export interface CatalogFacetBrand {
  name: string;
  count: number;
}

export interface CatalogFacetColor {
  id: string;
  label: string;
  hex: string;
  count: number;
}

export interface CatalogFacetAttributeOption {
  value: string;
  label: string;
  count: number;
}

export interface CatalogFacetAttribute {
  id: string;
  code: string;
  nameFa: string;
  nameEn: string;
  dataType: 'text' | 'number' | 'boolean' | 'select';
  unit?: string | null;
  sortOrder: number;
  options: CatalogFacetAttributeOption[];
}

export interface CatalogFacets {
  brands: CatalogFacetBrand[];
  colors: CatalogFacetColor[];
  storages: string[];
  rams: string[];
  minPrice: number;
  maxPrice: number;
  attributes?: CatalogFacetAttribute[];
}

export interface PaginatedProductsResponse {
  products: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets?: CatalogFacets;
}

export type PaymentMethod = 'online_demo' | 'snappay_demo' | 'cod_demo';
export type ShippingCarrier = 'tehran_courier' | 'tipax' | 'pishtaz';

export interface CheckoutFormData {
  fullName: string;
  phone: string;
  email?: string;
  city: string;
  address: string;
  postalCode: string;
  deliverySlot: 'express' | 'standard';
  shippingCarrier?: ShippingCarrier;
  paymentMethod?: PaymentMethod;
}

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'expired';

export type PaymentStatus = 'unpaid' | 'pending_gateway' | 'paid' | 'not_required';

export interface OrderRecord {
  orderCode: string;
  shaparakRef: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  city: string;
  shippingAddress: string;
  postalCode: string;
  deliverySlot: 'express' | 'standard';
  shippingCarrier?: ShippingCarrier;
  paymentMethod?: PaymentMethod;
  couponCode: string | null;
  subtotal: number;
  productDiscount: number;
  couponDiscount: number;
  taxAmount?: number;
  shippingCost: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  idempotencyKey?: string;
  expiresAt?: string | null;
  expiredAt?: string | null;
  deliveryPin: string;
  imeiSample: string;
  adminNote?: string;
  items: CartItem[];
  createdAt: string;
}

export interface OrderSummary {
  orderCode: string;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  deliverySlot: 'express' | 'standard';
  shippingCarrier?: ShippingCarrier;
  expiresAt?: string | null;
  createdAt: string;
  requiresVerification: true;
  isGuestOrder: boolean;
}

export interface OrderLookupResult {
  found: boolean;
  authorized: boolean;
  requiresVerification: boolean;
  isGuestOrder: boolean;
  order: OrderRecord | null;
  summary?: OrderSummary;
  error?: string;
}

export interface ContactFormData {
  fullName: string;
  phone: string;
  email?: string;
  department: string;
  orderCode: string;
  message: string;
}

export interface SupportTicket {
  id?: string;
  userId?: string | null;
  ticketCode: string;
  fullName: string;
  phone: string;
  email?: string | null;
  department: string;
  orderCode: string;
  message: string;
  status?: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface StockAlertItem {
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

export interface NotificationPreferences {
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

export interface PriceAlertItem {
  id: string;
  userId?: string | null;
  email: string;
  phone?: string | null;
  productId: string;
  targetPriceToman?: number | null;
  notifiedAt?: string | null;
  createdAt: string;
}

export interface NotificationDeliveryLogItem {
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

export interface UserNotificationItem {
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

export type UserNotification = UserNotificationItem;

export interface ProductQuestionItem {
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

export type ProductQuestion = ProductQuestionItem;

export interface UserAddress {
  id: string;
  label: string;
  receiverName: string;
  phone: string;
  city: string;
  address: string;
  postalCode: string;
  isDefault: boolean;
}

export type UserRole = 'customer' | 'admin';

export interface DemoUser {
  id?: string;
  username?: string;
  fullName: string;
  phone: string;
  email: string;
  role?: UserRole;
  avatarUrl?: string;
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  hasPassword?: boolean;
  nationalId?: string;
  birthDate?: string;
  newsletterOptIn?: boolean;
  addresses?: UserAddress[];
  wishlist?: string[];
  createdAt?: string;
  lastLoginAt?: string;
}

export interface PublicUserProfile {
  username: string;
  fullName: string;
  avatarUrl?: string;
  role: UserRole;
  memberSince: string;
}

export type OtpPurpose = 'signup' | 'login' | 'login-2fa' | 'reset-password' | 'change-email';

export interface ResendServiceStatus {
  resendConfigured: boolean;
  fromAddress: string;
  usingTestSender: boolean;
}

export interface ProductReview {
  id: string;
  author: string;
  authorUsername?: string;
  dateLabel: string;
  rating: number;
  comment: string;
  verified: boolean;
  isApproved?: boolean;
}

export interface CouponRule {
  code: string;
  discountType: 'fixed' | 'percent';
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount?: number;
  descriptionFa?: string;
  isActive?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
  usageLimit?: number | null;
  perUserLimit?: number | null;
  usedCount?: number;
}

export interface InstallmentPlan {
  totalPrice: number;
  downPaymentPercent: number;
  downPaymentAmount: number;
  financedAmount: number;
  months: number;
  monthlyRatePercent: number;
  monthlyPayment: number;
  totalInstallmentsAmount: number;
  totalPayableWithPlan: number;
}

export interface HomeSlideItem {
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

export interface SeoRedirectRule {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  isActive: boolean;
}

export interface SeoOrganizationConfig {
  name: string;
  alternateName?: string;
  url: string;
  phone: string;
  email?: string;
  addressFa?: string;
  logoUrl?: string;
  sameAs?: string[];
}

export interface SeoSettings {
  siteTitle: string;
  siteDescription: string;
  defaultOgImage: string;
  googleSearchConsoleVerification: string;
  googleAnalyticsId: string;
  robotsDisallowPaths: string[];
  organization: SeoOrganizationConfig;
  redirects: SeoRedirectRule[];
  updatedAt?: string;
}

export type CoreWebVitalsMetricName = 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB';

export interface CoreWebVitalsSample {
  id: string;
  name: CoreWebVitalsMetricName;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  path: string;
  deviceType?: 'mobile' | 'desktop';
  recordedAt: string;
}

export interface CoreWebVitalsSummaryItem {
  name: CoreWebVitalsMetricName;
  labelFa: string;
  unit: string;
  sampleCount: number;
  latestValue: number | null;
  averageValue: number | null;
  p75Value: number | null;
  latestRating: 'good' | 'needs-improvement' | 'poor' | null;
  thresholds: { good: number; poor: number };
}

export interface SeoAuditIssue {
  id: string;
  entityType: 'product' | 'category' | 'brand' | 'settings';
  entityId: string;
  entityLabel: string;
  severity: 'error' | 'warning';
  code: string;
  message: string;
  path: string;
}

export interface StoreIdentitySettings {
  storeName: string;
  storeNameEn: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
}

export interface StoreSocialLinks {
  instagram: string;
  telegram: string;
  whatsapp: string;
  aparat: string;
  youtube: string;
  linkedin: string;
  twitter: string;
  website: string;
}

export interface StoreContactSettings {
  phone: string;
  secondaryPhone: string;
  email: string;
  supportEmail: string;
  addressFa: string;
  postalCode: string;
  mapUrl: string;
  socialLinks: StoreSocialLinks;
}

export type PriceDisplayUnit = 'toman' | 'thousand_toman' | 'million_toman' | 'rial';

export interface StoreTaxConfig {
  enabled: boolean;
  ratePercent: number;
  labelFa: string;
  includedInPrices: boolean;
}

export interface CurrencyAndTaxSettings {
  currencyCode: 'IRT' | 'IRR';
  currencyLabel: string;
  priceDisplayUnit: PriceDisplayUnit;
  priceDisplaySuffix: string;
  defaultNumeralMode: 'fa' | 'en';
  tax: StoreTaxConfig;
}

export interface StoreHolidayItem {
  id: string;
  dateJalali: string;
  title: string;
  isActive: boolean;
}

export interface StoreScheduleSettings {
  workingDaysFa: string;
  workingHoursFa: string;
  supportHoursFa: string;
  holidayNotice: string;
  holidays: StoreHolidayItem[];
}

export interface PaymentMethodConfig {
  id: PaymentMethod;
  label: string;
  description: string;
  badgeText?: string;
  isActive: boolean;
  minAmount?: number | null;
  maxAmount?: number | null;
}

export interface ShippingMethodConfig {
  id: ShippingCarrier;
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

export interface StoreCheckoutSettings {
  minOrderAmount: number;
  freeShippingThreshold: number;
  allowGuestCheckout: boolean;
  paymentMethods: PaymentMethodConfig[];
  shippingMethods: ShippingMethodConfig[];
}

export interface SmsNotificationSettings {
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

export interface EmailNotificationSettings {
  enabled: boolean;
  senderName: string;
  fromEmail: string;
  replyToEmail: string;
  sendOnOrderPlaced: boolean;
  sendOnPaymentResult: boolean;
  sendOnStatusChanged: boolean;
  sendOnWelcome: boolean;
  sendOnTicketCreated?: boolean;
  sendOnTicketStatusChanged?: boolean;
  sendOnTicketReply?: boolean;
  footerSignature: string;
}

export interface StoreNotificationSettings {
  sms: SmsNotificationSettings;
  email: EmailNotificationSettings;
}

export interface HomePageSettings {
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

export interface StoreBannerItem {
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

export type StoreBanner = StoreBannerItem;

export interface MenuLinkItem {
  id: string;
  label: string;
  href: string;
  categoryId?: string;
  accent?: boolean;
  isActive: boolean;
  sortOrder: number;
  openInNewTab?: boolean;
}

export interface StoreMenusSettings {
  headerLinks: MenuLinkItem[];
}

export interface FooterLinkItem {
  id: string;
  label: string;
  href: string;
  isActive: boolean;
}

export interface StoreFooterSettings {
  aboutTitle: string;
  aboutText: string;
  copyrightText: string;
  rightTagline: string;
  showTrustPillars: boolean;
  showNewsletter: boolean;
  newsletterTitle: string;
  newsletterDescription: string;
  quickLinks: FooterLinkItem[];
  customerServiceLinks: FooterLinkItem[];
}

export interface MaintenanceSettings {
  enabled: boolean;
  title: string;
  message: string;
  expectedReturnLabel: string;
  allowAdminBypass: boolean;
}

export interface StoreMessagesSettings {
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

export interface StoreSettings {
  announcementText: string;
  freeShippingThreshold: number;
  supportPhone: string;
  homeSlides?: HomeSlideItem[];
  seoSettings?: SeoSettings;
  identity?: StoreIdentitySettings;
  contact?: StoreContactSettings;
  currencyAndTax?: CurrencyAndTaxSettings;
  schedule?: StoreScheduleSettings;
  checkout?: StoreCheckoutSettings;
  notifications?: StoreNotificationSettings;
  homepage?: HomePageSettings;
  banners?: StoreBannerItem[];
  menus?: StoreMenusSettings;
  footer?: StoreFooterSettings;
  maintenance?: MaintenanceSettings;
  messages?: StoreMessagesSettings;
  updatedAt?: string;
}

export interface BlogPostItem {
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

export interface BlogListResponse {
  posts: BlogPostItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  categories: string[];
}

