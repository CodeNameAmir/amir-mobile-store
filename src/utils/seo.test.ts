import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildFaqPageJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildRouteSeoMetadata,
  resolveAbsoluteAssetUrl,
  resolveCanonicalUrl,
  SITE_ORIGIN,
} from './seo';
import type { BlogPostItem, BrandItem, CategoryItem, Product, ProductReview, SeoSettings } from '../types/store';

const SAMPLE_PRODUCT: Product = {
  id: 'iphone-16-pro-max',
  slug: 'iphone-16-pro-max',
  nameFa: 'گوشی موبایل اپل مدل iPhone 16 Pro Max',
  nameEn: 'Apple iPhone 16 Pro Max',
  descriptionFa: 'پرچمدار اپل با بدنه تیتانیومی و تراشه A18 Pro',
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
  reviewCount: 12,
  recommendPercent: 96,
  image: '/assets/iphone.jpg',
  images: ['/assets/iphone.jpg', '/assets/iphone-2.jpg'],
  colorLabel: 'تیتانیوم',
  colors: [{ id: 'desert', name: 'کویری', hex: '#C5B4A0' }],
  storageOptions: [{ label: '۲۵۶ گیگابایت', subtitle: 'ZA/A', priceDelta: 0 }],
  specs: {
    display: '6.9 OLED',
    displayDetails: '120Hz',
    chipset: 'A18 Pro',
    chipsetDetails: '3nm',
    camera: '48MP',
    cameraDetails: '5x Telephoto',
    battery: '4685mAh',
    batteryDetails: 'Fast charge',
    storageDefault: '۲۵۶ گیگابایت',
    ram: '۸ گیگابایت',
    os: 'iOS 18',
  },
  salesRank: 1,
  releaseOrder: 1,
};

const SAMPLE_CATEGORIES: CategoryItem[] = [
  {
    id: 'phones',
    slug: 'phones',
    label: 'گوشی موبایل',
    subtitle: 'پرچمداران اپل، سامسونگ و شیائومی',
    descriptionFa: 'راهنمای کامل خرید گوشی موبایل اصل با رجیستری قانونی همتا.',
    image: '/assets/cat-phones.jpg',
    parentId: null,
    seoTitle: 'خرید گوشی موبایل اصل با گارانتی ۱۸ ماهه | موبایل امیر',
    seoDescription: 'مقایسه قیمت و خرید جدیدترین گوشی‌های آیفون، سامسونگ و شیائومی با رجیستری همتا.',
    isActive: true,
    sortOrder: 1,
  },
];

const SAMPLE_BRANDS: BrandItem[] = [
  {
    id: 'apple',
    name: 'Apple',
    labelFa: 'اپل',
    slug: 'apple',
    logoUrl: '/assets/brand-apple.png',
    seoTitle: 'خرید محصولات اپل (Apple) اورجینال | موبایل امیر',
    seoDescription: 'فروش تخصصی آیفون، اپل واچ و ایرپاد با گارانتی معتبر ۱۸ ماهه.',
    isActive: true,
  },
];

test('resolveCanonicalUrl normalizes trailing slashes and queries', () => {
  assert.equal(resolveCanonicalUrl('/'), `${SITE_ORIGIN}/`);
  assert.equal(resolveCanonicalUrl('/catalog/?cat=phones'), `${SITE_ORIGIN}/catalog`);
  assert.equal(resolveCanonicalUrl('blog/my-post/'), `${SITE_ORIGIN}/blog/my-post`);
});

test('resolveAbsoluteAssetUrl handles relative, absolute, and asset: tokens', () => {
  assert.equal(resolveAbsoluteAssetUrl('/images/p1.jpg'), `${SITE_ORIGIN}/images/p1.jpg`);
  assert.equal(resolveAbsoluteAssetUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(resolveAbsoluteAssetUrl('asset:iphoneCamera'), `${SITE_ORIGIN}/assets/aistudio/logo_9d83163d.png`);
});

test('buildRouteSeoMetadata covers blog, category, brand, product, and noindex routes', () => {
  const blogMeta = buildRouteSeoMetadata({ route: { page: 'blog' } });
  assert.match(blogMeta.title, /مجله تخصصی/);
  assert.equal(blogMeta.canonicalUrl, `${SITE_ORIGIN}/blog`);
  assert.equal(blogMeta.robots, 'index, follow');
  assert.equal(blogMeta.twitterCard, 'summary_large_image');

  const categoryMeta = buildRouteSeoMetadata({
    route: { page: 'category', slug: 'phones' },
    categories: SAMPLE_CATEGORIES,
  });
  assert.equal(categoryMeta.canonicalUrl, `${SITE_ORIGIN}/category/phones`);
  assert.equal(categoryMeta.title, 'خرید گوشی موبایل اصل با گارانتی ۱۸ ماهه | موبایل امیر');
  assert.equal(categoryMeta.robots, 'index, follow');

  const brandsMeta = buildRouteSeoMetadata({ route: { page: 'brands' } });
  assert.equal(brandsMeta.canonicalUrl, `${SITE_ORIGIN}/brands`);
  assert.match(brandsMeta.title, /برندهای رسمی/);

  const brandMeta = buildRouteSeoMetadata({
    route: { page: 'brand', slug: 'apple' },
    brands: SAMPLE_BRANDS,
  });
  assert.equal(brandMeta.canonicalUrl, `${SITE_ORIGIN}/brand/apple`);
  assert.equal(brandMeta.title, 'خرید محصولات اپل (Apple) اورجینال | موبایل امیر');
  assert.equal(brandMeta.ogImage, `${SITE_ORIGIN}/assets/brand-apple.png`);

  const prodMeta = buildRouteSeoMetadata({
    route: { page: 'product', slug: 'iphone-16-pro-max' },
    products: [SAMPLE_PRODUCT],
  });
  assert.match(prodMeta.title, /iPhone 16 Pro Max/);
  assert.equal(prodMeta.ogType, 'product');
  assert.equal(prodMeta.ogImage, `${SITE_ORIGIN}/assets/iphone.jpg`);

  const noindexProductMeta = buildRouteSeoMetadata({
    route: { page: 'product', slug: 'iphone-16-pro-max' },
    products: [{ ...SAMPLE_PRODUCT, noindex: true }],
  });
  assert.equal(noindexProductMeta.robots, 'noindex, nofollow');

  const searchCatalogMeta = buildRouteSeoMetadata({
    route: { page: 'catalog' },
    searchQuery: 'آیفون ۱۶',
  });
  assert.equal(searchCatalogMeta.robots, 'noindex, follow');

  const accountMeta = buildRouteSeoMetadata({ route: { page: 'account' } });
  assert.equal(accountMeta.robots, 'noindex, nofollow');
});

test('buildProductJsonLd produces valid Schema.org Product with IRR price, AggregateRating, and Review[]', () => {
  const reviews: ProductReview[] = [
    {
      id: 'rev-1',
      author: 'سارا محمدی',
      dateLabel: '۱۴۰۴/۰۸/۱۲',
      rating: 5,
      comment: 'رجیستری سریع و بسته‌بندی پلمپ و اصلی بود.',
      verified: true,
      isApproved: true,
    },
    {
      id: 'rev-hidden',
      author: 'مخفی',
      dateLabel: '۱۴۰۴/۰۸/۱۳',
      rating: 1,
      comment: 'تایید نشده',
      verified: false,
      isApproved: false,
    },
  ];
  const withRating = buildProductJsonLd(SAMPLE_PRODUCT, { reviews });
  assert.equal(withRating['@type'], 'Product');
  assert.equal((withRating.brand as Record<string, unknown>).name, 'Apple');
  const offer = withRating.offers as Record<string, unknown>;
  assert.equal(offer.priceCurrency, 'IRR');
  assert.equal(offer.price, 942_000_000);
  assert.equal(offer.availability, 'https://schema.org/InStock');
  assert.equal((withRating.aggregateRating as Record<string, unknown>).reviewCount, 12);

  const schemaReviews = withRating.review as Array<Record<string, unknown>>;
  assert.equal(schemaReviews.length, 1);
  assert.equal(schemaReviews[0]['@type'], 'Review');
  assert.equal((schemaReviews[0].author as Record<string, unknown>).name, 'سارا محمدی');

  const noRating = buildProductJsonLd({
    ...SAMPLE_PRODUCT,
    inStock: false,
    stockCount: 0,
    reviewCount: 0,
    rating: 0,
  });
  assert.equal((noRating.offers as Record<string, unknown>).availability, 'https://schema.org/OutOfStock');
  assert.equal(noRating.aggregateRating, undefined);
});

test('buildOrganizationJsonLd, buildCollectionPageJsonLd, and buildFaqPageJsonLd emit valid schemas', () => {
  const customSettings: SeoSettings = {
    siteTitle: 'فروشگاه موبایل امیر',
    siteDescription: 'توضیحات آزمایشی فروشگاه',
    defaultOgImage: '/assets/logo.png',
    googleSearchConsoleVerification: 'gsc-token-123',
    googleAnalyticsId: 'G-TEST1234',
    robotsDisallowPaths: ['/account'],
    organization: {
      name: 'موبایل امیر',
      alternateName: 'Amir Mobile',
      url: SITE_ORIGIN,
      phone: '021-88889999',
      email: 'info@codenameamir.ir',
      addressFa: 'تهران، خیابان ولیعصر',
      logoUrl: '/assets/logo.png',
    },
    redirects: [],
  };

  const orgSchema = buildOrganizationJsonLd(SITE_ORIGIN, customSettings);
  assert.equal(orgSchema['@type'], 'Store');
  assert.equal(orgSchema.name, 'موبایل امیر');
  assert.equal(orgSchema.email, 'info@codenameamir.ir');
  assert.equal((orgSchema.address as Record<string, unknown>).addressCountry, 'IR');

  const collectionSchema = buildCollectionPageJsonLd({
    name: 'گوشی موبایل',
    description: 'انواع گوشی موبایل',
    url: '/category/phones',
    items: [{ name: SAMPLE_PRODUCT.nameFa, url: `/product/${SAMPLE_PRODUCT.slug}` }],
  });
  assert.equal(collectionSchema['@type'], 'CollectionPage');
  assert.equal(collectionSchema.url, `${SITE_ORIGIN}/category/phones`);
  assert.equal((collectionSchema.mainEntity as Record<string, unknown>)['@type'], 'ItemList');

  const faqSchema = buildFaqPageJsonLd([
    { question: 'آیا گوشی‌ها رجیستر هستند؟', answer: 'بله، همگی با کد رجیستری همتا عرضه می‌شوند.' },
  ]);
  assert.equal(faqSchema['@type'], 'FAQPage');
  assert.equal((faqSchema.mainEntity as Array<Record<string, unknown>>).length, 1);
});

test('buildBreadcrumbJsonLd and buildBlogPostingJsonLd structure items properly', () => {
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'خانه', url: '/' },
    { name: 'گوشی موبایل', url: '/category/phones' },
  ]);
  const list = breadcrumb.itemListElement as Array<Record<string, unknown>>;
  assert.equal(list.length, 2);
  assert.equal(list[0].position, 1);
  assert.equal(list[1].item, `${SITE_ORIGIN}/category/phones`);

  const post: BlogPostItem = {
    id: 'b1',
    slug: 'test-post',
    title: 'عنوان آزمایشی',
    excerpt: 'خلاصه مقاله',
    content: 'متن کامل مقاله',
    coverImage: 'asset:heroIphone',
    category: 'راهنمای خرید',
    tags: ['تست'],
    authorName: 'امیر',
    readingTimeMinutes: 4,
    isPublished: true,
    publishedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const articleSchema = buildBlogPostingJsonLd(post);
  assert.equal(articleSchema['@type'], 'BlogPosting');
  assert.equal(articleSchema.headline, 'عنوان آزمایشی');
});
