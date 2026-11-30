import assert from 'node:assert/strict';
import test from 'node:test';
import { DIGIKALA_EXTRA_PRODUCTS } from '../data/digikalaProducts';
import type { HomeSlideItem, Product } from '../types/store';
import {
  buildSlideDraftFromProduct,
  DEFAULT_HOME_SLIDES,
  resolveHomeSlidesForStorefront,
} from './homeSlider';

const MOCK_WATCH_PRODUCT: Product = {
  id: 'apple-watch-ultra-2',
  slug: 'apple-watch-ultra-2',
  nameFa: 'ساعت هوشمند اپل واچ اولترا ۲ بند آلپاین تیتانیوم',
  nameEn: 'Apple Watch Ultra 2 Titanium Case Alpine Loop',
  brand: 'Apple',
  category: 'smartwatches',
  price: 43_200_000,
  originalPrice: 48_000_000,
  discountPercent: 10,
  inStock: true,
  stockCount: 4,
  expressDelivery: true,
  warranty: '۱۸ ماهه داریا همراه پایتخت',
  rating: 4.9,
  reviewCount: 42,
  image: '/assets/audio-wearables.webp',
  colorLabel: 'تیتانیوم طبیعی',
  badgeText: '۷۲ ساعت شارژدهی',
  recommendPercent: 95,
  isFeaturedDeal: false,
  isPopular: true,
  salesRank: 5,
  releaseOrder: 5,
  specs: {
    display: '۴۹ میلی‌متر Retina OLED · ۳۰۰۰ نیت',
    displayDetails: 'پوشش یاقوت کبود · همیشه روشن',
    chipset: 'تراشه S9 SiP دوهسته‌ای',
    chipsetDetails: 'موتور عصبی ۴ هسته‌ای',
    camera: 'سنسورهای سلامت، ECG و عمق‌سنج',
    cameraDetails: 'پایش ضربان قلب و اکسیژن خون',
    battery: 'تا ۳۶ ساعت (۷۲ ساعت حالت Low Power)',
    batteryDetails: 'شارژ سریع مغناطیسی USB-C',
    storageDefault: '۶۴ گیگابایت',
    ram: 'watchOS 11',
    os: 'GPS دوفرکانسه · مقاومت ۱۰۰ متر',
  },
  storageOptions: [{ label: '۴۹ میلی‌متر GPS+Cellular', subtitle: 'بند آلپاین تیتانیوم', priceDelta: 0 }],
  colors: [{ id: 'titanium', name: 'تیتانیوم طبیعی', hex: '#CBD5E1' }],
};

const TEST_PRODUCTS: Product[] = [...DIGIKALA_EXTRA_PRODUCTS, MOCK_WATCH_PRODUCT];

test('DEFAULT_HOME_SLIDES uses the 4 requested real database products', () => {
  assert.equal(DEFAULT_HOME_SLIDES.length, 4);
  const linkedIds = DEFAULT_HOME_SLIDES.map((s) => s.productId);
  assert.deepEqual(linkedIds, [
    'iphone-18-pro-max-zaa-256',
    'galaxy-s26-ultra-256-vietnam',
    'apple-airpods-pro-3',
    'apple-watch-ultra-2',
  ]);
});

test('resolveHomeSlidesForStorefront hydrates live prices, images, and respects active/sortOrder', () => {
  const resolved = resolveHomeSlidesForStorefront(undefined, TEST_PRODUCTS);
  assert.equal(resolved.length, 4);

  // Slide 1: iPhone 18 Pro Max ZAA
  assert.equal(resolved[0].linkedProduct?.id, 'iphone-18-pro-max-zaa-256');
  assert.equal(resolved[0].ctaHref, '/product/iphone-18-pro-max-zaa-256');
  assert.match(resolved[0].captionSub, /۴۱۴[,٬]۹۹۹[,٬]۰۰۰/);
  assert.match(resolved[0].resolvedImage, /dkstatics-public\.digikala\.com/);

  // Slide 4: Apple Watch Ultra 2 has empty image string in config -> inherits linked product image
  assert.equal(resolved[3].linkedProduct?.id, 'apple-watch-ultra-2');
  assert.equal(resolved[3].resolvedImage, '/assets/audio-wearables.webp');
  assert.match(resolved[3].captionSub, /۴۳[,٬]۲۰۰[,٬]۰۰۰/);
});

test('resolveHomeSlidesForStorefront filters inactive slides, sorts by sortOrder, and sanitizes unsafe URLs', () => {
  const customSlides: HomeSlideItem[] = [
    {
      id: 'b-second',
      productId: 'apple-airpods-pro-3',
      badge: 'صوتی',
      title: 'اسلاید دوم',
      subtitle: 'توضیح دوم',
      ctaLabel: 'خرید',
      ctaHref: 'javascript:alert(1)',
      secondaryLabel: 'همه',
      secondaryHref: 'javascript:alert(2)',
      image: 'javascript:alert(3)',
      captionTitle: '',
      captionSub: 'متن سفارشی قیمت',
      sortOrder: 5,
      isActive: true,
    },
    {
      id: 'a-first',
      productId: 'galaxy-s26-ultra-256-vietnam',
      badge: 'اول',
      title: 'اسلاید اول',
      subtitle: 'توضیح اول',
      ctaLabel: 'خرید اول',
      ctaHref: '',
      secondaryLabel: 'کاتالوگ',
      secondaryHref: '/catalog?brand=Samsung',
      image: '',
      captionTitle: '',
      captionSub: '',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'c-hidden',
      productId: 'apple-watch-ultra-2',
      badge: 'مخفی',
      title: 'اسلاید غیرفعال',
      subtitle: 'نباید نمایش داده شود',
      ctaLabel: 'خرید',
      ctaHref: '/product/apple-watch-ultra-2',
      secondaryLabel: 'همه',
      secondaryHref: '/catalog',
      image: '',
      captionTitle: 'مخفی',
      captionSub: '',
      sortOrder: 0,
      isActive: false,
    },
  ];

  const resolved = resolveHomeSlidesForStorefront(customSlides, TEST_PRODUCTS);
  assert.equal(resolved.length, 2);
  assert.equal(resolved[0].id, 'a-first');
  assert.equal(resolved[0].ctaHref, '/product/galaxy-s26-ultra-256-vietnam');
  assert.match(resolved[0].resolvedImage, /dkstatics-public\.digikala\.com/);
  assert.match(resolved[0].captionSub, /۴۱۰[,٬]۵۹۹[,٬]۰۰۰/);

  assert.equal(resolved[1].id, 'b-second');
  assert.equal(resolved[1].ctaHref, '/product/apple-airpods-pro-3');
  assert.equal(resolved[1].secondaryHref, '/catalog');
  assert.match(resolved[1].resolvedImage, /dkstatics-public\.digikala\.com/);
  assert.equal(resolved[1].captionSub, 'متن سفارشی قیمت');
});

test('resolveHomeSlidesForStorefront returns empty array when all slides are disabled', () => {
  const disabledOnly: HomeSlideItem[] = [
    { ...DEFAULT_HOME_SLIDES[0], isActive: false },
  ];
  assert.deepEqual(resolveHomeSlidesForStorefront(disabledOnly, TEST_PRODUCTS), []);
  assert.deepEqual(resolveHomeSlidesForStorefront([], TEST_PRODUCTS), []);
});

test('buildSlideDraftFromProduct generates valid slide draft from catalog product', () => {
  const airpods = TEST_PRODUCTS.find((p) => p.id === 'apple-airpods-pro-3');
  assert.ok(airpods);
  const draft = buildSlideDraftFromProduct(airpods, 3);
  assert.equal(draft.productId, 'apple-airpods-pro-3');
  assert.equal(draft.ctaHref, '/product/apple-airpods-pro-3');
  assert.equal(draft.sortOrder, 3);
  assert.equal(draft.isActive, true);
  assert.equal(draft.discountBadge, '۲٪ تخفیف');
  assert.match(draft.image || '', /^https:\/\/dkstatics-public\.digikala\.com/);

  const watchDraft = buildSlideDraftFromProduct(MOCK_WATCH_PRODUCT, 4);
  assert.equal(watchDraft.image, '');
});
