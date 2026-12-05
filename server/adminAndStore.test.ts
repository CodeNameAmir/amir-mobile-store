import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerApp } from '../server.ts';
import { resolveApiBaseUrl } from '../src/lib/authApi.ts';
import {
  createDefaultAuthStorage,
  createMemoryAuthStorage,
  createSupabaseAuthStorage,
  hashPassword,
  StoreOperationError,
  toSupabaseProductRow,
} from './authStore.ts';
import {
  parseCorsOrigins,
  resolveCorsConfig,
} from './config.ts';
import {
  applyStockMovementDelta,
  calculateOrderTotalsServer,
  DEFAULT_DEV_PRODUCTS,
  DEFAULT_DEV_VARIANTS,
  formatAttributeDisplayValue,
  productNeedsDigikalaFiveSync,
  sanitizeAuditDetails,
  stripPrivateVariantFields,
  syncUpdatedDigikalaFiveProducts,
  UPDATED_DIGIKALA_FIVE_SLUGS,
} from './storeData.ts';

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

test('CORS wildcard stripping, multi-origin support, GitHub Pages resolution, and server pricing/sanitization', () => {
  assert.deepEqual(
    parseCorsOrigins(`*, ${STOREFRONT_ORIGIN}/ , ${ADMIN_ORIGIN}/ `),
    [STOREFRONT_ORIGIN, ADMIN_ORIGIN]
  );

  assert.throws(
    () => resolveCorsConfig({ NODE_ENV: 'production', CORS_ORIGIN: '*' }),
    /CORS_ORIGIN/
  );

  const cors = resolveCorsConfig({
    NODE_ENV: 'production',
    CORS_ORIGIN: `${STOREFRONT_ORIGIN},${ADMIN_ORIGIN}`,
  });
  assert.deepEqual(cors.allowedOrigins, [STOREFRONT_ORIGIN, ADMIN_ORIGIN]);

  assert.equal(
    resolveApiBaseUrl('', 'amir-mobile-store.github.io'),
    'https://api.codenameamir.ir'
  );
  assert.equal(
    resolveApiBaseUrl('https://api.codenameamir.ir', 'localhost'),
    ''
  );
  assert.equal(
    resolveApiBaseUrl('http://localhost:3001/', '127.0.0.1'),
    'http://localhost:3001'
  );

  // Server-side pricing calculation ignores external numbers, legacy Care+ strings, and checks stock
  const computed = calculateOrderTotalsServer({
    items: [
      {
        productId: 'iphone-16-pro-max',
        storageLabel: '۵۱۲ گیگابایت',
        warranty: '۱۸ ماهه + Amir Care+',
        qty: 1,
      },
    ],
    products: DEFAULT_DEV_PRODUCTS,
    couponCode: 'VIP-10',
  });
  assert.equal(computed.ok, true);
  if (computed.ok) {
    assert.equal(computed.couponCode, 'VIP-10');
    assert.equal(computed.couponDiscount, 2_000_000); // VIP-10 capped at 2M
    assert.equal(computed.shippingCost, 0);
    assert.equal(computed.items[0].warranty.includes('Care+'), false);
    assert.ok(computed.totalAmount > 94_200_000);
  }

  const outOfStock = calculateOrderTotalsServer({
    items: [{ productId: 'iphone-15-pro-blue-oos', qty: 1 }],
    products: DEFAULT_DEV_PRODUCTS,
  });
  assert.equal(outOfStock.ok, false);
  if (!outOfStock.ok) {
    assert.equal(outOfStock.statusCode, 409);
  }

  const sanitized = sanitizeAuditDetails({
    price: 1000,
    password: 'secret',
    authToken: 'tok',
    service_role_key: 'srk',
    nested: { otp: '123456', note: 'ok' },
  });
  assert.deepEqual(sanitized, {
    price: 1000,
    nested: { note: 'ok' },
  });
});

test('Full HTTP RBAC, Admin Panel APIs, Storefront APIs, and Order Security', async () => {
  const storage = createMemoryAuthStorage();
  const issuedOtps = new Map<string, string>();

  // Pre-seed an admin user in DB storage (simulating SQL role = 'admin')
  const adminPassword = 'AdminSecret2026!';
  await storage.createUser({
    email: 'admin@codenameamir.ir',
    fullName: 'مدیر کل فروشگاه',
    phone: '09120009999',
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
    onOtpIssued: ({ email, purpose, code }) => {
      issuedOtps.set(`${purpose}::${email}`, code);
    },
    sendEmail: async () => ({
      sent: true,
      provider: 'resend',
      emailId: 'mock_email_1',
    }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const createClientSession = () => {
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

  const guestFetch = createClientSession();
  const customerFetch = createClientSession();
  const secondCustomerFetch = createClientSession();
  const adminFetch = createClientSession();

  try {
    // 1. Multi-origin CORS check for Admin Panel & unauthorized origin
    const adminCorsPreflight = await fetch(`${baseUrl}/api/admin/me`, {
      method: 'OPTIONS',
      headers: { Origin: ADMIN_ORIGIN },
    });
    assert.equal(adminCorsPreflight.status, 204);
    assert.equal(adminCorsPreflight.headers.get('access-control-allow-origin'), ADMIN_ORIGIN);
    assert.equal(adminCorsPreflight.headers.get('access-control-allow-credentials'), 'true');

    const badOrigin = await guestFetch('/api/products', { method: 'GET' }, 'https://evil.example.com');
    assert.equal(badOrigin.res.status, 403);

    // 2. Unauthenticated requests to /api/admin/* must fail with 401
    for (const adminPath of [
      '/api/admin/me',
      '/api/admin/stats',
      '/api/admin/products',
      '/api/admin/orders',
      '/api/admin/customers',
      '/api/admin/audit-logs',
    ]) {
      const unauth = await guestFetch(adminPath, { method: 'GET' }, ADMIN_ORIGIN);
      assert.equal(unauth.res.status, 401, `Expected 401 for unauth ${adminPath}`);
    }

    // 3. Customer signup attempting role escalation -> must stay 'customer'
    const custEmail = 'customer-rbac@codenameamir.ir';
    const custPw = 'CustomerPass2026!';
    await customerFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: custEmail,
        purpose: 'signup',
        fullName: 'مشتری عادی',
        phone: '09121112233',
        password: custPw,
        role: 'admin',
      }),
    });
    const custOtp = issuedOtps.get(`signup::${custEmail}`);
    assert.ok(custOtp);

    const verifyCust = await customerFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: custEmail,
        purpose: 'signup',
        code: custOtp,
        role: 'admin',
      }),
    });
    assert.equal(verifyCust.res.status, 200);
    assert.equal(verifyCust.body.user.role, 'customer');

    // Attempt privilege escalation via PATCH /api/auth/profile
    const patchProfile = await customerFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName: 'مشتری ارتقایافته', role: 'admin' }),
    });
    assert.equal(patchProfile.res.status, 200);
    assert.equal(patchProfile.body.user.role, 'customer');

    // Customer blocked with 403 on /api/admin/*
    const custAdminMe = await customerFetch('/api/admin/me', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(custAdminMe.res.status, 403);
    const custCreateProd = await customerFetch(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          nameFa: 'تست غیرمجاز',
          brand: 'Apple',
          category: 'phones',
          price: 1000000,
          stockCount: 1,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(custCreateProd.res.status, 403);

    // 4. Admin login exposes role === 'admin' and grants access to /api/admin/*
    const adminLogin = await adminFetch(
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);
    assert.equal(adminLogin.body.authenticated, true);
    assert.equal(adminLogin.body.user.role, 'admin');

    const adminMe = await adminFetch('/api/admin/me', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(adminMe.res.status, 200);
    assert.equal(adminMe.body.user.role, 'admin');

    const adminStatus = await adminFetch('/api/auth/status', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(adminStatus.body.user.role, 'admin');

    // 5. Public Storefront APIs
    const cats = await guestFetch('/api/categories', { method: 'GET' });
    assert.equal(cats.res.status, 200);
    assert.ok(Array.isArray(cats.body.categories) && cats.body.categories.length >= 7);

    const configRes = await guestFetch('/api/store/config', { method: 'GET' });
    assert.equal(configRes.res.status, 200);
    assert.ok(configRes.body.settings.freeShippingThreshold > 0);
    assert.ok(Array.isArray(configRes.body.coupons) && configRes.body.coupons.length >= 2);

    const prodsRes = await guestFetch('/api/products?category=phones&sort=cheapest', { method: 'GET' });
    assert.equal(prodsRes.res.status, 200);
    assert.ok(prodsRes.body.products.length > 0);
    for (let i = 1; i < prodsRes.body.products.length; i++) {
      assert.ok(prodsRes.body.products[i - 1].price <= prodsRes.body.products[i].price);
    }

    const pdpRes = await guestFetch('/api/products/iphone-16-pro-max', { method: 'GET' });
    assert.equal(pdpRes.res.status, 200);
    assert.equal(pdpRes.body.product.slug, 'iphone-16-pro-max');

    const couponOk = await guestFetch('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: 'AMIR-OFF', subtotal: 5_000_000 }),
    });
    assert.equal(couponOk.res.status, 200);
    assert.equal(couponOk.body.valid, true);
    assert.equal(couponOk.body.discountAmount, 500_000);

    const reviewPost = await customerFetch('/api/products/iphone-16-pro-max/reviews', {
      method: 'POST',
      body: JSON.stringify({
        author: 'خریدار واقعی',
        rating: 5,
        comment: 'کیفیت گوشی عالی و تحویل بسیار سریع بود.',
      }),
    });
    assert.equal(reviewPost.res.status, 201);
    assert.equal(reviewPost.body.pendingApproval, true);
    assert.equal(reviewPost.body.review.verified, false);
    assert.equal(reviewPost.body.review.isApproved, false);

    const ticketPost = await guestFetch('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'علی رضایی',
        phone: '09123456789',
        department: 'پشتیبانی فنی',
        message: 'لطفاً وضعیت گارانتی دستگاه را بررسی بفرمایید.',
      }),
    });
    assert.equal(ticketPost.res.status, 201);
    assert.match(ticketPost.body.ticket.ticketCode, /^TKT-/);

    const news1 = await guestFetch('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ contact: 'news@codenameamir.ir' }),
    });
    assert.equal(news1.res.status, 201);
    assert.equal(news1.body.alreadySubscribed, false);

    const news2 = await guestFetch('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ contact: 'news@codenameamir.ir' }),
    });
    assert.equal(news2.res.status, 201);
    assert.equal(news2.body.alreadySubscribed, true);

    // 6. Admin Product CRUD + Inventory + Audit Logs
    const createdProd = await adminFetch(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          id: 'pixel-9-pro',
          slug: 'pixel-9-pro',
          nameFa: 'گوشی گوگل پیکسل ۹ پرو',
          nameEn: 'Google Pixel 9 Pro 256GB',
          brand: 'Google',
          category: 'phones',
          price: 55_000_000,
          originalPrice: 59_000_000,
          stockCount: 4,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(createdProd.res.status, 201);
    assert.equal(createdProd.body.product.id, 'pixel-9-pro');

    // Public storefront immediately sees created product
    const pdpPixel = await guestFetch('/api/products/pixel-9-pro', { method: 'GET' });
    assert.equal(pdpPixel.res.status, 200);
    assert.equal(pdpPixel.body.product.price, 55_000_000);

    const patchedProd = await adminFetch(
      '/api/admin/products/pixel-9-pro',
      {
        method: 'PATCH',
        body: JSON.stringify({ price: 54_000_000 }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(patchedProd.res.status, 200);
    assert.equal(patchedProd.body.product.price, 54_000_000);

    const invUpdate = await adminFetch(
      '/api/admin/products/pixel-9-pro/inventory',
      {
        method: 'PATCH',
        body: JSON.stringify({ stockCount: 2 }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(invUpdate.res.status, 200);
    assert.equal(invUpdate.body.product.stockCount, 2);

    // 7. Hardened Order Creation: rejects tampered totals/status & decrements stock
    const guestOrderRes = await guestFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار مهمان',
        customerPhone: '09127778899',
        city: 'تهران',
        shippingAddress: 'خیابان شریعتی، کوچه دهم، پلاک ۵',
        postalCode: '1939512345',
        deliverySlot: 'express',
        couponCode: 'AMIR-OFF',
        subtotal: 1, // tampered!
        totalAmount: 1, // tampered!
        shippingCost: 0,
        status: 'delivered', // tampered!
        items: [{ productId: 'pixel-9-pro', qty: 1 }],
      }),
    });
    assert.equal(guestOrderRes.res.status, 201);
    assert.equal(guestOrderRes.body.order.totalAmount, 53_500_000); // 54M - 500k AMIR-OFF
    assert.equal(guestOrderRes.body.order.status, 'pending_payment');
    assert.equal(guestOrderRes.body.order.paymentStatus, 'unpaid');
    assert.equal(guestOrderRes.body.order.shaparakRef, '');
    assert.equal(guestOrderRes.body.order.imeiSample, '');
    assert.ok(guestOrderRes.body.trackingToken);

    const guestOrderCode = guestOrderRes.body.order.orderCode as string;
    const guestTrackingToken = guestOrderRes.body.trackingToken as string;

    // Stock should have decremented from 2 -> 1; ordering 2 more must return 409
    const overStockRes = await guestFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار دوم',
        customerPhone: '09127770000',
        city: 'تهران',
        shippingAddress: 'خیابان شریعتی، کوچه یازدهم، پلاک ۶',
        postalCode: '1939512346',
        items: [{ productId: 'pixel-9-pro', qty: 2 }],
      }),
    });
    assert.equal(overStockRes.res.status, 409);

    // 8. Guest Order Privacy & Phone Verification
    const unauthLookup = await guestFetch(`/api/orders/${guestOrderCode}`, { method: 'GET' });
    assert.equal(unauthLookup.res.status, 200);
    assert.equal(unauthLookup.body.authorized, false);
    assert.equal(unauthLookup.body.requiresVerification, true);
    assert.equal(unauthLookup.body.isGuestOrder, true);
    assert.equal(unauthLookup.body.order, null);
    assert.equal(unauthLookup.body.summary.orderCode, guestOrderCode);
    assert.equal(unauthLookup.body.summary.customerPhone, undefined);

    const tokenLookup = await guestFetch(`/api/orders/${guestOrderCode}`, {
      method: 'GET',
      headers: { 'X-Order-Tracking-Token': guestTrackingToken },
    });
    assert.equal(tokenLookup.res.status, 200);
    assert.equal(tokenLookup.body.authorized, true);
    assert.equal(tokenLookup.body.order.customerPhone, '09127778899');

    const wrongVerify = await guestFetch(`/api/orders/${guestOrderCode}/verify`, {
      method: 'POST',
      body: JSON.stringify({ phone: '09120000000' }),
    });
    assert.equal(wrongVerify.res.status, 403);

    const rightVerify = await guestFetch(`/api/orders/${guestOrderCode}/verify`, {
      method: 'POST',
      body: JSON.stringify({ phone: '09127778899' }),
    });
    assert.equal(rightVerify.res.status, 200);
    assert.equal(rightVerify.body.order.orderCode, guestOrderCode);
    assert.ok(rightVerify.body.trackingToken);

    // 9. Registered Order Ownership Protection
    const custOrderRes = await customerFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'مشتری عادی',
        customerPhone: '09121112233',
        city: 'شیراز',
        shippingAddress: 'بلوار چمران، ساختمان نگین، واحد ۴',
        postalCode: '7194612345',
        items: [{ productId: 'anker-gan-65w-charger', qty: 1 }],
      }),
    });
    assert.equal(custOrderRes.res.status, 201);
    const custOrderCode = custOrderRes.body.order.orderCode as string;

    // Sign up a second customer and ensure they cannot read customer 1's order
    const otherEmail = 'other-cust@codenameamir.ir';
    await secondCustomerFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: otherEmail,
        purpose: 'signup',
        fullName: 'مشتری دیگر',
        phone: '09129998877',
        password: 'OtherUser2026!',
      }),
    });
    await secondCustomerFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: otherEmail,
        purpose: 'signup',
        code: issuedOtps.get(`signup::${otherEmail}`),
      }),
    });

    const otherLookup = await secondCustomerFetch(`/api/orders/${custOrderCode}`, { method: 'GET' });
    assert.equal(otherLookup.res.status, 200);
    assert.equal(otherLookup.body.authorized, false);
    assert.equal(otherLookup.body.order, null);
    assert.equal(otherLookup.body.isGuestOrder, false);

    const otherVerify = await secondCustomerFetch(`/api/orders/${custOrderCode}/verify`, {
      method: 'POST',
      body: JSON.stringify({ phone: '09121112233' }),
    });
    assert.equal(otherVerify.res.status, 403);
    assert.equal(otherVerify.body.requiresLogin, true);

    const ownerLookup = await customerFetch(`/api/orders/${custOrderCode}`, { method: 'GET' });
    assert.equal(ownerLookup.res.status, 200);
    assert.equal(ownerLookup.body.authorized, true);
    assert.equal(ownerLookup.body.order.orderCode, custOrderCode);

    // 10. Admin Orders Management, Cancelled Revenue Exclusion, Customers (PII-safe), Stats, Audit Logs, Product Delete
    const adminOrders = await adminFetch('/api/admin/orders', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(adminOrders.res.status, 200);
    assert.equal(adminOrders.body.total, 2);

    const adminOrderDetail = await adminFetch(
      `/api/admin/orders/${custOrderCode}`,
      { method: 'GET' },
      ADMIN_ORIGIN
    );
    assert.equal(adminOrderDetail.res.status, 200);
    assert.equal(adminOrderDetail.body.order.orderCode, custOrderCode);

    const cancelOrder = await adminFetch(
      `/api/admin/orders/${guestOrderCode}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled', adminNote: 'لغو به درخواست مشتری' }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(cancelOrder.res.status, 200);
    assert.equal(cancelOrder.body.order.status, 'cancelled');
    assert.equal(cancelOrder.body.order.adminNote, 'لغو به درخواست مشتری');

    const statsRes = await adminFetch('/api/admin/stats', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(statsRes.res.status, 200);
    assert.equal(statsRes.body.stats.totalOrders, 2);
    assert.equal(statsRes.body.stats.cancelledOrders, 1);
    assert.equal(statsRes.body.stats.preparingOrders, 0);
    // Revenue excludes the cancelled 53.5M guest order and counts only customer's 2.89M charger
    assert.equal(statsRes.body.stats.totalRevenue, 2_890_000);
    assert.equal(statsRes.body.stats.adminUsersCount, 1);

    const customersRes = await adminFetch('/api/admin/customers', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(customersRes.res.status, 200);
    assert.equal(customersRes.body.customers.length, 3);
    for (const c of customersRes.body.customers) {
      assert.equal(c.passwordHash, undefined);
      assert.equal(c.activeSessionIds, undefined);
    }

    const custRecord = customersRes.body.customers.find((c: { email: string }) => c.email === custEmail);
    assert.ok(custRecord);
    const customerDetail = await adminFetch(
      `/api/admin/customers/${custRecord.id}`,
      { method: 'GET' },
      ADMIN_ORIGIN
    );
    assert.equal(customerDetail.res.status, 200);
    assert.equal(customerDetail.body.orders.length, 1);
    assert.equal(customerDetail.body.customer.passwordHash, undefined);

    const deleteProd = await adminFetch('/api/admin/products/pixel-9-pro', { method: 'DELETE' }, ADMIN_ORIGIN);
    assert.equal(deleteProd.res.status, 200);
    assert.equal(deleteProd.body.ok, true);

    // 11. Unlimited Nested Categories, Custom Brands (Huawei), Product Multi-Image & Custom Specs, Avatar & Account Deletion
    const createCat = await adminFetch(
      '/api/admin/categories',
      {
        method: 'POST',
        body: JSON.stringify({
          label: 'گوشی‌های تاشو',
          slug: 'foldables',
          subtitle: 'پرچمداران تاشو',
          parentId: 'phones',
          isActive: true,
          image: '/assets/fold.jpg',
          seoTitle: 'خرید گوشی تاشو | موبایل امیر',
          seoDescription: 'جدیدترین گوشی‌های تاشو',
          sortOrder: 4,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(createCat.res.status, 201);
    assert.equal(createCat.body.category.parentId, 'phones');
    assert.equal(createCat.body.category.seoTitle, 'خرید گوشی تاشو | موبایل امیر');

    const disableCat = await adminFetch(
      '/api/admin/categories/foldables',
      {
        method: 'PATCH',
        body: JSON.stringify({
          label: 'گوشی‌های تاشو',
          slug: 'foldables',
          isActive: false,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(disableCat.res.status, 200);
    assert.equal(disableCat.body.category.isActive, false);

    const publicCats = await guestFetch('/api/categories', { method: 'GET' });
    assert.equal(
      publicCats.body.categories.some((c: { slug: string }) => c.slug === 'foldables'),
      false
    );

    const createBrand = await adminFetch(
      '/api/admin/brands',
      {
        method: 'POST',
        body: JSON.stringify({ name: 'Honor', labelFa: 'آنر', isActive: true }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(createBrand.res.status, 201);
    assert.equal(createBrand.body.brand.name, 'Honor');

    const customSpecProd = await adminFetch(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          id: 'honor-magic6-pro',
          slug: 'honor-magic6-pro',
          nameFa: 'گوشی آنر Magic 6 Pro',
          nameEn: 'Honor Magic 6 Pro',
          brand: 'Honor',
          category: 'phones',
          price: 58_000_000,
          stockCount: 3,
          image: '/img1.jpg',
          images: ['/img1.jpg', '/img2.jpg'],
          customSpecs: [{ label: 'باتری سیلیکون کربن', value: '۵۶۰۰ میلی‌آمپر' }],
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(customSpecProd.res.status, 201);
    assert.equal(customSpecProd.body.product.images.length, 2);
    assert.equal(customSpecProd.body.product.customSpecs[0].label, 'باتری سیلیکون کربن');
    assert.ok(customSpecProd.body.product.priceUpdatedAt);

    // Profile avatar update & customer account deletion
    const validAvatarDataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const avatarRes = await secondCustomerFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        fullName: 'مشتری دیگر',
        phone: '09129998877',
        avatarUrl: validAvatarDataUri,
      }),
    });
    assert.equal(avatarRes.res.status, 200);
    assert.equal(avatarRes.body.user.avatarUrl, validAvatarDataUri);

    const badDelete = await secondCustomerFetch('/api/auth/account', {
      method: 'DELETE',
      body: JSON.stringify({ currentPassword: 'WrongPassword1' }),
    });
    assert.equal(badDelete.res.status, 400);

    const goodDelete = await secondCustomerFetch('/api/auth/account', {
      method: 'DELETE',
      body: JSON.stringify({ currentPassword: 'OtherUser2026!' }),
    });
    assert.equal(goodDelete.res.status, 200);
    assert.equal(goodDelete.body.ok, true);

    const afterDeleteMe = await secondCustomerFetch('/api/auth/me', { method: 'GET' });
    assert.equal(afterDeleteMe.body.authenticated, false);

    const auditLogsRes = await adminFetch('/api/admin/audit-logs', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(auditLogsRes.res.status, 200);
    const actions = auditLogsRes.body.logs.map((l: { action: string }) => l.action);
    assert.ok(actions.includes('product.create'));
    assert.ok(actions.includes('product.update'));
    assert.ok(actions.includes('product.inventory_update'));
    assert.ok(actions.includes('order.status_update'));
    assert.ok(actions.includes('product.delete'));
    assert.ok(actions.includes('category.create'));
    assert.ok(actions.includes('brand.upsert'));
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Supabase adapter handles app_users.role, products CRUD, orders status update, and admin_audit_logs fallback', async () => {
  const userRows = new Map<string, Record<string, unknown>>([
    [
      'admin-uuid-1',
      {
        id: 'admin-uuid-1',
        email: 'owner@codenameamir.ir',
        full_name: 'Amir Admin',
        phone: '09120001111',
        role: 'admin',
        newsletter_opt_in: true,
        email_verified: true,
        two_factor_enabled: false,
        addresses: [],
        wishlist: [],
        active_session_ids: [],
        created_at: new Date().toISOString(),
        last_login_at: new Date().toISOString(),
      },
    ],
  ]);
  const productRows = new Map<string, Record<string, unknown>>();
  const orderRows = new Map<string, Record<string, unknown>>([
    [
      'AMIR-55555',
      {
        order_code: 'AMIR-55555',
        user_id: 'admin-uuid-1',
        customer_name: 'Amir Admin',
        customer_phone: '09120001111',
        city: 'تهران',
        shipping_address: 'تهران',
        postal_code: '1234567890',
        delivery_slot: 'express',
        total_amount: 10_000_000,
        status: 'preparing',
        items: [],
        created_at: new Date().toISOString(),
      },
    ],
  ]);
  const auditRows: Array<Record<string, unknown>> = [];

  const mockSupabase = {
    from(table: string) {
      if (table === 'app_users') {
        return {
          select() {
            return {
              order: async () => ({ data: [...userRows.values()], error: null }),
              eq(field: string, value: string) {
                return {
                  maybeSingle: async () => ({
                    data: [...userRows.values()].find((r) => r[field] === value) || null,
                    error: null,
                  }),
                };
              },
            };
          },
        };
      }

      if (table === 'products') {
        return {
          select() {
            return {
              order: async () => ({ data: [...productRows.values()], error: null }),
              eq(field: string, value: string) {
                return {
                  maybeSingle: async () => ({
                    data: [...productRows.values()].find((r) => r[field] === value) || null,
                    error: null,
                  }),
                };
              },
            };
          },
          insert(row: Record<string, unknown>) {
            productRows.set(String(row.id), row);
            return {
              select: () => ({ single: async () => ({ data: row, error: null }) }),
            };
          },
          update(patch: Record<string, unknown>) {
            return {
              eq(field: string, value: string) {
                const existing = [...productRows.values()].find((r) => r[field] === value);
                const updated = existing ? { ...existing, ...patch } : null;
                if (updated) productRows.set(String(updated.id), updated);
                return {
                  select: () => ({ single: async () => ({ data: updated, error: null }) }),
                };
              },
            };
          },
          delete() {
            return {
              eq: async (field: string, value: string) => {
                for (const [k, v] of productRows.entries()) {
                  if (v[field] === value) productRows.delete(k);
                }
                return { error: null };
              },
            };
          },
        };
      }

      if (table === 'orders') {
        return {
          select() {
            return {
              order: async () => ({ data: [...orderRows.values()], error: null }),
              eq(field: string, value: string) {
                const matched = [...orderRows.values()].filter((r) => r[field] === value);
                return {
                  maybeSingle: async () => ({ data: matched[0] || null, error: null }),
                };
              },
            };
          },
          update(patch: Record<string, unknown>) {
            return {
              eq(field: string, value: string) {
                const existing = [...orderRows.values()].find((r) => r[field] === value);
                const updated = existing ? { ...existing, ...patch } : null;
                if (updated) orderRows.set(String(updated.order_code), updated);
                return {
                  select: () => ({ maybeSingle: async () => ({ data: updated, error: null }) }),
                };
              },
            };
          },
        };
      }

      if (table === 'admin_audit_logs') {
        return {
          insert(row: Record<string, unknown>) {
            // Simulate schema where actor_id/resource_type/metadata exist instead of admin_user_id
            if ('admin_user_id' in row) {
              return {
                select: () => ({
                  single: async () => ({
                    data: null,
                    error: { code: 'PGRST204', message: 'Could not find column admin_user_id' },
                  }),
                }),
              };
            }
            const saved = { id: 'audit-1', created_at: new Date().toISOString(), ...row };
            auditRows.push(saved);
            return {
              select: () => ({ single: async () => ({ data: saved, error: null }) }),
            };
          },
          select() {
            return {
              order: async () => ({ data: auditRows, error: null }),
            };
          },
        };
      }

      throw new Error(`Unexpected table ${table}`);
    },
  } as unknown as SupabaseClient;

  const adapter = createSupabaseAuthStorage(mockSupabase);

  const adminUser = await adapter.findUserByEmail('owner@codenameamir.ir');
  assert.equal(adminUser?.role, 'admin');

  const created = await adapter.createProduct({
    ...DEFAULT_DEV_PRODUCTS[0],
    id: 'supa-test-phone',
    slug: 'supa-test-phone',
    stockCount: 5,
  });
  assert.equal(created.id, 'supa-test-phone');

  const inv = await adapter.updateProductInventory('supa-test-phone', 0, false);
  assert.equal(inv?.inStock, false);
  assert.equal(inv?.stockCount, 0);

  const ordUpdated = await adapter.updateOrderStatus('AMIR-55555', 'shipped', 'ارسال با تیپاکس');
  assert.equal(ordUpdated?.status, 'shipped');
  assert.equal(ordUpdated?.adminNote, 'ارسال با تیپاکس');

  const audit = await adapter.createAuditLog({
    adminUserId: 'admin-uuid-1',
    adminEmail: 'owner@codenameamir.ir',
    action: 'order.status_update',
    entityType: 'order',
    entityId: 'AMIR-55555',
    details: { newStatus: 'shipped', token: 'must-be-stripped' },
  });
  assert.equal(audit.action, 'order.status_update');
  assert.equal(audit.details.token, undefined);

  const listedLogs = await adapter.listAuditLogs();
  assert.equal(listedLogs.total, 1);
  assert.equal(listedLogs.logs[0]?.adminEmail, 'owner@codenameamir.ir');

  // Regression: direct Supabase row with stringified JSON fields, string rating, 300M price, and release_order 100
  productRows.set('old-seed-phone', {
    id: 'old-seed-phone',
    slug: 'old-seed-phone',
    name_fa: 'گوشی قدیمی',
    name_en: 'Old Phone',
    brand: 'Apple',
    category: 'phones',
    price: 90_000_000,
    in_stock: true,
    stock_count: 3,
    release_order: 1,
    created_at: '2026-11-01 10:00:00+00',
  });
  productRows.set('apple-iphone-17-pro-max', {
    id: 'apple-iphone-17-pro-max',
    slug: 'apple-iphone-17-pro-max',
    name_fa: 'گوشی موبایل ایفون 17 پرومکس',
    name_en: 'Apple Iphone 17 PRO MAX',
    brand: 'Apple',
    category: 'phones',
    price: 300000000,
    original_price: 325500000,
    discount_percent: 8,
    in_stock: true,
    stock_count: 10,
    express_delivery: true,
    warranty: '۱۸ ماهه مدیا پردازش + کد رجیستری همتا',
    rating: '4.8',
    review_count: 0,
    specs:
      '{"os": "نسخه رسمی گلوبال", "ram": "۸ گیگ", "camera": "دوربین حرفهای", "battery": "۵۰۰۰ میلیآمپر", "chipset": "پردازنده پرچمدار", "display": "OLED 120Hz", "cameraDetails": "لرزشگیر اپتیکال", "batteryDetails": "فست شارژ", "chipsetDetails": "نسل جدید", "displayDetails": "کیفیت پرچمدار", "storageDefault": "۲۵۶ گیگابایت"}',
    storage_options: '[{"label": "۲۵۶ گیگابایت", "subtitle": "نسخه استاندارد", "priceDelta": 0}]',
    colors: '[{"id": "midnight", "hex": "#1e293b", "name": "مشکی"}]',
    created_at: '2026-11-18 19:40:56.264447+00',
    image_url:
      'https://dkstatics-public.digikala.com/digikala-products/ec57ce03f2a92834058f502174b1a2aeffc9a580_1759666637.jpg',
    color_label: 'مشکی',
    badge_text: '۸٪ تخفیف . پرفروش',
    recommend_percent: 95,
    is_featured_deal: false,
    is_popular: false,
    sales_rank: 100,
    release_order: 100,
  });

  const listed = await adapter.listProducts({ sort: 'newest' });
  assert.equal(listed[0]?.id, 'apple-iphone-17-pro-max');
  assert.equal(listed[0]?.price, 300_000_000);
  assert.equal(listed[0]?.rating, 4.8);
  assert.equal(listed[0]?.specs.os, 'نسخه رسمی گلوبال');
  assert.equal(listed[0]?.specs.ram, '۸ گیگ');
  assert.equal(listed[0]?.colors[0]?.name, 'مشکی');
  assert.equal(listed[0]?.storageOptions[0]?.label, '۲۵۶ گیگابایت');

  const deleted = await adapter.deleteProduct('supa-test-phone');
  assert.equal(deleted, true);
});

test('Supabase storage persists avatarUrl via store_settings fallback when app_users.avatar_url column is missing', async () => {
  const userRows = new Map<string, Record<string, unknown>>([
    [
      'user-avatar-1',
      {
        id: 'user-avatar-1',
        email: 'avatar@codenameamir.ir',
        role: 'customer',
        password_hash: 'hash',
        full_name: 'کاربر آواتار',
        phone: '09120000001',
        is_email_verified: true,
        totp_enabled: false,
        two_factor_method: 'none',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
  ]);
  const settingsRows = new Map<string, Record<string, unknown>>();

  const mockSupabase = {
    from(table: string) {
      if (table === 'app_users') {
        return {
          select() {
            return {
              eq(field: string, value: string) {
                const match = [...userRows.values()].find((r) => r[field] === value) || null;
                return {
                  maybeSingle: async () => ({ data: match, error: null }),
                };
              },
            };
          },
          update(patch: Record<string, unknown>) {
            return {
              eq(field: string, value: string) {
                if ('avatar_url' in patch) {
                  return {
                    select: () => ({
                      single: async () => ({
                        data: null,
                        error: { code: 'PGRST204', message: "Could not find the 'avatar_url' column of 'app_users'" },
                      }),
                    }),
                  };
                }
                const existing = [...userRows.values()].find((r) => r[field] === value);
                const updated = existing ? { ...existing, ...patch } : null;
                if (updated) userRows.set(String(updated.id), updated);
                return {
                  select: () => ({
                    single: async () => ({ data: updated, error: null }),
                  }),
                };
              },
            };
          },
        };
      }

      if (table === 'store_settings') {
        return {
          select() {
            return {
              eq(field: string, value: string) {
                const match = [...settingsRows.values()].find((r) => r[field] === value) || null;
                return {
                  maybeSingle: async () => ({ data: match, error: null }),
                };
              },
            };
          },
          upsert: async (row: Record<string, unknown>) => {
            settingsRows.set(String(row.key), row);
            return { error: null };
          },
          delete() {
            return {
              eq: async (field: string, value: string) => {
                for (const [k, v] of settingsRows.entries()) {
                  if (v[field] === value) settingsRows.delete(k);
                }
                return { error: null };
              },
            };
          },
        };
      }

      throw new Error(`Unexpected table ${table}`);
    },
  } as unknown as SupabaseClient;

  const adapter = createSupabaseAuthStorage(mockSupabase);
  const sampleAvatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const updated = await adapter.updateUser('user-avatar-1', (user) => ({
    ...user,
    avatarUrl: sampleAvatar,
  }));
  assert.equal(updated?.avatarUrl, sampleAvatar);

  // Simulate full browser reload (Ctrl+Shift+R -> fresh GET /api/auth/me -> findUserById)
  const reloaded = await adapter.findUserById('user-avatar-1');
  assert.equal(reloaded?.avatarUrl, sampleAvatar);

  const byEmail = await adapter.findUserByEmail('avatar@codenameamir.ir');
  assert.equal(byEmail?.avatarUrl, sampleAvatar);

  // Removing avatar clears fallback entry
  const cleared = await adapter.updateUser('user-avatar-1', (user) => ({
    ...user,
    avatarUrl: undefined,
  }));
  assert.equal(cleared?.avatarUrl, undefined);
  const afterClear = await adapter.findUserById('user-avatar-1');
  assert.equal(afterClear?.avatarUrl, undefined);
});

test('V3 pure logic: stock movement delta validation, variant privacy stripping, attribute formatting, and variant-aware checkout totals', () => {
  // 1. Stock movement delta checks
  const zeroDelta = applyStockMovementDelta(10, 0, 0);
  assert.equal(zeroDelta.ok, false);
  if (!zeroDelta.ok) assert.equal(zeroDelta.statusCode, 400);

  const negativeStock = applyStockMovementDelta(2, 0, -5);
  assert.equal(negativeStock.ok, false);
  if (!negativeStock.ok) assert.equal(negativeStock.statusCode, 409);

  const belowReserved = applyStockMovementDelta(5, 3, -3);
  assert.equal(belowReserved.ok, false);
  if (!belowReserved.ok) assert.equal(belowReserved.statusCode, 409);

  const validInflow = applyStockMovementDelta(4, 1, 6);
  assert.equal(validInflow.ok, true);
  if (validInflow.ok) assert.equal(validInflow.balanceAfter, 10);

  const validOutflow = applyStockMovementDelta(5, 2, -3);
  assert.equal(validOutflow.ok, true);
  if (validOutflow.ok) assert.equal(validOutflow.balanceAfter, 2);

  // 2. Strip private costPriceToman before exposing variant publicly
  const sampleVariant = DEFAULT_DEV_VARIANTS[0];
  assert.ok(sampleVariant.costPriceToman && sampleVariant.costPriceToman > 0);
  const publicVariant = stripPrivateVariantFields(sampleVariant);
  assert.equal('costPriceToman' in publicVariant, false);
  assert.equal(publicVariant.sku, sampleVariant.sku);
  assert.equal(publicVariant.partNumber, sampleVariant.partNumber);

  // 3. Attribute display formatting
  assert.equal(
    formatAttributeDisplayValue({ dataType: 'number', unit: 'Hz' }, { valueNumber: 120 }),
    '۱۲۰ Hz'
  );
  assert.equal(
    formatAttributeDisplayValue({ dataType: 'boolean' }, { valueBoolean: true }),
    'دارد'
  );
  assert.equal(
    formatAttributeDisplayValue({ dataType: 'text' }, { valueText: 'Apple A18 Pro' }),
    'Apple A18 Pro'
  );

  // 4. Variant-aware order totals resolution
  const variant512 = DEFAULT_DEV_VARIANTS.find((v) => v.id === 'var-16pm-desert-512');
  assert.ok(variant512);
  const productWithVariants = DEFAULT_DEV_PRODUCTS.map((p) =>
    p.id === 'iphone-16-pro-max'
      ? {
          ...p,
          variants: DEFAULT_DEV_VARIANTS.filter((v) => v.productId === 'iphone-16-pro-max').map(
            (v) => ({ ...v, availableStock: 3 })
          ),
        }
      : p
  );

  const computed = calculateOrderTotalsServer({
    items: [
      {
        productId: 'iphone-16-pro-max',
        variantId: variant512.id,
        qty: 2,
      },
    ],
    products: productWithVariants,
  });
  assert.equal(computed.ok, true);
  if (computed.ok) {
    assert.equal(computed.items[0].unitPrice, variant512.priceToman);
    assert.equal(computed.items[0].sku, variant512.sku);
    assert.equal(computed.items[0].partNumber, variant512.partNumber);
    assert.equal(computed.items[0].simType, variant512.simType);
    assert.equal(computed.stockDecrements[0].variantId, variant512.id);
    assert.equal(computed.subtotal, variant512.priceToman * 2);
  }

  const exceededVariantStock = calculateOrderTotalsServer({
    items: [
      {
        productId: 'iphone-16-pro-max',
        sku: variant512.sku,
        qty: 4,
      },
    ],
    products: productWithVariants,
  });
  assert.equal(exceededVariantStock.ok, false);
  if (!exceededVariantStock.ok) assert.equal(exceededVariantStock.statusCode, 409);
});

test('V3 HTTP Integration: public warranties/attributes/variants privacy, RBAC admin CRUD, idempotent stock ledger, and variant checkout stock deduction', async () => {
  const storage = createMemoryAuthStorage();
  const adminPassword = 'V3AdminPassword2026!';
  await storage.createUser({
    email: 'v3-admin@codenameamir.ir',
    fullName: 'مدیر انبار و کاتالوگ',
    phone: '09123334455',
    passwordHash: hashPassword(adminPassword),
    role: 'admin',
  });
  await storage.createUser({
    email: 'v3-customer@codenameamir.ir',
    fullName: 'مشتری تست V3',
    phone: '09126667788',
    passwordHash: hashPassword('V3CustomerPass2026!'),
    role: 'customer',
  });

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: `${STOREFRONT_ORIGIN},${ADMIN_ORIGIN}`,
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'mock_v3' }),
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

  const guest = createSession();
  const customer = createSession();
  const admin = createSession();

  try {
    // 1. Public warranties, attributes, and enriched PDP (no costPriceToman leak!)
    const warrantiesRes = await guest('/api/warranties', { method: 'GET' });
    assert.equal(warrantiesRes.res.status, 200);
    assert.ok(Array.isArray(warrantiesRes.body.warranties) && warrantiesRes.body.warranties.length >= 4);

    const attrsRes = await guest('/api/attributes?category=phones', { method: 'GET' });
    assert.equal(attrsRes.res.status, 200);
    assert.ok(Array.isArray(attrsRes.body.attributes) && attrsRes.body.attributes.length >= 5);

    const pdpRes = await guest('/api/products/iphone-16-pro-max', { method: 'GET' });
    assert.equal(pdpRes.res.status, 200);
    assert.ok(Array.isArray(pdpRes.body.product.variants) && pdpRes.body.product.variants.length >= 2);
    assert.ok(Array.isArray(pdpRes.body.product.attributeValues) && pdpRes.body.product.attributeValues.length >= 5);
    for (const v of pdpRes.body.product.variants) {
      assert.equal(v.costPriceToman, undefined, 'costPriceToman must never be exposed on public PDP');
      assert.ok(v.sku);
      assert.ok(v.partNumber);
    }

    // 2. RBAC enforcement on V3 admin endpoints
    for (const protectedPath of [
      '/api/admin/roles',
      '/api/admin/warranties',
      '/api/admin/attributes',
      '/api/admin/warehouses',
      '/api/admin/warehouse-stock',
      '/api/admin/stock-movements',
    ]) {
      const unauth = await guest(protectedPath, { method: 'GET' }, ADMIN_ORIGIN);
      assert.equal(unauth.res.status, 401, `Expected 401 on ${protectedPath}`);
    }

    const custLogin = await customer('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'v3-customer@codenameamir.ir', password: 'V3CustomerPass2026!' }),
    });
    assert.equal(custLogin.res.status, 200);

    const custWh = await customer('/api/admin/warehouses', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(custWh.res.status, 403);
    const custMove = await customer('/api/admin/stock-movements', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(custMove.res.status, 403);

    // 3. Admin login & V3 management endpoints
    const adminLogin = await admin(
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({ email: 'v3-admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    const rolesRes = await admin('/api/admin/roles', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(rolesRes.res.status, 200);
    assert.ok(rolesRes.body.roles.some((r: { name: string }) => r.name === 'warehouse_manager'));

    // Warranty CRUD
    const newWarranty = await admin(
      '/api/admin/warranties',
      {
        method: 'POST',
        body: JSON.stringify({
          providerName: 'گارانتی تست الماس',
          durationMonths: 24,
          coverageFa: 'پوشش ۲۴ ماهه سخت‌افزار و نرم‌افزار',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(newWarranty.res.status, 201);
    const createdWarrantyId = newWarranty.body.warranty.id as string;

    const patchWarranty = await admin(
      `/api/admin/warranties/${createdWarrantyId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ durationMonths: 36 }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(patchWarranty.res.status, 200);
    assert.equal(patchWarranty.body.warranty.durationMonths, 36);

    // Attribute create & product attribute assignment
    const newAttr = await admin(
      '/api/admin/attributes',
      {
        method: 'POST',
        body: JSON.stringify({
          code: 'usb_port',
          nameFa: 'درگاه اتصال',
          nameEn: 'USB Port',
          dataType: 'text',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(newAttr.res.status, 201);
    const createdAttrId = newAttr.body.attribute.id as string;

    const setAttrs = await admin(
      '/api/admin/products/iphone-16-pro-max/attributes',
      {
        method: 'PUT',
        body: JSON.stringify({
          values: [
            { attributeId: 'attr-chipset', valueText: 'Apple A18 Pro (3nm)' },
            { attributeId: createdAttrId, valueText: 'USB-C 3.2 Gen 2' },
          ],
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(setAttrs.res.status, 200);
    assert.equal(setAttrs.body.attributeValues.length, 2);

    // Admin variant create (costPriceToman visible to admin, hidden on public PDP)
    const createVariant = await admin(
      '/api/admin/products/iphone-16-pro-max/variants',
      {
        method: 'POST',
        body: JSON.stringify({
          sku: 'APL-16PM-1TB-WHT-ZAA',
          colorNameFa: 'تیتانیوم سفید',
          colorHex: '#f1f5f9',
          storage: '۱ ترابایت',
          ram: '۸ گیگابایت',
          partNumber: 'ZA/A',
          simType: 'دو سیم‌کارت فیزیکی (CH/ZA)',
          warrantyId: createdWarrantyId,
          priceToman: 124_000_000,
          costPriceToman: 112_000_000,
          isPublished: true,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(createVariant.res.status, 201);
    assert.equal(createVariant.body.variant.costPriceToman, 112_000_000);
    const createdVariantId = createVariant.body.variant.id as string;

    const adminProdDetail = await admin('/api/admin/products/iphone-16-pro-max', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(adminProdDetail.res.status, 200);
    const adminCreatedVar = adminProdDetail.body.product.variants.find(
      (v: { id: string }) => v.id === createdVariantId
    );
    assert.equal(adminCreatedVar.costPriceToman, 112_000_000);

    // Public PDP sees the new variant but without costPriceToman
    const publicPdpAfter = await guest('/api/products/iphone-16-pro-max', { method: 'GET' });
    const pubCreatedVar = publicPdpAfter.body.product.variants.find(
      (v: { id: string }) => v.id === createdVariantId
    );
    assert.ok(pubCreatedVar);
    assert.equal(pubCreatedVar.costPriceToman, undefined);

    // 4. Warehouses & idempotent Stock Movement Ledger
    const whRes = await admin('/api/admin/warehouses', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(whRes.res.status, 200);
    assert.ok(whRes.body.warehouses.some((w: { code: string }) => w.code === 'WH-THR-CENTRAL'));

    const inflow1 = await admin(
      '/api/admin/stock-movements',
      {
        method: 'POST',
        body: JSON.stringify({
          warehouseId: 'wh-thr-central',
          variantId: createdVariantId,
          movementType: 'purchase_inflow',
          quantityChange: 5,
          referenceType: 'purchase_order',
          referenceId: 'PO-2026-001',
          noteFa: 'ورود محموله اولیه ۱ ترابایت',
          idempotencyKey: 'po-2026-001-1tb',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(inflow1.res.status, 201);
    assert.equal(inflow1.body.deduplicated, false);
    assert.equal(inflow1.body.stock.quantityOnHand, 5);
    assert.equal(inflow1.body.movement.balanceAfter, 5);

    // Duplicate idempotencyKey -> 200 deduplicated without double-applying!
    const inflowDup = await admin(
      '/api/admin/stock-movements',
      {
        method: 'POST',
        body: JSON.stringify({
          warehouseId: 'wh-thr-central',
          variantId: createdVariantId,
          movementType: 'purchase_inflow',
          quantityChange: 5,
          idempotencyKey: 'po-2026-001-1tb',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(inflowDup.res.status, 200);
    assert.equal(inflowDup.body.deduplicated, true);
    assert.equal(inflowDup.body.stock.quantityOnHand, 5);

    // Excessive outflow -> 409 Conflict without mutating stock
    const badOutflow = await admin(
      '/api/admin/stock-movements',
      {
        method: 'POST',
        body: JSON.stringify({
          warehouseId: 'wh-thr-central',
          variantId: createdVariantId,
          movementType: 'inventory_adjustment',
          quantityChange: -999,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(badOutflow.res.status, 409);

    const stockCheck = await admin(
      `/api/admin/warehouse-stock?variantId=${createdVariantId}`,
      { method: 'GET' },
      ADMIN_ORIGIN
    );
    assert.equal(stockCheck.res.status, 200);
    assert.equal(stockCheck.body.stock[0].quantityOnHand, 5);

    // 5. Checkout integration with variantId deducts warehouse_stock & writes order_sale movement
    const stockBeforeOrder = await admin(
      '/api/admin/warehouse-stock?warehouseId=wh-thr-central&variantId=var-16pm-desert-256',
      { method: 'GET' },
      ADMIN_ORIGIN
    );
    assert.equal(stockBeforeOrder.res.status, 200);
    const qtyBefore = stockBeforeOrder.body.stock[0].quantityOnHand as number;

    const variantOrder = await guest('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار نسخه ZA/A',
        customerPhone: '09128889900',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، نبش پارک ساعی، پلاک ۱۲',
        postalCode: '1511912345',
        deliverySlot: 'express',
        items: [
          {
            productId: 'iphone-16-pro-max',
            variantId: 'var-16pm-desert-256',
            qty: 1,
          },
        ],
      }),
    });
    assert.equal(variantOrder.res.status, 201);
    assert.equal(variantOrder.body.order.items[0].sku, 'APL-16PM-256-DSRT-ZAA');
    assert.equal(variantOrder.body.order.items[0].partNumber, 'ZA/A');
    const orderCode = variantOrder.body.order.orderCode as string;

    const stockAfterOrder = await admin(
      '/api/admin/warehouse-stock?warehouseId=wh-thr-central&variantId=var-16pm-desert-256',
      { method: 'GET' },
      ADMIN_ORIGIN
    );
    assert.equal(stockAfterOrder.body.stock[0].quantityOnHand, qtyBefore - 1);

    const movementsAfter = await admin(
      '/api/admin/stock-movements?variantId=var-16pm-desert-256',
      { method: 'GET' },
      ADMIN_ORIGIN
    );
    assert.equal(movementsAfter.res.status, 200);
    assert.ok(
      movementsAfter.body.movements.some(
        (m: { movementType: string; referenceId?: string; quantityChange: number }) =>
          m.movementType === 'order_sale' &&
          m.referenceId === orderCode &&
          m.quantityChange === -1
      )
    );

    // Cleanup delete checks
    const delVar = await admin(`/api/admin/variants/${createdVariantId}`, { method: 'DELETE' }, ADMIN_ORIGIN);
    assert.equal(delVar.res.status, 200);
    const delAttr = await admin(`/api/admin/attributes/${createdAttrId}`, { method: 'DELETE' }, ADMIN_ORIGIN);
    assert.equal(delAttr.res.status, 200);
    const delWar = await admin(`/api/admin/warranties/${createdWarrantyId}`, { method: 'DELETE' }, ADMIN_ORIGIN);
    assert.equal(delWar.res.status, 200);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Phase 2: trust proxy IP rate limit isolation, city shipping, server cart, verified/moderated reviews, and order cancel', async () => {
  const storage = createMemoryAuthStorage();
  const issuedOtps = new Map<string, string>();
  const adminPassword = 'AdminSecret2026!';
  await storage.createUser({
    email: 'admin@codenameamir.ir',
    fullName: 'مدیر کل فروشگاه',
    phone: '09120009999',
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
    onOtpIssued: ({ email, purpose, code }) => {
      issuedOtps.set(`${purpose}::${email}`, code);
    },
    sendEmail: async () => ({
      sent: true,
      provider: 'resend',
      emailId: 'mock_email_phase2',
    }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const createClient = () => {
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

  try {
    const guest = createClient();
    const customer = createClient();
    const otherCustomer = createClient();
    const admin = createClient();

    const adminLogin = await admin(
      '/api/auth/login-password',
      {
        method: 'POST',
        headers: { 'X-Forwarded-For': '198.51.100.1' },
        body: JSON.stringify({ email: 'admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    // Sign up two distinct customers
    const signupCust = async (client: ReturnType<typeof createClient>, email: string, name: string, ip: string) => {
      const otp = await client('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'X-Forwarded-For': ip },
        body: JSON.stringify({
          email,
          purpose: 'signup',
          fullName: name,
          phone: '09121112233',
          password: 'UserPass#2026',
        }),
      });
      assert.equal(otp.res.status, 200);
      const code = issuedOtps.get(`signup::${email}`);
      assert.ok(code);
      const verify = await client('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'X-Forwarded-For': ip },
        body: JSON.stringify({
          email,
          purpose: 'signup',
          code,
        }),
      });
      assert.equal(verify.res.status, 200);
    };

    await signupCust(customer, 'phase2cust1@codenameamir.ir', 'مشتری فاز دو', '198.51.100.2');
    await signupCust(otherCustomer, 'phase2cust2@codenameamir.ir', 'مشتری دوم', '198.51.100.3');

    // 1. Trust proxy IP isolation check on strict rate-limited route
    const authProbe = createClient();
    for (let i = 0; i < 10; i++) {
      const attempt = await authProbe('/api/auth/login-password', {
        method: 'POST',
        headers: { 'X-Forwarded-For': '203.0.113.55' },
        body: JSON.stringify({ email: 'phase2cust1@codenameamir.ir', password: 'WrongPassword#1' }),
      });
      assert.equal(attempt.res.status, 401);
    }
    const blocked11th = await authProbe('/api/auth/login-password', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '203.0.113.55' },
      body: JSON.stringify({ email: 'phase2cust1@codenameamir.ir', password: 'WrongPassword#1' }),
    });
    assert.equal(blocked11th.res.status, 429);

    const differentIpAttempt = await authProbe('/api/auth/login-password', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '203.0.113.99' },
      body: JSON.stringify({ email: 'phase2cust1@codenameamir.ir', password: 'UserPass#2026' }),
    });
    assert.equal(differentIpAttempt.res.status, 200);

    // 2. City-based shipping fees & separate discount breakdown
    const lowProdRes = await admin(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          id: 'low-fee-cable',
          slug: 'low-fee-cable',
          nameFa: 'کابل تست ارسال',
          nameEn: 'Shipping Test Cable',
          brand: 'Anker',
          category: 'chargers',
          price: 400_000,
          originalPrice: 500_000,
          stockCount: 10,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(lowProdRes.res.status, 201);

    // Non-Tehran address requesting 'express' -> auto-forced to 'standard' (95,000 fee)
    const shirazOrder = await customer('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار شیراز',
        customerPhone: '09171112233',
        city: 'شیراز',
        shippingAddress: 'خیابان زند، کوچه چهارم، پلاک ۱۱',
        postalCode: '7135712345',
        deliverySlot: 'express',
        items: [{ productId: 'low-fee-cable', qty: 1 }],
      }),
    });
    assert.equal(shirazOrder.res.status, 201);
    assert.equal(shirazOrder.body.order.deliverySlot, 'standard');
    assert.equal(shirazOrder.body.order.shippingCost, 95_000);
    assert.equal(shirazOrder.body.order.productDiscount, 100_000);
    assert.equal(shirazOrder.body.order.couponDiscount, 0);
    assert.equal(shirazOrder.body.order.totalAmount, 495_000);

    // Tehran express below threshold -> 150,000 fee
    const tehranOrder = await guest('/api/orders', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.7' },
      body: JSON.stringify({
        customerName: 'مهمان تهران',
        customerPhone: '09128881122',
        email: 'guest.receipt@codenameamir.ir',
        city: 'تهران',
        shippingAddress: 'خیابان شریعتی، کوچه پنجم، پلاک ۸',
        postalCode: '1939511223',
        deliverySlot: 'express',
        items: [{ productId: 'low-fee-cable', qty: 1 }],
      }),
    });
    assert.equal(tehranOrder.res.status, 201);
    assert.equal(tehranOrder.body.order.deliverySlot, 'express');
    assert.equal(tehranOrder.body.order.shippingCost, 150_000);
    assert.equal(tehranOrder.body.order.customerEmail, 'guest.receipt@codenameamir.ir');
    const guestCancelCode = tehranOrder.body.order.orderCode as string;
    const guestToken = tehranOrder.body.trackingToken as string;

    // Invalid guest email rejected cleanly
    const badEmailOrder = await guest('/api/orders', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.8' },
      body: JSON.stringify({
        customerName: 'مهمان ایمیل نامعتبر',
        customerPhone: '09128881123',
        email: 'not-an-email',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، پلاک ۴۰، واحد ۳',
        postalCode: '1511912346',
        items: [{ productId: 'low-fee-cable', qty: 1 }],
      }),
    });
    assert.equal(badEmailOrder.res.status, 400);

    // 3. Server-side cart persistence & merge
    const putCart = await customer('/api/auth/cart', {
      method: 'PUT',
      body: JSON.stringify({
        items: [{ productId: 'low-fee-cable', qty: 2, colorName: 'مشکی', storageLabel: '۱.۸ متر' }],
      }),
    });
    assert.equal(putCart.res.status, 200);
    assert.equal(putCart.body.items.length, 1);
    assert.equal(putCart.body.items[0].qty, 2);

    const mergeCart = await customer('/api/auth/cart/merge', {
      method: 'POST',
      body: JSON.stringify({
        items: [
          {
            key: putCart.body.items[0].key,
            productId: 'low-fee-cable',
            qty: 1,
            colorName: 'مشکی',
            storageLabel: '۱.۸ متر',
          },
          {
            productId: 'iphone-16-pro-max',
            qty: 1,
          },
        ],
      }),
    });
    assert.equal(mergeCart.res.status, 200);
    assert.equal(mergeCart.body.items.length, 2);
    const mergedCable = mergeCart.body.items.find((i: { productId: string }) => i.productId === 'low-fee-cable');
    assert.equal(mergedCable.qty, 3);

    // 4. Verified buyer review + moderation + rating recalculation
    const shirazOrderCode = shirazOrder.body.order.orderCode as string;
    const deliverRes = await admin(
      `/api/admin/orders/${shirazOrderCode}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'delivered' }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(deliverRes.res.status, 200);

    const verifiedReviewRes = await customer('/api/products/low-fee-cable/reviews', {
      method: 'POST',
      body: JSON.stringify({
        author: 'مشتری تحویل گرفته',
        rating: 2,
        comment: 'کابل خوب است ولی کمی سفت است و بسته‌بندی متوسط بود.',
      }),
    });
    assert.equal(verifiedReviewRes.res.status, 201);
    assert.equal(verifiedReviewRes.body.review.verified, true);
    assert.equal(verifiedReviewRes.body.review.isApproved, false);
    const revId = verifiedReviewRes.body.review.id as string;

    // Hidden publicly until approved
    const pubBeforeApprove = await guest('/api/products/low-fee-cable', { method: 'GET' });
    assert.equal(
      pubBeforeApprove.body.reviews.some((r: { id: string }) => r.id === revId),
      false
    );

    const approveRes = await admin(
      `/api/admin/reviews/${revId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isApproved: true }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(approveRes.res.status, 200);
    assert.equal(approveRes.body.review.isApproved, true);

    const pubAfterApprove = await guest('/api/products/low-fee-cable', { method: 'GET' });
    assert.equal(
      pubAfterApprove.body.reviews.some((r: { id: string }) => r.id === revId),
      true
    );
    assert.equal(pubAfterApprove.body.product.reviewCount, 1);
    assert.equal(pubAfterApprove.body.product.rating, 2);

    // 5. Customer & guest order cancellation rules
    // Delivered order cannot be cancelled
    const cancelDelivered = await customer(`/api/orders/${shirazOrderCode}/cancel`, {
      method: 'POST',
    });
    assert.equal(cancelDelivered.res.status, 409);

    // Unauthorized customer cannot cancel guest order
    const forbiddenCancel = await otherCustomer(`/api/orders/${guestCancelCode}/cancel`, {
      method: 'POST',
    });
    assert.equal(forbiddenCancel.res.status, 403);

    // Guest with valid tracking token cancels preparing order and restores stock
    const validGuestCancel = await guest(`/api/orders/${guestCancelCode}/cancel`, {
      method: 'POST',
      headers: { 'X-Order-Tracking-Token': guestToken },
    });
    assert.equal(validGuestCancel.res.status, 200);
    assert.equal(validGuestCancel.body.order.status, 'cancelled');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err?: Error) => (err ? reject(err) : resolve()))
    );
  }
});

test('Phase 3: Server pagination, dynamic attributes, back-in-stock alerts + restock trigger, notifications, support ticket history & Q&A', async () => {
  const storage = createMemoryAuthStorage();
  const issuedOtps = new Map<string, string>();
  const sentEmails: Array<{ to: string; subject: string; html?: string; text?: string }> = [];

  const adminPassword = 'AdminSecret2026!';
  await storage.createUser({
    email: 'admin@codenameamir.ir',
    fullName: 'مدیر کل فروشگاه',
    phone: '09120009999',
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
    onOtpIssued: ({ email, purpose, code }) => {
      issuedOtps.set(`${purpose}::${email}`, code);
    },
    sendEmail: async (payload) => {
      sentEmails.push({
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
      });
      return {
        sent: true,
        provider: 'resend',
        emailId: `mock_email_p3_${sentEmails.length}`,
      };
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const createClient = () => {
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

  try {
    const guest = createClient();
    const customer = createClient();
    const otherCustomer = createClient();
    const admin = createClient();

    const adminLogin = await admin(
      '/api/auth/login-password',
      {
        method: 'POST',
        headers: { 'X-Forwarded-For': '198.51.101.1' },
        body: JSON.stringify({ email: 'admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    const signupCust = async (
      client: ReturnType<typeof createClient>,
      email: string,
      name: string,
      phone: string,
      ip: string
    ) => {
      const otp = await client('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'X-Forwarded-For': ip },
        body: JSON.stringify({
          email,
          purpose: 'signup',
          fullName: name,
          phone,
          password: 'Phase3User#2026',
        }),
      });
      assert.equal(otp.res.status, 200);
      const code = issuedOtps.get(`signup::${email}`);
      assert.ok(code);
      const verify = await client('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'X-Forwarded-For': ip },
        body: JSON.stringify({ email, purpose: 'signup', code }),
      });
      assert.equal(verify.res.status, 200);
    };

    await signupCust(customer, 'phase3.user1@codenameamir.ir', 'کاربر اول فاز سه', '09123334455', '198.51.101.2');
    await signupCust(otherCustomer, 'phase3.user2@codenameamir.ir', 'کاربر دوم فاز سه', '09123334466', '198.51.101.3');

    // 1. Server-side pagination + backward-compatible unpaginated response + biggest_discount + editorialReview + attr filter
    const allUnpaginated = await guest('/api/products', { method: 'GET' });
    assert.equal(allUnpaginated.res.status, 200);
    assert.equal(allUnpaginated.body.page, undefined);
    assert.ok(allUnpaginated.body.total >= 5);

    const page1 = await guest('/api/products?page=1&limit=3&sort=biggest_discount', { method: 'GET' });
    assert.equal(page1.res.status, 200);
    assert.equal(page1.body.products.length, 3);
    assert.equal(page1.body.page, 1);
    assert.equal(page1.body.limit, 3);
    assert.ok(page1.body.totalPages >= 2);

    const page2 = await guest('/api/products?page=2&limit=3&sort=biggest_discount', { method: 'GET' });
    assert.equal(page2.res.status, 200);
    assert.equal(page2.body.page, 2);
    assert.notEqual(page2.body.products[0]?.id, page1.body.products[0]?.id);

    // Create out-of-stock product with editorialReview & attributes to test dynamic filter + stock alert trigger
    const oosProd = await admin(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          id: 'p3-restock-phone',
          slug: 'p3-restock-phone',
          nameFa: 'گوشی تست شارژ موجودی فاز ۳',
          nameEn: 'Phase3 Restock Phone',
          brand: 'Nothing',
          category: 'phones',
          price: 38_000_000,
          originalPrice: 42_000_000,
          stockCount: 0,
          inStock: false,
          editorialReview: 'پاراگراف اول نقد تخصصی\nپاراگراف دوم بررسی باتری',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(oosProd.res.status, 201);
    assert.match(oosProd.body.product.editorialReview, /نقد تخصصی/);

    // Set structured attribute values on the product so attr_ filter can match it
    const attrsRes = await guest('/api/attributes', { method: 'GET' });
    assert.equal(attrsRes.res.status, 200);
    const hzAttr = attrsRes.body.attributes.find((a: { code: string }) => a.code === 'refresh_rate');
    assert.ok(hzAttr);
    const setAttrs = await admin(
      '/api/admin/products/p3-restock-phone/attributes',
      {
        method: 'PUT',
        body: JSON.stringify({
          values: [{ attributeId: hzAttr.id, valueNumber: 165 }],
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(setAttrs.res.status, 200);

    const attrFiltered = await guest('/api/products?attr_refresh_rate=165&page=1&limit=10', { method: 'GET' });
    assert.equal(attrFiltered.res.status, 200);
    assert.deepEqual(
      attrFiltered.body.products.map((p: { id: string }) => p.id),
      ['p3-restock-phone']
    );

    // 2. Back-in-stock alerts (authenticated + guest) & restock trigger
    const custAlert = await customer('/api/stock-alerts', {
      method: 'POST',
      body: JSON.stringify({ productId: 'p3-restock-phone' }),
    });
    assert.equal(custAlert.res.status, 201);

    const guestAlert = await guest('/api/stock-alerts', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.101.9' },
      body: JSON.stringify({
        productId: 'p3-restock-phone',
        email: 'guest.alert@codenameamir.ir',
      }),
    });
    assert.equal(guestAlert.res.status, 201);

    const myAlertsBefore = await customer('/api/stock-alerts', { method: 'GET' });
    assert.equal(myAlertsBefore.res.status, 200);
    assert.ok(myAlertsBefore.body.productIds.includes('p3-restock-phone'));

    // Restock 0 -> 5 via Admin inventory endpoint triggers email + in-app notification!
    sentEmails.length = 0;
    const restockRes = await admin(
      '/api/admin/products/p3-restock-phone/inventory',
      {
        method: 'PATCH',
        body: JSON.stringify({ stockCount: 5, inStock: true }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(restockRes.res.status, 200);
    assert.equal(restockRes.body.product.stockCount, 5);

    const backInStockEmails = sentEmails.filter((e) => e.subject.includes('موجود شد'));
    assert.equal(backInStockEmails.length, 2);
    assert.ok(backInStockEmails.some((e) => e.to === 'phase3.user1@codenameamir.ir'));
    assert.ok(backInStockEmails.some((e) => e.to === 'guest.alert@codenameamir.ir'));

    // Notification Center checks & cross-user ownership isolation
    const notifsRes = await customer('/api/notifications', { method: 'GET' });
    assert.equal(notifsRes.res.status, 200);
    assert.equal(notifsRes.body.unreadCount, 1);
    assert.equal(notifsRes.body.notifications[0].type, 'stock_alert');
    assert.equal(notifsRes.body.notifications[0].link, '/product/p3-restock-phone');
    const notifId = notifsRes.body.notifications[0].id as string;

    const otherMarkRead = await otherCustomer(`/api/notifications/${notifId}/read`, {
      method: 'PATCH',
    });
    assert.equal(otherMarkRead.res.status, 404);

    const markOneRead = await customer(`/api/notifications/${notifId}/read`, { method: 'PATCH' });
    assert.equal(markOneRead.res.status, 200);
    assert.equal(markOneRead.body.notification.isRead, true);

    const deleteNotif = await customer(`/api/notifications/${notifId}`, { method: 'DELETE' });
    assert.equal(deleteNotif.res.status, 200);

    // 3. Support ticket history linked to authenticated customer
    const ticketRes = await customer('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'کاربر اول فاز سه',
        phone: '09123334455',
        department: 'پشتیبانی فنی',
        orderCode: 'AMIR-12345',
        message: 'لطفاً وضعیت فعال‌سازی گارانتی دستگاه را بررسی بفرمایید.',
      }),
    });
    assert.equal(ticketRes.res.status, 201);

    const myTickets = await customer('/api/support-tickets/mine', { method: 'GET' });
    assert.equal(myTickets.res.status, 200);
    assert.equal(myTickets.body.tickets.length, 1);
    assert.equal(myTickets.body.tickets[0].ticketCode, ticketRes.body.ticket.ticketCode);
    assert.equal(myTickets.body.tickets[0].status, 'open');

    const otherTickets = await otherCustomer('/api/support-tickets/mine', { method: 'GET' });
    assert.equal(otherTickets.res.status, 200);
    assert.equal(otherTickets.body.tickets.length, 0);

    // 4. Product Q&A create (hidden pending moderation) + admin approve & answer
    const qPost = await customer('/api/products/p3-restock-phone/questions', {
      method: 'POST',
      body: JSON.stringify({
        authorName: 'کاربر اول فاز سه',
        question: 'آیا این مدل با رجیستری رسمی همتا و آداپتور اورجینال عرضه می‌شود؟',
      }),
    });
    assert.equal(qPost.res.status, 201);
    assert.equal(qPost.body.pendingApproval, true);
    assert.equal(qPost.body.question.isApproved, false);
    const qId = qPost.body.question.id as string;

    const qListBeforeApprove = await guest('/api/products/p3-restock-phone/questions', { method: 'GET' });
    assert.equal(qListBeforeApprove.res.status, 200);
    assert.equal(qListBeforeApprove.body.questions.length, 0);

    const qAnswer = await admin(
      `/api/admin/questions/${qId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          answer: 'بله، تمامی دستگاه‌ها دارای کد رجیستری همتا و پلمپ رسمی هستند.',
          isApproved: true,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(qAnswer.res.status, 200);
    assert.match(qAnswer.body.question.answer, /همتا/);

    const qList = await guest('/api/products/p3-restock-phone/questions', { method: 'GET' });
    assert.equal(qList.res.status, 200);
    assert.equal(qList.body.questions.length, 1);
    assert.match(qList.body.questions[0].answer, /همتا/);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err?: Error) => (err ? reject(err) : resolve()))
    );
  }
});

test('Phase 4 HTTP Integration: Blog list filtering, search, pagination, and detail with related posts', async () => {
  const storage = createMemoryAuthStorage();
  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: `${STOREFRONT_ORIGIN},${ADMIN_ORIGIN}`,
    },
    storage,
    disableVite: true,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Default paginated list returns 4 seeded articles & categories
    const listRes = await fetch(`${baseUrl}/api/blog?page=1&limit=2`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.total, 4);
    assert.equal(listBody.totalPages, 2);
    assert.equal(listBody.posts.length, 2);
    assert.ok(Array.isArray(listBody.categories) && listBody.categories.length >= 3);

    // 2. Category filter + search query
    const catRes = await fetch(
      `${baseUrl}/api/blog?category=${encodeURIComponent('راهنمای خرید')}`
    );
    assert.equal(catRes.status, 200);
    const catBody = await catRes.json();
    assert.equal(catBody.posts.length, 1);
    assert.equal(catBody.posts[0].slug, 'fast-charging-gan-cable-buying-guide');

    const qRes = await fetch(`${baseUrl}/api/blog?q=${encodeURIComponent('همتا')}`);
    assert.equal(qRes.status, 200);
    const qBody = await qRes.json();
    assert.ok(qBody.posts.some((p: { slug: string }) => p.slug === 'hamta-registry-and-original-seal-checklist'));

    // 3. Detail endpoint returns article & related posts
    const detailRes = await fetch(
      `${baseUrl}/api/blog/iphone-16-pro-max-vs-s24-ultra-camera`
    );
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(detailBody.post.slug, 'iphone-16-pro-max-vs-s24-ultra-camera');
    assert.ok(Array.isArray(detailBody.relatedPosts));
    assert.ok(detailBody.relatedPosts.length >= 1 && detailBody.relatedPosts.length <= 3);
    assert.equal(
      detailBody.relatedPosts.some((r: { slug: string }) => r.slug === detailBody.post.slug),
      false
    );

    // 4. Unknown slug returns 404
    const missingRes = await fetch(`${baseUrl}/api/blog/non-existent-slug`);
    assert.equal(missingRes.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err?: Error) => (err ? reject(err) : resolve()))
    );
  }
});

test('Storefront hardening: atomic checkout race, idempotency, cancel rollback, coupons, duplicate reviews, newsletter, facets, sitemap & CSRF', async () => {
  const storage = createMemoryAuthStorage({
    seedCoupons: [
      {
        code: 'EXPIRED-TEST',
        discountType: 'fixed',
        discountValue: 500_000,
        isActive: true,
        expiresAt: '2020-01-01T00:00:00Z',
      },
      {
        code: 'FUTURE-TEST',
        discountType: 'fixed',
        discountValue: 500_000,
        isActive: true,
        startsAt: '2099-01-01T00:00:00Z',
      },
      {
        code: 'ONCE-PER-USER',
        discountType: 'fixed',
        discountValue: 300_000,
        isActive: true,
        usageLimit: 5,
        perUserLimit: 1,
      },
    ],
  });
  const issuedOtps = new Map<string, string>();
  const adminPassword = 'HardeningAdmin2026!';
  await storage.createUser({
    email: 'hardening-admin@codenameamir.ir',
    fullName: 'مدیر تست سخت‌سازی',
    phone: '09120007777',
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
    onOtpIssued: ({ email, purpose, code }) => {
      issuedOtps.set(`${purpose}::${email}`, code);
    },
    sendEmail: async () => ({
      sent: true,
      provider: 'resend',
      emailId: 'mock_hardening_email',
    }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const createClient = () => {
    const jar = createCookieJar();
    return async (
      path: string,
      init: RequestInit = {},
      origin: string | null = STOREFRONT_ORIGIN
    ) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        'X-Requested-With': 'XMLHttpRequest',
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

  try {
    const guest = createClient();
    const customer = createClient();
    const admin = createClient();

    const adminLogin = await admin(
      '/api/auth/login-password',
      {
        method: 'POST',
        headers: { 'X-Forwarded-For': '198.51.110.1' },
        body: JSON.stringify({ email: 'hardening-admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    // Signup authenticated customer
    const custEmail = 'hardening-cust@codenameamir.ir';
    const otpReq = await customer('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.110.2' },
      body: JSON.stringify({
        email: custEmail,
        purpose: 'signup',
        fullName: 'خریدار تست سخت‌سازی',
        phone: '09124445566',
        password: 'HardeningUser#2026',
      }),
    });
    assert.equal(otpReq.res.status, 200);
    const code = issuedOtps.get(`signup::${custEmail}`);
    assert.ok(code);
    const otpVerify = await customer('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.110.2' },
      body: JSON.stringify({ email: custEmail, purpose: 'signup', code }),
    });
    assert.equal(otpVerify.res.status, 200);

    // Seed limited-stock product (stock=1) & healthy-stock product (stock=5)
    const p1 = await admin(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          id: 'race-phone-1',
          slug: 'race-phone-1',
          nameFa: 'گوشی تست رقابت موجودی',
          nameEn: 'Race Phone 1',
          brand: 'Samsung',
          category: 'phones',
          price: 25_000_000,
          stockCount: 1,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(p1.res.status, 201);

    const p2 = await admin(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          id: 'rollback-cable-2',
          slug: 'rollback-cable-2',
          nameFa: 'کابل تست بازگشت موجودی',
          nameEn: 'Rollback Cable 2',
          brand: 'Anker',
          category: 'chargers',
          price: 1_500_000,
          stockCount: 5,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(p2.res.status, 201);

    // 1. Multi-item partial failure: rollback-cable-2 must remain at stock 5 if race-phone-1 qty 2 exceeds stock 1
    const multiFail = await guest('/api/orders', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.110.10' },
      body: JSON.stringify({
        customerName: 'خریدار تست رول‌بک',
        customerPhone: '09125550001',
        city: 'تهران',
        shippingAddress: 'خیابان آزادی، پلاک ۱۵، واحد ۱',
        postalCode: '1311111111',
        items: [
          { productId: 'rollback-cable-2', qty: 2 },
          { productId: 'race-phone-1', qty: 2 },
        ],
      }),
    });
    assert.equal(multiFail.res.status, 409);
    const cableAfterFail = await guest('/api/products/rollback-cable-2', { method: 'GET' });
    assert.equal(cableAfterFail.body.product.stockCount, 5);

    // 2. Concurrent checkout race on stock=1 product: 1 succeeds (201), 1 fails (409), stock ends at 0
    const racePayload = (phone: string) =>
      JSON.stringify({
        customerName: 'خریدار همزمان',
        customerPhone: phone,
        city: 'تهران',
        shippingAddress: 'خیابان انقلاب، پلاک ۲۰، واحد ۴',
        postalCode: '1311111112',
        items: [{ productId: 'race-phone-1', qty: 1 }],
      });
    const [raceA, raceB] = await Promise.all([
      guest('/api/orders', {
        method: 'POST',
        headers: { 'X-Forwarded-For': '198.51.110.11' },
        body: racePayload('09125550002'),
      }),
      guest('/api/orders', {
        method: 'POST',
        headers: { 'X-Forwarded-For': '198.51.110.12' },
        body: racePayload('09125550003'),
      }),
    ]);
    const statuses = [raceA.res.status, raceB.res.status].sort();
    assert.deepEqual(statuses, [201, 409]);
    const winner = raceA.res.status === 201 ? raceA : raceB;
    const raceProdAfter = await guest('/api/products/race-phone-1', { method: 'GET' });
    assert.equal(raceProdAfter.body.product.stockCount, 0);
    assert.equal(raceProdAfter.body.product.inStock, false);

    // 3. Cancel order restores stock atomically; repeat cancel returns 409
    const winnerCode = winner.body.order.orderCode as string;
    const winnerToken = winner.body.trackingToken as string;
    const cancel1 = await guest(`/api/orders/${winnerCode}/cancel`, {
      method: 'POST',
      headers: { 'X-Order-Tracking-Token': winnerToken },
    });
    assert.equal(cancel1.res.status, 200);
    assert.equal(cancel1.body.order.status, 'cancelled');

    const raceProdRestored = await guest('/api/products/race-phone-1', { method: 'GET' });
    assert.equal(raceProdRestored.body.product.stockCount, 1);
    assert.equal(raceProdRestored.body.product.inStock, true);

    const cancel2 = await guest(`/api/orders/${winnerCode}/cancel`, {
      method: 'POST',
      headers: { 'X-Order-Tracking-Token': winnerToken },
    });
    assert.equal(cancel2.res.status, 409);

    // 4. Idempotency-Key prevents duplicate orders and double stock deduction
    const idempKey = 'idemp-checkout-hardening-001';
    const idempBody = JSON.stringify({
      customerName: 'خریدار تکرارپذیر',
      customerPhone: '09124445566',
      city: 'تهران',
      shippingAddress: 'خیابان نیاوران، پلاک ۸۸، واحد ۵',
      postalCode: '1978811111',
      items: [{ productId: 'rollback-cable-2', qty: 1 }],
    });
    const order1 = await customer('/api/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempKey },
      body: idempBody,
    });
    assert.equal(order1.res.status, 201);
    assert.equal(order1.body.deduplicated, false);

    const order2 = await customer('/api/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempKey },
      body: idempBody,
    });
    assert.equal(order2.res.status, 200);
    assert.equal(order2.body.deduplicated, true);
    assert.equal(order2.body.order.orderCode, order1.body.order.orderCode);

    const cableAfterIdemp = await guest('/api/products/rollback-cable-2', { method: 'GET' });
    assert.equal(cableAfterIdemp.body.product.stockCount, 4); // deducted once (5 -> 4)

    // 5. Coupon lifecycle & per-user redemption limits + restoration on cancel

    const expiredEval = await customer('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: 'EXPIRED-TEST', subtotal: 5_000_000 }),
    });
    assert.equal(expiredEval.body.valid, false);

    const futureEval = await customer('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: 'FUTURE-TEST', subtotal: 5_000_000 }),
    });
    assert.equal(futureEval.body.valid, false);

    const couponOrder1 = await customer('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار کوپن یک‌بار',
        customerPhone: '09124445566',
        city: 'تهران',
        shippingAddress: 'خیابان نیاوران، پلاک ۸۸، واحد ۵',
        postalCode: '1978811111',
        couponCode: 'ONCE-PER-USER',
        items: [{ productId: 'rollback-cable-2', qty: 1 }],
      }),
    });
    assert.equal(couponOrder1.res.status, 201);
    assert.equal(couponOrder1.body.order.couponDiscount, 300_000);

    // Same user trying to reuse ONCE-PER-USER must be blocked (400)
    const couponOrder2 = await customer('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار کوپن یک‌بار',
        customerPhone: '09124445566',
        city: 'تهران',
        shippingAddress: 'خیابان نیاوران، پلاک ۸۸، واحد ۵',
        postalCode: '1978811111',
        couponCode: 'ONCE-PER-USER',
        items: [{ productId: 'rollback-cable-2', qty: 1 }],
      }),
    });
    assert.equal(couponOrder2.res.status, 400);

    // Cancelling couponOrder1 restores user redemption eligibility
    const cancelCouponOrd = await customer(`/api/orders/${couponOrder1.body.order.orderCode}/cancel`, {
      method: 'POST',
    });
    assert.equal(cancelCouponOrd.res.status, 200);

    const couponOrderAfterCancel = await customer('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار کوپن یک‌بار',
        customerPhone: '09124445566',
        city: 'تهران',
        shippingAddress: 'خیابان نیاوران، پلاک ۸۸، واحد ۵',
        postalCode: '1978811111',
        couponCode: 'ONCE-PER-USER',
        items: [{ productId: 'rollback-cable-2', qty: 1 }],
      }),
    });
    assert.equal(couponOrderAfterCancel.res.status, 201);

    // 6. Duplicate review by same authenticated user returns 409 Conflict
    const rev1 = await customer('/api/products/rollback-cable-2/reviews', {
      method: 'POST',
      body: JSON.stringify({
        author: 'خریدار تست',
        rating: 5,
        comment: 'کابل باکیفیت و شارژ سریع واقعی دارد.',
      }),
    });
    assert.equal(rev1.res.status, 201);
    const revDup = await customer('/api/products/rollback-cable-2/reviews', {
      method: 'POST',
      body: JSON.stringify({
        author: 'خریدار تست',
        rating: 4,
        comment: 'تلاش برای ثبت دیدگاه تکراری توسط همین کاربر.',
      }),
    });
    assert.equal(revDup.res.status, 409);

    // 7. Strict newsletter validation + unsubscribe
    const badNews = await guest('/api/newsletter', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.110.20' },
      body: JSON.stringify({ contact: 'aaaaa' }),
    });
    assert.equal(badNews.res.status, 400);

    const phoneNews = await guest('/api/newsletter', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.110.21' },
      body: JSON.stringify({ contact: '۰۹۱۲۳۳۳۴۴۵۵' }),
    });
    assert.equal(phoneNews.res.status, 201);
    assert.equal(phoneNews.body.contactType, 'phone');
    assert.ok(phoneNews.body.unsubscribeToken);

    const unsubRes = await guest('/api/newsletter/unsubscribe', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.110.22' },
      body: JSON.stringify({ contact: '09123334455' }),
    });
    assert.equal(unsubRes.res.status, 200);
    assert.equal(unsubRes.body.unsubscribed, true);

    // 8. Facets on /api/products & dynamic /sitemap.xml
    const facetsRes = await guest('/api/products?page=1&limit=4', { method: 'GET' });
    assert.equal(facetsRes.res.status, 200);
    assert.ok(facetsRes.body.facets);
    assert.ok(Array.isArray(facetsRes.body.facets.brands) && facetsRes.body.facets.brands.length > 0);
    assert.ok(Array.isArray(facetsRes.body.facets.colors));
    assert.ok(typeof facetsRes.body.facets.maxPrice === 'number' && facetsRes.body.facets.maxPrice > 0);

    const sitemapRaw = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRaw.status, 200);
    assert.match(sitemapRaw.headers.get('content-type') || '', /application\/xml/);
    const sitemapXml = await sitemapRaw.text();
    assert.match(sitemapXml, /<urlset/);
    assert.match(sitemapXml, /\/product\/race-phone-1/);
    assert.match(sitemapXml, /\/blog\/iphone-16-pro-max-vs-s24-ultra-camera/);
    assert.equal(sitemapXml.includes('/#/'), false);

    // 9. CSRF protection blocks authenticated cookie-bearing form POST lacking Origin/Referer/XMLHttpRequest
    const csrfRawRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: 'amir_session=forged-or-ambient-cookie',
      },
      body: 'allDevices=false',
    });
    assert.equal(csrfRawRes.status, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err?: Error) => (err ? reject(err) : resolve()))
    );
  }
});

test('production storage & RPC safety: no silent dev-memory or non-atomic fallbacks', async () => {
  // 1. Production and Render require Supabase and never silently fall back to dev-memory
  assert.throws(
    () => createDefaultAuthStorage({ NODE_ENV: 'production', AUTH_SESSION_SECRET: TEST_SECRET }),
    /SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY/
  );
  assert.throws(
    () => createDefaultAuthStorage({ RENDER: 'true' }),
    /SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY/
  );

  // 2. Missing or failing RPCs in createSupabaseAuthStorage must fail safely without fallback writes
  const tableMutations: string[] = [];
  const createStubSupabase = (
    rpcImpl?: (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }>
  ) =>
    ({
      from(table: string) {
        const builder: Record<string, unknown> = {
          select() {
            return builder;
          },
          eq() {
            return builder;
          },
          order() {
            return builder;
          },
          maybeSingle: async () => ({ data: null, error: null }),
          insert() {
            tableMutations.push(`insert:${table}`);
            return builder;
          },
          update() {
            tableMutations.push(`update:${table}`);
            return builder;
          },
          upsert() {
            tableMutations.push(`upsert:${table}`);
            return builder;
          },
          single: async () => ({ data: null, error: null }),
        };
        return builder;
      },
      ...(rpcImpl ? { rpc: rpcImpl } : {}),
    } as unknown as SupabaseClient);

  const missingRpcClient = createStubSupabase(async (fn) => ({
    data: null,
    error: {
      code: 'PGRST202',
      message: `Could not find the function public.${fn} in the schema cache`,
    },
  }));
  const missingRpcStorage = createSupabaseAuthStorage(missingRpcClient);

  const sampleOrder = {
    orderCode: 'AMIR-99001',
    userId: null,
    shaparakRef: '',
    customerName: 'کاربر تست ایمنی',
    customerPhone: '09120001122',
    city: 'تهران',
    shippingAddress: 'خیابان ولیعصر، پلاک ۱۰',
    postalCode: '1111111111',
    deliverySlot: 'express' as const,
    couponCode: null,
    subtotal: 2_000_000,
    productDiscount: 0,
    couponDiscount: 0,
    shippingCost: 0,
    totalAmount: 2_000_000,
    status: 'pending_payment' as const,
    paymentStatus: 'unpaid' as const,
    expiresAt: null,
    expiredAt: null,
    deliveryPin: '1234',
    imeiSample: '',
    items: [],
    createdAt: new Date().toISOString(),
  };

  await assert.rejects(
    () =>
      missingRpcStorage.placeOrderAtomic({
        userId: null,
        idempotencyKey: null,
        order: sampleOrder,
        stockDecrements: [{ productId: 'p1', qty: 1 }],
      }),
    (err: unknown) => err instanceof StoreOperationError && err.statusCode === 503
  );

  await assert.rejects(
    () => missingRpcStorage.cancelOrderAtomic('AMIR-99001'),
    (err: unknown) => err instanceof StoreOperationError && err.statusCode === 503
  );

  // Zero fallback table mutations allowed
  assert.deepEqual(tableMutations, []);

  // Missing .rpc method completely also throws 503 safely
  const noRpcMethodStorage = createSupabaseAuthStorage(createStubSupabase(undefined));
  await assert.rejects(
    () => noRpcMethodStorage.cancelOrderAtomic('AMIR-99001'),
    (err: unknown) => err instanceof StoreOperationError && err.statusCode === 503
  );

  // HTTP POST /api/orders returns controlled 503 when placeOrderAtomic throws 503
  const baseStorage = createMemoryAuthStorage();
  const brokenStorage = {
    ...baseStorage,
    async placeOrderAtomic() {
      throw new StoreOperationError(
        'در حال حاضر امکان ثبت تراکنشی سفارش در پایگاه داده وجود ندارد.',
        503
      );
    },
    async cancelOrderAtomic() {
      throw new StoreOperationError(
        'در حال حاضر امکان لغو تراکنشی سفارش و بازگشت موجودی وجود ندارد.',
        503
      );
    },
  };

  const app = await createServerApp({
    storage: brokenStorage,
    disableVite: true,
    env: {
      NODE_ENV: 'test',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: STOREFRONT_ORIGIN,
    },
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const product = DEFAULT_DEV_PRODUCTS[0];
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: STOREFRONT_ORIGIN,
      },
      body: JSON.stringify({
        customerName: 'خریدار تست شکست امن',
        customerPhone: '09128887766',
        city: 'تهران',
        shippingAddress: 'خیابان انقلاب، پلاک ۲۵، واحد ۲',
        postalCode: '1311111111',
        items: [{ productId: product.id, qty: 1 }],
      }),
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as { error?: string };
    assert.ok(body.error);
    // Product stock was NOT decremented and no order was created
    const prodAfter = await baseStorage.findProductByIdOrSlug(product.id);
    assert.equal(prodAfter?.stockCount, product.stockCount);
    const listAfter = await baseStorage.listAllOrders({});
    assert.equal(listAfter.total, 0);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err?: Error) => (err ? reject(err) : resolve()))
    );
  }
});

test('unpaid order placement (no expiration cron), atomic stock/coupon restoration on cancel, and removed cron endpoint returns 404', async () => {
  const storage = createMemoryAuthStorage({
    seedCoupons: [
      {
        code: 'ONCE-PER-USER',
        discountType: 'fixed',
        discountValue: 300_000,
        isActive: true,
        usageLimit: 5,
        perUserLimit: 1,
      },
    ],
  });

  const sentEmails: Array<{ to: string; subject: string; idempotencyKey: string }> = [];

  const app = await createServerApp({
    storage,
    disableVite: true,
    env: {
      NODE_ENV: 'test',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: `${STOREFRONT_ORIGIN},${ADMIN_ORIGIN}`,
    },
    sendEmail: async (input) => {
      sentEmails.push({
        to: input.to,
        subject: input.subject,
        idempotencyKey: input.idempotencyKey,
      });
      return { sent: true, provider: 'resend', emailId: `em-${sentEmails.length}` };
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const adminJar = createCookieJar();
  const customerJar = createCookieJar();

  const request = async (
    jar: ReturnType<typeof createCookieJar> | null,
    urlPath: string,
    init: RequestInit = {},
    origin = STOREFRONT_ORIGIN
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Origin: origin,
      ...(init.headers as Record<string, string> | undefined),
    };
    const cookieHeader = jar?.header();
    if (cookieHeader) headers.Cookie = cookieHeader;
    const res = await fetch(`${baseUrl}${urlPath}`, { ...init, headers });
    jar?.capture(res);
    const body = await res.json().catch(() => ({}));
    return { res, body: body as Record<string, any> };
  };

  try {
    // 1. Removed internal cron endpoint returns 404 and /api/health omits internalJobConfigured
    const removedCronRes = await fetch(`${baseUrl}/internal/jobs/expire-pending-orders`, {
      method: 'POST',
      headers: { Authorization: 'Bearer any-secret' },
    });
    assert.equal(removedCronRes.status, 404);

    const healthRes = await request(null, '/api/health', { method: 'GET' });
    assert.equal(healthRes.res.status, 200);
    assert.equal('internalJobConfigured' in healthRes.body, false);

    // 2. Bootstrap admin & customer accounts
    const adminUser = await storage.createUser({
      email: 'orders-admin@amirmobile.ir',
      username: 'ordersadmin',
      fullName: 'مدیر سفارش‌ها',
      phone: '09120000010',
      passwordHash: hashPassword('StrongAdmin!123'),
      role: 'admin',
    });
    assert.ok(adminUser.id);
    const adminLogin = await request(
      adminJar,
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({
          email: 'orders-admin@amirmobile.ir',
          password: 'StrongAdmin!123',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    const customerUser = await storage.createUser({
      email: 'atomic-buyer@example.com',
      username: 'atomicbuyer',
      fullName: 'خریدار تست',
      phone: '09123334400',
      passwordHash: hashPassword('StrongBuyer!123'),
      role: 'customer',
    });
    const custLogin = await request(customerJar, '/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({
        email: 'atomic-buyer@example.com',
        password: 'StrongBuyer!123',
      }),
    });
    assert.equal(custLogin.res.status, 200);

    // Dedicated product + variant + warehouse stock
    const createProd = await request(
      adminJar,
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify({
          id: 'atomic-phone-1',
          slug: 'atomic-phone-1',
          nameFa: 'گوشی تست ثبت و لغو اتمیک',
          nameEn: 'Atomic Test Phone 1',
          brand: 'Apple',
          category: 'smartphones',
          price: 10_000_000,
          stockCount: 5,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(createProd.res.status, 201);

    const createVar = await request(
      adminJar,
      '/api/admin/products/atomic-phone-1/variants',
      {
        method: 'POST',
        body: JSON.stringify({
          sku: 'ATM-PH-1-BLK-256',
          colorNameFa: 'مشکی',
          colorHex: '#111111',
          storage: '256GB',
          priceToman: 10_000_000,
          initialStock: 5,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(createVar.res.status, 201);
    const variantId = createVar.body.variant.id as string;

    // 3. Place unpaid order with ONCE-PER-USER coupon -> status pending_payment, paymentStatus unpaid, expiresAt null
    const placeRes = await request(customerJar, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار تست',
        customerPhone: '09123334400',
        city: 'تهران',
        shippingAddress: 'خیابان شریعتی، پلاک ۱۰۰، واحد ۳',
        postalCode: '1555511111',
        couponCode: 'ONCE-PER-USER',
        items: [{ productId: 'atomic-phone-1', variantId, qty: 2 }],
      }),
    });
    assert.equal(placeRes.res.status, 201);
    const order1 = placeRes.body.order;
    assert.equal(order1.status, 'pending_payment');
    assert.equal(order1.paymentStatus, 'unpaid');
    assert.equal(order1.expiresAt ?? null, null);
    assert.equal(order1.expiredAt ?? null, null);

    // Variant stock dropped 5 -> 3; coupon usedCount incremented 0 -> 1
    const pAfterOrder = await request(null, '/api/products/atomic-phone-1', { method: 'GET' });
    assert.equal(pAfterOrder.body.product.stockCount, 3);
    const couponAfterOrder = (await storage.listActiveCoupons()).find((c) => c.code === 'ONCE-PER-USER');
    assert.equal(couponAfterOrder?.usedCount, 1);

    // Per-user coupon limit prevents second simultaneous use while order1 is active
    const secondCouponAttempt = await request(customerJar, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار تست',
        customerPhone: '09123334400',
        city: 'تهران',
        shippingAddress: 'خیابان شریعتی، پلاک ۱۰۰، واحد ۳',
        postalCode: '1555511111',
        couponCode: 'ONCE-PER-USER',
        items: [{ productId: 'atomic-phone-1', variantId, qty: 1 }],
      }),
    });
    assert.equal(secondCouponAttempt.res.status, 400);

    // 4. Customer cancels order1 -> stock restored 3 -> 5, coupon released 1 -> 0, repeat cancel returns 409
    const cancelRes = await request(customerJar, `/api/orders/${order1.orderCode}/cancel`, {
      method: 'POST',
    });
    assert.equal(cancelRes.res.status, 200);
    assert.equal(cancelRes.body.order.status, 'cancelled');
    assert.equal(cancelRes.body.order.stockRestored, true);

    const pAfterCancel = await request(null, '/api/products/atomic-phone-1', { method: 'GET' });
    assert.equal(pAfterCancel.body.product.stockCount, 5);
    const couponAfterCancel = (await storage.listActiveCoupons()).find((c) => c.code === 'ONCE-PER-USER');
    assert.equal(couponAfterCancel?.usedCount, 0);

    // Repeat cancel must fail safely with 409 and never double-restore stock
    const repeatCancelRes = await request(customerJar, `/api/orders/${order1.orderCode}/cancel`, {
      method: 'POST',
    });
    assert.equal(repeatCancelRes.res.status, 409);
    const pAfterRepeatCancel = await request(null, '/api/products/atomic-phone-1', { method: 'GET' });
    assert.equal(pAfterRepeatCancel.body.product.stockCount, 5);

    // 5. Released coupon can be reused cleanly on a new order
    const reuseRes = await request(customerJar, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار تست',
        customerPhone: '09123334400',
        city: 'تهران',
        shippingAddress: 'خیابان شریعتی، پلاک ۱۰۰، واحد ۳',
        postalCode: '1555511111',
        couponCode: 'ONCE-PER-USER',
        items: [{ productId: 'atomic-phone-1', variantId, qty: 1 }],
      }),
    });
    assert.equal(reuseRes.res.status, 201);
    const order2 = reuseRes.body.order;
    assert.equal(order2.status, 'pending_payment');
    assert.equal(order2.paymentStatus, 'unpaid');
    assert.equal(order2.expiresAt ?? null, null);

    // 6. Legacy 'expired' orders in DB remain non-cancellable (409) & non-revivable (409), excluded from revenue
    await storage.createOrder(customerUser.id, {
      orderCode: 'AMIR-LEGACY-EXP',
      userId: customerUser.id,
      shaparakRef: '',
      customerName: 'سفارش منقضی قدیمی',
      customerPhone: '09123334400',
      city: 'تهران',
      shippingAddress: 'نشانی قدیمی آزمایشی',
      postalCode: '1555511112',
      deliverySlot: 'express',
      couponCode: null,
      subtotal: 1_000_000,
      productDiscount: 0,
      couponDiscount: 0,
      shippingCost: 0,
      totalAmount: 1_000_000,
      status: 'expired',
      paymentStatus: 'unpaid',
      expiresAt: null,
      expiredAt: new Date().toISOString(),
      deliveryPin: '1111',
      imeiSample: '',
      items: [],
      createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    });

    const custCancelExp = await request(customerJar, '/api/orders/AMIR-LEGACY-EXP/cancel', {
      method: 'POST',
    });
    assert.equal(custCancelExp.res.status, 409);

    const adminReviveExp = await request(
      adminJar,
      '/api/admin/orders/AMIR-LEGACY-EXP/status',
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'preparing' }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminReviveExp.res.status, 409);

    // Stats revenue excludes cancelled (order1) & legacy expired (AMIR-LEGACY-EXP), counts only active order2
    const statsRes = await request(adminJar, '/api/admin/stats', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(statsRes.res.status, 200);
    assert.equal(statsRes.body.stats.totalRevenue, order2.totalAmount);
    assert.ok(statsRes.body.stats.expiredOrders >= 1);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err?: Error) => (err ? reject(err) : resolve()))
    );
  }
});

test('Supabase placeOrderAtomic and cancelOrderAtomic preserve `this` binding on supabase.rpc', async () => {
  const sampleOrderRow = {
    order_code: 'AMIR-RPC-101',
    user_id: null,
    shaparak_ref: '',
    customer_name: 'تست بایندینگ',
    customer_phone: '09120001122',
    city: 'تهران',
    shipping_address: 'تهران، خیابان ولیعصر، پلاک ۱۰',
    postal_code: '1111111111',
    delivery_slot: 'express',
    coupon_code: null,
    subtotal: 2_000_000,
    discount_total: 0,
    product_discount: 0,
    coupon_discount: 0,
    shipping_cost: 0,
    total_amount: 2_000_000,
    status: 'pending_payment',
    payment_status: 'unpaid',
    delivery_pin: '1234',
    imei_sample: '',
    items: [],
    created_at: new Date().toISOString(),
  };

  class FakeSupabaseClient {
    rest = { marker: 'ok' };
    async rpc(fn: string) {
      if (!this || !this.rest) {
        throw new TypeError("Cannot read properties of undefined (reading 'rest')");
      }
      if (fn === 'place_order_atomic') {
        return { data: { ok: true, deduplicated: false, order: sampleOrderRow }, error: null };
      }
      if (fn === 'cancel_order_atomic') {
        return {
          data: { ok: true, order: { ...sampleOrderRow, status: 'cancelled', stock_restored: true } },
          error: null,
        };
      }
      return { data: null, error: { code: 'PGRST202', message: 'unknown rpc' } };
    }
  }

  const rpcBoundStorage = createSupabaseAuthStorage(
    new FakeSupabaseClient() as unknown as Parameters<typeof createSupabaseAuthStorage>[0]
  );

  const placed = await rpcBoundStorage.placeOrderAtomic({
    userId: null,
    idempotencyKey: 'idemp-this-bind-1',
    order: {
      orderCode: 'AMIR-RPC-101',
      userId: null,
      shaparakRef: '',
      customerName: 'تست بایندینگ',
      customerPhone: '09120001122',
      city: 'تهران',
      shippingAddress: 'خیابان ولیعصر، پلاک ۱۰',
      postalCode: '1111111111',
      deliverySlot: 'express',
      couponCode: null,
      subtotal: 2_000_000,
      productDiscount: 0,
      couponDiscount: 0,
      shippingCost: 0,
      totalAmount: 2_000_000,
      status: 'pending_payment',
      paymentStatus: 'unpaid',
      deliveryPin: '1234',
      imeiSample: '',
      items: [],
      createdAt: new Date().toISOString(),
    },
    stockDecrements: [{ productId: 'p1', qty: 1 }],
  });
  assert.equal(placed.order.orderCode, 'AMIR-RPC-101');
  assert.equal(placed.deduplicated, false);

  const cancelled = await rpcBoundStorage.cancelOrderAtomic('AMIR-RPC-101');
  assert.equal(cancelled?.status, 'cancelled');
  assert.equal(cancelled?.stockRestored, true);
});

test('Supabase cancelOrderAtomic recovers from SQLSTATE 22001 varchar(160) idempotency_key overflow', async () => {
  const variantUuid = '22dd76b9-80a8-4ec3-9ab0-e3c1192e507a';
  const warehouseUuid = 'aaaaaaaa-1111-4111-8111-111111111111';
  const longItemKey =
    `iphone-17-ch-256__${variantUuid}__۲۵۶ گیگابایت__۱۸ ماهه رسمی مدیا پردازش + کد رجیستری همتا`;

  const state = {
    orders: [
      {
        id: 'ord-uuid-1',
        order_code: 'AMIR-OVF-501',
        user_id: null,
        customer_name: 'کاربر تست',
        customer_phone: '09123456789',
        city: 'تهران',
        shipping_address: 'تهران، خیابان ولیعصر، پلاک ۱',
        postal_code: '1988233145',
        delivery_slot: 'express',
        shaparak_ref: '',
        coupon_code: 'AMIR-OFF',
        subtotal: 359_999_000,
        discount_total: 500_000,
        product_discount: 0,
        coupon_discount: 500_000,
        shipping_cost: 0,
        total_amount: 359_499_000,
        status: 'pending_payment',
        payment_status: 'unpaid',
        stock_restored: false,
        delivery_pin: '1234',
        imei_sample: '',
        admin_note: null as string | null,
        items: [
          {
            key: longItemKey,
            productId: 'iphone-17-ch-256',
            variantId: variantUuid,
            qty: 2,
            unitPrice: 359_999_000,
            originalUnitPrice: 419_999_000,
            nameFa: 'آیفون ۱۷',
            colorName: 'بنفش',
            storageLabel: '۲۵۶ گیگابایت',
            warranty: '۱۸ ماهه رسمی مدیا پردازش + کد رجیستری همتا',
          },
        ],
        created_at: '2026-11-29T10:00:00.000Z',
        updated_at: '2026-11-29T10:00:00.000Z',
      },
    ] as Array<Record<string, unknown>>,
    products: [{ id: 'iphone-17-ch-256', stock_count: 4, in_stock: true }] as Array<Record<string, unknown>>,
    product_variants: [{ id: variantUuid, product_id: 'iphone-17-ch-256' }] as Array<Record<string, unknown>>,
    warehouse_stock: [
      { id: 'ws-1', warehouse_id: warehouseUuid, variant_id: variantUuid, quantity_on_hand: 4, reserved_qty: 0 },
    ] as Array<Record<string, unknown>>,
    stock_movements: [
      {
        id: 'mov-sale-1',
        warehouse_id: warehouseUuid,
        variant_id: variantUuid,
        quantity_change: -2,
        balance_after: 4,
        movement_type: 'order_sale',
        reference_type: 'order',
        reference_id: 'AMIR-OVF-501',
        idempotency_key: `order-sale:AMIR-OVF-501:${variantUuid}`,
      },
    ] as Array<Record<string, unknown>>,
    coupon_redemptions: [
      { id: 'cr-1', coupon_code: 'AMIR-OFF', order_code: 'AMIR-OVF-501', status: 'applied' },
    ] as Array<Record<string, unknown>>,
    coupons: [{ code: 'AMIR-OFF', used_count: 3 }] as Array<Record<string, unknown>>,
  };

  type TableName = keyof typeof state;

  class MockQuery {
    private table: TableName;
    private op: 'select' | 'update' | 'insert' = 'select';
    private patch: Record<string, unknown> = {};
    private insertRows: Array<Record<string, unknown>> = [];
    private filters: Array<(row: Record<string, unknown>) => boolean> = [];
    private rowLimit: number | null = null;

    constructor(table: TableName) {
      this.table = table;
    }

    select(_cols?: string) {
      return this;
    }

    update(patch: Record<string, unknown>) {
      this.op = 'update';
      this.patch = patch;
      return this;
    }

    insert(rows: Record<string, unknown> | Array<Record<string, unknown>>) {
      this.op = 'insert';
      this.insertRows = Array.isArray(rows) ? rows : [rows];
      return this;
    }

    eq(col: string, val: unknown) {
      this.filters.push((r) => r[col] === val);
      return this;
    }

    ilike(col: string, val: string) {
      const target = val.toLowerCase();
      this.filters.push((r) => String(r[col] ?? '').toLowerCase() === target);
      return this;
    }

    in(col: string, vals: unknown[]) {
      this.filters.push((r) => vals.includes(r[col]));
      return this;
    }

    or(expr: string) {
      if (expr.includes('stock_restored.eq.false,stock_restored.is.null')) {
        this.filters.push((r) => r.stock_restored === false || r.stock_restored === null || r.stock_restored === undefined);
      }
      return this;
    }

    limit(n: number) {
      this.rowLimit = n;
      return this;
    }

    private exec() {
      const rows = state[this.table];
      if (this.op === 'insert') {
        for (const r of this.insertRows) {
          if (this.table === 'stock_movements' && typeof r.idempotency_key === 'string' && r.idempotency_key.length > 160) {
            return {
              data: null,
              error: { code: '22001', message: 'value too long for type character varying(160)' },
            };
          }
          rows.push({ id: `${this.table}-${rows.length + 1}`, ...r });
        }
        return { data: this.insertRows, error: null };
      }

      const matched = rows.filter((r) => this.filters.every((f) => f(r)));
      const sliced = this.rowLimit !== null ? matched.slice(0, this.rowLimit) : matched;

      if (this.op === 'update') {
        for (const row of sliced) {
          Object.assign(row, this.patch);
        }
        return { data: sliced, error: null };
      }

      return { data: sliced, error: null };
    }

    async maybeSingle() {
      const res = this.exec();
      if (res.error) return res;
      const arr = Array.isArray(res.data) ? res.data : [];
      return { data: arr[0] ?? null, error: null };
    }

    then<TResult1 = unknown, TResult2 = never>(
      onfulfilled?: ((value: { data: unknown; error: unknown }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ) {
      return Promise.resolve(this.exec()).then(onfulfilled, onrejected);
    }
  }

  const fakeClient = {
    from(table: TableName) {
      return new MockQuery(table);
    },
    async rpc(fn: string) {
      if (fn === 'cancel_order_atomic') {
        return {
          data: null,
          error: { code: '22001', message: 'value too long for type character varying(160)' },
        };
      }
      return { data: null, error: { code: 'PGRST202', message: 'unknown rpc' } };
    },
  };

  const storage = createSupabaseAuthStorage(
    fakeClient as unknown as Parameters<typeof createSupabaseAuthStorage>[0]
  );

  const cancelled = await storage.cancelOrderAtomic('AMIR-OVF-501', 'لغو توسط خریدار');
  assert.equal(cancelled?.status, 'cancelled');
  assert.equal(cancelled?.stockRestored, true);
  assert.equal(cancelled?.adminNote, 'لغو توسط خریدار');

  // Variant warehouse stock restored from 4 -> 6, product stock synced 4 -> 6
  assert.equal(state.warehouse_stock[0].quantity_on_hand, 6);
  assert.equal(state.products[0].stock_count, 6);
  assert.equal(state.products[0].in_stock, true);

  // Return stock movement recorded with bounded <= 160 char idempotency_key
  const returnMov = state.stock_movements.find((m) => m.movement_type === 'customer_return');
  assert.ok(returnMov);
  assert.equal(returnMov.quantity_change, 2);
  assert.equal(returnMov.balance_after, 6);
  assert.ok(typeof returnMov.idempotency_key === 'string' && returnMov.idempotency_key.length <= 160);

  // Coupon redemption & used_count restored
  assert.equal(state.coupon_redemptions[0].status, 'cancelled');
  assert.equal(state.coupons[0].used_count, 2);

  // Repeat cancel is rejected with 409 (no double stock restoration)
  await assert.rejects(
    () => storage.cancelOrderAtomic('AMIR-OVF-501'),
    (err: unknown) => err instanceof StoreOperationError && err.statusCode === 409
  );
  assert.equal(state.warehouse_stock[0].quantity_on_hand, 6);
});

test('Homepage Hero Slider public config and admin CRUD/RBAC lifecycle', async () => {
  const storage = createMemoryAuthStorage();
  const adminPassword = 'AdminSliderPass2026!';
  await storage.createUser({
    email: 'slider-admin@codenameamir.ir',
    fullName: 'مدیر اسلایدر',
    phone: '09121112233',
    passwordHash: hashPassword(adminPassword),
    role: 'admin',
  });

  const customerPassword = 'CustomerPass2026!';
  await storage.createUser({
    email: 'slider-customer@codenameamir.ir',
    fullName: 'مشتری عادی',
    phone: '09123334455',
    passwordHash: hashPassword(customerPassword),
    role: 'customer',
  });

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: `${STOREFRONT_ORIGIN},${ADMIN_ORIGIN}`,
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'slider-test' }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const makeClient = () => {
    const jar = createCookieJar();
    return async (path: string, init: RequestInit = {}, origin: string = ADMIN_ORIGIN) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        Origin: origin,
        ...(init.headers as Record<string, string> | undefined),
      };
      const cookie = jar.header();
      if (cookie) headers.Cookie = cookie;
      const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
      jar.capture(res);
      const body = await res.json().catch(() => null);
      return { res, body };
    };
  };

  try {
    const guest = makeClient();
    const customer = makeClient();
    const admin = makeClient();

    // 1. Public endpoints return the 4 default flagship slides
    const pubSlidesRes = await guest('/api/home-slides', {}, STOREFRONT_ORIGIN);
    assert.equal(pubSlidesRes.res.status, 200);
    assert.equal(pubSlidesRes.body.slides.length, 4);
    assert.deepEqual(
      pubSlidesRes.body.slides.map((s: { productId: string }) => s.productId),
      [
        'iphone-18-pro-max-zaa-256',
        'galaxy-s26-ultra-256-vietnam',
        'apple-airpods-pro-3',
        'apple-watch-ultra-2',
      ]
    );

    const pubConfigRes = await guest('/api/store/config', {}, STOREFRONT_ORIGIN);
    assert.equal(pubConfigRes.res.status, 200);
    assert.equal(pubConfigRes.body.settings.homeSlides.length, 4);

    // 2. Unauthenticated & non-admin requests to admin slider endpoints are blocked
    const unauthGet = await guest('/api/admin/home-slides');
    assert.equal(unauthGet.res.status, 401);

    const custLogin = await customer('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'slider-customer@codenameamir.ir', password: customerPassword }),
    }, STOREFRONT_ORIGIN);
    assert.equal(custLogin.res.status, 200);

    const custGet = await customer('/api/admin/home-slides');
    assert.equal(custGet.res.status, 403);
    const custPut = await customer('/api/admin/home-slides', {
      method: 'PUT',
      body: JSON.stringify({ slides: [] }),
    });
    assert.equal(custPut.res.status, 403);

    // 3. Admin authenticates and performs create, patch (toggle inactive), reorder, delete, reset
    const adminLogin = await admin('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'slider-admin@codenameamir.ir', password: adminPassword }),
    });
    assert.equal(adminLogin.res.status, 200);

    const adminGet = await admin('/api/admin/home-slides');
    assert.equal(adminGet.res.status, 200);
    assert.equal(adminGet.body.slides.length, 4);

    const createRes = await admin('/api/admin/home-slides', {
      method: 'POST',
      body: JSON.stringify({
        productId: 'iphone-16-pro-max',
        badge: 'پیشنهاد ویژه',
        title: 'آیفون ۱۶ پرو مکس تیتانیوم با تخفیف ویژه',
        subtitle: 'تست ثبت اسلاید جدید از پنل ادمین',
        ctaLabel: 'خرید آیفون ۱۶ پرو مکس',
        ctaHref: '/product/iphone-16-pro-max',
        secondaryLabel: 'همه گوشی‌ها',
        secondaryHref: '/catalog?cat=phones',
        image: '',
        discountBadge: '۴٪ تخفیف',
        captionTitle: 'iPhone 16 Pro Max',
        captionSub: '',
        isActive: true,
      }),
    });
    assert.equal(createRes.res.status, 201);
    assert.equal(createRes.body.slides.length, 5);
    const createdId = createRes.body.slide.id;

    // Toggle newly created slide inactive via PATCH -> admin sees 5, public sees 4
    const patchRes = await admin(`/api/admin/home-slides/${encodeURIComponent(createdId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: false, title: 'عنوان ویرایش‌شده' }),
    });
    assert.equal(patchRes.res.status, 200);
    assert.equal(patchRes.body.slide.title, 'عنوان ویرایش‌شده');
    assert.equal(patchRes.body.slide.isActive, false);

    const pubAfterPatch = await guest('/api/home-slides', {}, STOREFRONT_ORIGIN);
    assert.equal(pubAfterPatch.body.slides.length, 4);
    assert.equal(
      pubAfterPatch.body.slides.some((s: { id: string }) => s.id === createdId),
      false
    );

    // Activate it again and delete it
    const deleteRes = await admin(`/api/admin/home-slides/${encodeURIComponent(createdId)}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.res.status, 200);
    assert.equal(deleteRes.body.slides.length, 4);

    // PUT replace with 1 custom slide, then reset back to 4 defaults
    const putRes = await admin('/api/admin/home-slides', {
      method: 'PUT',
      body: JSON.stringify({
        slides: [
          {
            id: 'custom-only',
            productId: 'apple-airpods-pro-3',
            badge: 'بنر اختصاصی',
            title: 'ایرپاد پرو ۳ ویژه امروز',
            subtitle: 'ارسال اکسپرس رایگان',
            ctaLabel: 'خرید AirPods Pro 3',
            ctaHref: '/product/apple-airpods-pro-3',
            secondaryLabel: 'کاتالوگ صوتی',
            secondaryHref: '/catalog?cat=audio',
            image: '',
            captionTitle: 'AirPods Pro 3',
            captionSub: '',
            sortOrder: 1,
            isActive: true,
          },
        ],
      }),
    });
    assert.equal(putRes.res.status, 200);
    assert.equal(putRes.body.slides.length, 1);

    const pubAfterPut = await guest('/api/store/config', {}, STOREFRONT_ORIGIN);
    assert.equal(pubAfterPut.body.settings.homeSlides.length, 1);
    assert.equal(pubAfterPut.body.settings.homeSlides[0].id, 'custom-only');

    const resetRes = await admin('/api/admin/home-slides/reset', { method: 'POST' });
    assert.equal(resetRes.res.status, 200);
    assert.equal(resetRes.body.slides.length, 4);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('catalog dynamic cross-filtering facets, category-specific attributes, and page size 12 pagination', async () => {
  const storage = createMemoryAuthStorage();
  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: STOREFRONT_ORIGIN,
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'facet-test' }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const getJson = async (path: string) => {
    const res = await fetch(`${baseUrl}${path}`, { headers: { Origin: STOREFRONT_ORIGIN } });
    const body = await res.json();
    return { status: res.status, body };
  };

  try {
    // 1. Category-specific attributes endpoint returns smartwatch specs
    const watchAttrs = await getJson('/api/attributes?category=smartwatches');
    assert.equal(watchAttrs.status, 200);
    const watchCodes = watchAttrs.body.attributes.map((a: { code: string }) => a.code);
    assert.ok(watchCodes.includes('watch_case_size'));
    assert.ok(watchCodes.includes('watch_os'));
    assert.ok(watchCodes.includes('bluetooth_calling'));
    assert.equal(watchCodes.includes('main_camera_mp'), false);

    // 2. Page size 12 pagination returns up to 12 items per page
    const page1 = await getJson('/api/products?page=1&limit=12');
    assert.equal(page1.status, 200);
    assert.equal(page1.body.limit, 12);
    assert.ok(page1.body.products.length <= 12 && page1.body.products.length > 0);
    assert.equal(page1.body.totalPages, Math.ceil(page1.body.total / 12));

    // 3. Selecting category=smartwatches dynamically scopes facets to smartwatches only
    const watchList = await getJson('/api/products?category=smartwatches&page=1&limit=12');
    assert.equal(watchList.status, 200);
    assert.ok(watchList.body.products.length > 0);
    assert.ok(
      watchList.body.products.every((p: { category: string }) => p.category === 'smartwatches')
    );
    assert.deepEqual(watchList.body.facets.storages, []);
    assert.deepEqual(watchList.body.facets.rams, []);
    assert.ok(
      watchList.body.facets.colors.every((c: { label: string }) => c.label !== 'بنفش تیتانیوم')
    );
    const watchCaseFacet = watchList.body.facets.attributes.find(
      (a: { code: string }) => a.code === 'watch_case_size'
    );
    assert.ok(watchCaseFacet && watchCaseFacet.options.length > 0);

    // 4. Selecting brand=Apple inside smartwatches narrows colors & case sizes to Apple Watch only
    const appleWatches = await getJson('/api/products?category=smartwatches&brand=Apple&page=1&limit=12');
    assert.equal(appleWatches.status, 200);
    assert.ok(appleWatches.body.products.every((p: { brand: string }) => p.brand === 'Apple'));
    const appleColors = appleWatches.body.facets.colors.map((c: { label: string }) => c.label);
    const allWatchColors = watchList.body.facets.colors.map((c: { label: string }) => c.label);
    assert.ok(appleColors.length <= allWatchColors.length);
    // Disjunctive brand facet keeps sibling watch brands selectable
    assert.ok(appleWatches.body.facets.brands.length >= 1);

    // 5. Filtering by smartwatch technical attribute (bluetooth_calling=true) works accurately
    const btWatches = await getJson(
      '/api/products?category=smartwatches&attr_bluetooth_calling=true&page=1&limit=12'
    );
    assert.equal(btWatches.status, 200);
    assert.ok(btWatches.body.products.length > 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Updated 5 Digikala products: seed integrity, idempotent sync, and Supabase extended row mapping', async () => {
  const expectedDkpBySlug: Record<string, string> = {
    'xiaomi-14-ultra': 'DKP-15744927',
    'airpods-pro-2-usbc': 'DKP-12946785',
    'apple-watch-ultra-2': 'DKP-18123659',
    'galaxy-s24-ultra': 'DKP-13714776',
    'iphone-16-pro-max': 'DKP-17457865',
  };

  for (const slug of UPDATED_DIGIKALA_FIVE_SLUGS) {
    const prod = DEFAULT_DEV_PRODUCTS.find((p) => p.id === slug);
    assert.ok(prod, `Expected product ${slug} in DEFAULT_DEV_PRODUCTS`);
    assert.ok(prod.image.includes('dkstatics-public.digikala.com'), `${slug} should have Digikala image`);
    assert.ok((prod.images?.length ?? 0) >= 1, `${slug} should have gallery images`);
    assert.ok(prod.modelName && prod.modelName.trim().length > 0, `${slug} should have modelName`);
    assert.ok(prod.descriptionFa && prod.descriptionFa.trim().length > 20, `${slug} should have descriptionFa`);
    assert.ok(prod.editorialReview && prod.editorialReview.trim().length > 50, `${slug} should have editorialReview`);
    assert.equal(prod.inStock, true);
    assert.ok(prod.stockCount > 0);
    const dkpSpec = prod.customSpecs?.find((s) => s.label === 'کد مرجع دیجی‌کالا');
    assert.equal(dkpSpec?.value, expectedDkpBySlug[slug]);
  }

  // Verify toSupabaseProductRow preserves extended columns when includeExtendedColumns=true
  const iphone = DEFAULT_DEV_PRODUCTS.find((p) => p.id === 'iphone-16-pro-max')!;
  const row = toSupabaseProductRow(iphone, true);
  assert.equal(row.model_name, iphone.modelName);
  assert.equal(row.description_fa, iphone.descriptionFa);
  assert.equal(row.editorial_review, iphone.editorialReview);
  assert.ok(Array.isArray(row.images) && (row.images as string[]).length > 10);
  assert.ok(Array.isArray(row.custom_specs) && (row.custom_specs as Array<{ value: string }>).some((s) => s.value === 'DKP-17457865'));

  // Simulate legacy seeded products lacking Digikala CDN images and DKP reference
  const storage = createMemoryAuthStorage();
  for (const slug of UPDATED_DIGIKALA_FIVE_SLUGS) {
    await storage.updateProduct(slug, {
      image: '/legacy-placeholder.png',
      images: ['/legacy-placeholder.png'],
      customSpecs: [],
      price: 1_000_000,
    });
    const legacy = await storage.findProductByIdOrSlug(slug);
    assert.ok(legacy);
    assert.equal(productNeedsDigikalaFiveSync(legacy), true);
  }

  // First sync updates all 5 legacy products
  const firstRun = await syncUpdatedDigikalaFiveProducts(storage);
  assert.equal(firstRun.updatedIds.length, 5);
  assert.equal(firstRun.createdIds.length, 0);
  assert.equal(firstRun.skippedIds.length, 0);

  // Admin edits price & stock on one product; second sync must skip all 5 and preserve admin edits
  await storage.updateProduct('galaxy-s24-ultra', { price: 412_500_000, stockCount: 9 });
  const secondRun = await syncUpdatedDigikalaFiveProducts(storage);
  assert.equal(secondRun.updatedIds.length, 0);
  assert.equal(secondRun.createdIds.length, 0);
  assert.equal(secondRun.skippedIds.length, 5);

  const edited = await storage.findProductByIdOrSlug('galaxy-s24-ultra');
  assert.equal(edited?.price, 412_500_000);
  assert.equal(edited?.stockCount, 9);
});










