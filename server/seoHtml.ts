import type {
  BlogPostItem,
  BrandItem,
  CategoryItem,
  Product,
  SeoSettings,
} from '../src/types/store.ts';
import {
  buildRouteSeoMetadata,
  DEFAULT_OG_IMAGE_PATH,
  resolveAbsoluteAssetUrl,
  type RouteSeoMeta,
  type SeoRouteShape,
} from '../src/utils/seo.ts';

function escAttr(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escHtmlText(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function parseSeoRouteFromPath(rawPath: string): SeoRouteShape {
  const clean = (rawPath || '/').split('?')[0].split('#')[0];
  const normalized = clean.length > 1 ? clean.replace(/\/+$/, '') : clean || '/';

  if (normalized === '/' || normalized === '') return { page: 'home' };
  if (normalized === '/catalog') return { page: 'catalog' };
  if (normalized === '/brands') return { page: 'brands' };
  if (normalized === '/blog') return { page: 'blog' };
  if (normalized === '/compare') return { page: 'compare' };
  if (normalized === '/installments') return { page: 'installments' };
  if (normalized === '/cart') return { page: 'cart' };
  if (normalized === '/checkout') return { page: 'checkout' };
  if (normalized === '/about') return { page: 'about' };
  if (normalized === '/contact') return { page: 'contact' };
  if (normalized === '/faq') return { page: 'faq' };
  if (normalized === '/terms') return { page: 'terms' };
  if (normalized === '/privacy') return { page: 'privacy' };
  if (normalized === '/account' || normalized.startsWith('/account/')) return { page: 'account' };
  if (normalized === '/status') return { page: 'status' };
  if (normalized === '/tracking') return { page: 'tracking' };

  const decodeSeg = (seg: string) => {
    try {
      return decodeURIComponent(seg);
    } catch {
      return seg;
    }
  };

  if (normalized.startsWith('/category/')) {
    return { page: 'category', slug: decodeSeg(normalized.slice('/category/'.length)) };
  }
  if (normalized.startsWith('/brand/')) {
    return { page: 'brand', slug: decodeSeg(normalized.slice('/brand/'.length)) };
  }
  if (normalized.startsWith('/product/')) {
    return { page: 'product', slug: decodeSeg(normalized.slice('/product/'.length)) };
  }
  if (normalized.startsWith('/blog/')) {
    return { page: 'blog-detail', slug: decodeSeg(normalized.slice('/blog/'.length)) };
  }
  if (normalized.startsWith('/tracking/')) {
    return { page: 'tracking', code: decodeSeg(normalized.slice('/tracking/'.length)) };
  }
  if (normalized.startsWith('/order-confirmed/')) {
    return { page: 'order-confirmed', code: decodeSeg(normalized.slice('/order-confirmed/'.length)) };
  }
  if (normalized.startsWith('/u/')) {
    return { page: 'public-profile', username: decodeSeg(normalized.slice('/u/'.length)) };
  }

  return { page: 'not-found', path: normalized };
}

function replaceOrInjectMeta(
  html: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): string {
  const escapedName = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagRe = new RegExp(
    `<meta\\s+[^>]*${attrName}=["']${escapedName}["'][^>]*>`,
    'i'
  );
  const replacement = `<meta ${attrName}="${attrValue}" content="${escAttr(content)}" />`;
  if (tagRe.test(html)) {
    return html.replace(tagRe, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

function removeMetaByAttr(
  html: string,
  attrName: 'name' | 'property',
  attrValue: string
): string {
  const escapedName = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagRe = new RegExp(
    `\\s*<meta\\s+[^>]*${attrName}=["']${escapedName}["'][^>]*>`,
    'gi'
  );
  return html.replace(tagRe, '');
}

function replaceOrInjectCanonical(html: string, canonicalUrl: string): string {
  const linkRe = /<link\s+[^>]*rel=["']canonical["'][^>]*>/i;
  const replacement = `<link rel="canonical" href="${escAttr(canonicalUrl)}" />`;
  if (linkRe.test(html)) {
    return html.replace(linkRe, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

export function injectSeoMetaIntoHtml(html: string, meta: RouteSeoMeta): string {
  let out = html;

  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escHtmlText(meta.title)}</title>`);
  out = replaceOrInjectMeta(out, 'name', 'description', meta.description);
  out = replaceOrInjectMeta(out, 'name', 'robots', meta.robots);
  out = replaceOrInjectCanonical(out, meta.canonicalUrl);

  out = replaceOrInjectMeta(out, 'property', 'og:site_name', meta.ogSiteName);
  out = replaceOrInjectMeta(out, 'property', 'og:title', meta.ogTitle);
  out = replaceOrInjectMeta(out, 'property', 'og:description', meta.ogDescription);
  out = replaceOrInjectMeta(out, 'property', 'og:type', meta.ogType);
  out = replaceOrInjectMeta(out, 'property', 'og:url', meta.ogUrl);
  out = replaceOrInjectMeta(out, 'property', 'og:image', meta.ogImage);

  const isDefaultLogoCard = meta.ogImage.endsWith(DEFAULT_OG_IMAGE_PATH);
  if (isDefaultLogoCard) {
    out = replaceOrInjectMeta(out, 'property', 'og:image:url', meta.ogImage);
    out = replaceOrInjectMeta(out, 'property', 'og:image:secure_url', meta.ogImage);
    out = replaceOrInjectMeta(out, 'property', 'og:image:type', 'image/png');
    out = replaceOrInjectMeta(out, 'property', 'og:image:width', '1200');
    out = replaceOrInjectMeta(out, 'property', 'og:image:height', '630');
    out = replaceOrInjectMeta(
      out,
      'property',
      'og:image:alt',
      'لوگوی فروشگاه موبایل امیر | Amir Mobile Store'
    );
  } else {
    out = removeMetaByAttr(out, 'property', 'og:image:url');
    out = removeMetaByAttr(out, 'property', 'og:image:secure_url');
    out = removeMetaByAttr(out, 'property', 'og:image:type');
    out = removeMetaByAttr(out, 'property', 'og:image:width');
    out = removeMetaByAttr(out, 'property', 'og:image:height');
    out = replaceOrInjectMeta(out, 'property', 'og:image:alt', meta.ogTitle);
  }

  out = replaceOrInjectMeta(out, 'name', 'twitter:card', meta.twitterCard);
  out = replaceOrInjectMeta(out, 'name', 'twitter:title', meta.ogTitle);
  out = replaceOrInjectMeta(out, 'name', 'twitter:description', meta.ogDescription);
  out = replaceOrInjectMeta(out, 'name', 'twitter:image', meta.ogImage);
  out = replaceOrInjectMeta(
    out,
    'name',
    'twitter:image:alt',
    isDefaultLogoCard ? 'لوگوی فروشگاه موبایل امیر | Amir Mobile Store' : meta.ogTitle
  );

  return out;
}

export function buildServerRouteSeoMeta(params: {
  reqPath: string;
  queryCategory?: string;
  queryBrand?: string;
  querySearch?: string;
  origin: string;
  seoSettings?: SeoSettings;
  categories?: CategoryItem[];
  brands?: BrandItem[];
  products?: Product[];
  blogPost?: BlogPostItem | null;
}): RouteSeoMeta {
  const route = parseSeoRouteFromPath(params.reqPath);
  const meta = buildRouteSeoMetadata({
    route,
    categories: params.categories,
    brands: params.brands,
    products: params.products,
    activeCategory: params.queryCategory,
    activeBrand: params.queryBrand,
    searchQuery: params.querySearch,
    seoSettings: params.seoSettings,
    origin: params.origin,
  });

  if (route.page === 'blog-detail' && params.blogPost) {
    const title = params.blogPost.title
      ? `${params.blogPost.title} | مجله موبایل امیر`
      : meta.title;
    const description = params.blogPost.excerpt?.trim() || meta.description;
    const ogImage = params.blogPost.coverImage
      ? resolveAbsoluteAssetUrl(params.blogPost.coverImage, params.origin)
      : meta.ogImage;
    return {
      ...meta,
      title,
      description,
      ogTitle: title,
      ogDescription: description,
      ogImage,
    };
  }

  return meta;
}
