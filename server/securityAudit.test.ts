import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createServerApp } from '../server.ts';
import { AuthService, createMemoryAuthStorage, hashPassword } from './authStore.ts';
import { validateRasterImageDataUri, validateSafeMediaUrlServer } from './config.ts';

const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
const ALLOWED_ORIGIN = 'https://amir-mobile-store.codenameamir.ir';
const ADMIN_ORIGIN = 'https://admin.codenameamir.ir';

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
    get(name: string) {
      return cookies.get(name);
    },
  };
}

test('Security hardening: HTTPS redirect/403 enforcement, CSRF protection, and error/health scrubbing', async () => {
  const storage = createMemoryAuthStorage();
  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: ALLOWED_ORIGIN,
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'mock_1' }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Insecure HTTP API call behind proxy is rejected with 403
    const httpApiRes = await fetch(`${baseUrl}/api/products`, {
      headers: {
        Host: 'api.codenameamir.ir',
        'X-Forwarded-Proto': 'http',
      },
    });
    assert.equal(httpApiRes.status, 403);

    // 2. Insecure HTTP page request behind proxy receives 301 HTTPS redirect
    const httpPageRes = await fetch(`${baseUrl}/privacy`, {
      redirect: 'manual',
      headers: {
        Host: 'amir-mobile-store.codenameamir.ir',
        'X-Forwarded-Proto': 'http',
      },
    });
    assert.equal(httpPageRes.status, 301);
    const redirectLoc = httpPageRes.headers.get('location') || '';
    assert.ok(redirectLoc.startsWith('https://'));
    assert.ok(redirectLoc.endsWith('/privacy'));

    // 3. Health probe works and scrubs sensitive fields in production
    const healthRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Host: 'api.codenameamir.ir', 'X-Forwarded-Proto': 'http' },
    });
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as Record<string, any>;
    assert.equal(healthBody.storage?.detail, undefined);
    assert.equal(healthBody.resend?.fromAddress, undefined);

    // 4. Strict HTTPS security headers on HTTPS requests
    const httpsRes = await fetch(`${baseUrl}/api/products`, {
      headers: {
        Origin: ALLOWED_ORIGIN,
        'X-Forwarded-Proto': 'https',
      },
    });
    assert.equal(httpsRes.status, 200);
    assert.match(httpsRes.headers.get('strict-transport-security') || '', /max-age=31536000/);
    assert.match(httpsRes.headers.get('content-security-policy') || '', /upgrade-insecure-requests/);

    // 5. Cross-site Sec-Fetch-Site cookie write without Origin (and disallowed Origin) blocked by CSRF middleware
    const csrfRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'X-Forwarded-Proto': 'https',
        Cookie: 'amir_session=fake-token',
        'Sec-Fetch-Site': 'cross-site',
      },
    });
    assert.equal(csrfRes.status, 403);

    const evilOriginRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example.com',
        'X-Forwarded-Proto': 'https',
        Cookie: 'amir_session=fake-token',
      },
    });
    assert.equal(evilOriginRes.status, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Security hardening: session rotation, brute-force lockout, blocked users, and media validation', async () => {
  const storage = createMemoryAuthStorage();
  const user = await storage.createUser({
    email: 'customer.sec@codenameamir.ir',
    username: 'custsec',
    fullName: 'مشتری تست امنیت',
    phone: '09123334455',
    passwordHash: hashPassword('StrongPass2026!'),
  });

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: ALLOWED_ORIGIN,
    },
    storage,
    disableVite: true,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const jar = createCookieJar();

  const apiFetch = async (
    path: string,
    init: RequestInit = {},
    cookieOverride?: string
  ) => {
    const cookieHeader = cookieOverride ?? jar.header();
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Origin: ALLOWED_ORIGIN,
        'X-Forwarded-Proto': 'https',
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        ...(init.headers || {}),
      },
    });
    if (!cookieOverride) jar.capture(res);
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    return { res, body };
  };

  try {
    // 1. Valid login + session refresh rotates token and invalidates old session token
    const login = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({
        email: 'customer.sec@codenameamir.ir',
        password: 'StrongPass2026!',
      }),
    });
    assert.equal(login.res.status, 200);
    const oldToken = jar.get('amir_session');
    assert.ok(oldToken);

    const refresh = await apiFetch('/api/auth/refresh', { method: 'POST' });
    assert.equal(refresh.res.status, 200);
    const newToken = jar.get('amir_session');
    assert.ok(newToken);
    assert.notEqual(newToken, oldToken);

    const oldTokenCheck = await apiFetch('/api/auth/me', { method: 'GET' }, `amir_session=${oldToken}`);
    assert.equal(oldTokenCheck.body.authenticated, false);

    // 2. Spoofed JPEG with SVG payload rejected on upload/profile
    const spoofedUpload = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        fullName: 'مشتری تست امنیت',
        phone: '09123334455',
        avatarUrl: 'data:image/jpeg;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+',
      }),
    });
    assert.equal(spoofedUpload.res.status, 400);

    // Unit validation checks for magic bytes & unsafe URLs
    assert.equal(
      validateRasterImageDataUri('data:image/png;base64,PHN2Zz4=').ok,
      false
    );
    assert.equal(
      validateRasterImageDataUri('data:image/jpeg;base64,/9j/4AAQSkZJRg==').ok,
      true
    );
    assert.equal(validateSafeMediaUrlServer('//evil.example/banner.png').ok, false);
    assert.equal(validateSafeMediaUrlServer('javascript:alert(1)').ok, false);

    // 3. Blocked user loses active session & cannot sign in
    await storage.updateUser(user.id, (u) => ({ ...u, isBlocked: true }));
    const blockedMe = await apiFetch('/api/auth/me', { method: 'GET' });
    assert.equal(blockedMe.body.authenticated, false);

    const blockedLogin = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({
        email: 'customer.sec@codenameamir.ir',
        password: 'StrongPass2026!',
      }),
    });
    assert.equal(blockedLogin.res.status, 403);

    // 4. Unblock and trigger 12 distributed failed logins across rotating IPs -> 12th locks with 429 and blocks valid password from fresh IP
    await storage.updateUser(user.id, (u) => ({ ...u, isBlocked: false }));
    for (let i = 0; i < 11; i += 1) {
      const fail = await apiFetch('/api/auth/login-password', {
        method: 'POST',
        headers: { 'X-Forwarded-For': `198.51.100.${i + 10}` },
        body: JSON.stringify({
          email: 'customer.sec@codenameamir.ir',
          password: 'WrongPassword123',
        }),
      });
      assert.equal(fail.res.status, 401);
    }
    const triggerLock = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.50' },
      body: JSON.stringify({
        email: 'customer.sec@codenameamir.ir',
        password: 'WrongPassword123',
      }),
    });
    assert.equal(triggerLock.res.status, 429);

    const locked = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.99' },
      body: JSON.stringify({
        email: 'customer.sec@codenameamir.ir',
        password: 'StrongPass2026!',
      }),
    });
    assert.equal(locked.res.status, 429);

    // 5. AuthService hourly OTP rate cap (max 6 per hour per email)
    const authService = new AuthService(storage, TEST_SECRET);
    for (let i = 0; i < 6; i += 1) {
      const issued = await authService.createOtpChallenge({
        email: 'otpcap@codenameamir.ir',
        purpose: 'login',
      });
      assert.equal(issued.ok, true);
      await authService.clearOtpChallenge('otpcap@codenameamir.ir', 'login');
    }
    const hourlyBlocked = await authService.createOtpChallenge({
      email: 'otpcap@codenameamir.ir',
      purpose: 'login',
    });
    assert.equal(hourlyBlocked.ok, false);
    if (!hourlyBlocked.ok) {
      assert.equal(hourlyBlocked.reason, 'hourly_limit');
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Security hardening: payment amount anti-tamper, token replay protection, gateway verification, RBAC, and signed backup restore', async () => {
  const storage = createMemoryAuthStorage();
  await storage.createUser({
    email: 'admin.sec@codenameamir.ir',
    username: 'adminsec',
    fullName: 'مدیر کل امنیت',
    phone: '09120001111',
    role: 'admin',
    passwordHash: hashPassword('AdminStrong2026!'),
  });
  await storage.createUser({
    email: 'buyer.sec@codenameamir.ir',
    username: 'buyersec',
    fullName: 'خریدار تست پرداخت',
    phone: '09128889900',
    role: 'customer',
    passwordHash: hashPassword('BuyerStrong2026!'),
  });

  const catalogProducts = await storage.listProducts();
  const sampleProduct = catalogProducts[0];
  assert.ok(sampleProduct);

  const capturedGatewayBodies: Array<Record<string, unknown>> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url === 'https://gateway.test/verify') {
      capturedGatewayBodies.push(JSON.parse(String(init?.body || '{}')) as Record<string, unknown>);
      return new Response(
        JSON.stringify({ verified: true, refId: 'PSP-VERIFIED-9001' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(input as any, init);
  }) as typeof fetch;

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: `${ALLOWED_ORIGIN},${ADMIN_ORIGIN}`,
      PAYMENT_GATEWAY_VERIFY_URL: 'https://gateway.test/verify',
    },
    storage,
    disableVite: true,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const buyerJar = createCookieJar();
  const adminJar = createCookieJar();

  const reqWithJar = async (
    jar: ReturnType<typeof createCookieJar>,
    origin: string,
    path: string,
    init: RequestInit = {}
  ) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        'X-Forwarded-Proto': 'https',
        ...(jar.header() ? { Cookie: jar.header() } : {}),
        ...(init.headers || {}),
      },
    });
    jar.capture(res);
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    return { res, body };
  };

  try {
    // 1. Login buyer & create order (test client tampered price overridden + paymentToken returned)
    await reqWithJar(buyerJar, ALLOWED_ORIGIN, '/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({
        email: 'buyer.sec@codenameamir.ir',
        password: 'BuyerStrong2026!',
      }),
    });

    const createOrderRes = await reqWithJar(buyerJar, ALLOWED_ORIGIN, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'خریدار تست پرداخت',
        customerPhone: '09128889900',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، پلاک ۱۲۰',
        postalCode: '1136912345',
        deliverySlot: 'standard',
        shippingCarrier: 'pishtaz',
        items: [
          {
            productId: sampleProduct.id,
            slug: sampleProduct.slug,
            nameFa: sampleProduct.nameFa,
            brand: sampleProduct.brand,
            unitPrice: 1, // tampered client price
            qty: 1,
          },
        ],
        totalAmount: 1, // tampered client total
      }),
    });
    assert.equal(createOrderRes.res.status, 201);
    const createdOrder = createOrderRes.body.order;
    assert.ok(createdOrder.totalAmount > 1000);
    const initialPaymentToken = createOrderRes.body.paymentToken as string;
    assert.ok(initialPaymentToken);

    // 2. Tampering amount at payment callback fails with 400
    const tamperPay = await reqWithJar(
      buyerJar,
      ALLOWED_ORIGIN,
      `/api/orders/${encodeURIComponent(createdOrder.orderCode)}/payment`,
      {
        method: 'POST',
        body: JSON.stringify({
          outcome: 'success',
          amount: 1000,
          paymentToken: initialPaymentToken,
        }),
      }
    );
    assert.equal(tamperPay.res.status, 400);

    // 3. Re-initiate and verify server-to-server PSP verification sends exact server amount (Rial = Toman * 10)
    const initPay = await reqWithJar(
      buyerJar,
      ALLOWED_ORIGIN,
      `/api/orders/${encodeURIComponent(createdOrder.orderCode)}/payment/initiate`,
      { method: 'POST', body: JSON.stringify({}) }
    );
    assert.equal(initPay.res.status, 200);
    assert.equal(initPay.body.gatewayMode, 'gateway');

    const validPay = await reqWithJar(
      buyerJar,
      ALLOWED_ORIGIN,
      `/api/orders/${encodeURIComponent(createdOrder.orderCode)}/payment`,
      {
        method: 'POST',
        body: JSON.stringify({
          outcome: 'success',
          paymentToken: initPay.body.paymentToken,
          authority: initPay.body.authority,
        }),
      }
    );
    assert.equal(validPay.res.status, 200);
    assert.equal(validPay.body.shaparakRef, 'SHP-PSP-VERIFIED-9001');
    assert.ok(capturedGatewayBodies.length === 1);
    assert.equal(capturedGatewayBodies[0]?.amount, createdOrder.totalAmount);
    assert.equal(capturedGatewayBodies[0]?.amountRial, createdOrder.totalAmount * 10);

    // 4. Paid order cannot be re-initiated (409)
    const reInit = await reqWithJar(
      buyerJar,
      ALLOWED_ORIGIN,
      `/api/orders/${encodeURIComponent(createdOrder.orderCode)}/payment/initiate`,
      { method: 'POST', body: JSON.stringify({}) }
    );
    assert.equal(reInit.res.status, 409);

    // 5. Buyer blocked from admin backup export
    const forbiddenExport = await reqWithJar(buyerJar, ADMIN_ORIGIN, '/api/admin/backup/export');
    assert.equal(forbiddenExport.res.status, 403);

    // 6. Admin login, signed backup export (no passwordHash/activeSessionIds), tamper rejection, and valid restore
    await reqWithJar(adminJar, ADMIN_ORIGIN, '/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin.sec@codenameamir.ir',
        password: 'AdminStrong2026!',
      }),
    });

    const exportRes = await reqWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/backup/export');
    assert.equal(exportRes.res.status, 200);
    assert.ok(exportRes.body.integrityHash);
    const exportedUsers = exportRes.body.backup.data.users as Array<Record<string, unknown>>;
    assert.ok(exportedUsers.length >= 2);
    assert.equal('passwordHash' in exportedUsers[0], false);
    assert.equal('activeSessionIds' in exportedUsers[0], false);

    // Tamper payload check
    const tamperedBackup = structuredClone(exportRes.body.backup);
    tamperedBackup.createdAt = 'tampered';
    const badRestore = await reqWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/backup/restore', {
      method: 'POST',
      body: JSON.stringify({
        backup: tamperedBackup,
        integrityHash: exportRes.body.integrityHash,
      }),
    });
    assert.equal(badRestore.res.status, 400);

    const goodRestore = await reqWithJar(adminJar, ADMIN_ORIGIN, '/api/admin/backup/restore', {
      method: 'POST',
      body: JSON.stringify({
        backup: exportRes.body.backup,
        integrityHash: exportRes.body.integrityHash,
      }),
    });
    assert.equal(goodRestore.res.status, 200);
    assert.equal(goodRestore.body.ok, true);

    // 7. Audit logs contain payment tamper, verification, and backup restore events
    const auditPage = await storage.listAuditLogs({ limit: 50 });
    const actions = auditPage.logs.map((l) => l.action);
    assert.ok(actions.includes('security.payment_tamper_attempt'));
    assert.ok(actions.includes('payment.verified_success'));
    assert.ok(actions.includes('system.backup_export'));
    assert.ok(actions.includes('system.backup_restore'));
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});
