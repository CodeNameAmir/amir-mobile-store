import type {
  BrandId,
  BrandItem,
  CartItem,
  CatalogFacetAttribute,
  CatalogFacets,
  CategoryItem,
  CheckoutFormData,
  ContactFormData,
  CouponRule,
  FilterState,
  InstallmentPlan,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ShippingCarrier,
  ShippingMethodConfig,
  StoreSettings,
  StoreTaxConfig,
} from '../types/store';
import { getActiveNumeralMode, type NumeralMode } from './uiPreferences';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export const FREE_SHIPPING_THRESHOLD = 1_000_000;
export const TEHRAN_EXPRESS_SHIPPING_FEE = 150_000;
export const NATIONAL_POST_SHIPPING_FEE = 95_000;
export const STANDARD_SHIPPING_FEE = TEHRAN_EXPRESS_SHIPPING_FEE;
export const DEFAULT_MONTHLY_INSTALLMENT_RATE = 2.2; // 2.2% monthly fee

export const DEFAULT_STORE_SETTINGS_FALLBACK: StoreSettings = {
  announcementText: 'ارسال رایگان برای خریدهای بالای ۱ میلیون تومان به سراسر ایران',
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  supportPhone: '۰۲۱-۸۸۸۸۹۹۹۹',
  identity: {
    storeName: 'فروشگاه موبایل امیر',
    storeNameEn: 'Amir Mobile',
    tagline: 'تخصصی‌ترین مرجع موبایل و لوازم جانبی اورجینال',
    logoUrl: '/assets/aistudio/logo_9d83163d.png',
    faviconUrl: '/assets/aistudio/logo_9d83163d.png',
  },
  contact: {
    phone: '۰۲۱-۸۸۸۸۹۹۹۹',
    secondaryPhone: '۰۹۱۲۳۴۵۶۷۸۹',
    email: 'support@codenameamir.ir',
    supportEmail: 'support@codenameamir.ir',
    addressFa: 'تهران، خیابان ولیعصر، تقاطع طالقانی، مجتمع تجاری نور، طبقه همکف، پلاک ۱۲',
    postalCode: '1593643111',
    mapUrl: 'https://maps.google.com/?q=35.7022,51.4095',
    socialLinks: {
      instagram: 'https://instagram.com/amirmobile.ir',
      telegram: 'https://t.me/amirmobile_ir',
      whatsapp: 'https://wa.me/989123456789',
      aparat: '',
      youtube: '',
      linkedin: '',
      twitter: '',
      website: 'https://amir-mobile-store.codenameamir.ir',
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
      ratePercent: 10,
      labelFa: 'مالیات بر ارزش افزوده',
      includedInPrices: true,
    },
  },
  schedule: {
    workingDaysFa: 'شنبه تا پنج‌شنبه (به‌جز تعطیلات رسمی)',
    workingHoursFa: '۹:۳۰ تا ۲۰:۳۰',
    supportHoursFa: 'شنبه تا پنج‌شنبه ۹ تا ۲۱ · جمعه ۱۱ تا ۱۷',
    holidayNotice: 'سفارش‌های ثبت‌شده در روزهای تعطیل در اولین روز کاری پردازش و ارسال می‌شوند.',
    holidays: [],
  },
  checkout: {
    minOrderAmount: 0,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    allowGuestCheckout: true,
    paymentMethods: [
      {
        id: 'online_demo',
        label: 'پرداخت آنلاین اینترنتی (نمایشی)',
        description: 'ثبت سفارش و انتقال به شبیه‌ساز درگاه شاپرک (بدون تراکنش بانکی واقعی)',
        badgeText: 'پیشنهادی',
        isActive: true,
        minAmount: null,
        maxAmount: null,
      },
      {
        id: 'snappay_demo',
        label: 'اسنپ‌پی — ۴ قسط ماهانه (نمایشی)',
        description: 'محاسبه ۴ قسط مساوی بدون سود برای خریدهای اقساطی نمایشی',
        badgeText: '۴ قسط بدون کارمزد',
        isActive: true,
        minAmount: null,
        maxAmount: null,
      },
      {
        id: 'cod_demo',
        label: 'پرداخت در محل هنگام تحویل (نمایشی)',
        description: 'ثبت سفارش بدون پرداخت آنلاین و تسویه هنگام تحویل بسته به مامور ارسال',
        badgeText: 'پرداخت درب منزل',
        isActive: true,
        minAmount: null,
        maxAmount: null,
      },
    ],
    shippingMethods: [
      {
        id: 'tehran_courier',
        code: 'tehran_courier',
        label: 'پیک موتوری فوری شهر تهران',
        description: 'تحویل در بازه زمانی منتخب همان روز در محدوده شهر تهران',
        deliverySlot: 'express',
        baseCostToman: TEHRAN_EXPRESS_SHIPPING_FEE,
        freeAboveToman: FREE_SHIPPING_THRESHOLD,
        estimatedDays: 'همان روز کاری',
        tehranOnly: true,
        isActive: true,
        sortOrder: 1,
      },
      {
        id: 'tipax',
        code: 'tipax',
        label: 'ارسال سریع تیپاکس (سراسر کشور)',
        description: 'ارسال بیمه‌شده ۱ تا ۳ روز کاری به سراسر کشور با رهگیری آنلاین',
        deliverySlot: 'standard',
        baseCostToman: NATIONAL_POST_SHIPPING_FEE,
        freeAboveToman: FREE_SHIPPING_THRESHOLD,
        estimatedDays: '۱ تا ۳ روز کاری',
        tehranOnly: false,
        isActive: true,
        sortOrder: 2,
      },
      {
        id: 'pishtaz',
        code: 'pishtaz',
        label: 'پست پیشتاز شرکت ملی پست',
        description: 'ارسال سراسری با تعرفه مصوب پست جمهوری اسلامی ایران (۲ تا ۴ روز کاری)',
        deliverySlot: 'standard',
        baseCostToman: NATIONAL_POST_SHIPPING_FEE,
        freeAboveToman: FREE_SHIPPING_THRESHOLD,
        estimatedDays: '۲ تا ۴ روز کاری',
        tehranOnly: false,
        isActive: true,
        sortOrder: 3,
      },
    ],
  },
  homepage: {
    showHeroSlider: true,
    heroAutoplaySeconds: 5,
    showCategoryStrip: true,
    showFeaturedDeals: true,
    featuredDealsTitle: 'پیشنهادات طلایی امروز',
    featuredDealsSubtitle: 'منتخب گوشی‌ها و گجت‌های پرفروش با تخفیف ویژه و ارسال فوری',
    showSpecialDiscountBanner: true,
    specialDiscountBannerBadge: 'جشنواره ویژه فروشگاه موبایل امیر',
    specialDiscountBannerTitle: 'تخفیف‌های شگفت‌انگیز پرچمداران و لوازم جانبی',
    specialDiscountBannerBody: 'فرصت محدود برای خرید با تضمین بهترین قیمت، رجیستری قانونی همتا و گارانتی ۱۸ ماهه شرکتی.',
    showPopularProducts: true,
    popularProductsTitle: 'محبوب‌ترین کالاهای فروشگاه',
    showBrandsSection: true,
    brandsTitle: 'برندهای رسمی و پرفروش',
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
    headerLinks: [
      { id: 'nav-home', label: 'خانه', href: '/', isActive: true, sortOrder: 1 },
      { id: 'nav-catalog', label: 'فروشگاه', href: '/catalog', isActive: true, sortOrder: 2 },
      { id: 'nav-offers', label: 'پیشنهادات طلایی', href: '/catalog?category=offers', categoryId: 'offers', accent: true, isActive: true, sortOrder: 3 },
      { id: 'nav-installments', label: 'خرید اقساطی', href: '/installments', isActive: true, sortOrder: 4 },
      { id: 'nav-blog', label: 'مجله موبایل', href: '/blog', isActive: true, sortOrder: 5 },
      { id: 'nav-compare', label: 'مقایسه کالاها', href: '/compare', isActive: true, sortOrder: 6 },
      { id: 'nav-faq', label: 'سوالات متداول', href: '/faq', isActive: true, sortOrder: 7 },
    ],
  },
  footer: {
    aboutTitle: 'فروشگاه موبایل امیر',
    aboutText:
      'مرجع تخصصی خرید گوشی‌های پرچمدار و لوازم جانبی اورجینال با تضمین اصالت فیزیکی، کد رجیستری قانونی همتا و گارانتی شرکتی معتبر ۱۸ ماهه.',
    copyrightText: '© ۱۴۰۵ فروشگاه اینترنتی موبایل امیر. تمامی حقوق محفوظ است.',
    rightTagline: 'ارسال بیمه‌شده با تیپاکس، پست پیشتاز و پیک تهران',
    showTrustPillars: true,
    showNewsletter: true,
    newsletterTitle: 'خبرنامه تخفیف‌ها و موجودی جدید',
    newsletterDescription: 'شماره موبایل یا ایمیل خود را وارد کنید تا کد تخفیف و جدیدترین موجودی‌ها را دریافت نمایید.',
    quickLinks: [
      { id: 'fq-1', label: 'خرید گوشی پرچمدار', href: '/category/flagship-phones', isActive: true },
      { id: 'fq-2', label: 'برندهای رسمی فروشگاه', href: '/brands', isActive: true },
      { id: 'fq-3', label: 'تخفیف‌ها و پیشنهادات ویژه', href: '/category/offers', isActive: true },
      { id: 'fq-4', label: 'محاسبه‌گر خرید اقساطی', href: '/installments', isActive: true },
      { id: 'fq-5', label: 'مجله تخصصی و راهنمای خرید', href: '/blog', isActive: true },
      { id: 'fq-6', label: 'مقایسه فنی گوشی‌ها', href: '/compare', isActive: true },
    ],
    customerServiceLinks: [
      { id: 'fc-1', label: 'درباره ما و تعهد اصالت', href: '/about', isActive: true },
      { id: 'fc-2', label: 'پشتیبانی و تماس با ما', href: '/contact', isActive: true },
      { id: 'fc-3', label: 'پیگیری لحظه‌ای سفارش', href: '/tracking', isActive: true },
      { id: 'fc-4', label: 'پرسش‌های متداول (FAQ)', href: '/faq', isActive: true },
      { id: 'fc-5', label: 'شرایط گارانتی و بازگشت کالا', href: '/terms', isActive: true },
      { id: 'fc-6', label: 'سیاست حفظ حریم خصوصی', href: '/privacy', isActive: true },
    ],
  },
  maintenance: {
    enabled: false,
    title: 'فروشگاه موقتاً در حال بروزرسانی است',
    message: 'هم‌اکنون در حال ارتقای زیرساخت و بروزرسانی موجودی انبار هستیم. لطفاً دقایقی دیگر مجدداً سر بزنید.',
    expectedReturnLabel: 'به‌زودی بازمی‌گردیم',
    allowAdminBypass: true,
  },
  messages: {
    announcementText: 'ارسال رایگان برای خریدهای بالای ۱ میلیون تومان به سراسر ایران',
    announcementLink: '/catalog',
    announcementActive: true,
    topSecurityBadgeText: 'رجیستری قانونی همتا · گارانتی معتبر ۱۸ ماهه',
    cartNotice: '',
    checkoutNotice: 'تمامی گوشی‌ها با کد رجیستری قانونی همتا و فاکتور رسمی ارسال می‌شوند.',
    emptyCartMessage: 'سبد خرید شما در حال حاضر خالی است. از بخش محصولات، کالای دلخواه خود را انتخاب کنید.',
    orderSuccessMessage: 'سفارش شما با موفقیت ثبت شد و کد رهگیری برایتان صادر گردید.',
    holidayBannerMessage: '',
    outOfStockMessage: 'این کالا هم‌اکنون در انبار ناموجود است؛ می‌توانید از گزینه «موجود شد خبرم کن» استفاده کنید.',
  },
};

export function isTehranCity(city?: string): boolean {
  const clean = toEnglishDigits(String(city ?? '')).trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === 'تهران' ||
    clean === 'tehran' ||
    clean === 'استان تهران' ||
    clean === 'تهران بزرگ' ||
    /^تهران(\s|[-،,]|$)/.test(clean)
  );
}

export function resolveDeliverySlot(
  city?: string,
  deliverySlot?: 'express' | 'standard'
): 'express' | 'standard' {
  return isTehranCity(city) && deliverySlot !== 'standard' ? 'express' : 'standard';
}

export function resolveShippingOption(
  afterDiscounts: number,
  freeShippingThreshold: number,
  city?: string,
  deliverySlot?: 'express' | 'standard',
  hasItems = true,
  shippingMethods?: ShippingMethodConfig[],
  shippingCarrier?: ShippingCarrier
): {
  deliverySlot: 'express' | 'standard';
  shippingCost: number;
  freeShippingEligible: boolean;
} {
  const resolvedSlot = resolveDeliverySlot(city, deliverySlot);
  const activeMethod =
    shippingMethods && shippingMethods.length > 0
      ? shippingMethods.find((m) => m.isActive !== false && shippingCarrier && m.id === shippingCarrier) ||
        shippingMethods.find((m) => m.isActive !== false && m.deliverySlot === resolvedSlot) ||
        shippingMethods.find((m) => m.isActive !== false)
      : undefined;

  const effectiveThreshold =
    activeMethod?.freeAboveToman !== undefined && activeMethod.freeAboveToman !== null
      ? activeMethod.freeAboveToman
      : freeShippingThreshold;

  const freeShippingEligible = !hasItems || afterDiscounts >= effectiveThreshold;
  if (!hasItems || freeShippingEligible) {
    return {
      deliverySlot: activeMethod?.deliverySlot ?? resolvedSlot,
      shippingCost: 0,
      freeShippingEligible: true,
    };
  }
  const shippingCost = activeMethod
    ? Math.max(0, Math.round(activeMethod.baseCostToman))
    : resolvedSlot === 'express'
    ? TEHRAN_EXPRESS_SHIPPING_FEE
    : NATIONAL_POST_SHIPPING_FEE;
  return {
    deliverySlot: activeMethod?.deliverySlot ?? resolvedSlot,
    shippingCost,
    freeShippingEligible: false,
  };
}

export const DEFAULT_COUPON_RULES: CouponRule[] = [
  {
    code: 'AMIR-OFF',
    discountType: 'fixed',
    discountValue: 500_000,
    maxDiscount: 500_000,
    minOrderAmount: 0,
    descriptionFa: 'تخفیف ۵۰۰ هزار تومانی خرید اول',
  },
  {
    code: 'VIP-10',
    discountType: 'percent',
    discountValue: 10,
    maxDiscount: 2_000_000,
    minOrderAmount: 1_000_000,
    descriptionFa: 'تخفیف ۱۰ درصدی ویژه تا سقف ۲ میلیون تومان',
  },
];

export function toPersianDigits(input: number | string): string {
  return String(input).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
}

export function formatDigits(
  input: number | string,
  mode: NumeralMode = getActiveNumeralMode()
): string {
  const str = String(input);
  return mode === 'en' ? toEnglishDigits(str) : toPersianDigits(str);
}

export function formatToman(
  amount: number,
  mode: NumeralMode = getActiveNumeralMode()
): string {
  const rounded = Math.max(0, Math.round(amount));
  const sep = mode === 'en' ? ',' : '٬';
  const withCommas = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return formatDigits(withCommas, mode);
}

export function getStoreCurrencyLabel(settings?: StoreSettings): string {
  const cfg = settings?.currencyAndTax;
  if (!cfg) return 'تومان';
  if (cfg.priceDisplaySuffix?.trim()) return cfg.priceDisplaySuffix.trim();
  if (cfg.priceDisplayUnit === 'rial' || cfg.currencyCode === 'IRR') return 'ریال';
  if (cfg.priceDisplayUnit === 'thousand_toman') return 'هزار تومان';
  if (cfg.priceDisplayUnit === 'million_toman') return 'میلیون تومان';
  return cfg.currencyLabel?.trim() || 'تومان';
}

export function formatStorePrice(
  amountToman: number,
  settings?: StoreSettings,
  mode: NumeralMode = getActiveNumeralMode()
): { value: string; unit: string; formatted: string } {
  const cfg = settings?.currencyAndTax;
  const safeToman = Math.max(0, Number(amountToman || 0));
  const unitType =
    cfg?.priceDisplayUnit || (cfg?.currencyCode === 'IRR' ? 'rial' : 'toman');
  const suffix = getStoreCurrencyLabel(settings);

  if (unitType === 'rial') {
    const valStr = formatToman(safeToman * 10, mode);
    return { value: valStr, unit: suffix, formatted: `${valStr} ${suffix}` };
  }
  if (unitType === 'thousand_toman') {
    const val = Math.round(safeToman / 1000);
    const valStr = formatToman(val, mode);
    return { value: valStr, unit: suffix, formatted: `${valStr} ${suffix}` };
  }
  if (unitType === 'million_toman') {
    const val = Math.round((safeToman / 1_000_000) * 100) / 100;
    const rawStr = Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
    const sepStr = rawStr.replace('.', mode === 'en' ? '.' : '٫');
    const valStr = formatDigits(sepStr, mode);
    return { value: valStr, unit: suffix, formatted: `${valStr} ${suffix}` };
  }

  const valStr = formatToman(safeToman, mode);
  return { value: valStr, unit: suffix, formatted: `${valStr} ${suffix}` };
}

export function sanitizeLinkUrl(raw?: string | null): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  if (/^[\u0000-\u0020]*(javascript|data|vbscript):/i.test(trimmed)) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export function isExternalHttpUrl(raw?: string | null): boolean {
  const safe = sanitizeLinkUrl(raw);
  return Boolean(safe && /^https?:\/\//i.test(safe));
}

export function sanitizeAssetUrl(raw?: string | null, fallback = ''): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return fallback;
  if (/^[\u0000-\u0020]*(javascript|vbscript):/i.test(trimmed)) return fallback;
  if (/^data:image\/(png|jpeg|jpg|webp|x-icon|vnd\.microsoft\.icon);base64,/i.test(trimmed)) {
    return trimmed;
  }
  if (/^data:/i.test(trimmed)) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return fallback;
}

export function getVariantPrice(product: Product, storageLabel?: string): {
  price: number;
  originalPrice: number;
} {
  const variant = product.storageOptions.find((s) => s.label === storageLabel);
  const delta = variant ? variant.priceDelta : 0;
  const price = product.price + delta;
  const originalPrice = (product.originalPrice ?? product.price) + delta;
  return { price, originalPrice };
}

export function calculateInstallmentPlan(
  totalPrice: number,
  downPaymentPercent: number,
  months: number,
  monthlyRatePercent = DEFAULT_MONTHLY_INSTALLMENT_RATE
): InstallmentPlan {
  const safePrice = Math.max(0, Math.round(totalPrice));
  const safeDownPct = Math.min(80, Math.max(10, downPaymentPercent));
  const safeMonths = Math.max(3, Math.min(36, Math.round(months)));

  const downPaymentAmount = Math.round((safePrice * safeDownPct) / 100);
  const financedAmount = Math.max(0, safePrice - downPaymentAmount);
  const totalFee = Math.round(financedAmount * (monthlyRatePercent / 100) * safeMonths);
  const totalInstallmentsAmount = financedAmount + totalFee;
  const monthlyPayment = Math.round(totalInstallmentsAmount / safeMonths);
  const totalPayableWithPlan = downPaymentAmount + totalInstallmentsAmount;

  return {
    totalPrice: safePrice,
    downPaymentPercent: safeDownPct,
    downPaymentAmount,
    financedAmount,
    months: safeMonths,
    monthlyRatePercent,
    monthlyPayment,
    totalInstallmentsAmount,
    totalPayableWithPlan,
  };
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

function normalizeSearchText(raw: string): string {
  return toEnglishDigits(raw)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/آ/g, 'ا')
    .replace(/أ|إ/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .toLowerCase()
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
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

function fuzzyWordMatch(tokenRaw: string, haystack: string, words: string[]): boolean {
  const token = normalizeSearchText(tokenRaw);
  if (!token) return true;
  if (haystack.includes(token)) return true;

  const alias = PERSIAN_SEARCH_ALIASES[token];
  if (alias) {
    const aliasParts = alias.split(/\s+/).filter(Boolean);
    if (aliasParts.length > 0 && aliasParts.every((part) => haystack.includes(part))) {
      return true;
    }
    // Intentional Persian term -> alias lookup should never trigger fuzzy Levenshtein typo matching on the English alias
    return false;
  }

  const isPersian = /[\u0600-\u06FF]/.test(token);
  if (isPersian) {
    if (token.length < 5) return false;
    for (const w of words) {
      if (!/[\u0600-\u06FF]/.test(w)) continue;
      if (w[0] !== token[0]) continue;
      if (Math.abs(w.length - token.length) > 1) continue;
      if (levenshteinDistance(token, w) <= 1) return true;
    }
    return false;
  }

  if (token.length < 4) return false;
  const maxDist = token.length <= 4 ? 1 : 2;
  for (const w of words) {
    if (/[\u0600-\u06FF]/.test(w)) continue;
    if (w[0] !== token[0]) continue;
    if (Math.abs(w.length - token.length) > maxDist) continue;
    if (levenshteinDistance(token, w) <= maxDist) return true;
  }
  return false;
}

export function getDescendantCategoryIds(
  categories: CategoryItem[],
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

export const BASE_CATALOG_MAX_PRICE = 150_000_000;

export function computeCatalogMaxPrice(products: Array<Pick<Product, 'price'>>): number {
  const highest = products.reduce(
    (max, p) => (Number.isFinite(p.price) && p.price > max ? p.price : max),
    0
  );
  if (highest <= BASE_CATALOG_MAX_PRICE) return BASE_CATALOG_MAX_PRICE;
  return Math.ceil(highest / 50_000_000) * 50_000_000;
}

function parseTimestampMs(raw?: string): number {
  if (!raw) return NaN;
  const normalized = raw
    .trim()
    .replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T')
    .replace(/(\.\d{3})\d+/, '$1')
    .replace(/([+-]\d{2})$/, '$1:00');
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : NaN;
}

export function formatPersianDate(
  raw?: string,
  mode: NumeralMode = getActiveNumeralMode()
): string {
  if (!raw) return 'به‌روزرسانی امروز';
  const ms = parseTimestampMs(raw);
  if (!Number.isFinite(ms)) return formatDigits(raw, mode);
  try {
    const formatted = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(ms));
    return formatDigits(formatted, mode);
  } catch {
    try {
      const fallback = new Intl.DateTimeFormat('fa-IR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(ms));
      return formatDigits(fallback, mode);
    } catch {
      return formatDigits(raw, mode);
    }
  }
}

function compareNewestProducts(a: Product, b: Product): number {
  const timeA = parseTimestampMs(a.createdAt);
  const timeB = parseTimestampMs(b.createdAt);
  const hasA = Number.isFinite(timeA);
  const hasB = Number.isFinite(timeB);
  if (hasA && !hasB) return -1;
  if (!hasA && hasB) return 1;
  if (hasA && hasB && Math.abs(timeB - timeA) > 60_000) {
    return timeB - timeA;
  }
  return a.releaseOrder - b.releaseOrder;
}

export function isFlagshipPhoneProduct(
  p: Pick<Product, 'category' | 'nameFa' | 'nameEn' | 'slug' | 'price'>
): boolean {
  const cat = String(p.category || '').trim().toLowerCase();
  if (cat === 'flagship-phones') return true;
  if (cat !== 'phones') return false;
  const text = normalizeSearchText(`${p.nameFa || ''} ${p.nameEn || ''} ${p.slug || ''}`);
  if (
    /(pro\s*max|ultra|pura|\bpro\b|fold|flip|پرومکس|پرو\s*مکس|اولترا|پورا|پرچمدار)/.test(text)
  ) {
    return true;
  }
  return Number.isFinite(p.price) && p.price >= 55_000_000;
}

export function scoreProductSearchMatch(product: Product, queryRaw: string): number {
  const normalizedQuery = normalizeSearchText(queryRaw);
  if (!normalizedQuery) return 0;

  const titleText = normalizeSearchText(`${product.nameFa} ${product.nameEn} ${product.slug}`);
  const brandText = normalizeSearchText(product.brand);
  const customText = (product.customSpecs || []).map((s) => `${s.label} ${s.value}`).join(' ');
  const fullText = normalizeSearchText(
    `${product.nameFa} ${product.nameEn} ${product.slug} ${product.brand} ${product.specs.chipset} ${product.specs.storageDefault} ${customText}`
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
  const catLow = String(product.category || '').trim().toLowerCase();
  if (!queryMentionsAccessory && (catLow === 'phones' || catLow === 'flagship-phones' || catLow === 'tablets')) {
    score += 25;
  }
  if (product.inStock && product.stockCount > 0) score += 10;
  return score;
}

export function matchesProductSearch(product: Product, queryRaw: string): boolean {
  const normalizedQuery = normalizeSearchText(queryRaw);
  if (!normalizedQuery) return true;

  const customText = (product.customSpecs || []).map((s) => `${s.label} ${s.value}`).join(' ');
  const haystack = normalizeSearchText(
    `${product.nameFa} ${product.nameEn} ${product.slug} ${product.brand} ${product.specs.chipset} ${product.specs.storageDefault} ${customText}`
  );

  if (haystack.includes(normalizedQuery)) return true;

  const words = haystack.split(/[\s\-_/.,·،()]+/).filter(Boolean);
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  return tokens.every((token) => fuzzyWordMatch(token, haystack, words));
}

export function filterAndSortProducts(
  products: Product[],
  filters: FilterState,
  categories: CategoryItem[] = []
): Product[] {
  const categoryKey = String(filters.category || 'all').trim().toLowerCase();
  const allowedCategories =
    categoryKey !== 'all' && categoryKey !== 'offers'
      ? categories.length > 0
        ? getDescendantCategoryIds(categories, categoryKey)
        : new Set([categoryKey])
      : null;

  const filtered = products.filter((p) => {
    if (categoryKey === 'offers') {
      if (!p.discountPercent || p.discountPercent <= 0) return false;
    } else if (categoryKey === 'flagship-phones') {
      const catMatch = allowedCategories ? allowedCategories.has(String(p.category).toLowerCase()) : false;
      if (!catMatch && !isFlagshipPhoneProduct(p)) return false;
    } else if (allowedCategories && !allowedCategories.has(String(p.category).toLowerCase())) {
      return false;
    }

    if (
      filters.brands.length > 0 &&
      !filters.brands.some((b) => b.toLowerCase() === String(p.brand).toLowerCase())
    ) {
      return false;
    }

    if (filters.inStockOnly && !p.inStock) {
      return false;
    }

    if (filters.discountedOnly && (!p.discountPercent || p.discountPercent <= 0)) {
      return false;
    }

    if (filters.expressOnly && !p.expressDelivery) {
      return false;
    }

    if (
      p.price < filters.minPrice ||
      (Number.isFinite(filters.maxPrice) && p.price > filters.maxPrice)
    ) {
      return false;
    }

    if (filters.storage) {
      const targetStorage = normalizeCapacityKey(filters.storage);
      const hasStorage =
        normalizeCapacityKey(p.specs.storageDefault) === targetStorage ||
        p.storageOptions.some((s) => normalizeCapacityKey(s.label) === targetStorage);
      if (!hasStorage) return false;
    }

    if (filters.ram && normalizeCapacityKey(p.specs.ram) !== normalizeCapacityKey(filters.ram)) {
      return false;
    }

    if (filters.colorId) {
      const colorFilterLower = filters.colorId.trim().toLowerCase();
      const colorFilterNorm = normalizeColorKey(filters.colorId);
      const hasColor = p.colors.some(
        (c) =>
          c.id.toLowerCase() === colorFilterLower ||
          c.hex.toLowerCase() === colorFilterLower ||
          c.name.toLowerCase() === colorFilterLower ||
          (colorFilterNorm.length > 0 && normalizeColorKey(c.name) === colorFilterNorm)
      );
      if (!hasColor) return false;
    }

    if (filters.attributeFilters && Object.keys(filters.attributeFilters).length > 0) {
      const attrs = p.attributeValues || [];
      for (const [code, expectedRaw] of Object.entries(filters.attributeFilters)) {
        const expected = toEnglishDigits(String(expectedRaw || '')).trim().toLowerCase();
        if (!expected) continue;
        const match = attrs.find((a) => a.code.toLowerCase() === code.toLowerCase());
        if (!match) return false;
        if (
          match.dataType === 'number' &&
          typeof match.valueNumber === 'number' &&
          Number.isFinite(match.valueNumber) &&
          /^\d+(?:\.\d+)?$/.test(expected)
        ) {
          if (match.valueNumber !== Number(expected)) return false;
          continue;
        }
        const valCandidates = [
          match.displayValue,
          match.valueText ?? '',
          match.valueNumber !== null && match.valueNumber !== undefined ? String(match.valueNumber) : '',
          typeof match.valueBoolean === 'boolean'
            ? match.valueBoolean
              ? 'true دارد بله'
              : 'false ندارد خیر'
            : '',
        ]
          .map((v) => toEnglishDigits(String(v)).trim().toLowerCase())
          .filter(Boolean);
        if (!valCandidates.some((c) => c === expected || c.includes(expected))) {
          return false;
        }
      }
    }

    if (filters.searchQuery.trim() && !matchesProductSearch(p, filters.searchQuery)) {
      return false;
    }

    return true;
  });

  const stockOrder = (p: Product) => (p.inStock && p.stockCount > 0 ? 0 : 1);
  const discountMagnitude = (p: Product) => {
    const pct = p.discountPercent ?? 0;
    if (pct > 0) return pct;
    if (p.originalPrice && p.originalPrice > p.price) {
      return Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100);
    }
    return 0;
  };

  const sorted = [...filtered];
  switch (filters.sortBy) {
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
          compareNewestProducts(a, b)
      );
      break;
    case 'newest':
    default:
      if (filters.searchQuery.trim()) {
        sorted.sort(
          (a, b) =>
            scoreProductSearchMatch(b, filters.searchQuery) -
              scoreProductSearchMatch(a, filters.searchQuery) ||
            stockOrder(a) - stockOrder(b) ||
            compareNewestProducts(a, b)
        );
      } else {
        sorted.sort((a, b) => stockOrder(a) - stockOrder(b) || compareNewestProducts(a, b));
      }
      break;
  }

  return sorted;
}

export interface AvailableColorOption {
  id: string;
  label: string;
  hex: string;
  count: number;
}

export function normalizeColorLabel(rawName: string): string {
  return String(rawName || '')
    .split('(')[0]
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeColorKey(rawName: string): string {
  return normalizeColorLabel(rawName).replace(/\s+/g, '').toLowerCase();
}

export function extractAvailableColors(products: Product[]): AvailableColorOption[] {
  const byKey = new Map<string, AvailableColorOption>();
  for (const p of products) {
    const seenInProd = new Set<string>();
    for (const c of p.colors || []) {
      const cleanLabel = normalizeColorLabel(c.name) || String(c.id || c.hex || '').trim();
      const key = normalizeColorKey(c.name) || String(c.id || c.hex || '').trim().toLowerCase();
      if (!key || seenInProd.has(key)) continue;
      seenInProd.add(key);
      const existing = byKey.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        byKey.set(key, {
          id: String(c.id || key).trim(),
          label: cleanLabel,
          hex: c.hex || '#1e293b',
          count: 1,
        });
      }
    }
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fa'));
}

export function extractAvailableBrands(products: Product[], configuredBrands: BrandItem[] = []): BrandId[] {
  const map = new Map<string, BrandId>();
  for (const b of configuredBrands) {
    if (b.isActive !== false && b.name.trim()) {
      map.set(b.name.trim().toLowerCase(), b.name.trim());
    }
  }
  for (const p of products) {
    const name = String(p.brand || '').trim();
    if (name && !map.has(name.toLowerCase())) {
      map.set(name.toLowerCase(), name);
    }
  }
  return [...map.values()];
}

export interface SearchSuggestionsResult {
  products: Product[];
  brands: BrandItem[];
  categories: CategoryItem[];
}

export function buildSearchSuggestions(
  queryRaw: string,
  products: Product[],
  categories: CategoryItem[] = [],
  brands: BrandItem[] = []
): SearchSuggestionsResult {
  const clean = normalizeSearchText(queryRaw);
  if (!clean) {
    return { products: [], brands: [], categories: [] };
  }

  const matchedProducts = products
    .filter((p) => matchesProductSearch(p, clean))
    .sort(
      (a, b) =>
        scoreProductSearchMatch(b, clean) - scoreProductSearchMatch(a, clean) ||
        Number(b.inStock && b.stockCount > 0) - Number(a.inStock && a.stockCount > 0) ||
        a.salesRank - b.salesRank
    )
    .slice(0, 5);

  const tokens = clean.split(/\s+/).filter(Boolean);
  const matchedBrands = brands
    .filter((b) => {
      if (b.isActive === false) return false;
      const hay = normalizeSearchText(`${b.name} ${b.labelFa || ''}`);
      const words = hay.split(/[\s\-_/.,·،()]+/).filter(Boolean);
      return tokens.some((t) => fuzzyWordMatch(t, hay, words));
    })
    .slice(0, 3);

  const matchedCategories = categories
    .filter((c) => {
      if (c.isActive === false) return false;
      const hay = normalizeSearchText(`${c.label} ${c.subtitle} ${c.slug}`);
      return hay.includes(clean) || tokens.some((t) => hay.includes(t));
    })
    .slice(0, 3);

  return {
    products: matchedProducts,
    brands: matchedBrands,
    categories: matchedCategories,
  };
}

export const CATALOG_PAGE_SIZE = 12;
export const CATALOG_MAX_SCROLL_PAGES = 3;

export function computeDynamicSliderMaxPrice(
  facetMaxPrice: number | undefined,
  fallbackMaxPrice: number = BASE_CATALOG_MAX_PRICE
): number {
  if (!facetMaxPrice || !Number.isFinite(facetMaxPrice) || facetMaxPrice <= 0) {
    return fallbackMaxPrice;
  }
  if (facetMaxPrice <= 15_000_000) {
    return Math.max(5_000_000, Math.ceil(facetMaxPrice / 1_000_000) * 1_000_000);
  }
  if (facetMaxPrice <= 50_000_000) {
    return Math.ceil(facetMaxPrice / 5_000_000) * 5_000_000;
  }
  return Math.ceil(facetMaxPrice / 10_000_000) * 10_000_000;
}

export function canLazyLoadNextCatalogPage(params: {
  currentEndPage: number;
  totalPages: number;
  pagesLoadedInBatch: number;
  maxScrollPages?: number;
  loading: boolean;
  loadingMore: boolean;
  ready: boolean;
}): boolean {
  const maxPages = params.maxScrollPages ?? CATALOG_MAX_SCROLL_PAGES;
  if (!params.ready || params.loading || params.loadingMore) return false;
  if (params.pagesLoadedInBatch >= maxPages) return false;
  return params.currentEndPage < params.totalPages;
}

const CLIENT_STORAGE_RAM_CATEGORIES = new Set(['phones', 'flagship-phones', 'tablets']);

export function buildCatalogFacetsClient(
  products: Product[],
  filters: FilterState,
  categories: CategoryItem[] = []
): CatalogFacets {
  const brandSource = filterAndSortProducts(products, { ...filters, brands: [] }, categories);
  const colorSource = filterAndSortProducts(products, { ...filters, colorId: null }, categories);
  const storageSource = filterAndSortProducts(products, { ...filters, storage: null }, categories);
  const ramSource = filterAndSortProducts(products, { ...filters, ram: null }, categories);
  const priceSource = filterAndSortProducts(
    products,
    { ...filters, minPrice: 0, maxPrice: Infinity },
    categories
  );

  const brandMap = new Map<string, { name: string; count: number }>();
  for (const p of brandSource) {
    const name = String(p.brand || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = brandMap.get(key);
    if (existing) existing.count += 1;
    else brandMap.set(key, { name, count: 1 });
  }

  const eligibleStorageProds = storageSource.filter((p) =>
    CLIENT_STORAGE_RAM_CATEGORIES.has(String(p.category || '').trim().toLowerCase())
  );
  const eligibleRamProds = ramSource.filter((p) =>
    CLIENT_STORAGE_RAM_CATEGORIES.has(String(p.category || '').trim().toLowerCase())
  );

  let minPrice = Infinity;
  let maxPrice = 0;
  for (const p of priceSource) {
    if (Number.isFinite(p.price) && p.price > 0) {
      if (p.price < minPrice) minPrice = p.price;
      if (p.price > maxPrice) maxPrice = p.price;
    }
  }

  // Contextual attribute facets built disjunctively per attribute code
  const seenAttrMeta = new Map<
    string,
    { id: string; code: string; nameFa: string; nameEn: string; dataType: CatalogFacetAttribute['dataType']; unit?: string | null }
  >();
  for (const p of filterAndSortProducts(
    products,
    { ...filters, attributeFilters: undefined },
    categories
  )) {
    for (const av of p.attributeValues ?? []) {
      if (!seenAttrMeta.has(av.code)) {
        seenAttrMeta.set(av.code, {
          id: av.attributeId || av.code,
          code: av.code,
          nameFa: av.nameFa || av.code,
          nameEn: av.nameEn || av.code,
          dataType: (av.dataType as CatalogFacetAttribute['dataType']) || 'text',
          unit: null,
        });
      }
    }
  }

  const attributes: CatalogFacetAttribute[] = [];
  let attrIdx = 0;
  for (const meta of seenAttrMeta.values()) {
    attrIdx += 1;
    const nextAttrFilters = { ...(filters.attributeFilters || {}) };
    delete nextAttrFilters[meta.code];
    const source = filterAndSortProducts(
      products,
      { ...filters, attributeFilters: nextAttrFilters },
      categories
    );
    const optCounts = new Map<string, { value: string; label: string; count: number }>();
    for (const p of source) {
      const av = p.attributeValues?.find((x) => x.code === meta.code);
      if (!av) continue;
      let rawVal = '';
      if (meta.dataType === 'boolean') {
        if (av.valueBoolean !== undefined && av.valueBoolean !== null) {
          rawVal = String(av.valueBoolean);
        }
      } else if (meta.dataType === 'number') {
        if (av.valueNumber !== undefined && av.valueNumber !== null && Number.isFinite(av.valueNumber)) {
          rawVal = String(av.valueNumber);
        }
      } else {
        rawVal = String(av.valueText ?? av.displayValue ?? '').trim();
      }
      if (!rawVal) continue;
      const label = av.displayValue || (meta.dataType === 'boolean' ? (rawVal === 'true' ? 'دارد' : 'ندارد') : rawVal);
      const existing = optCounts.get(rawVal);
      if (existing) existing.count += 1;
      else optCounts.set(rawVal, { value: rawVal, label, count: 1 });
    }
    if (optCounts.size === 0) continue;
    attributes.push({
      id: meta.id,
      code: meta.code,
      nameFa: meta.nameFa,
      nameEn: meta.nameEn,
      dataType: meta.dataType,
      unit: meta.unit,
      sortOrder: attrIdx,
      options: [...optCounts.values()].sort((a, b) =>
        meta.dataType === 'number' ? Number(a.value) - Number(b.value) : b.count - a.count
      ),
    });
  }

  return {
    brands: [...brandMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    colors: extractAvailableColors(colorSource),
    storages: extractAvailableStorageOptions(eligibleStorageProds),
    rams: extractAvailableRamOptions(eligibleRamProds),
    minPrice: Number.isFinite(minPrice) ? minPrice : 0,
    maxPrice,
    attributes,
  };
}

export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number
): { items: T[]; page: number; totalPages: number; totalItems: number } {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(totalPages, Math.max(1, Math.floor(page)));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    totalPages,
    totalItems,
  };
}

export interface OrderStageDisplay {
  activeStageIndex: number; // 0..3 (-1 if cancelled or expired)
  isCancelled: boolean;
  isExpired: boolean;
  isDelivered: boolean;
  badgeLabel: string;
  headlineText: string;
  summaryText: string;
}

export function getPaymentMethodLabel(method?: PaymentMethod): string {
  switch (method) {
    case 'snappay_demo':
      return 'اسنپ‌پی — ۴ قسط ماهانه (نمایشی)';
    case 'cod_demo':
      return 'پرداخت در محل هنگام تحویل (نمایشی)';
    case 'online_demo':
    default:
      return 'پرداخت آنلاین اینترنتی (نمایشی)';
  }
}

export function calculateSnappPayPreview(totalAmount: number): {
  totalAmount: number;
  installmentCount: number;
  perInstallment: number;
  remainingAmount: number;
} {
  const safeTotal = Math.max(0, Math.round(totalAmount));
  const installmentCount = 4;
  const perInstallment = Math.round(safeTotal / installmentCount);
  const remainingAmount = Math.max(0, safeTotal - perInstallment);
  return {
    totalAmount: safeTotal,
    installmentCount,
    perInstallment,
    remainingAmount,
  };
}

export function getShippingCarrierLabel(
  carrier?: ShippingCarrier,
  deliverySlot?: 'express' | 'standard'
): string {
  if (carrier === 'tehran_courier') return 'پیک موتوری فوری شهر تهران';
  if (carrier === 'tipax') return 'ارسال سریع تیپاکس (سراسر کشور)';
  if (carrier === 'pishtaz') return 'پست پیشتاز شرکت ملی پست';
  return deliverySlot === 'express'
    ? 'پیک موتوری فوری شهر تهران'
    : 'ارسال با تیپاکس / پست پیشتاز';
}

export function getPaymentStatusLabel(status?: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'پرداخت‌شده';
    case 'pending_gateway':
      return 'در انتظار تایید پرداخت (نمایشی)';
    case 'not_required':
      return 'پرداخت در محل هنگام تحویل (نمایشی)';
    case 'unpaid':
    default:
      return 'ثبت سفارش نمایشی (بدون تراکنش بانکی واقعی)';
  }
}

export function getOrderFlowStage(status: OrderStatus): OrderStageDisplay {
  switch (status) {
    case 'pending_payment':
      return {
        activeStageIndex: 0,
        isCancelled: false,
        isExpired: false,
        isDelivered: false,
        badgeLabel: 'ثبت‌شده · در انتظار پرداخت',
        headlineText: 'سفارش شما ثبت شد و در وضعیت «در انتظار پرداخت» قرار دارد',
        summaryText:
          'درگاه پرداخت آنلاین در حال حاضر غیرفعال است؛ سفارش شما با وضعیت «در انتظار پرداخت» ثبت شده و موجودی کالاهای آن از انبار کسر گردیده است.',
      };
    case 'paid':
      return {
        activeStageIndex: 0,
        isCancelled: false,
        isExpired: false,
        isDelivered: false,
        badgeLabel: 'تایید پرداخت موفق',
        headlineText: 'سفارش شما ثبت و پرداخت با موفقیت تایید شد',
        summaryText: 'سفارش در صف تایید انبار و شروع فرآیند آماده‌سازی قرار گرفته است.',
      };
    case 'preparing':
      return {
        activeStageIndex: 1,
        isCancelled: false,
        isExpired: false,
        isDelivered: false,
        badgeLabel: 'در حال پردازش و بسته‌بندی',
        headlineText: 'سفارش شما تایید شده و در حال آماده‌سازی است',
        summaryText: 'کارشناسان انبار در حال کنترل پلمپ، ثبت شناسه IMEI و بسته‌بندی ایمن مرسوله هستند.',
      };
    case 'shipped':
      return {
        activeStageIndex: 2,
        isCancelled: false,
        isExpired: false,
        isDelivered: false,
        badgeLabel: 'تحویل به تیپاکس / پست پیشتاز / پیک',
        headlineText: 'مرسوله شما ارسال شده و در مسیر تحویل به شماست',
        summaryText: 'بسته تحویل شرکت حمل‌ونقل منتخب شده و به‌زودی با کد تحویل اختصاصی به دست شما می‌رسد.',
      };
    case 'delivered':
      return {
        activeStageIndex: 3,
        isCancelled: false,
        isExpired: false,
        isDelivered: true,
        badgeLabel: 'تحویل‌شده به مشتری',
        headlineText: 'مرسوله شما با موفقیت تحویل داده شد',
        summaryText: 'این سفارش با موفقیت تحویل خریدار گردیده و گارانتی شرکتی معتبر ۱۸ ماهه به همراه کد همتا فعال است.',
      };
    case 'cancelled':
      return {
        activeStageIndex: -1,
        isCancelled: true,
        isExpired: false,
        isDelivered: false,
        badgeLabel: 'سفارش لغو شده است',
        headlineText: 'این سفارش لغو شده است',
        summaryText: 'موجودی کالاهای این سفارش به انبار بازگردانده شده و سفارش بسته شده است.',
      };
    case 'expired':
      return {
        activeStageIndex: -1,
        isCancelled: false,
        isExpired: true,
        isDelivered: false,
        badgeLabel: 'منقضی‌شده',
        headlineText: 'این سفارش منقضی شده است',
        summaryText:
          'این سفارش در وضعیت منقضی قرار دارد و موجودی کالاها و ظرفیت کد تخفیف به فروشگاه بازگردانده شده است.',
      };
    default:
      return {
        activeStageIndex: 0,
        isCancelled: false,
        isExpired: false,
        isDelivered: false,
        badgeLabel: 'در انتظار پرداخت',
        headlineText: 'سفارش شما ثبت شد و در انتظار پرداخت است',
        summaryText: 'وضعیت پرداخت این سفارش پس از بررسی همکاران به‌روزرسانی می‌شود.',
      };
  }
}

export interface CouponEvaluation {
  valid: boolean;
  code: string | null;
  discountAmount: number;
  message: string;
}

export function evaluateCoupon(
  codeRaw: string,
  netSubtotal: number,
  customRules: CouponRule[] = DEFAULT_COUPON_RULES,
  now: Date = new Date()
): CouponEvaluation {
  let code = toEnglishDigits(codeRaw).trim().toUpperCase();
  if (code === 'CNA-OFF' || code === 'تخفیف') {
    code = 'AMIR-OFF';
  }

  if (!code) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: 'لطفاً کد تخفیف را وارد نمایید.',
    };
  }
  if (netSubtotal <= 0) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: 'سبد خرید شما خالی است.',
    };
  }

  const rule = customRules.find((r) => r.code.toUpperCase() === code);
  if (!rule || rule.isActive === false) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: 'کد تخفیف وارد شده معتبر نیست یا غیرفعال شده است.',
    };
  }

  if (rule.startsAt) {
    const startsMs = Date.parse(rule.startsAt);
    if (Number.isFinite(startsMs) && now.getTime() < startsMs) {
      return {
        valid: false,
        code: null,
        discountAmount: 0,
        message: 'زمان شروع استفاده از این کد تخفیف هنوز فرا نرسیده است.',
      };
    }
  }

  if (rule.expiresAt) {
    const expiresMs = Date.parse(rule.expiresAt);
    if (Number.isFinite(expiresMs) && now.getTime() > expiresMs) {
      return {
        valid: false,
        code: null,
        discountAmount: 0,
        message: 'مهلت استفاده از این کد تخفیف به پایان رسیده است.',
      };
    }
  }

  if (
    typeof rule.usageLimit === 'number' &&
    rule.usageLimit > 0 &&
    typeof rule.usedCount === 'number' &&
    rule.usedCount >= rule.usageLimit
  ) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: 'ظرفیت استفاده از این کد تخفیف تکمیل شده است.',
    };
  }

  if (rule.minOrderAmount && netSubtotal < rule.minOrderAmount) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      message: `حداقل مبلغ سفارش برای کد ${rule.code} برابر ${formatToman(rule.minOrderAmount)} تومان است.`,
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
    message: `کد تخفیف ${rule.code} اعمال شد (${formatToman(discountAmount)} تومان کسر گردید).`,
  };
}

export interface CartSummary {
  itemCount: number;
  originalSubtotal: number;
  netSubtotal: number;
  productDiscount: number;
  couponDiscount: number;
  taxAmount: number;
  taxRatePercent: number;
  taxIncludedInPrices: boolean;
  deliverySlot: 'express' | 'standard';
  shippingCost: number;
  freeShippingEligible: boolean;
  totalPayable: number;
  totalSavings: number;
  minOrderAmount: number;
  meetsMinOrder: boolean;
}

export function calculateCartSummary(
  items: CartItem[],
  couponCode: string | null,
  customRules: CouponRule[] = DEFAULT_COUPON_RULES,
  freeShippingThreshold: number = FREE_SHIPPING_THRESHOLD,
  shippingOptions?: {
    city?: string;
    deliverySlot?: 'express' | 'standard';
    shippingCarrier?: ShippingCarrier;
    shippingMethods?: ShippingMethodConfig[];
    taxConfig?: StoreTaxConfig;
    minOrderAmount?: number;
  }
): CartSummary {
  let itemCount = 0;
  let originalSubtotal = 0;
  let netSubtotal = 0;

  for (const item of items) {
    const safeQty = Math.max(1, item.qty);
    itemCount += safeQty;
    originalSubtotal += item.originalUnitPrice * safeQty;
    netSubtotal += item.unitPrice * safeQty;
  }

  const productDiscount = Math.max(0, originalSubtotal - netSubtotal);
  const couponEval = couponCode
    ? evaluateCoupon(couponCode, netSubtotal, customRules)
    : { valid: false, code: null, discountAmount: 0, message: '' };
  const couponDiscount = couponEval.valid ? couponEval.discountAmount : 0;

  const afterDiscounts = Math.max(0, netSubtotal - couponDiscount);
  const cityForShipping = shippingOptions?.city ?? 'تهران';
  const slotForShipping = shippingOptions?.deliverySlot ?? 'express';
  const { deliverySlot, shippingCost, freeShippingEligible } = resolveShippingOption(
    afterDiscounts,
    freeShippingThreshold,
    cityForShipping,
    slotForShipping,
    items.length > 0,
    shippingOptions?.shippingMethods,
    shippingOptions?.shippingCarrier
  );

  const taxCfg = shippingOptions?.taxConfig;
  const taxRatePercent =
    taxCfg?.enabled && Number.isFinite(Number(taxCfg.ratePercent))
      ? Math.min(50, Math.max(0, Number(taxCfg.ratePercent)))
      : 0;
  const taxIncludedInPrices = taxCfg ? taxCfg.includedInPrices !== false : true;
  const taxAmount =
    items.length > 0 && taxCfg?.enabled && !taxIncludedInPrices && taxRatePercent > 0
      ? Math.round((afterDiscounts * taxRatePercent) / 100)
      : 0;

  const minOrderAmount = Math.max(0, Math.round(Number(shippingOptions?.minOrderAmount || 0)));
  const meetsMinOrder = items.length === 0 || minOrderAmount === 0 || netSubtotal >= minOrderAmount;

  const totalPayable = afterDiscounts + shippingCost + taxAmount;
  const totalSavings = productDiscount + couponDiscount;

  return {
    itemCount,
    originalSubtotal,
    netSubtotal,
    productDiscount,
    couponDiscount,
    taxAmount,
    taxRatePercent,
    taxIncludedInPrices,
    deliverySlot,
    shippingCost,
    freeShippingEligible,
    totalPayable,
    totalSavings,
    minOrderAmount,
    meetsMinOrder,
  };
}

export function validateCheckoutForm(data: CheckoutFormData): Record<string, string> {
  const errors: Record<string, string> = {};
  if (data.fullName.trim().length < 3) {
    errors.fullName = 'نام و نام خانوادگی تحویل‌گیرنده باید حداقل ۳ حرف باشد.';
  }
  const phoneEn = toEnglishDigits(data.phone.trim()).replace(/[\s-]/g, '');
  if (!/^09\d{9}$/.test(phoneEn)) {
    errors.phone = 'شماره موبایل معتبر وارد کنید (مثال: ۰۹۱۲۳۴۵۶۷۸۹).';
  }
  const emailTrimmed = toEnglishDigits(String(data.email ?? '')).trim();
  if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailTrimmed)) {
    errors.email = 'فرمت ایمیل وارد شده معتبر نیست.';
  }
  if (data.city.trim().length < 2) {
    errors.city = 'نام شهر یا استان را وارد کنید.';
  }
  if (data.address.trim().length < 10) {
    errors.address = 'نشانی کامل پستی (حداقل ۱۰ کاراکتر) را وارد کنید.';
  }
  const postalEn = toEnglishDigits(data.postalCode.trim()).replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(postalEn)) {
    errors.postalCode = 'کد پستی باید دقیقاً ۱۰ رقم باشد.';
  }
  return errors;
}

export function validateContactForm(data: ContactFormData): Record<string, string> {
  const errors: Record<string, string> = {};
  if (data.fullName.trim().length < 3) {
    errors.fullName = 'لطفاً نام و نام خانوادگی خود را وارد کنید.';
  }
  const phoneEn = toEnglishDigits(data.phone.trim()).replace(/[\s-]/g, '');
  if (!/^09\d{9}$/.test(phoneEn)) {
    errors.phone = 'شماره تماس همراه باید ۱۱ رقم و با ۰۹ شروع شود.';
  }
  const emailClean = (data.email || '').trim();
  if (emailClean && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailClean)) {
    errors.email = 'لطفاً یک آدرس ایمیل معتبر وارد کنید.';
  }
  if (data.message.trim().length < 10) {
    errors.message = 'متن پیام باید حداقل ۱۰ کاراکتر باشد.';
  }
  return errors;
}

export function generateOrderCode(seed?: number): string {
  const num = seed ?? Math.floor(10000 + Math.random() * 89999);
  return `AMIR-${num}`;
}

export function normalizeCapacityKey(raw?: string | null): string {
  const clean = toEnglishDigits(String(raw || ''))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\s\u200c]+/g, '')
    .toLowerCase();
  return clean
    .replace(/گیگابایت/g, 'gb')
    .replace(/گیگ/g, 'gb')
    .replace(/ترابایت/g, 'tb');
}

export function extractAvailableStorageOptions(products: Product[]): string[] {
  const seen = new Map<string, { label: string; gbScore: number }>();
  const register = (raw?: string | null) => {
    const label = String(raw || '').trim();
    if (!label || label === 'ندارد' || label === '-' || label === '—') return;
    if (!/(گیگ|ترابایت|gb|tb)/i.test(label)) return;
    const norm = normalizeCapacityKey(label);
    const numMatch = toEnglishDigits(label).match(/(\d+(?:\.\d+)?)/);
    let score = numMatch ? Number(numMatch[1]) : 0;
    if (/ترابایت|tb/i.test(label)) score *= 1024;
    const existing = seen.get(norm);
    if (!existing) {
      seen.set(norm, { label, gbScore: score });
    } else if (/گیگابایت|ترابایت/.test(label) && !/گیگابایت|ترابایت/.test(existing.label)) {
      seen.set(norm, { label, gbScore: score });
    }
  };
  for (const p of products) {
    register(p.specs?.storageDefault);
    for (const s of p.storageOptions || []) {
      register(s.label);
    }
    for (const v of p.variants || []) {
      register(v.storage);
    }
  }
  return [...seen.values()]
    .sort((a, b) => a.gbScore - b.gbScore || a.label.localeCompare(b.label, 'fa'))
    .map((x) => x.label);
}

export function extractAvailableRamOptions(products: Product[]): string[] {
  const seen = new Map<string, { label: string; gbScore: number }>();
  const register = (raw?: string | null) => {
    const label = String(raw || '').trim();
    if (!label || label === 'ندارد' || label === '-' || label === '—') return;
    if (!/(گیگ|gb)/i.test(label)) return;
    const norm = normalizeCapacityKey(label);
    const numMatch = toEnglishDigits(label).match(/(\d+(?:\.\d+)?)/);
    const score = numMatch ? Number(numMatch[1]) : 0;
    const existing = seen.get(norm);
    if (!existing) {
      seen.set(norm, { label, gbScore: score });
    } else if (/گیگابایت/.test(label) && !/گیگابایت/.test(existing.label)) {
      seen.set(norm, { label, gbScore: score });
    }
  };
  for (const p of products) {
    register(p.specs?.ram);
    for (const v of p.variants || []) {
      register(v.ram);
    }
  }
  return [...seen.values()]
    .sort((a, b) => a.gbScore - b.gbScore || a.label.localeCompare(b.label, 'fa'))
    .map((x) => x.label);
}

export function extractFirstNumericSpec(raw?: string | null): number | null {
  if (!raw) return null;
  const normalized = toEnglishDigits(String(raw))
    .replace(/[,٬،\u066C]/g, '')
    .replace(/[٫\u066B]/g, '.');
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

export function computeCompareWinners(products: Product[]): Record<string, string | null> {
  if (products.length < 2) return {};
  const pickWinner = (
    values: Array<{ id: string; score: number | null }>,
    mode: 'min' | 'max'
  ): string | null => {
    const valid = values.filter((v): v is { id: string; score: number } => v.score !== null);
    if (valid.length < 2) return null;
    const uniqueScores = new Set(valid.map((v) => v.score));
    if (uniqueScores.size <= 1) return null;
    valid.sort((a, b) => (mode === 'min' ? a.score - b.score : b.score - a.score));
    // Require strict single winner (not tied at top)
    if (valid[0].score === valid[1].score) return null;
    return valid[0].id;
  };

  const winners: Record<string, string | null> = {};
  winners.price = pickWinner(
    products.map((p) => ({
      id: p.id,
      score: p.inStock && p.price > 0 ? p.price : null,
    })),
    'min'
  );
  winners.ram = pickWinner(
    products.map((p) => ({
      id: p.id,
      score: extractFirstNumericSpec(p.specs?.ram),
    })),
    'max'
  );
  winners.battery = pickWinner(
    products.map((p) => {
      const attr = p.attributeValues?.find((a) => a.code === 'battery_mah')?.valueNumber;
      return {
        id: p.id,
        score: typeof attr === 'number' ? attr : extractFirstNumericSpec(p.specs?.battery),
      };
    }),
    'max'
  );

  // Also check structured numeric attributes (e.g. battery_mah, fast_charge_w, screen_hz, camera_mp, screen_size)
  const attrCodes = new Set<string>();
  for (const p of products) {
    for (const a of p.attributeValues || []) {
      if (a.dataType === 'number' && typeof a.valueNumber === 'number') {
        attrCodes.add(a.code);
      }
    }
  }
  for (const code of attrCodes) {
    const mode: 'min' | 'max' = code === 'weight_g' ? 'min' : 'max';
    winners[`attr:${code}`] = pickWinner(
      products.map((p) => {
        const match = p.attributeValues?.find((a) => a.code === code);
        return {
          id: p.id,
          score: typeof match?.valueNumber === 'number' ? match.valueNumber : null,
        };
      }),
      mode
    );
  }

  return winners;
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

export interface CartKeyParams {
  productId: string;
  variantId?: string | null;
  colorName?: string | null;
  storageLabel?: string | null;
  warranty?: string | null;
}

export function buildCartItemKey(params: CartKeyParams): string {
  const variantOrColor = params.variantId || params.colorName || '';
  const storage = params.storageLabel || '';
  const warranty = params.warranty || '';
  return `${params.productId}__${variantOrColor}__${storage}__${warranty}`;
}

export function findMatchingCartItem(cart: CartItem[], params: CartKeyParams): CartItem | undefined {
  const targetKey = buildCartItemKey(params);
  return cart.find((item) => item.key === targetKey);
}

const COMPLEMENTARY_PRIORITY_MAP: Record<string, string[]> = {
  phones: ['chargers', 'cases', 'audio', 'smartwatches', 'gaming'],
  'flagship-phones': ['chargers', 'cases', 'audio', 'smartwatches', 'gaming'],
  tablets: ['chargers', 'audio', 'cases', 'smartwatches', 'gaming'],
  smartwatches: ['chargers', 'audio', 'cases', 'phones'],
  audio: ['chargers', 'cases', 'smartwatches', 'gaming'],
  chargers: ['cases', 'audio', 'smartwatches', 'gaming'],
  cases: ['chargers', 'audio', 'smartwatches', 'gaming'],
  gaming: ['chargers', 'audio', 'cases', 'smartwatches'],
};

export function selectComplementaryProducts(
  product: Product,
  allProducts: Product[],
  limit = 4
): Product[] {
  const safeLimit = Math.max(1, limit);
  const candidates = allProducts.filter(
    (p) => p.id !== product.id && p.inStock && (typeof p.stockCount !== 'number' || p.stockCount > 0)
  );
  if (candidates.length === 0) return [];

  const preferredOrder = COMPLEMENTARY_PRIORITY_MAP[product.category] ?? [
    'chargers',
    'cases',
    'audio',
    'smartwatches',
    'gaming',
  ];
  const productBrandLow = String(product.brand || '').trim().toLowerCase();

  const sortBucket = (list: Product[]) =>
    [...list].sort((a, b) => {
      const aBrandBonus =
        productBrandLow && String(a.brand || '').trim().toLowerCase() === productBrandLow ? 0 : 1;
      const bBrandBonus =
        productBrandLow && String(b.brand || '').trim().toLowerCase() === productBrandLow ? 0 : 1;
      if (aBrandBonus !== bBrandBonus) return aBrandBonus - bBrandBonus;
      return (a.salesRank ?? 999) - (b.salesRank ?? 999);
    });

  // Group strict complementary categories in priority order
  const buckets = preferredOrder
    .map((cat) => sortBucket(candidates.filter((p) => p.category === cat)))
    .filter((bucket) => bucket.length > 0);

  const selected: Product[] = [];
  const seenIds = new Set<string>();

  // Round-robin pass across preferred complementary categories for variety
  let round = 0;
  while (selected.length < safeLimit) {
    let addedInRound = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        const pick = bucket[round];
        if (!seenIds.has(pick.id)) {
          selected.push(pick);
          seenIds.add(pick.id);
          addedInRound = true;
          if (selected.length >= safeLimit) break;
        }
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  // Fallback pad with remaining in-stock products (preferring other categories first)
  if (selected.length < safeLimit) {
    const remaining = candidates
      .filter((p) => !seenIds.has(p.id))
      .sort((a, b) => {
        const aSame = a.category === product.category ? 1 : 0;
        const bSame = b.category === product.category ? 1 : 0;
        if (aSame !== bSame) return aSame - bSame;
        return (a.salesRank ?? 999) - (b.salesRank ?? 999);
      });
    for (const p of remaining) {
      selected.push(p);
      if (selected.length >= safeLimit) break;
    }
  }

  return selected;
}

export function formatCartItemDisplayTitle(
  nameFa: string,
  storageLabel?: string | null
): string {
  const rawTitle = String(nameFa || '').trim();
  const cleanStorage = String(storageLabel || '').trim();
  if (!rawTitle || !cleanStorage) return rawTitle;
  if (!/(گیگابایت|گیگ|ترابایت|gb|tb)/i.test(cleanStorage)) {
    return rawTitle;
  }

  let replaced = false;
  const storageRegex =
    /(ظرفیت\s+|حافظه\s+داخلی\s+|حافظه\s+)?([0-9۰-۹]+)\s*(گیگابایت|گیگ|ترابایت|GB|TB)/gi;

  const updated = rawTitle.replace(
    storageRegex,
    (match, prefix: string | undefined, numRaw: string, unit: string, offset: number, fullStr: string) => {
      if (replaced) return match;
      const before = toEnglishDigits(fullStr.slice(Math.max(0, offset - 16), offset))
        .replace(/ي/g, 'ی')
        .toLowerCase();
      if (/(?:رم|ram|حافظه\s*موقت)\s*[:\-]?\s*$/.test(before)) {
        return match;
      }
      const numVal = Number(toEnglishDigits(numRaw));
      const isTb = /tb|ترابایت/i.test(unit);
      if (!isTb && (!Number.isFinite(numVal) || numVal < 32)) {
        return match;
      }
      replaced = true;
      const normalizedTarget = normalizeCapacityKey(cleanStorage);
      const currentNorm = normalizeCapacityKey(`${numRaw} ${unit}`);
      if (normalizedTarget === currentNorm) {
        return match;
      }
      const formattedStorage = formatDigits(cleanStorage);
      return prefix ? `${prefix.replace(/\s+$/, '')} ${formattedStorage}` : formattedStorage;
    }
  );

  return updated;
}
