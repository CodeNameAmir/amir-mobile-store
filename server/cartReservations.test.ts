import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServerApp } from '../server.ts';
import { createMemoryAuthStorage } from './authStore.ts';
import {
  CartReservationStore,
  signCartSessionId,
  verifyCartSessionCookie,
} from './cartReservations.ts';
import type { ProductDTO } from './storeData.ts';

function makeProduct(overrides: Partial<ProductDTO> = {}): ProductDTO {
  return {
    id: 'prod-1',
    slug: 'prod-1',
    nameFa: 'گوشی تست ۱',
    nameEn: 'Test Phone 1',
    brand: 'Apple',
    category: 'phones',
    price: 50_000_000,
    inStock: true,
    stockCount: 1,
    expressDelivery: true,
    warranty: '۱۸ ماهه',
    rating: 4.5,
    reviewCount: 3,
    recommendPercent: 95,
    image: 'https://example.com/1.jpg',
    colorLabel: 'مشکی',
    colors: [{ id: 'c1', name: 'مشکی', hex: '#000000' }],
    storageOptions: [{ label: '256GB', subtitle: '256', priceDelta: 0 }],
    specs: {
      display: 'OLED',
      displayDetails: '6.1',
      chipset: 'A18',
      chipsetDetails: '6-core',
      camera: '48MP',
      cameraDetails: 'Wide',
      battery: '4000mAh',
      batteryDetails: 'Fast',
      storageDefault: '256GB',
      ram: '8GB',
      os: 'iOS',
    },
    salesRank: 1,
    releaseOrder: 1,
    ...overrides,
  };
}

test('signCartSessionId and verifyCartSessionCookie validate signatures and reject tampering', () => {
  const secret = 'test-secret-key';
  const signed = signCartSessionId('guest-abc-123', secret);
  assert.equal(verifyCartSessionCookie(signed, secret), 'guest-abc-123');
  assert.equal(verifyCartSessionCookie(`${signed}tamper`, secret), null);
  assert.equal(verifyCartSessionCookie('guest-abc-123.invalidsig', secret), null);
  assert.equal(verifyCartSessionCookie(undefined, secret), null);
});

test('reserving last unit blocks second user, and releasing restores availability immediately', () => {
  const store = new CartReservationStore({ ttlMs: 20 * 60 * 1000 });
  const products = [makeProduct({ id: 'p-last', stockCount: 1 })];
  const t0 = 1_000_000;

  // User A adds the last 1 unit
  const resA = store.syncHolderReservations({
    holderKey: 'guest:a',
    items: [{ key: 'p-last__default', productId: 'p-last', qty: 1 }],
    products,
    strict: true,
    nowMs: t0,
  });
  assert.equal(resA.ok, true);

  // Storefront projection for User B now shows out of stock (0)
  const forB = store.projectProductsForStorefront(products, 'guest:b', t0 + 100);
  assert.equal(forB[0].stockCount, 0);
  assert.equal(forB[0].inStock, false);

  // Storefront projection for User A shows remaining shelf = 0 AND reservedInCartCount = 1
  const forA = store.projectProductsForStorefront(products, 'guest:a', t0 + 100);
  assert.equal(forA[0].stockCount, 0);
  assert.equal(forA[0].reservedInCartCount, 1);

  // User B trying to add p-last gets 409 Conflict
  const resB = store.syncHolderReservations({
    holderKey: 'guest:b',
    items: [{ key: 'p-last__default', productId: 'p-last', qty: 1 }],
    products,
    strict: true,
    nowMs: t0 + 200,
  });
  assert.equal(resB.ok, false);
  if (!resB.ok) {
    assert.equal(resB.statusCode, 409);
  }

  // Order validation for User A succeeds (holderMaxStock = 1), for User B fails (available = 0)
  const orderProductsA = store.projectProductsForOrderValidation(products, 'guest:a', t0 + 200);
  assert.equal(orderProductsA[0].stockCount, 1);
  assert.equal(orderProductsA[0].inStock, true);

  const orderProductsB = store.projectProductsForOrderValidation(products, 'guest:b', t0 + 200);
  assert.equal(orderProductsB[0].stockCount, 0);
  assert.equal(orderProductsB[0].inStock, false);

  // User A removes from cart -> User B immediately sees stock = 1 and can reserve
  store.syncHolderReservations({
    holderKey: 'guest:a',
    items: [],
    products,
    strict: true,
    nowMs: t0 + 300,
  });
  const forBAfterRemove = store.projectProductsForStorefront(products, 'guest:b', t0 + 350);
  assert.equal(forBAfterRemove[0].stockCount, 1);
  assert.equal(forBAfterRemove[0].inStock, true);

  const resBRetry = store.syncHolderReservations({
    holderKey: 'guest:b',
    items: [{ key: 'p-last__default', productId: 'p-last', qty: 1 }],
    products,
    strict: true,
    nowMs: t0 + 400,
  });
  assert.equal(resBRetry.ok, true);
});

test('abandoned cart reservation expires automatically after TTL', () => {
  const store = new CartReservationStore({ ttlMs: 10_000 });
  const products = [makeProduct({ id: 'p-ttl', stockCount: 1 })];

  const r1 = store.syncHolderReservations({
    holderKey: 'user:1',
    items: [{ key: 'k1', productId: 'p-ttl', qty: 1 }],
    products,
    strict: true,
    nowMs: 1000,
  });
  assert.equal(r1.ok, true);

  // Still held at t = 9000
  const r2Fail = store.syncHolderReservations({
    holderKey: 'user:2',
    items: [{ key: 'k2', productId: 'p-ttl', qty: 1 }],
    products,
    strict: true,
    nowMs: 9000,
  });
  assert.equal(r2Fail.ok, false);

  // Expired at t = 11001 -> user:2 succeeds
  const r2Ok = store.syncHolderReservations({
    holderKey: 'user:2',
    items: [{ key: 'k2', productId: 'p-ttl', qty: 1 }],
    products,
    strict: true,
    nowMs: 11001,
  });
  assert.equal(r2Ok.ok, true);
});

test('concurrent exclusive locks serialize two simultaneous requests for stockCount=1', async () => {
  const store = new CartReservationStore();
  const products = [makeProduct({ id: 'p-race', stockCount: 1 })];

  const [r1, r2] = await Promise.all([
    store.runExclusive(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return store.syncHolderReservations({
        holderKey: 'guest:one',
        items: [{ key: 'k', productId: 'p-race', qty: 1 }],
        products,
        strict: true,
      });
    }),
    store.runExclusive(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return store.syncHolderReservations({
        holderKey: 'guest:two',
        items: [{ key: 'k', productId: 'p-race', qty: 1 }],
        products,
        strict: true,
      });
    }),
  ]);

  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
});

test('transferHolder migrates guest hold to user on login without blocking self', () => {
  const store = new CartReservationStore();
  const products = [makeProduct({ id: 'p-login', stockCount: 1 })];

  const guestRes = store.syncHolderReservations({
    holderKey: 'guest:sid1',
    items: [{ key: 'k1', productId: 'p-login', qty: 1 }],
    products,
    strict: true,
  });
  assert.equal(guestRes.ok, true);

  store.transferHolder('guest:sid1', 'user:u1');

  // Guest holder cleared, user holder owns the 1 unit
  assert.equal(store.getHolderItems('guest:sid1').length, 0);
  assert.equal(store.getHolderItems('user:u1').length, 1);

  // Re-syncing user:u1 with qty=1 succeeds
  const userSync = store.syncHolderReservations({
    holderKey: 'user:u1',
    items: [{ key: 'k1', productId: 'p-login', qty: 1 }],
    products,
    strict: false,
  });
  assert.equal(userSync.ok, true);
  if (userSync.ok) {
    assert.equal(userSync.items[0].qty, 1);
  }
});

test('variant-level and product-level reservations enforce both capacities', () => {
  const store = new CartReservationStore();
  const products = [
    makeProduct({
      id: 'p-var',
      stockCount: 2,
      variants: [
        {
          id: 'v1',
          productId: 'p-var',
          sku: 'SKU-1',
          colorNameFa: 'مشکی',
          colorHex: '#000',
          priceToman: 50_000_000,
          availableStock: 1,
          isPublished: true,
        },
        {
          id: 'v2',
          productId: 'p-var',
          sku: 'SKU-2',
          colorNameFa: 'سفید',
          colorHex: '#fff',
          priceToman: 50_000_000,
          availableStock: 1,
          isPublished: true,
        },
      ],
    }),
  ];

  // User A reserves v1 (1)
  const rA = store.syncHolderReservations({
    holderKey: 'user:a',
    items: [{ key: 'p-var__v1', productId: 'p-var', variantId: 'v1', qty: 1 }],
    products,
    strict: true,
  });
  assert.equal(rA.ok, true);

  // User B tries to reserve v1 -> fails
  const rBv1 = store.syncHolderReservations({
    holderKey: 'user:b',
    items: [{ key: 'p-var__v1', productId: 'p-var', variantId: 'v1', qty: 1 }],
    products,
    strict: true,
  });
  assert.equal(rBv1.ok, false);

  // User B reserves v2 -> succeeds
  const rBv2 = store.syncHolderReservations({
    holderKey: 'user:b',
    items: [{ key: 'p-var__v2', productId: 'p-var', variantId: 'v2', qty: 1 }],
    products,
    strict: true,
  });
  assert.equal(rBv2.ok, true);

  // Now remaining product stock is 0
  const projected = store.projectProductsForStorefront(products, 'user:c');
  assert.equal(projected[0].stockCount, 0);
  assert.equal(projected[0].inStock, false);
});

test('HTTP integration: cart reservation locks stock across two independent clients until removed or ordered', async () => {
  const storage = createMemoryAuthStorage();
  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
      CORS_ORIGIN: 'https://amir-mobile-store.codenameamir.ir',
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'test-email' }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const createSession = () => {
    const cookies = new Map<string, string>();
    return async (path: string, init: RequestInit = {}) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        Origin: 'https://amir-mobile-store.codenameamir.ir',
        ...(init.headers as Record<string, string> | undefined),
      };
      if (cookies.size > 0) {
        headers.Cookie = [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
      }
      const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
      const setCookies =
        typeof res.headers.getSetCookie === 'function'
          ? res.headers.getSetCookie()
          : res.headers.get('set-cookie')
          ? [res.headers.get('set-cookie')!]
          : [];
      for (const raw of setCookies) {
        const first = raw.split(';')[0] || '';
        const eq = first.indexOf('=');
        if (eq > 0) {
          const name = first.slice(0, eq).trim();
          const val = first.slice(eq + 1).trim();
          if (!val || raw.toLowerCase().includes('max-age=0')) cookies.delete(name);
          else cookies.set(name, val);
        }
      }
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      return { res, body };
    };
  };

  const clientA = createSession();
  const clientB = createSession();

  try {
    // 1. Find a product with stockCount === 1
    const listA = await clientA('/api/products');
    assert.equal(listA.res.status, 200);
    const products = (listA.body?.products || []) as ProductDTO[];
    const lastUnitProduct = products.find((p) => p.inStock && p.stockCount === 1);
    assert.ok(lastUnitProduct, 'Expected at least one seeded product with stockCount === 1');

    const cartItemPayload = {
      key: `${lastUnitProduct.id}__default`,
      productId: lastUnitProduct.id,
      slug: lastUnitProduct.slug,
      nameFa: lastUnitProduct.nameFa,
      brand: lastUnitProduct.brand,
      image: lastUnitProduct.image,
      colorName: lastUnitProduct.colorLabel,
      colorHex: '#1e293b',
      storageLabel: lastUnitProduct.specs?.storageDefault || '۲۵۶ گیگابایت',
      warranty: lastUnitProduct.warranty,
      unitPrice: lastUnitProduct.price,
      originalUnitPrice: lastUnitProduct.originalPrice || lastUnitProduct.price,
      qty: 1,
      stockCount: 1,
    };

    // 2. Client A adds last unit to cart
    const syncA = await clientA('/api/cart/sync', {
      method: 'POST',
      body: JSON.stringify({ items: [cartItemPayload], strict: true }),
    });
    assert.equal(syncA.res.status, 200);
    assert.equal((syncA.body?.items as unknown[]).length, 1);

    // 3. Client B immediately sees out-of-stock on PDP and list
    const pdpB = await clientB(`/api/products/${encodeURIComponent(lastUnitProduct.slug)}`);
    assert.equal(pdpB.res.status, 200);
    const prodB = pdpB.body?.product as ProductDTO;
    assert.equal(prodB.stockCount, 0);
    assert.equal(prodB.inStock, false);

    // 4. Client B cannot add to cart (409 Conflict)
    const syncB = await clientB('/api/cart/sync', {
      method: 'POST',
      body: JSON.stringify({ items: [cartItemPayload], strict: true }),
    });
    assert.equal(syncB.res.status, 409);

    // 5. Client B cannot place an order bypassing cart (409 Conflict)
    const orderAttemptB = await clientB('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'کاربر دوم',
        customerPhone: '09123334455',
        city: 'تهران',
        shippingAddress: 'تهران، خیابان ولیعصر، پلاک ۱۰',
        postalCode: '1234567890',
        deliverySlot: 'express',
        shippingCarrier: 'tehran_courier',
        paymentMethod: 'cod_demo',
        items: [cartItemPayload],
      }),
    });
    assert.equal(orderAttemptB.res.status, 409);

    // 6. Client A removes item from cart -> Client B sees stock restored to 1
    const releaseA = await clientA('/api/cart/sync', {
      method: 'POST',
      body: JSON.stringify({ items: [], strict: false }),
    });
    assert.equal(releaseA.res.status, 200);

    const pdpBAfter = await clientB(`/api/products/${encodeURIComponent(lastUnitProduct.slug)}`);
    assert.equal(pdpBAfter.res.status, 200);
    const prodBAfter = pdpBAfter.body?.product as ProductDTO;
    assert.equal(prodBAfter.stockCount, 1);
    assert.equal(prodBAfter.inStock, true);

    // 7. Client B reserves it and places order successfully
    const syncBSuccess = await clientB('/api/cart/sync', {
      method: 'POST',
      body: JSON.stringify({ items: [cartItemPayload], strict: true }),
    });
    assert.equal(syncBSuccess.res.status, 200);

    const orderSuccessB = await clientB('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار نهایی',
        customerPhone: '09123334455',
        city: 'تهران',
        shippingAddress: 'تهران، خیابان ولیعصر، پلاک ۱۰',
        postalCode: '1234567890',
        deliverySlot: 'express',
        shippingCarrier: 'tehran_courier',
        paymentMethod: 'cod_demo',
        items: [cartItemPayload],
      }),
    });
    assert.equal(orderSuccessB.res.status, 201);

    // Physical stock is now permanently 0 for everyone
    const pdpAAfterOrder = await clientA(`/api/products/${encodeURIComponent(lastUnitProduct.slug)}`);
    assert.equal((pdpAAfterOrder.body?.product as ProductDTO).stockCount, 0);
    assert.equal((pdpAAfterOrder.body?.product as ProductDTO).inStock, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
