import type { HomeSlideItem, Product } from '../types/store';
import { formatToman, normalizeLegacyStoreCopy, toPersianDigits } from './storeLogic';

export interface ResolvedHomeSlide extends HomeSlideItem {
  linkedProduct?: Product;
  resolvedImage: string;
}

export const DEFAULT_HOME_SLIDES: HomeSlideItem[] = [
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

export function sanitizeClientSlideUrl(raw: string | undefined | null, fallback = '/catalog'): string {
  const value = String(raw || '').trim();
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (/^https?:\/\//i.test(value)) return value;
  return fallback;
}

export function sanitizeClientSlideImage(raw: string | undefined | null): string {
  const value = String(raw || '').trim();
  if (!value) return '';
  const lower = value.toLowerCase();
  if (
    (value.startsWith('/') && !value.startsWith('//')) ||
    /^https?:\/\//i.test(value) ||
    lower.startsWith('data:image/jpeg;base64,') ||
    lower.startsWith('data:image/png;base64,') ||
    lower.startsWith('data:image/webp;base64,')
  ) {
    return value;
  }
  return '';
}

export function resolveHomeSlidesForStorefront(
  slides: HomeSlideItem[] | null | undefined,
  products: Product[],
  fallbackImageResolver?: (product?: Product, slide?: HomeSlideItem) => string
): ResolvedHomeSlide[] {
  const source = slides === undefined || slides === null ? DEFAULT_HOME_SLIDES : slides;
  if (!Array.isArray(source) || source.length === 0) return [];

  const productIndex = new Map<string, Product>();
  for (const product of products) {
    if (product.id) productIndex.set(product.id.trim().toLowerCase(), product);
    if (product.slug) productIndex.set(product.slug.trim().toLowerCase(), product);
  }

  return source
    .filter((slide) => slide && slide.isActive !== false && String(slide.title || '').trim().length > 0)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((slide) => {
      const pid = typeof slide.productId === 'string' ? slide.productId.trim().toLowerCase() : '';
      const linkedProduct = pid ? productIndex.get(pid) : undefined;

      const explicitImage = sanitizeClientSlideImage(slide.image);
      const productImage = sanitizeClientSlideImage(linkedProduct?.image);
      const resolvedImage =
        explicitImage ||
        productImage ||
        (fallbackImageResolver ? fallbackImageResolver(linkedProduct, slide) : '');

      const defaultProductHref = linkedProduct
        ? `/product/${linkedProduct.slug}`
        : slide.productId
        ? `/product/${encodeURIComponent(slide.productId)}`
        : '/catalog';

      const rawCtaHref = String(slide.ctaHref || '').trim();
      const ctaHref =
        rawCtaHref && !(linkedProduct && rawCtaHref === `/product/${slide.productId}`)
          ? sanitizeClientSlideUrl(rawCtaHref, defaultProductHref)
          : defaultProductHref;

      const secondaryHref = sanitizeClientSlideUrl(slide.secondaryHref, '/catalog');
      const ctaLabel =
        String(slide.ctaLabel || '').trim() ||
        (linkedProduct?.modelName ? `خرید ${linkedProduct.modelName}` : 'مشاهده محصول');
      const secondaryLabel = String(slide.secondaryLabel || '').trim() || 'مشاهده کاتالوگ';

      const captionTitle =
        String(slide.captionTitle || '').trim() ||
        linkedProduct?.modelName ||
        linkedProduct?.nameFa ||
        slide.title;

      const explicitCaptionSub = String(slide.captionSub || '').trim();
      const captionSub = explicitCaptionSub
        ? explicitCaptionSub
        : linkedProduct
        ? linkedProduct.inStock
          ? `شروع از ${formatToman(linkedProduct.price)} تومان`
          : 'ناموجود در انبار'
        : '';

      const explicitDiscount = String(slide.discountBadge || '').trim();
      const discountBadge = explicitDiscount
        ? explicitDiscount
        : linkedProduct
        ? !linkedProduct.inStock
          ? 'ناموجود'
          : (linkedProduct.discountPercent ?? 0) > 0
          ? `${toPersianDigits(linkedProduct.discountPercent!)}٪ تخفیف`
          : linkedProduct.badgeText || undefined
        : undefined;

      return {
        ...slide,
        badge: normalizeLegacyStoreCopy(slide.badge || ''),
        title: normalizeLegacyStoreCopy(slide.title || ''),
        subtitle: normalizeLegacyStoreCopy(slide.subtitle || ''),
        ctaLabel,
        ctaHref,
        secondaryLabel,
        secondaryHref,
        image: resolvedImage,
        resolvedImage,
        captionTitle: normalizeLegacyStoreCopy(captionTitle),
        captionSub: normalizeLegacyStoreCopy(captionSub),
        discountBadge,
        linkedProduct,
      };
    });
}

export function buildSlideDraftFromProduct(
  product: Product,
  sortOrder = 1,
  existingId?: string
): HomeSlideItem {
  const shortModel = product.modelName?.trim() || product.nameEn?.trim() || product.nameFa;
  const slugSafe = product.slug
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
  const discountBadge = !product.inStock
    ? 'ناموجود'
    : (product.discountPercent ?? 0) > 0
    ? `${toPersianDigits(product.discountPercent!)}٪ تخفیف`
    : product.badgeText || '';

  const rawImage = String(product.image || '').trim();
  const persistableImage = /^https?:\/\//i.test(rawImage) ? rawImage : '';
  const fallbackSubtitle = `${product.specs.display} · \u200F${product.specs.chipset}\u200F · ${product.warranty}`;

  return {
    id: existingId || `slide-${slugSafe || Date.now()}`,
    productId: product.id,
    badge: product.badgeText ? `${product.brand} · ${product.badgeText}` : `پیشنهاد ویژه ${product.brand}`,
    title: product.nameFa.length > 110 ? `${shortModel} — ${product.nameFa.slice(0, 72)}...` : product.nameFa,
    subtitle: product.descriptionFa?.trim() || fallbackSubtitle,
    ctaLabel: `خرید ${shortModel}`.slice(0, 64),
    ctaHref: `/product/${product.slug}`,
    secondaryLabel: `مشاهده محصولات ${product.brand}`,
    secondaryHref: `/catalog?brand=${encodeURIComponent(product.brand)}`,
    image: persistableImage,
    discountBadge,
    captionTitle: shortModel,
    captionSub: '',
    sortOrder,
    isActive: true,
  };
}
