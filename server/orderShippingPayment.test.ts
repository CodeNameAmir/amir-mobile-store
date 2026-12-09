import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createServerApp } from '../server.ts';
import {
  createMemoryAuthStorage,
  createSupabaseAuthStorage,
  hashPassword,
} from './authStore.ts';

const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
const STOREFRONT_ORIGIN = 'https://amir-mobile-store.codenameamir.ir';
const ADMIN_ORIGIN = 'https://admin-panel-ams.codenameamir.ir';

function createCookieJar() {
  const cookies = new Map<string, string>();
  return {
    capture(res: Response) {
      const setCookies =
        typeof res.headers.getSetCookie === 'function'
          ? res.headers.getSetCookie()
          : res.headers.get('set-cookie')
          ? [res.headers.get('set-cookie')!]
          : [];
      for (const raw of setCookies) {
        const firstPart = raw.split(';')[0] || '';
        const eqIdx = firstPart.indexOf('=');
        if (eqIdx <= 0) continue;
        const name = firstPart.slice(0, eqIdx).trim();
        const value = firstPart.slice(eqIdx + 1).trim();
        if (!value || raw.toLowerCase().includes('max-age=0')) {
          cookies.delete(name);
        } else {
          cookies.set(name, value);
        }
      }
      return setCookies;
    },
    header(): string {
      return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    },
  };
}

test('createSupabaseAuthStorage.placeOrderAtomic sends payment_method/shipping_carrier/shipping_method and syncs legacy RPC rows', async () => {
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const ordersTable = new Map<string, Record<string, unknown>>();
  const settingsTable = new Map<string, unknown>();

  const buildOrderSelectQuery = (row: Record<string, unknown> | null) => ({
    maybeSingle: async () => ({ data: row, error: null }),
    single: async () => ({ data: row, error: null }),
  });

  const fakeSupabase = {
    async rpc(fn: string, args: Record<string, unknown>) {
      rpcCalls.push({ fn, args });
      if (fn === 'place_order_atomic') {
        const p = args.p_payload as Record<string, unknown>;
        // Simulate an older DB RPC that did not copy payment_method / shipping_carrier yet
        const inserted: Record<string, unknown> = {
          id: '11111111-1111-4111-8111-111111111111',
          order_code: p.order_code,
          user_id: p.user_id,
          customer_name: p.customer_name,
          customer_phone: p.customer_phone,
          city: p.city,
          shipping_address: p.shipping_address,
          postal_code: p.postal_code,
          delivery_slot: p.delivery_slot,
          shaparak_ref: '',
          coupon_code: null,
          subtotal: p.subtotal,
          discount_total: 0,
          product_discount: 0,
          coupon_discount: 0,
          shipping_cost: p.shipping_cost,
          total_amount: p.total_amount,
          status: p.status,
          payment_status: p.payment_status,
          delivery_pin: p.delivery_pin,
          imei_sample: '',
          items: [],
          created_at: new Date().toISOString(),
        };
        ordersTable.set(String(p.order_code), inserted);
        return { data: { ok: true, deduplicated: false, order: { ...inserted } }, error: null };
      }
      return { data: null, error: { code: 'PGRST202', message: 'unknown rpc' } };
    },
    from(table: string) {
      if (table === 'orders') {
        return {
          update(patch: Record<string, unknown>) {
            return {
              eq(_col: string, val: string) {
                const existing = ordersTable.get(val) || null;
                if (existing) {
                  const next = { ...existing, ...patch };
                  ordersTable.set(val, next);
                  return { select: () => buildOrderSelectQuery(next) };
                }
                return { select: () => buildOrderSelectQuery(null) };
              },
            };
          },
          select() {
            return {
              eq(_col: string, val: string) {
                return buildOrderSelectQuery(ordersTable.get(val) || null);
              },
              order() {
                return Promise.resolve({ data: [...ordersTable.values()], error: null });
              },
            };
          },
        };
      }
      if (table === 'store_settings') {
        return {
          upsert: async (row: { key: string; value: unknown }) => {
            settingsTable.set(row.key, row.value);
            return { error: null };
          },
          select() {
            return {
              in: async (_col: string, keys: string[]) => ({
                data: keys
                  .filter((k) => settingsTable.has(k))
                  .map((k) => ({ key: k, value: settingsTable.get(k) })),
                error: null,
              }),
            };
          },
        };
      }
      return {};
    },
  };

  const storage = createSupabaseAuthStorage(
    fakeSupabase as unknown as Parameters<typeof createSupabaseAuthStorage>[0]
  );

  const placed = await storage.placeOrderAtomic({
    userId: null,
    idempotencyKey: 'idemp-ship-pay-1',
    order: {
      orderCode: 'AMIR-SP-1001',
      userId: null,
      shaparakRef: '',
      customerName: 'سینا محمدی',
      customerPhone: '09124445566',
      city: 'شیراز',
      shippingAddress: 'بلوار چمران، پلاک ۴',
      postalCode: '7194612345',
      deliverySlot: 'standard',
      shippingCarrier: 'tipax',
      paymentMethod: 'cod_demo',
      couponCode: null,
      subtotal: 12_000_000,
      productDiscount: 0,
      couponDiscount: 0,
      shippingCost: 180_000,
      taxAmount: 1_080_000,
      totalAmount: 13_260_000,
      status: 'pending_payment',
      paymentStatus: 'unpaid',
      deliveryPin: '4321',
      imeiSample: '',
      items: [],
      createdAt: new Date().toISOString(),
    },
    stockDecrements: [],
  });

  // 1. Verify RPC payload included payment_method, shipping_carrier, shipping_method, tax_amount
  assert.equal(rpcCalls.length, 1);
  const rpcPayload = rpcCalls[0].args.p_payload as Record<string, unknown>;
  assert.equal(rpcPayload.payment_method, 'cod_demo');
  assert.equal(rpcPayload.shipping_carrier, 'tipax');
  assert.equal(rpcPayload.shipping_method, 'tipax');
  assert.equal(rpcPayload.tax_amount, 1_080_000);

  // 2. Verify post-RPC DB sync persisted them into orders row even when RPC ignored them
  const storedRow = ordersTable.get('AMIR-SP-1001');
  assert.equal(storedRow?.payment_method, 'cod_demo');
  assert.equal(storedRow?.shipping_carrier, 'tipax');
  assert.equal(storedRow?.shipping_method, 'tipax');
  assert.equal(placed.order.paymentMethod, 'cod_demo');
  assert.equal(placed.order.shippingCarrier, 'tipax');

  // 3. Test schema-mismatch fallback when columns are missing from DB entirely
  const schemaMismatchSupabase = {
    async rpc(_fn: string, args: Record<string, unknown>) {
      const p = args.p_payload as Record<string, unknown>;
      const inserted = {
        id: '22222222-2222-4222-8222-222222222222',
        order_code: p.order_code,
        customer_name: p.customer_name,
        customer_phone: p.customer_phone,
        city: p.city,
        shipping_address: p.shipping_address,
        postal_code: p.postal_code,
        delivery_slot: p.delivery_slot,
        subtotal: p.subtotal,
        shipping_cost: p.shipping_cost,
        total_amount: p.total_amount,
        status: p.status,
        delivery_pin: p.delivery_pin,
        imei_sample: '',
        items: [],
        created_at: new Date().toISOString(),
      };
      ordersTable.set(String(p.order_code), inserted);
      return { data: { ok: true, deduplicated: false, order: inserted }, error: null };
    },
    from(table: string) {
      if (table === 'orders') {
        return {
          update() {
            return {
              eq() {
                return {
                  select: () => ({
                    maybeSingle: async () => ({
                      data: null,
                      error: { code: '42703', message: 'column does not exist' },
                    }),
                  }),
                };
              },
            };
          },
          select() {
            return {
              eq(_col: string, val: string) {
                return buildOrderSelectQuery(ordersTable.get(val) || null);
              },
              order() {
                return Promise.resolve({ data: [...ordersTable.values()], error: null });
              },
            };
          },
        };
      }
      if (table === 'store_settings') {
        return {
          upsert: async (row: { key: string; value: unknown }) => {
            settingsTable.set(row.key, row.value);
            return { error: null };
          },
          select() {
            return {
              in: async (_col: string, keys: string[]) => ({
                data: keys
                  .filter((k) => settingsTable.has(k))
                  .map((k) => ({ key: k, value: settingsTable.get(k) })),
                error: null,
              }),
            };
          },
        };
      }
      return {};
    },
  };

  const fallbackStorage = createSupabaseAuthStorage(
    schemaMismatchSupabase as unknown as Parameters<typeof createSupabaseAuthStorage>[0]
  );

  await fallbackStorage.placeOrderAtomic({
    userId: null,
    idempotencyKey: 'idemp-ship-pay-2',
    order: {
      orderCode: 'AMIR-SP-1002',
      userId: null,
      shaparakRef: '',
      customerName: 'زهرا رحیمی',
      customerPhone: '09128889900',
      city: 'تهران',
      shippingAddress: 'خیابان شریعتی، پلاک ۲۲',
      postalCode: '1914612345',
      deliverySlot: 'express',
      shippingCarrier: 'tehran_courier',
      paymentMethod: 'snappay_demo',
      couponCode: null,
      subtotal: 15_000_000,
      productDiscount: 0,
      couponDiscount: 0,
      shippingCost: 0,
      totalAmount: 15_000_000,
      status: 'pending_payment',
      paymentStatus: 'unpaid',
      deliveryPin: '9876',
      imeiSample: '',
      items: [],
      createdAt: new Date().toISOString(),
    },
    stockDecrements: [],
  });

  const fetchedFallback = await fallbackStorage.findOrderByCode('AMIR-SP-1002');
  assert.equal(fetchedFallback?.paymentMethod, 'snappay_demo');
  assert.equal(fetchedFallback?.shippingCarrier, 'tehran_courier');
});

test('POST /api/orders persists explicit, snake_case, and default shipping/payment methods into storage and admin APIs', async () => {
  const storage = createMemoryAuthStorage();
  const adminPassword = 'OrderAdminPass2026!';
  await storage.createUser({
    email: 'admin@codenameamir.ir',
    fullName: 'مدیر سفارش‌ها',
    phone: '09120001122',
    passwordHash: hashPassword(adminPassword),
    role: 'admin',
  });

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: `${STOREFRONT_ORIGIN},${ADMIN_ORIGIN}`,
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'ok' }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const createSession = () => {
    const jar = createCookieJar();
    return async (
      path: string,
      init: RequestInit = {},
      origin: string | null = STOREFRONT_ORIGIN
    ) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        ...(init.headers as Record<string, string> | undefined),
      };
      if (origin) headers.Origin = origin;
      const cookieHeader = jar.header();
      if (cookieHeader) headers.Cookie = cookieHeader;
      const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
      jar.capture(res);
      const body = await res.json().catch(() => null);
      return { res, body };
    };
  };

  const buyerFetch = createSession();
  const adminFetch = createSession();

  try {
    const products = await storage.listProducts();
    const target = products.find((p) => p.inStock && p.stockCount > 2) || products[0];
    assert.ok(target);

    // 1. Explicit camelCase shippingCarrier + paymentMethod
    const order1 = await buyerFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'علیرضا حسینی',
        customerPhone: '09123450011',
        city: 'اصفهان',
        shippingAddress: 'خیابان چهارباغ بالا، پلاک ۲۵',
        postalCode: '8163612345',
        deliverySlot: 'standard',
        shippingCarrier: 'tipax',
        paymentMethod: 'cod_demo',
        items: [
          {
            productId: target.id,
            qty: 1,
            selectedColor: target.colors[0]?.name,
            selectedStorage: target.storageOptions[0]?.label,
          },
        ],
      }),
    });
    assert.equal(order1.res.status, 201);
    assert.equal(order1.body.order.shippingCarrier, 'tipax');
    assert.equal(order1.body.order.deliverySlot, 'standard');
    assert.equal(order1.body.order.paymentMethod, 'cod_demo');

    // 2. Snake_case shipping_method + payment_method
    const order2 = await buyerFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'نرگس موسوی',
        customerPhone: '09123450022',
        city: 'تهران',
        shippingAddress: 'خیابان جردن، کوچه گلفام، پلاک ۸',
        postalCode: '1915612345',
        shipping_method: 'tehran_courier',
        payment_method: 'snappay_demo',
        items: [
          {
            productId: target.id,
            qty: 1,
            selectedColor: target.colors[0]?.name,
            selectedStorage: target.storageOptions[0]?.label,
          },
        ],
      }),
    });
    assert.equal(order2.res.status, 201);
    assert.equal(order2.body.order.shippingCarrier, 'tehran_courier');
    assert.equal(order2.body.order.deliverySlot, 'express');
    assert.equal(order2.body.order.paymentMethod, 'snappay_demo');

    // 3. Default fallback when omitted (picks first active standard carrier: tipax)
    const order3 = await buyerFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'کاوه نادری',
        customerPhone: '09123450033',
        city: 'مشهد',
        shippingAddress: 'بلوار وکیل‌آباد، پلاک ۱۴۲',
        postalCode: '9177612345',
        items: [
          {
            productId: target.id,
            qty: 1,
            selectedColor: target.colors[0]?.name,
            selectedStorage: target.storageOptions[0]?.label,
          },
        ],
      }),
    });
    assert.equal(order3.res.status, 201);
    assert.equal(order3.body.order.shippingCarrier, 'tipax');
    assert.equal(order3.body.order.deliverySlot, 'standard');
    assert.equal(order3.body.order.paymentMethod, 'online_demo');

    // 3b. Explicit pishtaz carrier selection
    const order4 = await buyerFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'سعید کریمی',
        customerPhone: '09123450044',
        city: 'تبریز',
        shippingAddress: 'خیابان ولیعصر، کوچه شقایق، پلاک ۷',
        postalCode: '5157612345',
        shippingCarrier: 'pishtaz',
        paymentMethod: 'online_demo',
        items: [
          {
            productId: target.id,
            qty: 1,
            selectedColor: target.colors[0]?.name,
            selectedStorage: target.storageOptions[0]?.label,
          },
        ],
      }),
    });
    assert.equal(order4.res.status, 201);
    assert.equal(order4.body.order.shippingCarrier, 'pishtaz');
    assert.equal(order4.body.order.deliverySlot, 'standard');
    assert.equal(order4.body.order.paymentMethod, 'online_demo');

    // 4. Verify Admin API returns all stored shippingCarrier & paymentMethod fields
    const adminLogin = await adminFetch(
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    const adminList = await adminFetch('/api/admin/orders', {}, ADMIN_ORIGIN);
    assert.equal(adminList.res.status, 200);
    const saved1 = adminList.body.orders.find(
      (o: { orderCode: string }) => o.orderCode === order1.body.order.orderCode
    );
    assert.equal(saved1.shippingCarrier, 'tipax');
    assert.equal(saved1.paymentMethod, 'cod_demo');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
