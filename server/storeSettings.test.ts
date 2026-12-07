import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createServerApp } from '../server.ts';
import { createMemoryAuthStorage, hashPassword } from './authStore.ts';
import {
  calculateCartSummary,
  DEFAULT_STORE_SETTINGS_FALLBACK,
  formatStorePrice,
  sanitizeLinkUrl,
} from '../src/utils/storeLogic.ts';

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
    },
    header(): string {
      return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    },
  };
}

test('General Store Settings API: RBAC, validation, public config stripping, banners CRUD, order enforcement, and reset', async () => {
  const storage = createMemoryAuthStorage();
  const adminPassword = 'AdminGeneralSettings2026!';
  const customerPassword = 'CustomerUser2026!';

  await storage.createUser({
    email: 'settings-admin@codenameamir.ir',
    fullName: 'مدیر کل فروشگاه',
    phone: '09120001122',
    passwordHash: hashPassword(adminPassword),
    role: 'admin',
  });

  await storage.createUser({
    email: 'customer-settings@codenameamir.ir',
    fullName: 'مشتری تست',
    phone: '09120003344',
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
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'settings-test' }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const adminJar = createCookieJar();
  const customerJar = createCookieJar();

  const requestWithJar = async (
    jar: ReturnType<typeof createCookieJar> | null,
    origin: string,
    path: string,
    init: RequestInit = {}
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Forwarded-Proto': 'https',
      Origin: origin,
      ...(jar && jar.header() ? { Cookie: jar.header() } : {}),
      ...(init.headers as Record<string, string> | undefined),
    };
    const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
    jar?.capture(res);
    const body = await res.json().catch(() => null);
    return { res, body };
  };

  try {
    // 1. Unauthenticated access rejected
    const anonRes = await requestWithJar(null, ADMIN_ORIGIN, '/api/admin/settings');
    assert.equal(anonRes.res.status, 401);

    // 2. Customer role rejected with 403
    const custLogin = await requestWithJar(
      customerJar,
      STOREFRONT_ORIGIN,
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({
          email: 'customer-settings@codenameamir.ir',
          password: customerPassword,
        }),
      }
    );
    assert.equal(custLogin.res.status, 200);

    const custAdminRes = await requestWithJar(
      customerJar,
      ADMIN_ORIGIN,
      '/api/admin/settings'
    );
    assert.equal(custAdminRes.res.status, 403);

    // 3. Admin login & fetch full settings + providerStatus
    const adminLogin = await requestWithJar(
      adminJar,
      ADMIN_ORIGIN,
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({
          email: 'settings-admin@codenameamir.ir',
          password: adminPassword,
        }),
      }
    );
    assert.equal(adminLogin.res.status, 200);

    const initialSettings = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings');
    assert.equal(initialSettings.res.status, 200);
    assert.ok(initialSettings.body.settings.identity);
    assert.ok(initialSettings.body.settings.notifications);
    assert.ok(initialSettings.body.providerStatus);
    assert.ok(initialSettings.body.providerStatus.email);
    assert.ok(initialSettings.body.providerStatus.sms);

    // 4. Reject unsafe URL, invalid email, and negative minOrderAmount
    const badLogoRes = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        identity: { logoUrl: 'javascript:alert(1)' },
      }),
    });
    assert.equal(badLogoRes.res.status, 400);

    const badEmailRes = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        contact: { email: 'not-an-email' },
      }),
    });
    assert.equal(badEmailRes.res.status, 400);

    const badTaxRes = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        currencyAndTax: { tax: { enabled: true, ratePercent: 95 } },
      }),
    });
    assert.equal(badTaxRes.res.status, 400);

    // 5. Save comprehensive general settings update
    const updatedRes = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        identity: {
          storeName: 'موبایل امیر پرو',
          tagline: 'مرجع تخصصی پرچمداران',
        },
        contact: {
          phone: '021-91009100',
          email: 'hello@codenameamir.ir',
        },
        currencyAndTax: {
          currencyCode: 'IRT',
          priceDisplayUnit: 'million_toman',
          priceDisplaySuffix: 'میلیون تومان',
          defaultNumeralMode: 'fa',
          tax: {
            enabled: true,
            ratePercent: 10,
            labelFa: 'مالیات بر ارزش افزوده (۱۰٪)',
            includedInPrices: false,
          },
        },
        checkout: {
          minOrderAmount: 5_000_000,
          freeShippingThreshold: 100_000_000,
          allowGuestCheckout: true,
          paymentMethods: DEFAULT_STORE_SETTINGS_FALLBACK.checkout!.paymentMethods.map((m) =>
            m.id === 'cod_demo' ? { ...m, isActive: false } : m
          ),
        },
        notifications: {
          sms: {
            enabled: true,
            provider: 'kavenegar',
            senderNumber: '10008663',
          },
          email: {
            enabled: true,
            senderName: 'Amir Store',
            fromEmail: 'orders@codenameamir.ir',
          },
        },
        messages: {
          announcementText: 'جشنواره زمستانی موبایل امیر آغاز شد',
          announcementActive: true,
        },
      }),
    });
    assert.equal(updatedRes.res.status, 200);
    assert.equal(updatedRes.body.settings.identity.storeName, 'موبایل امیر پرو');
    assert.equal(updatedRes.body.settings.currencyAndTax.tax.enabled, true);

    // 6. Banner CRUD and verify /api/store/config strips notifications and inactive banners
    const createActiveBanner = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/banners', {
      method: 'POST',
      body: JSON.stringify({
        title: 'بنر فعال جشنواره',
        subtitle: 'ارسال سریع',
        placement: 'home_middle',
        linkUrl: '/catalog?category=offers',
        isActive: true,
        sortOrder: 1,
      }),
    });
    assert.equal(createActiveBanner.res.status, 201);
    const activeBannerId = createActiveBanner.body.banner.id as string;

    const createInactiveBanner = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/banners', {
      method: 'POST',
      body: JSON.stringify({
        title: 'بنر غیرفعال مخفی',
        placement: 'catalog_top',
        linkUrl: '/catalog',
        isActive: false,
        sortOrder: 2,
      }),
    });
    assert.equal(createInactiveBanner.res.status, 201);
    const inactiveBannerId = createInactiveBanner.body.banner.id as string;

    const publicConfigRes = await requestWithJar(null, STOREFRONT_ORIGIN, '/api/store/config');
    assert.equal(publicConfigRes.res.status, 200);
    assert.equal(publicConfigRes.body.settings.notifications, undefined);
    assert.equal(publicConfigRes.body.settings.identity.storeName, 'موبایل امیر پرو');
    const publicBannerIds = (publicConfigRes.body.settings.banners || []).map(
      (b: { id: string }) => b.id
    );
    assert.equal(publicBannerIds.includes(activeBannerId), true);
    assert.equal(publicBannerIds.includes(inactiveBannerId), false);

    // Patch & delete banner
    const patchBanner = await requestWithJar(
      adminJar,
      ADMIN_ORIGIN,
      `/api/admin/banners/${encodeURIComponent(activeBannerId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ title: 'بنر بروزرسانی‌شده' }),
      }
    );
    assert.equal(patchBanner.res.status, 200);
    assert.equal(patchBanner.body.banner.title, 'بنر بروزرسانی‌شده');

    const delBanner = await requestWithJar(
      adminJar,
      ADMIN_ORIGIN,
      `/api/admin/banners/${encodeURIComponent(inactiveBannerId)}`,
      { method: 'DELETE' }
    );
    assert.equal(delBanner.res.status, 200);

    // 7. POST /api/orders rule enforcement:
    // 7a. Inactive payment method -> 400
    const inactivePmOrder = await requestWithJar(null, STOREFRONT_ORIGIN, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار تست',
        customerPhone: '09121112233',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، کوچه شقایق، پلاک ۱۰',
        postalCode: '1593643111',
        paymentMethod: 'cod_demo',
        items: [{ productId: 'galaxy-a55-5g', qty: 1 }],
      }),
    });
    assert.equal(inactivePmOrder.res.status, 400);

    // 7b. Below minOrderAmount (5,000,000) -> 400
    // Raise minOrderAmount above pixel-9-pro price temporarily to confirm enforcement
    await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ checkout: { minOrderAmount: 200_000_000 } }),
    });
    const belowMinOrder = await requestWithJar(null, STOREFRONT_ORIGIN, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار تست',
        customerPhone: '09121112233',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، کوچه شقایق، پلاک ۱۰',
        postalCode: '1593643111',
        paymentMethod: 'online_demo',
        items: [{ productId: 'galaxy-a55-5g', qty: 1 }],
      }),
    });
    assert.equal(belowMinOrder.res.status, 400);

    // Lower minOrderAmount to 5,000,000 and verify taxAmount is calculated on order creation
    await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ checkout: { minOrderAmount: 5_000_000 } }),
    });
    const validTaxOrder = await requestWithJar(null, STOREFRONT_ORIGIN, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار تست مالیات',
        customerPhone: '09121112234',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، کوچه شقایق، پلاک ۱۴',
        postalCode: '1593643111',
        paymentMethod: 'online_demo',
        shippingCarrier: 'tehran_courier',
        items: [{ productId: 'galaxy-a55-5g', qty: 1 }],
      }),
    });
    assert.equal(validTaxOrder.res.status, 201);
    assert.ok(validTaxOrder.body.order.taxAmount > 0);
    assert.equal(
      validTaxOrder.body.order.totalAmount,
      validTaxOrder.body.order.subtotal -
        (validTaxOrder.body.order.couponDiscount || 0) +
        validTaxOrder.body.order.shippingCost +
        validTaxOrder.body.order.taxAmount
    );

    // 7c. Maintenance mode blocks non-admin orders with 503, allows admin bypass
    await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        maintenance: {
          enabled: true,
          message: 'سایت موقتاً در حال بروزرسانی است',
          allowAdminBypass: true,
        },
      }),
    });

    const blockedMaintOrder = await requestWithJar(null, STOREFRONT_ORIGIN, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار در تعمیرات',
        customerPhone: '09121112235',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، کوچه شقایق، پلاک ۱۸',
        postalCode: '1593643111',
        paymentMethod: 'online_demo',
        items: [{ productId: 'galaxy-a55-5g', qty: 1 }],
      }),
    });
    assert.equal(blockedMaintOrder.res.status, 503);

    const adminBypassOrder = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'سفارش تست مدیر',
        customerPhone: '09120001122',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، کوچه شقایق، پلاک ۲۰',
        postalCode: '1593643111',
        paymentMethod: 'online_demo',
        items: [{ productId: 'galaxy-a55-5g', qty: 1 }],
      }),
    });
    assert.equal(adminBypassOrder.res.status, 201);

    // 8. Reset general settings restores defaults
    const resetRes = await requestWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/settings/reset', {
      method: 'POST',
    });
    assert.equal(resetRes.res.status, 200);
    assert.equal(resetRes.body.settings.identity.storeName, 'فروشگاه موبایل امیر');
    assert.equal(resetRes.body.settings.maintenance.enabled, false);
    assert.equal(resetRes.body.settings.currencyAndTax.tax.enabled, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('General Store Settings client helpers: formatStorePrice, sanitizeLinkUrl, calculateCartSummary tax & minOrder', () => {
  const rialSettings = {
    ...DEFAULT_STORE_SETTINGS_FALLBACK,
    currencyAndTax: {
      currencyCode: 'IRR' as const,
      currencyLabel: 'ریال',
      priceDisplayUnit: 'rial' as const,
      priceDisplaySuffix: 'ریال',
      defaultNumeralMode: 'en' as const,
      tax: { enabled: true, ratePercent: 10, labelFa: 'مالیات', includedInPrices: false },
    },
  };
  const rialPrice = formatStorePrice(1_500_000, rialSettings, 'en');
  assert.equal(rialPrice.formatted, '15,000,000 ریال');

  const millionPrice = formatStorePrice(
    32_500_000,
    {
      ...DEFAULT_STORE_SETTINGS_FALLBACK,
      currencyAndTax: {
        ...DEFAULT_STORE_SETTINGS_FALLBACK.currencyAndTax!,
        priceDisplayUnit: 'million_toman',
        priceDisplaySuffix: 'میلیون تومان',
      },
    },
    'en'
  );
  assert.equal(millionPrice.formatted, '32.5 میلیون تومان');

  assert.equal(sanitizeLinkUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeLinkUrl('/catalog?cat=phones'), '/catalog?cat=phones');
  assert.equal(sanitizeLinkUrl('https://instagram.com/amirmobile'), 'https://instagram.com/amirmobile');

  const summary = calculateCartSummary(
    [
      {
        key: 'p1',
        productId: 'p1',
        slug: 'p1',
        nameFa: 'گوشی تست',
        brand: 'Samsung',
        image: '',
        colorName: 'مشکی',
        colorHex: '#111111',
        storageLabel: '128GB',
        warranty: '۱۸ ماهه',
        unitPrice: 10_000_000,
        originalUnitPrice: 10_000_000,
        qty: 1,
        stockCount: 5,
      },
    ],
    null,
    [],
    50_000_000,
    {
      city: 'تهران',
      deliverySlot: 'express',
      taxConfig: { enabled: true, ratePercent: 9, labelFa: 'مالیات', includedInPrices: false },
      minOrderAmount: 5_000_000,
    }
  );
  assert.equal(summary.taxAmount, 900_000);
  assert.equal(summary.totalPayable, 10_000_000 + summary.shippingCost + 900_000);
  assert.equal(summary.meetsMinOrder, true);
});
