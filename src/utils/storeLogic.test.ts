import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCartItemKey,
  buildCatalogFacetsClient,
  buildSearchSuggestions,
  calculateCartSummary,
  calculateInstallmentPlan,
  calculateSnappPayPreview,
  canLazyLoadNextCatalogPage,
  CATALOG_MAX_SCROLL_PAGES,
  CATALOG_PAGE_SIZE,
  computeCatalogMaxPrice,
  computeCompareWinners,
  computeDynamicSliderMaxPrice,
  evaluateCoupon,
  extractAvailableBrands,
  extractAvailableColors,
  extractAvailableRamOptions,
  extractAvailableStorageOptions,
  extractFirstNumericSpec,
  filterAndSortProducts,
  findMatchingCartItem,
  formatCartItemDisplayTitle,
  formatToman,
  getDescendantCategoryIds,
  getOrderFlowStage,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getShippingCarrierLabel,
  getVariantPrice,
  isTehranCity,
  matchesProductSearch,
  NATIONAL_POST_SHIPPING_FEE,
  paginateItems,
  resolveDeliverySlot,
  selectComplementaryProducts,
  TEHRAN_EXPRESS_SHIPPING_FEE,
  toEnglishDigits,
  toPersianDigits,
  validateCheckoutForm,
  validateContactForm,
} from './storeLogic';
import type { BrandItem, CartItem, CategoryItem, CouponRule, FilterState, Product } from '../types/store';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    slug: 'iphone-16-pro-max',
    nameFa: 'گوشی موبایل اپل مدل iPhone 16 Pro Max',
    nameEn: 'iPhone 16 Pro Max 256GB',
    brand: 'Apple',
    category: 'phones',
    price: 94_200_000,
    originalPrice: 98_000_000,
    discountPercent: 4,
    inStock: true,
    stockCount: 5,
    expressDelivery: true,
    warranty: '۱۸ ماهه مدیا پردازش',
    rating: 4.9,
    reviewCount: 142,
    recommendPercent: 96,
    image: '',
    colorLabel: 'تیتانیوم کویری',
    colors: [{ id: 'desert', name: 'تیتانیوم کویری', hex: '#C5B4A0' }],
    storageOptions: [
      { label: '۲۵۶ گیگابایت', subtitle: 'استاندارد', priceDelta: 0 },
      { label: '۵۱۲ گیگابایت', subtitle: 'حرفه‌ای', priceDelta: 12_300_000 },
    ],
    specs: {
      display: '۶.۹ اینچ OLED',
      displayDetails: '120Hz',
      chipset: 'Apple A18 Pro',
      chipsetDetails: '3nm',
      camera: '۴۸ + ۴۸ + ۱۲ MP',
      cameraDetails: '5x',
      battery: '۴۶۸۵ میلی‌آمپر',
      batteryDetails: 'MagSafe',
      storageDefault: '۲۵۶ گیگابایت',
      ram: '۸ گیگ',
      os: 'iOS 18',
    },
    salesRank: 1,
    releaseOrder: 1,
  },
  {
    id: 'p2',
    slug: 'galaxy-s24-ultra',
    nameFa: 'گوشی موبایل سامسونگ مدل Galaxy S24 Ultra',
    nameEn: 'Galaxy S24 Ultra 256GB',
    brand: 'Samsung',
    category: 'phones',
    price: 63_800_000,
    originalPrice: 68_500_000,
    discountPercent: 7,
    inStock: true,
    stockCount: 3,
    expressDelivery: false,
    warranty: '۱۸ ماهه هماهنگ',
    rating: 4.8,
    reviewCount: 98,
    recommendPercent: 94,
    image: '',
    colorLabel: 'خاکستری تیتانیوم',
    colors: [{ id: 'titanium', name: 'خاکستری تیتانیوم', hex: '#9c9589' }],
    storageOptions: [{ label: '۲۵۶ گیگابایت', subtitle: 'استاندارد', priceDelta: 0 }],
    specs: {
      display: '۶.۸ اینچ AMOLED',
      displayDetails: '120Hz',
      chipset: 'Snapdragon 8 Gen 3',
      chipsetDetails: '4nm',
      camera: '۲۰۰ مگاپیکسل',
      cameraDetails: '5x',
      battery: '۵۰۰۰ میلی‌آمپر',
      batteryDetails: '45W',
      storageDefault: '۲۵۶ گیگابایت',
      ram: '۱۲ گیگ',
      os: 'Android 14',
    },
    salesRank: 2,
    releaseOrder: 2,
  },
  {
    id: 'p3',
    slug: 'iphone-15-pro',
    nameFa: 'گوشی موبایل اپل مدل iPhone 15 Pro',
    nameEn: 'iPhone 15 Pro 128GB',
    brand: 'Apple',
    category: 'phones',
    price: 64_200_000,
    inStock: false,
    stockCount: 0,
    expressDelivery: false,
    warranty: '۱۸ ماهه داریا همراه پایتخت',
    rating: 4.7,
    reviewCount: 64,
    recommendPercent: 91,
    image: '',
    colorLabel: 'آبی تیتانیوم',
    colors: [{ id: 'midnight', name: 'آبی تیره', hex: '#1e293b' }],
    storageOptions: [{ label: '۱۲۸ گیگابایت', subtitle: 'پایه', priceDelta: 0 }],
    specs: {
      display: '۶.۱ اینچ OLED',
      displayDetails: '120Hz',
      chipset: 'Apple A17 Pro',
      chipsetDetails: '3nm',
      camera: '۴۸ مگاپیکسل',
      cameraDetails: '3x',
      battery: '۳۲۷۴ میلی‌آمپر',
      batteryDetails: 'MagSafe',
      storageDefault: '۱۲۸ گیگابایت',
      ram: '۸ گیگ',
      os: 'iOS 17',
    },
    salesRank: 3,
    releaseOrder: 3,
  },
];

const defaultFilters: FilterState = {
  category: 'all',
  searchQuery: '',
  brands: [],
  inStockOnly: false,
  discountedOnly: false,
  expressOnly: false,
  minPrice: 0,
  maxPrice: 200_000_000,
  storage: null,
  ram: null,
  colorId: null,
  sortBy: 'newest',
};

test('Persian digit and Toman formatting work deterministically', () => {
  assert.equal(toPersianDigits('94200000'), '۹۴۲۰۰۰۰۰');
  assert.equal(toEnglishDigits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(formatToman(94_200_000), '۹۴٬۲۰۰٬۰۰۰');
});

test('getVariantPrice adjusts price for storage variants', () => {
  const base = getVariantPrice(sampleProducts[0], '۲۵۶ گیگابایت');
  assert.equal(base.price, 94_200_000);
  const upgraded = getVariantPrice(sampleProducts[0], '۵۱۲ گیگابایت');
  assert.equal(upgraded.price, 106_500_000);
  assert.equal(upgraded.originalPrice, 110_300_000);
});

test('filterAndSortProducts filters by brand, stock, search, and sorts by price', () => {
  const appleInStock = filterAndSortProducts(sampleProducts, {
    ...defaultFilters,
    brands: ['Apple'],
    inStockOnly: true,
  });
  assert.equal(appleInStock.length, 1);
  assert.equal(appleInStock[0].id, 'p1');

  const sortedCheapest = filterAndSortProducts(sampleProducts, {
    ...defaultFilters,
    sortBy: 'cheapest',
  });
  assert.deepEqual(
    sortedCheapest.map((p) => p.id),
    ['p2', 'p3', 'p1']
  );

  const searchResult = filterAndSortProducts(sampleProducts, {
    ...defaultFilters,
    searchQuery: 'S24',
  });
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].id, 'p2');

  assert.equal(matchesProductSearch(sampleProducts[0], 'آیفون'), true);
  assert.equal(matchesProductSearch(sampleProducts[1], 'گلکسی اولترا'), true);
});

test('calculateCartSummary computes discounts, coupons, and free shipping accurately', () => {
  const items: CartItem[] = [
    {
      key: 'p1-desert-256',
      productId: 'p1',
      slug: 'iphone-16-pro-max',
      nameFa: 'آیفون ۱۶ پرو مکس',
      brand: 'Apple',
      image: '',
      colorName: 'کویری',
      colorHex: '#C5B4A0',
      storageLabel: '۲۵۶ گیگابایت',
      warranty: '۱۸ ماهه',
      unitPrice: 94_200_000,
      originalUnitPrice: 98_000_000,
      qty: 1,
      stockCount: 5,
    },
  ];

  const summary = calculateCartSummary(items, 'AMIR-OFF');
  assert.equal(summary.itemCount, 1);
  assert.equal(summary.originalSubtotal, 98_000_000);
  assert.equal(summary.productDiscount, 3_800_000);
  assert.equal(summary.couponDiscount, 500_000);
  assert.equal(summary.shippingCost, 0);
  assert.equal(summary.totalPayable, 93_700_000);
  assert.equal(summary.totalSavings, 4_300_000);

  const invalidCoupon = evaluateCoupon('BADCODE', 5_000_000);
  assert.equal(invalidCoupon.valid, false);
});

test('evaluateCoupon supports dynamic admin-defined Supabase coupon rules', () => {
  const adminRules: CouponRule[] = [
    {
      code: 'ADMIN-2M',
      discountType: 'fixed',
      discountValue: 2_000_000,
      minOrderAmount: 20_000_000,
    },
  ];
  const denied = evaluateCoupon('ADMIN-2M', 10_000_000, adminRules);
  assert.equal(denied.valid, false);
  const applied = evaluateCoupon('ADMIN-2M', 30_000_000, adminRules);
  assert.equal(applied.valid, true);
  assert.equal(applied.discountAmount, 2_000_000);
});

test('calculateCartSummary applies shipping fee below threshold', () => {
  const lowItem: CartItem[] = [
    {
      key: 'cable',
      productId: 'c1',
      slug: 'anker-cable',
      nameFa: 'کابل انکر',
      brand: 'Anker',
      image: '',
      colorName: 'مشکی',
      colorHex: '#111',
      storageLabel: '۱.۸ متر',
      warranty: '۱۲ ماهه',
      unitPrice: 600_000,
      originalUnitPrice: 600_000,
      qty: 1,
      stockCount: 10,
    },
  ];
  const summary = calculateCartSummary(lowItem, null);
  assert.equal(summary.freeShippingEligible, false);
  assert.equal(summary.shippingCost, 150_000);
  assert.equal(summary.totalPayable, 750_000);
});

test('calculateInstallmentPlan returns accurate figures and getPaymentStatusLabel formats payment states honestly', () => {
  const plan = calculateInstallmentPlan(100_000_000, 30, 12, 2);
  assert.equal(plan.downPaymentAmount, 30_000_000);
  assert.equal(plan.financedAmount, 70_000_000);
  // 2% * 12 = 24% fee on 70M = 16.8M => total installments 86.8M
  assert.equal(plan.totalInstallmentsAmount, 86_800_000);
  assert.equal(plan.totalPayableWithPlan, 116_800_000);

  assert.match(getPaymentStatusLabel('unpaid'), /نمایشی/);
  assert.equal(getPaymentStatusLabel('paid'), 'پرداخت‌شده');
  assert.match(getPaymentStatusLabel('pending_gateway'), /نمایشی/);
  assert.match(getPaymentStatusLabel('not_required'), /نمایشی/);

  assert.match(getPaymentMethodLabel('online_demo'), /پرداخت آنلاین/);
  assert.match(getPaymentMethodLabel('snappay_demo'), /اسنپ‌پی/);
  assert.match(getPaymentMethodLabel('cod_demo'), /پرداخت در محل/);

  const snapp = calculateSnappPayPreview(40_000_000);
  assert.equal(snapp.installmentCount, 4);
  assert.equal(snapp.perInstallment, 10_000_000);
  assert.equal(snapp.remainingAmount, 30_000_000);

  assert.match(getShippingCarrierLabel('tehran_courier', 'express'), /پیک موتوری/);
  assert.match(getShippingCarrierLabel('tipax', 'standard'), /تیپاکس/);
  assert.match(getShippingCarrierLabel('pishtaz', 'standard'), /پست پیشتاز/);
});

test('evaluateCoupon enforces isActive, startsAt, expiresAt, and usageLimit lifecycle rules', () => {
  const now = new Date('2026-11-27T12:00:00Z');
  const rules: CouponRule[] = [
    {
      code: 'INACTIVE-1',
      discountType: 'fixed',
      discountValue: 500_000,
      isActive: false,
    },
    {
      code: 'FUTURE-1',
      discountType: 'fixed',
      discountValue: 500_000,
      isActive: true,
      startsAt: '2026-12-01T00:00:00Z',
    },
    {
      code: 'EXPIRED-1',
      discountType: 'fixed',
      discountValue: 500_000,
      isActive: true,
      expiresAt: '2026-11-20T00:00:00Z',
    },
    {
      code: 'MAXED-1',
      discountType: 'fixed',
      discountValue: 500_000,
      isActive: true,
      usageLimit: 5,
      usedCount: 5,
    },
    {
      code: 'LIVE-1',
      discountType: 'percent',
      discountValue: 10,
      maxDiscount: 1_500_000,
      isActive: true,
      startsAt: '2026-11-01T00:00:00Z',
      expiresAt: '2026-12-10T00:00:00Z',
      usageLimit: 5,
      usedCount: 2,
    },
  ];

  assert.equal(evaluateCoupon('INACTIVE-1', 10_000_000, rules, now).valid, false);
  assert.equal(evaluateCoupon('FUTURE-1', 10_000_000, rules, now).valid, false);
  assert.equal(evaluateCoupon('EXPIRED-1', 10_000_000, rules, now).valid, false);
  assert.equal(evaluateCoupon('MAXED-1', 10_000_000, rules, now).valid, false);

  const ok = evaluateCoupon('LIVE-1', 10_000_000, rules, now);
  assert.equal(ok.valid, true);
  assert.equal(ok.discountAmount, 1_000_000);
});

test('validateCheckoutForm and validateContactForm catch invalid inputs', () => {
  const checkoutErrors = validateCheckoutForm({
    fullName: 'عل',
    phone: '1234',
    city: '',
    address: 'تهران',
    postalCode: '123',
    deliverySlot: 'express',
  });
  assert.ok(checkoutErrors.fullName);
  assert.ok(checkoutErrors.phone);
  assert.ok(checkoutErrors.city);
  assert.ok(checkoutErrors.address);
  assert.ok(checkoutErrors.postalCode);

  const validCheckout = validateCheckoutForm({
    fullName: 'علیرضا محمدی',
    phone: '۰۹۱۲۳۴۵۶۷۸۹',
    city: 'تهران',
    address: 'زعفرانیه، خیابان مقدس اردبیلی، پلاک ۸۴، واحد ۱۲',
    postalCode: '۱۹۸۸۲۳۳۱۴۵',
    deliverySlot: 'express',
  });
  assert.deepEqual(validCheckout, {});

  const contactErrors = validateContactForm({
    fullName: 'آ',
    phone: '021',
    department: 'tech',
    orderCode: '',
    message: 'کوتاه',
  });
  assert.ok(contactErrors.fullName);
  assert.ok(contactErrors.phone);
  assert.ok(contactErrors.message);
});

test('high-priced newly added DB products (>150M) are not hidden and sort first in newest', () => {
  const iphone17: Product = {
    ...sampleProducts[0],
    id: 'apple-iphone-17-pro-max',
    slug: 'apple-iphone-17-pro-max',
    nameFa: 'گوشی موبایل ایفون 17 پرومکس',
    nameEn: 'Apple Iphone 17 PRO MAX',
    price: 300_000_000,
    originalPrice: 325_500_000,
    discountPercent: 8,
    releaseOrder: 100,
    createdAt: '2026-11-18 19:40:56.264447+00',
  };

  assert.equal(computeCatalogMaxPrice(sampleProducts), 150_000_000);
  assert.equal(computeCatalogMaxPrice([...sampleProducts, iphone17]), 300_000_000);

  const results = filterAndSortProducts([...sampleProducts, iphone17], {
    ...defaultFilters,
    maxPrice: Infinity,
    sortBy: 'newest',
  });
  assert.equal(results[0]?.id, 'apple-iphone-17-pro-max');

  assert.equal(matchesProductSearch(iphone17, 'ایفون 17 پرومکس'), true);
  assert.equal(matchesProductSearch(iphone17, 'آیفون ۱۷ پرومکس'), true);
});

test('typo-tolerant search, nested category filtering, dual price range, dynamic colors/brands, suggestions, pagination, and order stages', () => {
  const huaweiProd: Product = {
    ...sampleProducts[1],
    id: 'huawei-pura-70',
    slug: 'huawei-pura-70',
    nameFa: 'گوشی موبایل هواوی مدل Pura 70 Ultra',
    nameEn: 'Huawei Pura 70 Ultra 512GB',
    brand: 'Huawei',
    category: 'flagship-phones',
    price: 78_000_000,
    colors: [{ id: 'chanson-green', name: 'سبز زمردی', hex: '#2D6A4F' }],
    customSpecs: [{ label: 'دوربین جمع‌شونده', value: 'Retractable 1-inch' }],
  };
  const extended = [...sampleProducts, huaweiProd];

  // Typo-tolerant and alias matching
  assert.equal(matchesProductSearch(sampleProducts[0], 'ifone 16'), true);
  assert.equal(matchesProductSearch(huaweiProd, 'هواوی پورا'), true);
  assert.equal(matchesProductSearch(huaweiProd, 'Retractable'), true);

  // Nested category descendants
  const nestedCats: CategoryItem[] = [
    { id: 'phones', slug: 'phones', label: 'گوشی', subtitle: '', parentId: null, isActive: true, image: '', seoTitle: '', seoDescription: '', sortOrder: 1 },
    { id: 'flagship-phones', slug: 'flagship-phones', label: 'پرچمدار', subtitle: '', parentId: 'phones', isActive: true, image: '', seoTitle: '', seoDescription: '', sortOrder: 2 },
  ];
  const descendants = getDescendantCategoryIds(nestedCats, 'phones');
  assert.equal(descendants.has('flagship-phones'), true);

  const phonesIncludingFlagships = filterAndSortProducts(
    extended,
    { ...defaultFilters, category: 'phones' },
    nestedCats
  );
  assert.equal(phonesIncludingFlagships.some((p) => p.id === 'huawei-pura-70'), true);

  // Dual min/max price filtering
  const midPriced = filterAndSortProducts(extended, {
    ...defaultFilters,
    minPrice: 70_000_000,
    maxPrice: 85_000_000,
  });
  assert.deepEqual(midPriced.map((p) => p.id), ['huawei-pura-70']);

  // Dynamic colors and brands
  const availColors = extractAvailableColors(extended);
  assert.equal(availColors.some((c) => c.id === 'chanson-green'), true);
  const customBrands: BrandItem[] = [{ id: 'huawei', name: 'Huawei', labelFa: 'هواوی', isActive: true }];
  const availBrands = extractAvailableBrands(extended, customBrands);
  assert.equal(availBrands.includes('Huawei'), true);

  // Suggestions + pagination
  const suggestions = buildSearchSuggestions('هواوی', extended, nestedCats, customBrands);
  assert.equal(suggestions.products[0]?.id, 'huawei-pura-70');
  assert.equal(suggestions.brands[0]?.name, 'Huawei');

  const page1 = paginateItems(extended, 1, 2);
  const page2 = paginateItems(extended, 2, 2);
  assert.equal(page1.items.length, 2);
  assert.equal(page1.totalPages, 2);
  assert.equal(page2.items.length, 2);

  // Invoice / Tracking status stage calculation
  assert.equal(getOrderFlowStage('pending_payment').activeStageIndex, 0);
  assert.equal(getOrderFlowStage('pending_payment').isCancelled, false);
  assert.equal(getOrderFlowStage('paid').activeStageIndex, 0);
  assert.equal(getOrderFlowStage('preparing').activeStageIndex, 1);
  assert.equal(getOrderFlowStage('shipped').activeStageIndex, 2);
  assert.equal(getOrderFlowStage('delivered').isDelivered, true);
  assert.equal(getOrderFlowStage('delivered').activeStageIndex, 3);
  assert.equal(getOrderFlowStage('cancelled').isCancelled, true);
  assert.equal(getOrderFlowStage('cancelled').isExpired, false);
  assert.equal(getOrderFlowStage('cancelled').activeStageIndex, -1);
  assert.equal(getOrderFlowStage('expired').isExpired, true);
  assert.equal(getOrderFlowStage('expired').isCancelled, false);
  assert.equal(getOrderFlowStage('expired').activeStageIndex, -1);
  assert.equal(getOrderFlowStage('pending_payment').summaryText.includes('۳۰ دقیقه'), false);
});

test('city-based shipping differentiates Tehran express vs National Post and auto-falls back outside Tehran', () => {
  assert.equal(isTehranCity('تهران'), true);
  assert.equal(isTehranCity('تهران / شمیرانات'), true);
  assert.equal(isTehranCity('Tehran'), true);
  assert.equal(isTehranCity('شیراز'), false);
  assert.equal(isTehranCity('اصفهان'), false);

  assert.equal(resolveDeliverySlot('تهران', 'express'), 'express');
  assert.equal(resolveDeliverySlot('شیراز', 'express'), 'standard');

  const lowCart: CartItem[] = [
    {
      key: 'cable',
      productId: 'c1',
      slug: 'cable',
      nameFa: 'کابل',
      brand: 'Anker',
      image: '',
      colorName: 'مشکی',
      colorHex: '#111',
      storageLabel: '۱.۸ متر',
      warranty: '۱۲ ماهه',
      unitPrice: 600_000,
      originalUnitPrice: 600_000,
      qty: 1,
      stockCount: 10,
    },
  ];

  const tehranExpress = calculateCartSummary(lowCart, null, undefined, 1_000_000, {
    city: 'تهران',
    deliverySlot: 'express',
  });
  assert.equal(tehranExpress.shippingCost, TEHRAN_EXPRESS_SHIPPING_FEE);

  const shirazForcedStandard = calculateCartSummary(lowCart, null, undefined, 1_000_000, {
    city: 'شیراز',
    deliverySlot: 'express',
  });
  assert.equal(shirazForcedStandard.shippingCost, NATIONAL_POST_SHIPPING_FEE);

  const tehranStandard = calculateCartSummary(lowCart, null, undefined, 1_000_000, {
    city: 'تهران',
    deliverySlot: 'standard',
  });
  assert.equal(tehranStandard.shippingCost, NATIONAL_POST_SHIPPING_FEE);
});

test('validateCheckoutForm validates optional guest receipt email only when provided', () => {
  const invalidEmailErrors = validateCheckoutForm({
    fullName: 'علیرضا محمدی',
    phone: '09123456789',
    email: 'invalid-email',
    city: 'تهران',
    address: 'زعفرانیه، خیابان مقدس اردبیلی، پلاک ۸۴',
    postalCode: '1988233145',
    deliverySlot: 'express',
  });
  assert.ok(invalidEmailErrors.email);

  const validEmailErrors = validateCheckoutForm({
    fullName: 'علیرضا محمدی',
    phone: '09123456789',
    email: 'guest@codenameamir.ir',
    city: 'شیراز',
    address: 'بلوار چمران، پلاک ۱۰، واحد ۲',
    postalCode: '7194612345',
    deliverySlot: 'standard',
  });
  assert.deepEqual(validEmailErrors, {});
});

test('Phase 3: biggest_discount sort, OOS-last natural order, dynamic storage/RAM chips, attribute filtering & compare winners', () => {
  const highDiscountInStock: Product = {
    ...sampleProducts[1],
    id: 'p-big-discount',
    slug: 'p-big-discount',
    price: 40_000_000,
    originalPrice: 50_000_000,
    discountPercent: 20,
    inStock: true,
    stockCount: 4,
    specs: { ...sampleProducts[1].specs, ram: '۱۶ گیگ', storageDefault: '۱ ترابایت' },
    storageOptions: [{ label: '۱ ترابایت', subtitle: 'حرفه‌ای', priceDelta: 0 }],
    attributeValues: [
      { attributeId: 'a1', productId: 'p-big-discount', code: 'screen_hz', nameFa: 'نرخ نوسازی', nameEn: 'Refresh Rate', dataType: 'number', valueNumber: 144, displayValue: '۱۴۴ Hz' },
      { attributeId: 'a2', productId: 'p-big-discount', code: 'battery_mah', nameFa: 'ظرفیت باتری', nameEn: 'Battery', dataType: 'number', valueNumber: 5500, displayValue: '۵۵۰۰ mAh' },
      { attributeId: 'a3', productId: 'p-big-discount', code: 'nfc', nameFa: 'NFC', nameEn: 'NFC', dataType: 'boolean', valueBoolean: true, displayValue: 'دارد' },
    ],
  };
  const oosHighDiscount: Product = {
    ...sampleProducts[2],
    id: 'p-oos-discount',
    slug: 'p-oos-discount',
    price: 30_000_000,
    originalPrice: 60_000_000,
    discountPercent: 50,
    inStock: false,
    stockCount: 0,
    attributeValues: [
      { attributeId: 'a1', productId: 'p-oos-discount', code: 'screen_hz', nameFa: 'نرخ نوسازی', nameEn: 'Refresh Rate', dataType: 'number', valueNumber: 120, displayValue: '۱۲۰ Hz' },
      { attributeId: 'a2', productId: 'p-oos-discount', code: 'battery_mah', nameFa: 'ظرفیت باتری', nameEn: 'Battery', dataType: 'number', valueNumber: 4000, displayValue: '۴۰۰۰ mAh' },
    ],
  };

  const catalog = [...sampleProducts, highDiscountInStock, oosHighDiscount];

  // biggest_discount keeps in-stock before out-of-stock, then descending discount %
  const byDiscount = filterAndSortProducts(catalog, {
    ...defaultFilters,
    sortBy: 'biggest_discount',
  });
  assert.equal(byDiscount[0]?.id, 'p-big-discount');
  assert.equal(byDiscount[byDiscount.length - 1]?.inStock, false);

  // cheapest stays pure ascending price
  const byCheapest = filterAndSortProducts(catalog, {
    ...defaultFilters,
    sortBy: 'cheapest',
  });
  assert.equal(byCheapest[0]?.id, 'p-oos-discount');

  // Dynamic attribute filtering
  const filteredByHz = filterAndSortProducts(catalog, {
    ...defaultFilters,
    attributeFilters: { screen_hz: '144', nfc: 'true' },
  });
  assert.deepEqual(
    filteredByHz.map((p) => p.id),
    ['p-big-discount']
  );

  // Dynamic storage & RAM extraction
  const storages = extractAvailableStorageOptions(catalog);
  assert.ok(storages.includes('۱۲۸ گیگابایت'));
  assert.ok(storages.includes('۲۵۶ گیگابایت'));
  assert.ok(storages.includes('۵۱۲ گیگابایت'));
  assert.ok(storages.includes('۱ ترابایت'));

  const rams = extractAvailableRamOptions([
    ...catalog,
    {
      ...sampleProducts[0],
      id: 'charger-no-ram',
      specs: { ...sampleProducts[0].specs, ram: 'ندارد', storageDefault: 'ندارد' },
    },
  ]);
  assert.ok(rams.includes('۸ گیگ'));
  assert.ok(rams.includes('۱۲ گیگ'));
  assert.ok(rams.includes('۱۶ گیگ'));
  assert.equal(rams.includes('ندارد'), false);

  // Numeric parser & compare winners
  assert.equal(extractFirstNumericSpec('۵٬۰۰۰ میلی‌آمپر'), 5000);
  assert.equal(extractFirstNumericSpec('ندارد'), null);

  const sampleWithBatteryAttr: Product = {
    ...sampleProducts[0],
    attributeValues: [
      {
        attributeId: 'a2',
        productId: 'p1',
        code: 'battery_mah',
        nameFa: 'ظرفیت باتری',
        nameEn: 'Battery',
        dataType: 'number',
        valueNumber: 4685,
        displayValue: '۴۶۸۵ mAh',
      },
    ],
  };
  const winners = computeCompareWinners([sampleWithBatteryAttr, highDiscountInStock]);
  assert.equal(winners.price, 'p-big-discount');
  assert.equal(winners.ram, 'p-big-discount');
  assert.equal(winners.battery, 'p-big-discount');
  assert.equal(winners['attr:battery_mah'], 'p-big-discount');
});

test('extractAvailableColors, extractAvailableStorageOptions, extractAvailableRamOptions deduplicate equivalent variants and filterAndSortProducts matches them', () => {
  const dupCatalog: Product[] = [
    {
      ...sampleProducts[0],
      id: 'dup-1',
      colors: [
        { id: 'blue-1', name: 'آبی', hex: '#0000FF' },
        { id: 'black-1', name: 'مشکی', hex: '#000000' },
        { id: 'navy-1', name: 'سرمه ای', hex: '#002171' },
      ],
      specs: { ...sampleProducts[0].specs, storageDefault: '۵۱۲ گیگ', ram: '۸ گیگ' },
      storageOptions: [{ label: '۵۱۲ گیگ', subtitle: 'پایه', priceDelta: 0 }],
    },
    {
      ...sampleProducts[1],
      id: 'dup-2',
      colors: [
        { id: 'blue-4', name: 'آبی', hex: '#0000FF' },
        { id: 'midnight', name: 'مشکی', hex: '#1e293b' },
        { id: 'navy-3', name: 'سرمه‌ای', hex: '#002171' },
      ],
      specs: { ...sampleProducts[1].specs, storageDefault: '۵۱۲ گیگابایت', ram: '۸ گیگابایت' },
      storageOptions: [{ label: '۵۱۲ گیگابایت', subtitle: 'استاندارد', priceDelta: 0 }],
    },
    {
      ...sampleProducts[2],
      id: 'dup-3',
      colors: [{ id: 'blue-2', name: 'آبی', hex: '#0000FF' }],
      specs: { ...sampleProducts[2].specs, storageDefault: '۲۵۶ گیگابایت', ram: '۱۲ گیگ' },
      storageOptions: [{ label: '۲۵۶ گیگابایت', subtitle: 'استاندارد', priceDelta: 0 }],
    },
  ];

  const colors = extractAvailableColors(dupCatalog);
  assert.equal(colors.filter((c) => c.label === 'آبی').length, 1);
  assert.equal(colors.find((c) => c.label === 'آبی')?.count, 3);
  assert.equal(colors.filter((c) => c.label === 'مشکی').length, 1);
  assert.equal(colors.find((c) => c.label === 'مشکی')?.count, 2);
  assert.equal(colors.filter((c) => c.label.replace(/\s+/g, '') === 'سرمهای').length, 1);

  const storages = extractAvailableStorageOptions(dupCatalog);
  assert.deepEqual(storages, ['۲۵۶ گیگابایت', '۵۱۲ گیگابایت']);

  const rams = extractAvailableRamOptions(dupCatalog);
  assert.deepEqual(rams, ['۸ گیگابایت', '۱۲ گیگ']);

  const blueFiltered = filterAndSortProducts(dupCatalog, { ...defaultFilters, colorId: 'آبی' });
  assert.equal(blueFiltered.length, 3);

  const blackFiltered = filterAndSortProducts(dupCatalog, { ...defaultFilters, colorId: 'مشکی' });
  assert.equal(blackFiltered.length, 2);

  const storageFiltered = filterAndSortProducts(dupCatalog, {
    ...defaultFilters,
    storage: '۵۱۲ گیگابایت',
  });
  assert.equal(storageFiltered.length, 2);

  const ramFiltered = filterAndSortProducts(dupCatalog, {
    ...defaultFilters,
    ram: '۸ گیگابایت',
  });
  assert.equal(ramFiltered.length, 2);
});

test('catalog page size is 12, 3-page lazy scroll helper gates properly, and dynamic cross-filtering updates facets by category and brand', () => {
  assert.equal(CATALOG_PAGE_SIZE, 12);
  assert.equal(CATALOG_MAX_SCROLL_PAGES, 3);

  // Lazy scroll stops after 3 loaded pages or when loading / at end
  assert.equal(
    canLazyLoadNextCatalogPage({
      pagesLoadedInBatch: 1,
      currentEndPage: 1,
      totalPages: 4,
      loading: false,
      loadingMore: false,
      ready: true,
    }),
    true
  );
  assert.equal(
    canLazyLoadNextCatalogPage({
      pagesLoadedInBatch: 2,
      currentEndPage: 2,
      totalPages: 4,
      loading: false,
      loadingMore: false,
      ready: true,
    }),
    true
  );
  assert.equal(
    canLazyLoadNextCatalogPage({
      pagesLoadedInBatch: 3,
      currentEndPage: 3,
      totalPages: 4,
      loading: false,
      loadingMore: false,
      ready: true,
    }),
    false
  );
  assert.equal(
    canLazyLoadNextCatalogPage({
      pagesLoadedInBatch: 1,
      currentEndPage: 1,
      totalPages: 4,
      loading: false,
      loadingMore: true,
      ready: true,
    }),
    false
  );
  assert.equal(
    canLazyLoadNextCatalogPage({
      pagesLoadedInBatch: 1,
      currentEndPage: 2,
      totalPages: 2,
      loading: false,
      loadingMore: false,
      ready: true,
    }),
    false
  );

  // Dynamic slider ceiling scales down to affordable categories
  assert.equal(computeDynamicSliderMaxPrice(8_500_000), 9_000_000);
  assert.equal(computeDynamicSliderMaxPrice(114_000_000), 120_000_000);
  assert.equal(computeDynamicSliderMaxPrice(0, 20_000_000), 20_000_000);

  // Contextual cross-filtering across phone vs smartwatch vs audio
  const watchApple: Product = {
    ...sampleProducts[0],
    id: 'w-apple',
    slug: 'apple-watch-ultra-2',
    nameFa: 'ساعت هوشمند اپل Watch Ultra 2',
    nameEn: 'Apple Watch Ultra 2 49mm',
    brand: 'Apple',
    category: 'smartwatches',
    price: 54_000_000,
    colors: [{ id: 'watch-orange', name: 'نارنجی آلپاین', hex: '#EA580C' }],
    specs: { ...sampleProducts[0].specs, ram: 'ندارد', storageDefault: '۶۴ گیگابایت' },
    attributeValues: [
      { attributeId: 'w1', productId: 'w-apple', code: 'watch_case_size', nameFa: 'سایز قاب ساعت', nameEn: 'Case Size', dataType: 'number', valueNumber: 49, displayValue: '۴۹ میلی‌متر' },
      { attributeId: 'w2', productId: 'w-apple', code: 'bluetooth_calling', nameFa: 'قابلیت مکالمه بلوتوثی', nameEn: 'BT Calling', dataType: 'boolean', valueBoolean: true, displayValue: 'دارد' },
    ],
  };
  const watchSamsung: Product = {
    ...sampleProducts[1],
    id: 'w-samsung',
    slug: 'galaxy-watch-7-44mm',
    nameFa: 'ساعت هوشمند سامسونگ Galaxy Watch 7 44mm',
    nameEn: 'Samsung Galaxy Watch 7 44mm',
    brand: 'Samsung',
    category: 'smartwatches',
    price: 18_000_000,
    colors: [{ id: 'watch-green', name: 'سبز زیتونی', hex: '#4D7C0F' }],
    specs: { ...sampleProducts[1].specs, ram: 'ندارد', storageDefault: '۳۲ گیگابایت' },
    attributeValues: [
      { attributeId: 'w1', productId: 'w-samsung', code: 'watch_case_size', nameFa: 'سایز قاب ساعت', nameEn: 'Case Size', dataType: 'number', valueNumber: 44, displayValue: '۴۴ میلی‌متر' },
      { attributeId: 'w2', productId: 'w-samsung', code: 'bluetooth_calling', nameFa: 'قابلیت مکالمه بلوتوثی', nameEn: 'BT Calling', dataType: 'boolean', valueBoolean: true, displayValue: 'دارد' },
    ],
  };
  const mixedCatalog = [...sampleProducts, watchApple, watchSamsung];

  // Selecting category smartwatches excludes phone-only colors and phone storage/RAM
  const watchFacets = buildCatalogFacetsClient(mixedCatalog, {
    ...defaultFilters,
    category: 'smartwatches',
  });
  assert.deepEqual(watchFacets.brands.map((b) => b.name).sort(), ['Apple', 'Samsung']);
  assert.deepEqual(watchFacets.colors.map((c) => c.label).sort(), ['سبز زیتونی', 'نارنجی آلپاین']);
  assert.equal(watchFacets.colors.some((c) => c.label === 'تیتانیوم کویری'), false);
  assert.deepEqual(watchFacets.storages, []);
  assert.deepEqual(watchFacets.rams, []);
  assert.equal(watchFacets.maxPrice, 54_000_000);
  const caseAttr = watchFacets.attributes?.find((a) => a.code === 'watch_case_size');
  assert.ok(caseAttr);
  assert.deepEqual(caseAttr.options.map((o) => o.value).sort(), ['44', '49']);

  // Selecting Apple inside smartwatches narrows colors & watch_case_size to Apple Watch only,
  // while disjunctively preserving Samsung in brands so the user can switch or multi-select
  const appleWatchFacets = buildCatalogFacetsClient(mixedCatalog, {
    ...defaultFilters,
    category: 'smartwatches',
    brands: ['Apple'],
  });
  assert.deepEqual(appleWatchFacets.brands.map((b) => b.name).sort(), ['Apple', 'Samsung']);
  assert.deepEqual(appleWatchFacets.colors.map((c) => c.label), ['نارنجی آلپاین']);
  const appleCaseAttr = appleWatchFacets.attributes?.find((a) => a.code === 'watch_case_size');
  assert.deepEqual(appleCaseAttr?.options.map((o) => o.value), ['49']);
});

test('buildCartItemKey and findMatchingCartItem locate active variant in cart', () => {
  const keyWithVariant = buildCartItemKey({
    productId: 'p1',
    variantId: 'v-zaa-512',
    colorName: 'تیتانیوم کویری',
    storageLabel: '۵۱۲ گیگابایت',
    warranty: '۱۸ ماهه مدیا پردازش',
  });
  assert.equal(keyWithVariant, 'p1__v-zaa-512__۵۱۲ گیگابایت__۱۸ ماهه مدیا پردازش');

  const keyWithColorFallback = buildCartItemKey({
    productId: 'p1',
    colorName: 'تیتانیوم کویری',
    storageLabel: '۲۵۶ گیگابایت',
    warranty: '۱۸ ماهه مدیا پردازش',
  });
  assert.equal(keyWithColorFallback, 'p1__تیتانیوم کویری__۲۵۶ گیگابایت__۱۸ ماهه مدیا پردازش');

  const cart: CartItem[] = [
    {
      key: keyWithVariant,
      productId: 'p1',
      variantId: 'v-zaa-512',
      slug: 'iphone-16-pro-max',
      nameFa: 'آیفون ۱۶ پرو مکس',
      brand: 'Apple',
      image: '',
      colorName: 'تیتانیوم کویری',
      colorHex: '#C5B4A0',
      storageLabel: '۵۱۲ گیگابایت',
      warranty: '۱۸ ماهه مدیا پردازش',
      unitPrice: 106_500_000,
      originalUnitPrice: 110_300_000,
      qty: 2,
      stockCount: 5,
    },
  ];

  const found = findMatchingCartItem(cart, {
    productId: 'p1',
    variantId: 'v-zaa-512',
    colorName: 'تیتانیوم کویری',
    storageLabel: '۵۱۲ گیگابایت',
    warranty: '۱۸ ماهه مدیا پردازش',
  });
  assert.equal(found?.qty, 2);

  const missingOtherStorage = findMatchingCartItem(cart, {
    productId: 'p1',
    colorName: 'تیتانیوم کویری',
    storageLabel: '۲۵۶ گیگابایت',
    warranty: '۱۸ ماهه مدیا پردازش',
  });
  assert.equal(missingOtherStorage, undefined);
});

test('selectComplementaryProducts picks compatible in-stock accessories for phones and accessories', () => {
  const chargerApple: Product = {
    ...sampleProducts[0],
    id: 'acc-charger-apple',
    slug: 'apple-magsafe',
    nameFa: 'شارژر مگ‌سیف اپل',
    brand: 'Apple',
    category: 'chargers',
    price: 2_500_000,
    stockCount: 8,
    inStock: true,
    salesRank: 2,
  };
  const chargerAnker: Product = {
    ...sampleProducts[0],
    id: 'acc-charger-anker',
    slug: 'anker-gan',
    nameFa: 'شارژر انکر ۶۵ وات',
    brand: 'Anker',
    category: 'chargers',
    price: 3_100_000,
    stockCount: 5,
    inStock: true,
    salesRank: 1,
  };
  const caseApple: Product = {
    ...sampleProducts[0],
    id: 'acc-case',
    slug: 'apple-case',
    nameFa: 'قاب سیلیکونی آیفون',
    brand: 'Apple',
    category: 'cases',
    price: 1_800_000,
    stockCount: 6,
    inStock: true,
    salesRank: 3,
  };
  const airpods: Product = {
    ...sampleProducts[0],
    id: 'acc-audio',
    slug: 'airpods-pro-2',
    nameFa: 'ایرپاد پرو ۲',
    brand: 'Apple',
    category: 'audio',
    price: 13_900_000,
    stockCount: 4,
    inStock: true,
    salesRank: 1,
  };
  const outOfStockCase: Product = {
    ...caseApple,
    id: 'acc-oos',
    inStock: false,
    stockCount: 0,
  };

  const catalog = [...sampleProducts, chargerApple, chargerAnker, caseApple, airpods, outOfStockCase];
  const forPhone = selectComplementaryProducts(sampleProducts[0], catalog, 4);
  assert.equal(forPhone.length, 4);
  assert.equal(forPhone.some((p) => p.id === 'acc-oos'), false);
  // First pass picks 1 from each preferred category (chargers -> cases -> audio), prioritizing same brand
  assert.equal(forPhone[0].id, 'acc-charger-apple');
  assert.equal(forPhone[1].id, 'acc-case');
  assert.equal(forPhone[2].id, 'acc-audio');
  assert.equal(forPhone[3].id, 'acc-charger-anker');

  // Viewing a charger selects complementary cases and audio rather than itself
  const forCharger = selectComplementaryProducts(chargerAnker, catalog, 3);
  assert.equal(forCharger.some((p) => p.id === chargerAnker.id), false);
  assert.equal(forCharger[0].category, 'cases');
  assert.equal(forCharger[1].category, 'audio');
});

test('matchesProductSearch prevents iPhone/آیفون from matching headphones or Samsung phones via category slug', () => {
  const galaxyPhone: Product = {
    ...sampleProducts[0],
    id: 'p-s25',
    slug: 'galaxy-s25-ultra',
    nameFa: 'گوشی موبایل سامسونگ مدل Galaxy S25 Ultra ظرفیت 256 گیگابایت',
    nameEn: 'Samsung Galaxy S25 Ultra',
    brand: 'Samsung',
    category: 'phones',
    specs: { ...sampleProducts[0].specs, chipset: 'Snapdragon 8 Elite' },
  };
  const headphone: Product = {
    ...sampleProducts[0],
    id: 'p-anker-hp',
    slug: 'anker-r50i',
    nameFa: 'هدفون بلوتوثی انکر مدل Soundcore R50i',
    nameEn: 'Anker Soundcore R50i',
    brand: 'Anker',
    category: 'audio',
    price: 1_500_000,
    specs: { ...sampleProducts[0].specs, chipset: 'Bluetooth 5.3', storageDefault: 'ندارد' },
  };
  const iphonePhone: Product = sampleProducts[0];

  assert.equal(matchesProductSearch(iphonePhone, 'آیفون'), true);
  assert.equal(matchesProductSearch(iphonePhone, 'iPhone'), true);
  assert.equal(matchesProductSearch(galaxyPhone, 'آیفون'), false);
  assert.equal(matchesProductSearch(galaxyPhone, 'iPhone'), false);
  assert.equal(matchesProductSearch(headphone, 'آیفون'), false);
  assert.equal(matchesProductSearch(headphone, 'هدفون'), true);
});

test('filterAndSortProducts resolves flagship-phones category from flagship phone entries', () => {
  const flagshipSam: Product = {
    ...sampleProducts[0],
    id: 'p-flag-s25',
    slug: 'galaxy-s25-ultra',
    nameFa: 'گوشی موبایل سامسونگ مدل Galaxy S25 Ultra',
    nameEn: 'Samsung Galaxy S25 Ultra',
    brand: 'Samsung',
    category: 'phones',
    price: 89_000_000,
  };
  const budgetPhone: Product = {
    ...sampleProducts[0],
    id: 'p-budget-a16',
    slug: 'galaxy-a16',
    nameFa: 'گوشی موبایل سامسونگ مدل Galaxy A16',
    nameEn: 'Samsung Galaxy A16',
    brand: 'Samsung',
    category: 'phones',
    price: 14_500_000,
  };
  const result = filterAndSortProducts([flagshipSam, budgetPhone], {
    category: 'flagship-phones',
    brands: [],
    storage: null,
    ram: null,
    colorId: null,
    inStockOnly: false,
    discountedOnly: false,
    expressOnly: false,
    minPrice: 0,
    maxPrice: Number.POSITIVE_INFINITY,
    searchQuery: '',
    sortBy: 'newest',
  });
  assert.deepEqual(
    result.map((p) => p.id),
    ['p-flag-s25']
  );
});

test('formatCartItemDisplayTitle updates embedded storage capacity without touching RAM', () => {
  const title =
    'گوشی موبایل اپل مدل iPhone 17 Pro Max ZAA ظرفیت 256 گیگابایت و رم 12 گیگابایت';
  assert.equal(
    formatCartItemDisplayTitle(title, '512 گیگابایت'),
    'گوشی موبایل اپل مدل iPhone 17 Pro Max ZAA ظرفیت ۵۱۲ گیگابایت و رم 12 گیگابایت'
  );
  assert.equal(
    formatCartItemDisplayTitle(title, 'ندارد'),
    title
  );
});
