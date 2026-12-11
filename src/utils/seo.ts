import type {
  BlogPostItem,
  BrandItem,
  CategoryItem,
  Product,
  ProductReview,
  SeoSettings,
} from '../types/store';

export const SITE_ORIGIN = 'https://amir-mobile-store.codenameamir.ir';
export const DEFAULT_SEO_TITLE =
  'فروشگاه موبایل امیر | خرید گوشی موبایل، تبلت و لوازم جانبی اصل';
export const DEFAULT_SEO_DESCRIPTION =
  'فروشگاه اینترنتی تخصصی موبایل و لوازم جانبی اورجینال با تضمین اصالت، رجیستری قانونی همتا و گارانتی ۱۸ ماهه شرکتی معتبر (مدیا پردازش، داریا همراه و هماهنگ).';
export const DEFAULT_LOGO_IMAGE_PATH = '/assets/aistudio/logo_9d83163d.png';
export const DEFAULT_OG_IMAGE_PATH = '/assets/og-logo.png';
export const DEFAULT_SITE_NAME = 'فروشگاه موبایل امیر';

export type SeoRouteShape =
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
  | { page: 'account' }
  | { page: 'public-profile'; username: string }
  | { page: 'status' }
  | { page: 'not-found'; path: string };

export interface RouteSeoMeta {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow' | 'noindex, follow';
  canonicalPath: string;
  canonicalUrl: string;
  ogSiteName: string;
  ogTitle: string;
  ogDescription: string;
  ogType: 'website' | 'product' | 'article';
  ogUrl: string;
  ogImage: string;
  twitterCard: 'summary_large_image' | 'summary';
}

export function getRuntimeSiteOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return SITE_ORIGIN;
}

export function resolveCanonicalUrl(pathname: string, origin = SITE_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const rawPath = (pathname || '/').split('#')[0].split('?')[0].trim() || '/';
  const withSlash = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const normalized = withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : '/';
  return `${cleanOrigin}${normalized}`;
}

export function resolveAbsoluteAssetUrl(pathOrUrl: string | undefined, origin = SITE_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const trimmed = String(pathOrUrl || '').trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('asset:')) {
    return `${cleanOrigin}${DEFAULT_OG_IMAGE_PATH}`;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname === 'dkstatics-public.digikala.com') {
        return `${cleanOrigin}/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
      }
    } catch {
      // Fallback to raw trimmed URL
    }
    return trimmed;
  }
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${cleanOrigin}${normalized}`;
}

export function getBrandSlug(brand: Pick<BrandItem, 'id' | 'name' | 'slug'>): string {
  const raw = (brand.slug || brand.id || brand.name || '').trim().toLowerCase();
  return raw.replace(/[^a-z0-9\u0600-\u06FF\s-]/g, '').replace(/\s+/g, '-');
}

export function findBrandBySlugOrName(brands: BrandItem[], slugOrName: string): BrandItem | undefined {
  const clean = decodeURIComponent(String(slugOrName || '')).trim().toLowerCase();
  if (!clean) return undefined;
  return brands.find(
    (b) =>
      getBrandSlug(b) === clean ||
      b.id.toLowerCase() === clean ||
      b.name.toLowerCase() === clean
  );
}

export function buildRouteSeoMetadata(params: {
  route: SeoRouteShape;
  categories?: CategoryItem[];
  brands?: BrandItem[];
  products?: Product[];
  activeCategory?: string;
  activeBrand?: string;
  searchQuery?: string;
  seoSettings?: SeoSettings;
  origin?: string;
}): RouteSeoMeta {
  const {
    route,
    categories = [],
    brands = [],
    products = [],
    activeCategory = 'all',
    activeBrand = '',
    searchQuery = '',
    seoSettings,
    origin = SITE_ORIGIN,
  } = params;

  const siteTitle = seoSettings?.siteTitle?.trim() || DEFAULT_SEO_TITLE;
  const siteDescription = seoSettings?.siteDescription?.trim() || DEFAULT_SEO_DESCRIPTION;
  const defaultOgImage = seoSettings?.defaultOgImage?.trim() || DEFAULT_OG_IMAGE_PATH;
  const siteName = seoSettings?.organization?.alternateName || DEFAULT_SITE_NAME;

  let title = siteTitle;
  let description = siteDescription;
  let canonicalPath = '/';
  let ogType: 'website' | 'product' | 'article' = 'website';
  let ogImageSource = defaultOgImage;
  let robots: RouteSeoMeta['robots'] = 'index, follow';

  switch (route.page) {
    case 'home': {
      title = siteTitle;
      description = siteDescription;
      canonicalPath = '/';
      break;
    }
    case 'category': {
      const catSlug = route.slug;
      canonicalPath = `/category/${encodeURIComponent(catSlug)}`;
      const activeCat = categories.find((c) => c.slug === catSlug || c.id === catSlug);
      if (activeCat) {
        title = activeCat.seoTitle?.trim() || `خرید ${activeCat.label} اصل با گارانتی | ${siteName}`;
        description =
          activeCat.seoDescription?.trim() ||
          activeCat.descriptionFa?.trim() ||
          activeCat.subtitle ||
          siteDescription;
        if (activeCat.image?.trim()) ogImageSource = activeCat.image;
        if (activeCat.noindex) robots = 'noindex, follow';
      } else {
        title = `دسته‌بندی محصولات | ${siteName}`;
      }
      if (searchQuery.trim()) {
        robots = 'noindex, follow';
      }
      break;
    }
    case 'brands': {
      canonicalPath = '/brands';
      title = `برندهای رسمی گوشی موبایل و لوازم جانبی | ${siteName}`;
      description =
        'مشاهده فهرست کامل برندهای معتبر اپل، سامسونگ، شیائومی، هواوی، آنر، انکر و موتورولا با ضمانت اصالت کالا و گارانتی ۱۸ ماهه.';
      break;
    }
    case 'brand': {
      const matchedBrand = findBrandBySlugOrName(brands, route.slug);
      const bSlug = matchedBrand ? getBrandSlug(matchedBrand) : route.slug;
      canonicalPath = `/brand/${encodeURIComponent(bSlug)}`;
      if (matchedBrand) {
        const brandLabel = matchedBrand.labelFa || matchedBrand.name;
        title =
          matchedBrand.seoTitle?.trim() ||
          `خرید محصولات ${brandLabel} (${matchedBrand.name}) اصل با گارانتی | ${siteName}`;
        description =
          matchedBrand.seoDescription?.trim() ||
          matchedBrand.descriptionFa?.trim() ||
          `قیمت روز و خرید آنلاین گوشی موبایل، تبلت و لوازم جانبی اورجینال برند ${brandLabel} (${matchedBrand.name}) با رجیستری همتا و گارانتی ۱۸ ماهه در ${siteName}.`;
        if (matchedBrand.logoUrl?.trim()) ogImageSource = matchedBrand.logoUrl;
        if (matchedBrand.noindex) robots = 'noindex, follow';
      } else {
        title = `محصولات برند ${route.slug} | ${siteName}`;
      }
      break;
    }
    case 'catalog': {
      canonicalPath = '/catalog';
      if (searchQuery.trim()) {
        title = `نتایج جستجو: ${searchQuery.trim()} | ${siteName}`;
        description = `جستجو و مقایسه قیمت ${searchQuery.trim()} با گارانتی معتبر و رجیستری قانونی همتا در ${siteName}.`;
        robots = 'noindex, follow';
      } else if (activeCategory === 'offers') {
        title = `پیشنهادات طلایی و تخفیف‌های ویژه | ${siteName}`;
        description =
          'فهرست گوشی‌های پرچمدار و لوازم جانبی تخفیف‌دار با گارانتی معتبر ۱۸ ماهه و ارسال با تیپاکس، پست پیشتاز و پیک تهران.';
      } else if (activeCategory && activeCategory !== 'all') {
        const activeCat = categories.find(
          (c) => c.slug === activeCategory || c.id === activeCategory
        );
        canonicalPath = `/category/${encodeURIComponent(activeCat?.slug || activeCategory)}`;
        if (activeCat) {
          title = activeCat.seoTitle?.trim() || `${activeCat.label} | ${siteName}`;
          description =
            activeCat.seoDescription?.trim() || activeCat.subtitle || siteDescription;
          if (activeCat.noindex) robots = 'noindex, follow';
        } else {
          title = `کاتالوگ محصولات | ${siteName}`;
        }
      } else if (activeBrand.trim()) {
        const matchedBrand = findBrandBySlugOrName(brands, activeBrand);
        const bSlug = matchedBrand ? getBrandSlug(matchedBrand) : activeBrand.toLowerCase();
        canonicalPath = `/brand/${encodeURIComponent(bSlug)}`;
        const brandLabel = matchedBrand?.labelFa || matchedBrand?.name || activeBrand;
        title =
          matchedBrand?.seoTitle?.trim() || `خرید محصولات ${brandLabel} | ${siteName}`;
        description =
          matchedBrand?.seoDescription?.trim() ||
          `مشاهده و خرید محصولات اورجینال برند ${brandLabel} با گارانتی معتبر ۱۸ ماهه.`;
      } else {
        title = `کاتالوگ محصولات موبایل و لوازم جانبی | ${siteName}`;
        description =
          'مشاهده و فیلتر جدیدترین گوشی‌های آیفون، سامسونگ، شیائومی، ساعت هوشمند و شارژرهای فست GaN با قیمت لحظه‌ای.';
      }
      break;
    }
    case 'product': {
      canonicalPath = `/product/${encodeURIComponent(route.slug)}`;
      ogType = 'product';
      const prod = products.find((p) => p.slug === route.slug || p.id === route.slug);
      if (prod) {
        if (prod.seoTitle?.trim()) {
          title = prod.seoTitle.trim();
        } else {
          const fullTitle = `${prod.nameFa} | ${siteName}`;
          if (fullTitle.length <= 70) {
            title = fullTitle;
          } else {
            const compactSuffix = 'موبایل امیر';
            const rawCompact = `${prod.nameFa} | ${compactSuffix}`;
            title =
              rawCompact.length <= 72
                ? rawCompact
                : `${prod.nameFa.slice(0, 56).trim()}… | ${compactSuffix}`;
          }
        }
        description =
          prod.seoDescription?.trim() ||
          prod.descriptionFa?.trim() ||
          `خرید و بررسی مشخصات ${prod.nameFa} (${prod.brand}) با رجیستری همتا، گارانتی ${prod.warranty} و ارسال سریع.`;
        ogImageSource = prod.image || defaultOgImage;
        if (prod.noindex || prod.isPublished === false) {
          robots = 'noindex, nofollow';
        }
      } else {
        title = `مشخصات و خرید محصول | ${siteName}`;
        description = siteDescription;
      }
      break;
    }
    case 'blog': {
      canonicalPath = '/blog';
      title = `مجله تخصصی موبایل امیر | نقد، بررسی و راهنمای خرید`;
      description =
        'جدیدترین مقالات تخصصی فناوری، مقایسه پرچمداران اپل و سامسونگ، راهنمای خرید لوازم جانبی اصل و نکات رجیستری همتا.';
      break;
    }
    case 'blog-detail': {
      canonicalPath = `/blog/${encodeURIComponent(route.slug)}`;
      ogType = 'article';
      title = 'مقاله تخصصی | مجله موبایل امیر';
      description =
        'نقد و بررسی تخصصی، مقایسه پرچمداران و راهنمای خرید دقیق در مجله فروشگاه موبایل امیر.';
      break;
    }
    case 'compare': {
      canonicalPath = '/compare';
      title = `مقایسه تخصصی مشخصات گوشی‌ها | ${siteName}`;
      description =
        'مقایسه فنی صفحه‌نمایش، تراشه، دوربین، باتری و قیمت روز گوشی‌های پرچمدار در کنار هم.';
      break;
    }
    case 'installments': {
      canonicalPath = '/installments';
      title = `محاسبه‌گر خرید اقساطی موبایل | ${siteName}`;
      description =
        'محاسبه شفاف پیش‌پرداخت و اقساط ماهانه خرید گوشی موبایل، تبلت و گجت با شرایط ویژه فروشگاه موبایل امیر.';
      break;
    }
    case 'faq': {
      canonicalPath = '/faq';
      title = `پرسش‌های متداول (FAQ) | ${siteName}`;
      description =
        'پاسخ سوالات متداول درباره اصالت کالا، رجیستری همتا، گارانتی معتبر شرکتی ۱۸ ماهه و زمان ارسال تیپاکس و پست پیشتاز.';
      break;
    }
    case 'about': {
      canonicalPath = '/about';
      title = `درباره فروشگاه موبایل امیر | تضمین اصالت و خدمات پس از فروش`;
      description =
        'آشنایی با فروشگاه تخصصی موبایل امیر، استانداردهای کنترل اصالت، رجیستری قانونی همتا و گارانتی‌های معتبر ایران.';
      break;
    }
    case 'contact': {
      canonicalPath = '/contact';
      title = `تماس و ثبت تیکت پشتیبانی | ${siteName}`;
      description =
        'ارتباط مستقیم با تیم مشاوره خرید، پیگیری سفارش و پشتیبانی فنی فروشگاه موبایل امیر.';
      break;
    }
    case 'terms': {
      canonicalPath = '/terms';
      title = `شرایط گارانتی، رویه بازگشت و حریم خصوصی | ${siteName}`;
      description =
        'قوانین خرید، شرایط گارانتی ۱۸ ماهه شرکتی (مدیا پردازش، داریا همراه، هماهنگ و صدرتل)، مهلت تست ۷ روزه و حریم خصوصی.';
      break;
    }
    case 'privacy': {
      canonicalPath = '/privacy';
      title = `سیاست حفظ حریم خصوصی و حفاظت از داده‌ها | ${siteName}`;
      description =
        'سیاست حفظ حریم خصوصی فروشگاه موبایل امیر؛ نحوه جمع‌آوری، نگهداری امن، حقوق کاربران و عدم واگذاری اطلاعات مشتریان.';
      break;
    }
    case 'tracking': {
      canonicalPath = route.code
        ? `/tracking/${encodeURIComponent(route.code)}`
        : '/tracking';
      title = `پیگیری وضعیت سفارش | ${siteName}`;
      description =
        'رهگیری لحظه‌ای وضعیت بسته‌بندی، کد مرسوله و زمان تحویل سفارش با شماره سفارش فروشگاه موبایل امیر.';
      robots = 'noindex, nofollow';
      break;
    }
    case 'account': {
      canonicalPath = '/account';
      title = `حساب کاربری | ${siteName}`;
      description = 'مدیریت سفارش‌ها، آدرس‌ها، علاقه‌مندی‌ها و تیکت‌های پشتیبانی در موبایل امیر.';
      robots = 'noindex, nofollow';
      break;
    }
    case 'cart':
    case 'checkout': {
      canonicalPath = route.page === 'checkout' ? '/checkout' : '/cart';
      title = `سبد خرید و تکمیل سفارش | ${siteName}`;
      description = 'بررسی اقلام سبد خرید، اعمال کد تخفیف و ثبت سفارش آنلاین در موبایل امیر.';
      robots = 'noindex, nofollow';
      break;
    }
    case 'order-confirmed': {
      canonicalPath = `/order-confirmed/${encodeURIComponent(route.code)}`;
      title = `تایید سفارش ${route.code} | ${siteName}`;
      robots = 'noindex, nofollow';
      break;
    }
    case 'public-profile': {
      canonicalPath = `/u/${encodeURIComponent(route.username)}`;
      title = `پروفایل @${route.username} | ${siteName}`;
      description = `مشاهده پروفایل عمومی @${route.username} در فروشگاه موبایل امیر.`;
      robots = 'noindex, follow';
      break;
    }
    case 'status': {
      canonicalPath = '/status';
      title = `وضعیت فنی سرویس‌ها | ${siteName}`;
      robots = 'noindex, nofollow';
      break;
    }
    case 'not-found': {
      canonicalPath = route.path || '/';
      title = `صفحه یافت نشد (۴۰۴) | ${siteName}`;
      robots = 'noindex, nofollow';
      break;
    }
  }

  const canonicalUrl = resolveCanonicalUrl(canonicalPath, origin);
  const ogImage = resolveAbsoluteAssetUrl(ogImageSource, origin);

  return {
    title,
    description,
    robots,
    canonicalPath,
    canonicalUrl,
    ogSiteName: siteName,
    ogTitle: title,
    ogDescription: description,
    ogType,
    ogUrl: canonicalUrl,
    ogImage,
    twitterCard: 'summary_large_image',
  };
}

export function buildOrganizationJsonLd(
  origin = SITE_ORIGIN,
  seoSettings?: SeoSettings
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const org = seoSettings?.organization;
  const logoUrl = resolveAbsoluteAssetUrl(org?.logoUrl || DEFAULT_LOGO_IMAGE_PATH, cleanOrigin);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: org?.name || 'فروشگاه موبایل امیر | Amir Mobile Store',
    alternateName: org?.alternateName || DEFAULT_SITE_NAME,
    url: org?.url || `${cleanOrigin}/`,
    logo: logoUrl,
    image: logoUrl,
    description: seoSettings?.siteDescription || DEFAULT_SEO_DESCRIPTION,
    telephone: org?.phone || '۰۲۱-۸۸۸۸۹۹۹۹',
    priceRange: 'IRR',
    currenciesAccepted: 'IRR',
  };

  if (org?.email) {
    schema.email = org.email;
  }
  if (org?.addressFa) {
    schema.address = {
      '@type': 'PostalAddress',
      streetAddress: org.addressFa,
      addressLocality: 'تهران',
      addressCountry: 'IR',
    };
  }
  if (org?.phone || org?.email) {
    schema.contactPoint = {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      telephone: org?.phone || '۰۲۱-۸۸۸۸۹۹۹۹',
      ...(org?.email ? { email: org.email } : {}),
      availableLanguage: ['Persian', 'English'],
    };
  }
  if (Array.isArray(org?.sameAs) && org.sameAs.length > 0) {
    schema.sameAs = org.sameAs;
  }

  return schema;
}

export function buildProductJsonLd(
  product: Product,
  opts?: {
    siteOrigin?: string;
    reviewCount?: number;
    ratingValue?: number;
    reviews?: ProductReview[];
    priceToman?: number;
    inStock?: boolean;
  }
): Record<string, unknown> {
  const origin = (opts?.siteOrigin || SITE_ORIGIN).replace(/\/+$/, '');
  const productUrl = resolveCanonicalUrl(`/product/${encodeURIComponent(product.slug)}`, origin);
  const images = (
    product.images && product.images.length > 0 ? product.images : [product.image]
  ).map((img) => resolveAbsoluteAssetUrl(img, origin));

  const approvedReviews = (opts?.reviews || []).filter((r) => r.isApproved !== false);
  const reviewCount = Number(opts?.reviewCount ?? product.reviewCount ?? approvedReviews.length ?? 0);
  const ratingValue = Number(opts?.ratingValue ?? product.rating ?? 0);

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.nameFa,
    alternateName: product.nameEn,
    description:
      product.seoDescription?.trim() ||
      product.descriptionFa?.trim() ||
      `خرید ${product.nameFa} (${product.brand}) با گارانتی ${product.warranty} و رجیستری همتا`,
    image: images,
    sku: product.variants?.[0]?.sku || product.id,
    mpn: product.modelName || product.id,
    brand: {
      '@type': 'Brand',
      name: product.brand,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'IRR',
      price: Math.max(0, Math.round((opts?.priceToman ?? product.price ?? 0) * 10)),
      availability:
        (opts?.inStock ?? (product.inStock && product.stockCount > 0))
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: DEFAULT_SITE_NAME,
      },
    },
  };

  if (reviewCount > 0 && ratingValue > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(ratingValue.toFixed(1)),
      reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (approvedReviews.length > 0) {
    schema.review = approvedReviews.slice(0, 10).map((rev) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: rev.author,
      },
      reviewRating: {
        '@type': 'Rating',
        ratingValue: Math.max(1, Math.min(5, Number(rev.rating || 5))),
        bestRating: 5,
        worstRating: 1,
      },
      reviewBody: rev.comment,
    }));
  }

  return schema;
}

export function buildCollectionPageJsonLd(params: {
  name: string;
  description: string;
  url: string;
  items?: Array<{ name: string; url: string }>;
  siteOrigin?: string;
}): Record<string, unknown> {
  const origin = (params.siteOrigin || SITE_ORIGIN).replace(/\/+$/, '');
  const fullUrl = /^https?:\/\//i.test(params.url)
    ? params.url
    : resolveCanonicalUrl(params.url, origin);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: params.name,
    description: params.description,
    url: fullUrl,
  };
  if (params.items && params.items.length > 0) {
    schema.mainEntity = {
      '@type': 'ItemList',
      numberOfItems: params.items.length,
      itemListElement: params.items.slice(0, 24).map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
        url: /^https?:\/\//i.test(item.url)
          ? item.url
          : resolveCanonicalUrl(item.url, origin),
      })),
    };
  }
  return schema;
}

export function buildFaqPageJsonLd(
  faqs: Array<{ question: string; answer: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
  siteOrigin = SITE_ORIGIN
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: /^https?:\/\//i.test(item.url)
        ? item.url
        : resolveCanonicalUrl(item.url, siteOrigin),
    })),
  };
}

export function buildBlogPostingJsonLd(
  post: BlogPostItem,
  opts?: { siteOrigin?: string; resolvedCoverImage?: string }
): Record<string, unknown> {
  const origin = (opts?.siteOrigin || SITE_ORIGIN).replace(/\/+$/, '');
  const postUrl = resolveCanonicalUrl(`/blog/${encodeURIComponent(post.slug)}`, origin);
  const coverUrl = resolveAbsoluteAssetUrl(opts?.resolvedCoverImage || post.coverImage, origin);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    image: [coverUrl],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: {
      '@type': 'Person',
      name: post.authorName || 'تحریریه موبایل امیر',
    },
    publisher: {
      '@type': 'Organization',
      name: DEFAULT_SITE_NAME,
      logo: {
        '@type': 'ImageObject',
        url: `${origin}${DEFAULT_LOGO_IMAGE_PATH}`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
  };
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(attrName: 'name' | 'property', attrValue: string): void {
  if (typeof document === 'undefined') return;
  const el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (el && el.parentNode) {
    el.parentNode.removeChild(el);
  }
}

function upsertLinkTag(rel: string, href: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyGoogleSearchConsoleVerification(token?: string): void {
  if (typeof document === 'undefined') return;
  const clean = String(token || '').trim();
  if (!clean) {
    removeMetaTag('name', 'google-site-verification');
    return;
  }
  upsertMetaTag('name', 'google-site-verification', clean);
}

export function applyDocumentSeoMeta(meta: RouteSeoMeta): void {
  if (typeof document === 'undefined') return;
  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'robots', meta.robots);
  upsertMetaTag('property', 'og:site_name', meta.ogSiteName);
  upsertMetaTag('property', 'og:title', meta.ogTitle);
  upsertMetaTag('property', 'og:description', meta.ogDescription);
  upsertMetaTag('property', 'og:type', meta.ogType);
  upsertMetaTag('property', 'og:url', meta.ogUrl);
  upsertMetaTag('property', 'og:image', meta.ogImage);
  upsertMetaTag('name', 'twitter:card', meta.twitterCard);
  upsertMetaTag('name', 'twitter:title', meta.ogTitle);
  upsertMetaTag('name', 'twitter:description', meta.ogDescription);
  upsertMetaTag('name', 'twitter:image', meta.ogImage);
  upsertLinkTag('canonical', meta.canonicalUrl);
}

export function upsertJsonLdScript(id: string, data: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
}

export function removeJsonLdScript(id: string): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(id);
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }
}

function inferFaviconMimeType(url: string): string | null {
  const lower = url.toLowerCase();
  if (lower.startsWith('data:image/')) {
    const match = lower.match(/^data:(image\/[a-z0-9.+-]+)[;,]/);
    return match ? match[1] : null;
  }
  const cleanPath = lower.split('#')[0].split('?')[0];
  if (cleanPath.endsWith('.svg')) return 'image/svg+xml';
  if (cleanPath.endsWith('.png')) return 'image/png';
  if (cleanPath.endsWith('.webp')) return 'image/webp';
  if (cleanPath.endsWith('.ico')) return 'image/x-icon';
  return null;
}

export function applyDocumentFavicon(faviconUrl?: string): void {
  if (typeof document === 'undefined') return;
  const clean = String(faviconUrl || '').trim();
  if (!clean || clean.startsWith('asset:')) return;
  if (
    !clean.startsWith('/') &&
    !clean.startsWith('data:image/') &&
    !/^https?:\/\//i.test(clean)
  ) {
    return;
  }

  const mimeType = inferFaviconMimeType(clean);
  const existingIcons = Array.from(document.head.querySelectorAll('link[rel="icon"]'));
  existingIcons.slice(1).forEach((node) => node.parentNode?.removeChild(node));

  upsertLinkTag('icon', clean);
  const primaryIcon = document.head.querySelector('link[rel="icon"]');
  if (primaryIcon) {
    primaryIcon.removeAttribute('sizes');
    if (mimeType) {
      primaryIcon.setAttribute('type', mimeType);
    } else {
      primaryIcon.removeAttribute('type');
    }
  }

  upsertLinkTag('shortcut icon', clean);
  const shortcutIcon = document.head.querySelector('link[rel="shortcut icon"]');
  if (shortcutIcon) {
    if (mimeType) {
      shortcutIcon.setAttribute('type', mimeType);
    } else {
      shortcutIcon.removeAttribute('type');
    }
  }

  upsertLinkTag('apple-touch-icon', clean);
}
