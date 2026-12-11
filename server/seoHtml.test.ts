import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildServerRouteSeoMeta,
  injectSeoMetaIntoHtml,
  parseSeoRouteFromPath,
} from './seoHtml.ts';
import { SITE_ORIGIN } from '../src/utils/seo.ts';

test('parseSeoRouteFromPath maps storefront routes accurately', () => {
  assert.deepEqual(parseSeoRouteFromPath('/'), { page: 'home' });
  assert.deepEqual(parseSeoRouteFromPath('/product/iphone-16-pro-max/'), {
    page: 'product',
    slug: 'iphone-16-pro-max',
  });
  assert.deepEqual(parseSeoRouteFromPath('/category/phones'), {
    page: 'category',
    slug: 'phones',
  });
  assert.deepEqual(parseSeoRouteFromPath('/brand/apple'), {
    page: 'brand',
    slug: 'apple',
  });
  assert.deepEqual(parseSeoRouteFromPath('/blog/my-article'), {
    page: 'blog-detail',
    slug: 'my-article',
  });
});

test('index.html uses the 1200x630 Amir Mobile Store logo card for OpenGraph and Twitter', () => {
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.match(
    indexHtml,
    /<meta property="og:image" content="https:\/\/amir-mobile-store\.codenameamir\.ir\/assets\/og-logo\.png" \/>/
  );
  assert.match(
    indexHtml,
    /<meta name="twitter:image" content="https:\/\/amir-mobile-store\.codenameamir\.ir\/assets\/og-logo\.png" \/>/
  );
  assert.equal(indexHtml.includes('/icons/icon-512.png'), false);

  const ogLogoPath = path.resolve(process.cwd(), 'public/assets/og-logo.png');
  assert.equal(fs.existsSync(ogLogoPath), true);
  const buf = fs.readFileSync(ogLogoPath);
  assert.equal(buf.toString('ascii', 1, 4), 'PNG');
  // PNG IHDR width (bytes 16..20) = 1200, height (bytes 20..24) = 630
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);
});

test('injectSeoMetaIntoHtml updates OG tags for home and strips fixed logo dimensions on product pages', () => {
  const baseHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

  const homeMeta = buildServerRouteSeoMeta({
    reqPath: '/',
    origin: SITE_ORIGIN,
  });
  const homeHtml = injectSeoMetaIntoHtml(baseHtml, homeMeta);
  assert.match(
    homeHtml,
    /<meta property="og:image" content="https:\/\/amir-mobile-store\.codenameamir\.ir\/assets\/og-logo\.png" \/>/
  );
  assert.match(homeHtml, /<meta property="og:image:width" content="1200" \/>/);
  assert.match(homeHtml, /<meta property="og:image:height" content="630" \/>/);

  const productMeta = buildServerRouteSeoMeta({
    reqPath: '/product/iphone-16-pro-max',
    origin: SITE_ORIGIN,
    products: [
      {
        id: 'iphone-16-pro-max',
        slug: 'iphone-16-pro-max',
        nameFa: 'گوشی موبایل اپل مدل iPhone 16 Pro Max',
        nameEn: 'Apple iPhone 16 Pro Max',
        descriptionFa: 'پرچمدار اپل با بدنه تیتانیومی',
        brand: 'Apple',
        category: 'phones',
        price: 94_200_000,
        originalPrice: 98_000_000,
        discountPercent: 4,
        inStock: true,
        stockCount: 5,
        expressDelivery: true,
        warranty: '۱۸ ماهه',
        rating: 4.9,
        reviewCount: 10,
        recommendPercent: 95,
        image: '/assets/iphone-16.webp',
        images: ['/assets/iphone-16.webp'],
        colorLabel: 'مشکی',
        colors: [{ id: 'black', name: 'مشکی', hex: '#111111' }],
        storageOptions: [{ label: '۲۵۶ گیگابایت', subtitle: 'ZA/A', priceDelta: 0 }],
        specs: {
          display: '6.9',
          displayDetails: '120Hz',
          chipset: 'A18 Pro',
          chipsetDetails: '3nm',
          camera: '48MP',
          cameraDetails: '5x',
          battery: '4685mAh',
          batteryDetails: 'Fast',
          storageDefault: '256GB',
          ram: '8GB',
          os: 'iOS 18',
        },
        salesRank: 1,
        releaseOrder: 1,
      },
    ],
  });

  const productHtml = injectSeoMetaIntoHtml(baseHtml, productMeta);
  assert.match(
    productHtml,
    /<meta property="og:image" content="https:\/\/amir-mobile-store\.codenameamir\.ir\/assets\/iphone-16\.webp" \/>/
  );
  assert.equal(productHtml.includes('og:image:width'), false);
  assert.equal(productHtml.includes('og:image:height'), false);
});
