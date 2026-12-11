import type { BrandItem, CategoryItem, OrderRecord, Product } from '../types/store';
import { normalizeLegacyStoreCopy } from '../utils/storeLogic';
import { STORE_ASSETS } from './assets';

export const CATEGORY_ITEMS: CategoryItem[] = [
  {
    id: 'phones',
    slug: 'phones',
    label: 'گوشی موبایل',
    subtitle: 'اپل، سامسونگ، شیائومی، هواوی',
    parentId: null,
    isActive: true,
    image: STORE_ASSETS.heroIphone,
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
    image: STORE_ASSETS.iphoneCamera,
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
    image: STORE_ASSETS.promoShowcase,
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
    image: STORE_ASSETS.audioWearables,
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
    image: STORE_ASSETS.audioWearables,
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
    image: STORE_ASSETS.ankerCharger,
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
    image: STORE_ASSETS.iphoneSide,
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
    image: STORE_ASSETS.ankerCharger,
    seoTitle: 'خرید تجهیزات گیمینگ موبایل | فروشگاه موبایل امیر',
    seoDescription: 'فن خنک‌کننده مغناطیسی، تریگر و لوازم حرفه‌ای موبایل گیمینگ.',
    sortOrder: 8,
  },
];

export const DEFAULT_BRANDS: BrandItem[] = [
  { id: 'apple', name: 'Apple', labelFa: 'اپل', isActive: true },
  { id: 'samsung', name: 'Samsung', labelFa: 'سامسونگ', isActive: true },
  { id: 'xiaomi', name: 'Xiaomi', labelFa: 'شیائومی', isActive: true },
  { id: 'huawei', name: 'Huawei', labelFa: 'هواوی', isActive: true },
  { id: 'honor', name: 'Honor', labelFa: 'آنر', isActive: true },
  { id: 'anker', name: 'Anker', labelFa: 'انکر', isActive: true },
  { id: 'motorola', name: 'Motorola', labelFa: 'موتورولا', isActive: true },
  { id: 'romoss', name: 'Romoss', labelFa: 'روموس', isActive: true },
  { id: 'topomax', name: 'Topomax', labelFa: 'توپومکس', isActive: true },
  { id: 'music-apollo', name: 'Music Apollo', labelFa: 'موزیک آپولو', isActive: true },
  { id: 'qcy', name: 'QCY', labelFa: 'کیو سی وای', isActive: true },
  { id: 'nothing', name: 'Nothing', labelFa: 'ناتینگ', isActive: true },
];

export function resolveBlogCoverImage(coverImage?: string | null): string {
  const clean = String(coverImage || '').trim();
  if (!clean) return STORE_ASSETS.heroIphone;
  if (clean.startsWith('asset:')) {
    const key = clean.slice('asset:'.length) as keyof typeof STORE_ASSETS;
    return STORE_ASSETS[key] || STORE_ASSETS.heroIphone;
  }
  return clean;
}

export const TECH_ARTICLES = [
  {
    id: 'art-1',
    slug: 'iphone-16-pro-max-vs-s24-ultra-camera',
    tag: 'مقایسه تخصصی',
    date: '۲ روز پیش · زمان مطالعه: ۷ دقیقه',
    title: 'مقایسه دوربین پرچمداران: آیفون ۱۶ پرو مکس در برابر گلکسی S24 اولترا',
    excerpt: 'کدام گوشی در شب عکس‌های طبیعی‌تری ثبت می‌کند؟ بررسی دقیق سنسورهای پریسکوپی، داینامیک رنج و قدرت پردازش هوش مصنوعی.',
    image: STORE_ASSETS.iphoneCamera,
    targetSlug: 'iphone-16-pro-max',
  },
  {
    id: 'art-2',
    slug: 'fast-charging-gan-cable-buying-guide',
    tag: 'راهنمای خرید',
    date: '۴ روز پیش · زمان مطالعه: ۵ دقیقه',
    title: 'راهنمای جامع خرید آداپتور و کابل فست شارژ؛ تشخیص شارژر اصلی از تقلبی',
    excerpt: 'معرفی استانداردهای PD و PPS و نحوه تشخیص شارژرهای تقلبی که سلامت باتری گوشی گران‌قیمت شما را به خطر می‌اندازند.',
    image: STORE_ASSETS.ankerCharger,
    targetSlug: 'anker-gan-65w-charger',
  },
  {
    id: 'art-3',
    slug: 'best-smartwatches-fitness-health-guide',
    tag: 'بررسی گجت',
    date: '۱ هفته پیش · زمان مطالعه: ۸ دقیقه',
    title: 'بهترین ساعت‌های هوشمند برای پایش سلامت و ورزش در سال ۱۴۰۳',
    excerpt: 'تحلیل دقت سنسورهای ضربان قلب، نوار قلب ECG و دوام باتری در ساعت‌های هوشمند اپل و سامسونگ.',
    image: STORE_ASSETS.audioWearables,
    targetSlug: 'apple-watch-ultra-2',
  },
];

export const CUSTOMER_TESTIMONIALS = [
  {
    id: 't1',
    initials: 'مر',
    name: 'مهدی رضایی',
    role: 'خریدار گلکسی S24 اولترا · اصفهان',
    quote:
      '«گوشی S24 Ultra رو از فروشگاه موبایل امیر خریدم. بسته‌بندی عالی بود، جعبه کاملاً پلمپ رسمی و کد همتا درجا فعال شد. ارسال به اصفهان کمتر از ۲۴ ساعت طول کشید.»',
  },
  {
    id: 't2',
    initials: 'سط',
    name: 'سارا طباطبایی',
    role: 'خریدار ایرپاد پرو ۲ · تهران',
    quote:
      '«ایرپاد پرو ۲ رو با تخفیف شگفت‌انگیز خریدم؛ شماره سریال رو توی سایت اپل چک کردم کاملاً اصل بود. پشتیبانی تلفنی هم خیلی باحوصله راهنمایی کردن.»',
  },
  {
    id: 't3',
    initials: 'پک',
    name: 'پویا کیانی',
    role: 'خریدار شارژر انکر · شیراز',
    quote:
      '«پاوربانک GaN انکر واقعاً غولیه واسه شارژ لپ‌تاپ و گوشی. گارانتی ۱۸ ماهه تعویض آواژنگ خیال آدم رو از لوازم جانبی گرون‌قیمت راحت می‌کنه.»',
  },
];

const SEED_FALLBACK_IMAGE_BY_ID: Record<string, string> = {
  'iphone-16-pro-max': STORE_ASSETS.heroIphone,
  'huawei-pura-70-ultra': STORE_ASSETS.huaweiPura,
  'samsung-s24-ultra': STORE_ASSETS.samsungUltra,
  'xiaomi-14-ultra': STORE_ASSETS.xiaomiLeica,
  'iphone-15-pro': STORE_ASSETS.iphoneSide,
  'samsung-s24-fe': STORE_ASSETS.samsungUltra,
  'samsung-a55-5g': STORE_ASSETS.samsungUltra,
  'xiaomi-14t-pro': STORE_ASSETS.xiaomiLeica,
  'poco-x6-pro': STORE_ASSETS.xiaomiLeica,
  'ipad-pro-m4-11': STORE_ASSETS.promoShowcase,
  'galaxy-tab-s9-ultra': STORE_ASSETS.promoShowcase,
  'apple-watch-ultra-2': STORE_ASSETS.audioWearables,
  'airpods-pro-2-usbc': STORE_ASSETS.audioWearables,
  'anker-gan-65w-charger': STORE_ASSETS.ankerCharger,
  'anker-prime-powerbank-20k': STORE_ASSETS.ankerCharger,
  'apple-magsafe-clear-case-16pm': STORE_ASSETS.iphoneSide,
};

export function resolveFallbackProductImage(brand?: string, category?: string): string {
  const b = String(brand || '').toLowerCase();
  const c = String(category || '').toLowerCase();
  if (
    c === 'chargers' ||
    c === 'gaming' ||
    b.includes('anker') ||
    b.includes('powerbank') ||
    b.includes('charger') ||
    b.includes('انکر') ||
    b.includes('شارژر') ||
    b.includes('پاوربانک')
  ) {
    return STORE_ASSETS.ankerCharger;
  }
  if (
    c === 'audio' ||
    c === 'smartwatches' ||
    b.includes('watch') ||
    b.includes('airpods') ||
    b.includes('buds') ||
    b.includes('ساعت') ||
    b.includes('هدفون') ||
    b.includes('ایرپاد')
  ) {
    return STORE_ASSETS.audioWearables;
  }
  if (b.includes('samsung') || b.includes('galaxy') || b.includes('سامسونگ')) return STORE_ASSETS.samsungUltra;
  if (b.includes('xiaomi') || b.includes('redmi') || b.includes('poco') || b.includes('شیائومی')) return STORE_ASSETS.xiaomiLeica;
  if (b.includes('huawei') || b.includes('هواوی')) return STORE_ASSETS.huaweiPura;
  return STORE_ASSETS.heroIphone;
}

export function resolveProductImage(
  image: string | null | undefined,
  productIdOrSlug?: string,
  brand?: string,
  category?: string
): string {
  const trimmed = typeof image === 'string' ? image.trim() : '';
  if (trimmed) return trimmed;
  if (productIdOrSlug && SEED_FALLBACK_IMAGE_BY_ID[productIdOrSlug]) {
    return SEED_FALLBACK_IMAGE_BY_ID[productIdOrSlug];
  }
  return resolveFallbackProductImage(brand, category);
}

export function hydrateProduct(product: Product): Product {
  const primary = resolveProductImage(
    product.image,
    product.id || product.slug,
    product.brand,
    product.category
  );
  const rawGallery = Array.isArray(product.images) ? product.images : [];
  const mergedImages = Array.from(
    new Set([primary, ...rawGallery].map((u) => String(u || '').trim()).filter(Boolean))
  );
  return {
    ...product,
    warranty: normalizeLegacyStoreCopy(product.warranty || ''),
    descriptionFa: product.descriptionFa
      ? normalizeLegacyStoreCopy(product.descriptionFa)
      : product.descriptionFa,
    image: primary,
    images: mergedImages.length > 0 ? mergedImages : [primary],
    priceUpdatedAt: product.priceUpdatedAt ?? product.updatedAt ?? product.createdAt,
  };
}

export function hydrateOrderImages(order: OrderRecord): OrderRecord {
  return {
    ...order,
    items: (order.items || []).map((item) => ({
      ...item,
      image: resolveProductImage(item.image, item.productId || item.slug, item.brand),
    })),
  };
}
