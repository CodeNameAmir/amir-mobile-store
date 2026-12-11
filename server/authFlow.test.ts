import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerApp } from '../server.ts';
import { buildApiUrl, resolveApiBaseUrl } from '../src/lib/authApi.ts';
import {
  createMemoryAuthStorage,
  createSupabaseAuthStorage,
  type OtpPurpose,
} from './authStore.ts';
import {
  getSessionCookieOptions,
  isOriginAllowed,
  isValidPasswordPolicy,
  resolveCorsConfig,
  resolveSessionSecret,
  resolveSupabaseAdminConfig,
  validateAvatarUrlServer,
} from './config.ts';

const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
const ALLOWED_ORIGIN = 'https://amir-mobile-store.codenameamir.ir';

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

test('Production config guards reject missing secrets, CORS_ORIGIN, and Supabase service role', () => {
  assert.throws(
    () => resolveSessionSecret({ NODE_ENV: 'production', AUTH_SESSION_SECRET: 'short' }),
    /AUTH_SESSION_SECRET/
  );
  assert.throws(
    () => resolveSessionSecret({ NODE_ENV: 'production' }),
    /AUTH_SESSION_SECRET/
  );
  assert.equal(
    resolveSessionSecret({ NODE_ENV: 'production', AUTH_SESSION_SECRET: TEST_SECRET }),
    TEST_SECRET
  );

  // Dev mode uses deterministic secret across restarts
  const dev1 = resolveSessionSecret({ NODE_ENV: 'development' });
  const dev2 = resolveSessionSecret({ NODE_ENV: 'development' });
  assert.equal(dev1, dev2);

  assert.throws(
    () => resolveCorsConfig({ NODE_ENV: 'production' }),
    /CORS_ORIGIN/
  );
  const cors = resolveCorsConfig({
    NODE_ENV: 'production',
    CORS_ORIGIN: 'https://amir-mobile-store.codenameamir.ir/',
  });
  assert.deepEqual(cors.allowedOrigins, ['https://amir-mobile-store.codenameamir.ir']);
  assert.equal(isOriginAllowed('https://amir-mobile-store.codenameamir.ir', cors.allowedOrigins, true), true);
  assert.equal(isOriginAllowed('https://evil.example.com', cors.allowedOrigins, true), false);

  assert.throws(
    () =>
      resolveSupabaseAdminConfig({
        NODE_ENV: 'production',
        SUPABASE_URL: 'https://demo.supabase.co',
      }),
    /SUPABASE_SERVICE_ROLE_KEY/
  );
  const supa = resolveSupabaseAdminConfig({
    NODE_ENV: 'production',
    SUPABASE_URL: 'https://demo.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-secret-key',
  });
  assert.equal(supa.configured, true);

  const prodCookie = getSessionCookieOptions({
    isProd: true,
    isHttpsRequest: true,
    maxAgeMs: 60_000,
  });
  assert.equal(prodCookie.httpOnly, true);
  assert.equal(prodCookie.sameSite, 'none');
  assert.equal(prodCookie.secure, true);
  assert.equal(prodCookie.path, '/');

  const devCookie = getSessionCookieOptions({
    isProd: false,
    isHttpsRequest: false,
    maxAgeMs: 60_000,
  });
  assert.equal(devCookie.httpOnly, true);
  assert.equal(devCookie.sameSite, 'lax');
  assert.equal(devCookie.secure, false);

  const sharedDomainCookie = getSessionCookieOptions({
    isProd: true,
    isHttpsRequest: true,
    maxAgeMs: 60_000,
    cookieDomain: '.codenameamir.ir',
  });
  assert.equal(sharedDomainCookie.sameSite, 'lax');
  assert.equal(sharedDomainCookie.secure, true);
  assert.equal(sharedDomainCookie.domain, '.codenameamir.ir');
});

test('Supabase auth storage adapter persists users & OTP challenges to PostgreSQL tables', async () => {
  const userRows = new Map<string, Record<string, unknown>>();
  const otpRows = new Map<string, Record<string, unknown>>();
  const orderRows = new Map<string, Record<string, unknown>>();

  const mockSupabase = {
    from(table: string) {
      if (table === 'app_users') {
        return {
          select(_cols?: string, opts?: { count?: string; head?: boolean }) {
            if (opts?.head) {
              return Promise.resolve({ count: userRows.size, error: null });
            }
            return {
              eq(field: string, value: string) {
                return {
                  maybeSingle: async () => {
                    const found = [...userRows.values()].find((r) => r[field] === value) || null;
                    return { data: found, error: null };
                  },
                };
              },
            };
          },
          insert(row: Record<string, unknown>) {
            userRows.set(String(row.id), row);
            return {
              select() {
                return {
                  single: async () => ({ data: row, error: null }),
                };
              },
            };
          },
          update(patch: Record<string, unknown>) {
            return {
              eq(field: string, value: string) {
                const existing = [...userRows.values()].find((r) => r[field] === value);
                const updated = existing ? { ...existing, ...patch } : null;
                if (updated) {
                  userRows.set(String(updated.id), updated);
                }
                return {
                  select() {
                    return {
                      single: async () => ({ data: updated, error: null }),
                    };
                  },
                };
              },
            };
          },
        };
      }

      if (table === 'auth_otp_challenges') {
        return {
          select() {
            return {
              eq(field: string, value: string) {
                return {
                  maybeSingle: async () => {
                    const found = [...otpRows.values()].find((r) => r[field] === value) || null;
                    return { data: found, error: null };
                  },
                };
              },
            };
          },
          upsert: async (row: Record<string, unknown>) => {
            otpRows.set(String(row.challenge_key), row);
            return { error: null };
          },
          delete() {
            return {
              eq: async (field: string, value: string) => {
                for (const [k, v] of otpRows.entries()) {
                  if (v[field] === value) otpRows.delete(k);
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
              eq(field: string, value: string) {
                const matched = [...orderRows.values()].filter((r) => r[field] === value);
                return {
                  order() {
                    return Promise.resolve({ data: matched, error: null });
                  },
                  maybeSingle: async () => ({ data: matched[0] || null, error: null }),
                };
              },
            };
          },
          insert(row: Record<string, unknown>) {
            orderRows.set(String(row.order_code), {
              ...row,
              created_at: new Date().toISOString(),
            });
            return {
              select() {
                return {
                  single: async () => ({
                    data: orderRows.get(String(row.order_code)) || row,
                    error: null,
                  }),
                };
              },
            };
          },
        };
      }

      throw new Error(`Unexpected table ${table}`);
    },
  } as unknown as SupabaseClient;

  const adapter = createSupabaseAuthStorage(mockSupabase);
  const health = await adapter.checkHealth();
  assert.equal(health.ok, true);
  assert.equal(health.mode, 'supabase');

  const created = await adapter.createUser({
    email: 'buyer@codenameamir.ir',
    fullName: 'امیرحسین رضایی',
    phone: '09121234567',
    passwordHash: 'salt:hash',
  });
  assert.equal(created.email, 'buyer@codenameamir.ir');
  assert.deepEqual(created.wishlist, []);

  const updatedWishlist = await adapter.updateUser(created.id, (u) => ({
    ...u,
    wishlist: ['iphone-16-pro-max'],
  }));
  assert.deepEqual(updatedWishlist?.wishlist, ['iphone-16-pro-max']);

  const fetched = await adapter.findUserByEmail('buyer@codenameamir.ir');
  assert.equal(fetched?.id, created.id);
  assert.deepEqual(fetched?.wishlist, ['iphone-16-pro-max']);

  assert.deepEqual(await adapter.listUserOrders(created.id), []);
  await adapter.createOrder(created.id, {
    orderCode: 'AMIR-99001',
    shaparakRef: '12345678',
    customerName: 'امیرحسین رضایی',
    customerPhone: '09121234567',
    city: 'تهران',
    shippingAddress: 'خیابان ولیعصر',
    postalCode: '1234567890',
    deliverySlot: 'express',
    couponCode: null,
    subtotal: 10_000_000,
    productDiscount: 0,
    couponDiscount: 0,
    shippingCost: 0,
    totalAmount: 10_000_000,
    status: 'preparing',
    deliveryPin: '1234',
    imeiSample: '359182390000001',
    items: [],
    createdAt: 'امروز',
  });
  const listedOrders = await adapter.listUserOrders(created.id);
  assert.equal(listedOrders.length, 1);
  assert.equal(listedOrders[0]?.orderCode, 'AMIR-99001');

  await adapter.upsertOtpChallenge({
    challengeKey: 'login::buyer@codenameamir.ir',
    id: '11111111-1111-1111-1111-111111111111',
    email: 'buyer@codenameamir.ir',
    purpose: 'login',
    codeHash: 'abc123',
    expiresAt: Date.now() + 60_000,
    resendAvailableAt: Date.now() + 30_000,
    attempts: 0,
  });
  const challenge = await adapter.getOtpChallenge('login::buyer@codenameamir.ir');
  assert.equal(challenge?.codeHash, 'abc123');
  await adapter.deleteOtpChallenge('login::buyer@codenameamir.ir');
  assert.equal(await adapter.getOtpChallenge('login::buyer@codenameamir.ir'), null);
});

test('Full HTTP production auth flow: CORS, signup, OTP login, password login, reset, email change, session & logout', async () => {
  const issuedOtps = new Map<string, string>();
  const sentEmails: Array<{ to: string; subject: string }> = [];

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: ALLOWED_ORIGIN,
    },
    storage: createMemoryAuthStorage(),
    disableVite: true,
    onOtpIssued: ({ email, purpose, code }) => {
      issuedOtps.set(`${purpose}::${email}`, code);
    },
    sendEmail: async (input) => {
      sentEmails.push({ to: input.to, subject: input.subject });
      return {
        sent: true,
        provider: 'resend',
        emailId: `mock_resend_${sentEmails.length}`,
      };
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const jar = createCookieJar();

  const apiFetch = async (
    path: string,
    init: RequestInit = {},
    origin: string | null = ALLOWED_ORIGIN
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Forwarded-Proto': 'https',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (origin) {
      headers.Origin = origin;
    }
    const cookieHeader = jar.header();
    if (cookieHeader) {
      headers.Cookie = cookieHeader;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });
    const setCookies = jar.capture(res);
    const body = await res.json().catch(() => null);
    return { res, body, setCookies };
  };

  try {
    // 1. Health check
    const health = await apiFetch('/api/health', { method: 'GET' }, null);
    assert.equal(health.res.status, 200);
    assert.equal(health.body.ok, true);
    assert.equal(health.body.corsConfigured, true);

    // 2. CORS preflight + blocked origin
    const preflight = await fetch(`${baseUrl}/api/auth/status`, {
      method: 'OPTIONS',
      headers: { Origin: ALLOWED_ORIGIN },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), ALLOWED_ORIGIN);
    assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');

    const evilCors = await apiFetch('/api/auth/me', { method: 'GET' }, 'https://evil.example.com');
    assert.equal(evilCors.res.status, 403);

    // Same-origin POST (e.g. Render service serving its own preview URL with Origin matching Host)
    const renderHostStatus = await new Promise<number>((resolve, reject) => {
      const payload = JSON.stringify({ allDevices: false });
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: address.port,
          path: '/api/auth/logout',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
            Host: 'amir-mobile-store.onrender.com',
            Origin: 'https://amir-mobile-store.onrender.com',
            'X-Forwarded-Proto': 'https',
          },
        },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode || 0));
        }
      );
      req.on('error', reject);
      req.write(payload);
      req.end();
    });
    assert.equal(renderHostStatus, 200);

    // 3. Signup with OTP + HttpOnly cross-site cookie check
    const email1 = 'customer@codenameamir.ir';
    const initialPw = 'AmirStore2026!';

    const signupOtp = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email1,
        purpose: 'signup',
        fullName: 'امیرحسین کریمی',
        phone: '09123456789',
        password: initialPw,
      }),
    });
    assert.equal(signupOtp.res.status, 200);
    assert.equal(signupOtp.body.sent, true);
    assert.equal(signupOtp.body.provider, 'resend');
    assert.equal(signupOtp.body.previewCode, undefined);

    const signupCode = issuedOtps.get(`signup::${email1}`);
    assert.ok(signupCode && /^\d{6}$/.test(signupCode));

    const verifySignup = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email1,
        purpose: 'signup',
        code: signupCode,
      }),
    });
    assert.equal(verifySignup.res.status, 200);
    assert.equal(verifySignup.body.authenticated, true);
    assert.equal(verifySignup.body.user.email, email1);

    const cookieLine = verifySignup.setCookies.find((c) => c.startsWith('amir_session='));
    assert.ok(cookieLine, 'Expected amir_session Set-Cookie header');
    assert.match(cookieLine, /HttpOnly/i);
    assert.match(cookieLine, /SameSite=None/i);
    assert.match(cookieLine, /Secure/i);

    // 4. Session persistence across refresh (/api/auth/me)
    const me1 = await apiFetch('/api/auth/me', { method: 'GET' });
    assert.equal(me1.res.status, 200);
    assert.equal(me1.body.authenticated, true);
    assert.equal(me1.body.user.fullName, 'امیرحسین کریمی');

    // 5. Logout & verify session revoked
    const logout1 = await apiFetch('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ allDevices: false }),
    });
    assert.equal(logout1.res.status, 200);
    assert.equal(jar.get('amir_session'), undefined);

    const meAfterLogout = await apiFetch('/api/auth/me', { method: 'GET' });
    assert.equal(meAfterLogout.body.authenticated, false);

    // 6. Password login
    const badPw = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: 'WrongPassword1' }),
    });
    assert.equal(badPw.res.status, 401);

    const pwLogin = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: initialPw }),
    });
    assert.equal(pwLogin.res.status, 200);
    assert.equal(pwLogin.body.authenticated, true);

    // 7. Reject OTP login for unregistered email (must not auto-create account)
    const unknownOtpLogin = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email: 'nobody@codenameamir.ir', purpose: 'login' }),
    });
    assert.equal(unknownOtpLogin.res.status, 404);

    // 8. Logout then Login with Email OTP for existing account (when 2FA is off)
    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });

    const loginOtpReq = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email: email1, purpose: 'login' }),
    });
    assert.equal(loginOtpReq.res.status, 200);
    const loginOtpCode = issuedOtps.get(`login::${email1}`);
    assert.ok(loginOtpCode);

    const loginOtpVerify = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email1,
        purpose: 'login',
        code: loginOtpCode,
      }),
    });
    assert.equal(loginOtpVerify.res.status, 200);
    assert.equal(loginOtpVerify.body.authenticated, true);

    // 9. Enable 2FA -> password login requires step-2 email OTP -> passwordless OTP login blocked
    const badToggle2fa = await apiFetch('/api/auth/two-factor', {
      method: 'POST',
      body: JSON.stringify({ enabled: true, currentPassword: 'WrongPassword!' }),
    });
    assert.equal(badToggle2fa.res.status, 400);

    const enable2fa = await apiFetch('/api/auth/two-factor', {
      method: 'POST',
      body: JSON.stringify({ enabled: true, currentPassword: initialPw }),
    });
    assert.equal(enable2fa.res.status, 200);
    assert.equal(enable2fa.body.user.twoFactorEnabled, true);

    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });

    // Passwordless OTP login must be rejected while 2FA is enabled
    const blockedOtpLogin = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email: email1, purpose: 'login' }),
    });
    assert.equal(blockedOtpLogin.res.status, 403);

    // Step 1: password login returns requires2FA: true without setting session cookie yet
    const pw2faStep1 = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: email1, password: initialPw }),
    });
    assert.equal(pw2faStep1.res.status, 200);
    assert.equal(pw2faStep1.body.authenticated, false);
    assert.equal(pw2faStep1.body.requires2FA, true);
    assert.ok(pw2faStep1.body.twoFactorToken);
    assert.equal(jar.get('amir_session'), undefined);

    const twoFaCode = issuedOtps.get(`login-2fa::${email1}`);
    assert.ok(twoFaCode && /^\d{6}$/.test(twoFaCode));

    // Step 2: verify 2FA OTP completes sign-in and sets HttpOnly cookie
    const pw2faStep2 = await apiFetch('/api/auth/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({
        twoFactorToken: pw2faStep1.body.twoFactorToken,
        code: twoFaCode,
      }),
    });
    assert.equal(pw2faStep2.res.status, 200);
    assert.equal(pw2faStep2.body.authenticated, true);
    assert.equal(pw2faStep2.body.user.twoFactorEnabled, true);
    assert.ok(jar.get('amir_session'));

    // Disable 2FA cleanly
    const disable2fa = await apiFetch('/api/auth/two-factor', {
      method: 'POST',
      body: JSON.stringify({ enabled: false, currentPassword: initialPw }),
    });
    assert.equal(disable2fa.res.status, 200);
    assert.equal(disable2fa.body.user.twoFactorEnabled, false);

    // 10. Email change (authenticated)
    const email2 = 'updated@codenameamir.ir';
    const changeEmailReq = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email: email2, purpose: 'change-email' }),
    });
    assert.equal(changeEmailReq.res.status, 200);
    const changeEmailCode = issuedOtps.get(`change-email::${email2}`);
    assert.ok(changeEmailCode);

    const changeEmailVerify = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email2,
        purpose: 'change-email',
        code: changeEmailCode,
      }),
    });
    assert.equal(changeEmailVerify.res.status, 200);
    assert.equal(changeEmailVerify.body.user.email, email2);

    const meAfterEmailChange = await apiFetch('/api/auth/me', { method: 'GET' });
    assert.equal(meAfterEmailChange.body.user.email, email2);

    // 11. Password reset on updated email
    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });

    const resetReq = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email: email2, purpose: 'reset-password' }),
    });
    assert.equal(resetReq.res.status, 200);
    const resetCode = issuedOtps.get(`reset-password::${email2}`);
    assert.ok(resetCode);

    const newPw = 'NewAmirStore99!';
    const resetVerify = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email2,
        purpose: 'reset-password',
        code: resetCode,
        newPassword: newPw,
      }),
    });
    assert.equal(resetVerify.res.status, 200);
    assert.equal(resetVerify.body.authenticated, true);

    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });

    const loginOldPw = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: email2, password: initialPw }),
    });
    assert.equal(loginOldPw.res.status, 401);

    const loginNewPw = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: email2, password: newPw }),
    });
    assert.equal(loginNewPw.res.status, 200);
    assert.equal(loginNewPw.body.authenticated, true);
    assert.equal(loginNewPw.body.user.email, email2);

    // 12. Fresh account has 0 orders & empty wishlist, then wishlist & orders persist in DB scoped per user
    assert.deepEqual(loginNewPw.body.user.wishlist, []);
    const myOrdersBefore = await apiFetch('/api/orders/mine', { method: 'GET' });
    assert.equal(myOrdersBefore.res.status, 200);
    assert.deepEqual(myOrdersBefore.body.orders, []);

    const toggleAdd = await apiFetch('/api/auth/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ productId: 'iphone-16-pro-max' }),
    });
    assert.equal(toggleAdd.res.status, 200);
    assert.equal(toggleAdd.body.added, true);
    assert.deepEqual(toggleAdd.body.wishlist, ['iphone-16-pro-max']);

    const meWithWishlist = await apiFetch('/api/auth/me', { method: 'GET' });
    assert.deepEqual(meWithWishlist.body.user.wishlist, ['iphone-16-pro-max']);

    const placedOrder = await apiFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        orderCode: 'AMIR-77881',
        shaparakRef: '88221144',
        customerName: 'امیرحسین کریمی',
        customerPhone: '09123456789',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، پلاک ۱۰۰',
        postalCode: '1234567890',
        deliverySlot: 'express',
        couponCode: null,
        subtotal: 94_200_000,
        productDiscount: 0,
        couponDiscount: 0,
        shippingCost: 0,
        totalAmount: 94_200_000,
        status: 'preparing',
        deliveryPin: '۴۲۱۲',
        imeiSample: '359182390192999',
        items: [{ key: 'k1', productId: 'iphone-16-pro-max', qty: 1 }],
      }),
    });
    assert.equal(placedOrder.res.status, 201);

    const myOrdersAfter = await apiFetch('/api/orders/mine', { method: 'GET' });
    assert.equal(myOrdersAfter.res.status, 200);
    assert.equal(myOrdersAfter.body.orders.length, 1);
    assert.equal(myOrdersAfter.body.orders[0].orderCode, 'AMIR-77881');

    // Second brand-new user must see 0 orders and empty wishlist (no cross-user or sample leakage)
    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    const email3 = 'brandnew@codenameamir.ir';
    await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email3,
        purpose: 'signup',
        fullName: 'کاربر جدید',
        phone: '09120001122',
        password: 'FreshUser2026!',
      }),
    });
    const code3 = issuedOtps.get(`signup::${email3}`);
    const signup3 = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email: email3, purpose: 'signup', code: code3 }),
    });
    assert.equal(signup3.res.status, 200);
    assert.deepEqual(signup3.body.user.wishlist, []);

    const user3Orders = await apiFetch('/api/orders/mine', { method: 'GET' });
    assert.equal(user3Orders.res.status, 200);
    assert.deepEqual(user3Orders.body.orders, []);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Frontend API base URL resolves VITE_API_URL and guards amir-mobile-store.codenameamir.ir against relative 405 calls', () => {
  assert.equal(
    resolveApiBaseUrl('https://api.codenameamir.ir/', 'amir-mobile-store.codenameamir.ir'),
    'https://api.codenameamir.ir'
  );
  assert.equal(
    resolveApiBaseUrl('', 'amir-mobile-store.codenameamir.ir'),
    'https://api.codenameamir.ir'
  );
  assert.equal(resolveApiBaseUrl('', 'amir-mobile-store.onrender.com'), '');
  assert.equal(resolveApiBaseUrl('', 'localhost'), '');
  assert.equal(
    buildApiUrl('/api/auth/send-otp', 'https://api.codenameamir.ir'),
    'https://api.codenameamir.ir/api/auth/send-otp'
  );
});

test('Username API flow: availability, signup, identifier login/OTP/reset with maskedEmail, change, public profile, and review badge', async () => {
  const issuedOtps = new Map<string, string>();
  const storage = createMemoryAuthStorage();

  const app = await createServerApp({
    storage,
    disableVite: true,
    env: {
      NODE_ENV: 'test',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: ALLOWED_ORIGIN,
    },
    onOtpIssued: ({ email, purpose, code }) => {
      issuedOtps.set(`${purpose}::${email}`, code);
    },
    sendEmail: async () => ({
      sent: true,
      provider: 'resend',
      emailId: 'mock-username-email',
    }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const jar = createCookieJar();

  const apiFetch = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(jar.header() ? { cookie: jar.header() } : {}),
        ...(init.headers || {}),
      },
    });
    jar.capture(res);
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    return { res, body };
  };

  try {
    // 1. Live availability check (reserved, invalid, valid)
    const reservedCheck = await apiFetch('/api/auth/username-available?username=admin');
    assert.equal(reservedCheck.res.status, 200);
    assert.equal(reservedCheck.body.valid, false);
    assert.equal(reservedCheck.body.available, false);

    const validCheck = await apiFetch('/api/auth/username-available?username=@Amir_Test1');
    assert.equal(validCheck.res.status, 200);
    assert.equal(validCheck.body.valid, true);
    assert.equal(validCheck.body.available, true);
    assert.equal(validCheck.body.normalized, 'amir_test1');

    // 2. Signup with username
    const email1 = 'alice.user@codenameamir.ir';
    const pw1 = 'AlicePass2026!';
    const signupReq = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email1,
        username: '@Alice_Store',
        purpose: 'signup',
        fullName: 'آلیس محمدی',
        phone: '09123334455',
        password: pw1,
      }),
    });
    assert.equal(signupReq.res.status, 200);
    const code1 = issuedOtps.get(`signup::${email1}`);
    assert.ok(code1);

    const verifySignup = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email: email1, purpose: 'signup', code: code1 }),
    });
    assert.equal(verifySignup.res.status, 200);
    assert.equal(verifySignup.body.user.username, 'alice_store');

    // Own username returns isCurrent=true; unauthenticated visitor sees available=false + suggestions
    const selfCheck = await apiFetch('/api/auth/username-available?username=alice_store');
    assert.equal(selfCheck.body.available, true);
    assert.equal(selfCheck.body.isCurrent, true);

    const visitorCheckRes = await fetch(`${baseUrl}/api/auth/username-available?username=alice_store`);
    const visitorCheck = (await visitorCheckRes.json()) as Record<string, any>;
    assert.equal(visitorCheck.available, false);
    assert.ok(Array.isArray(visitorCheck.suggestions) && visitorCheck.suggestions.length > 0);

    // 3. Submit review attaches authorUsername and renders safely
    const reviewRes = await apiFetch('/api/products/iphone-16-pro-max/reviews', {
      method: 'POST',
      body: JSON.stringify({
        author: 'آلیس محمدی',
        rating: 5,
        comment: 'کیفیت عالی و ارسال سریع فروشگاه امیر.',
      }),
    });
    assert.equal(reviewRes.res.status, 201);
    assert.equal(reviewRes.body.review.authorUsername, 'alice_store');

    // 4. Logout & login with @username + password
    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });

    const loginByUsername = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ identifier: '@Alice_Store', password: pw1 }),
    });
    assert.equal(loginByUsername.res.status, 200);
    assert.equal(loginByUsername.body.authenticated, true);
    assert.equal(loginByUsername.body.user.username, 'alice_store');

    // 5. Logout & OTP login using username returns maskedEmail (never full raw email)
    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    const otpByUsername = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'alice_store', purpose: 'login' }),
    });
    assert.equal(otpByUsername.res.status, 200);
    assert.ok(otpByUsername.body.maskedEmail);
    assert.notEqual(otpByUsername.body.maskedEmail, email1);
    assert.equal(otpByUsername.body.email, undefined);

    const loginOtpCode = issuedOtps.get(`login::${email1}`);
    assert.ok(loginOtpCode);
    const verifyOtpByUsername = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        identifier: 'alice_store',
        purpose: 'login',
        code: loginOtpCode,
      }),
    });
    assert.equal(verifyOtpByUsername.res.status, 200);
    assert.equal(verifyOtpByUsername.body.authenticated, true);

    // 6. Change username via PATCH /api/auth/username & verify old username freed
    const changeUsername = await apiFetch('/api/auth/username', {
      method: 'PATCH',
      body: JSON.stringify({ username: 'alice.pro' }),
    });
    assert.equal(changeUsername.res.status, 200);
    assert.equal(changeUsername.body.user.username, 'alice.pro');

    const oldAvail = await apiFetch('/api/auth/username-available?username=alice_store');
    assert.equal(oldAvail.body.available, true);

    // 7. Public profile endpoint returns ONLY safe fields & rejects unknown with 404
    const publicProfile = await apiFetch('/api/users/@Alice.Pro', { method: 'GET' });
    assert.equal(publicProfile.res.status, 200);
    assert.equal(publicProfile.body.profile.username, 'alice.pro');
    assert.equal(publicProfile.body.profile.fullName, 'آلیس محمدی');
    assert.equal(publicProfile.body.profile.email, undefined);
    assert.equal(publicProfile.body.profile.phone, undefined);
    assert.equal(publicProfile.body.profile.addresses, undefined);

    const missingProfile = await apiFetch('/api/users/alice_store', { method: 'GET' });
    assert.equal(missingProfile.res.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Supabase auth storage adapter falls back to store_settings when app_users.username column is missing', async () => {
  const userRows = new Map<string, Record<string, unknown>>();
  const settingRows = new Map<string, Record<string, unknown>>();

  const mockSupabase = {
    from(table: string) {
      if (table === 'app_users') {
        return {
          select(_cols?: string, opts?: { count?: string; head?: boolean }) {
            if (opts?.head) {
              return Promise.resolve({ count: userRows.size, error: null });
            }
            return {
              ilike() {
                return {
                  maybeSingle: async () => ({
                    data: null,
                    error: { code: 'PGRST204', message: "Could not find the 'username' column of 'app_users'" },
                  }),
                };
              },
              eq(field: string, value: string) {
                return {
                  maybeSingle: async () => {
                    if (field === 'username') {
                      return {
                        data: null,
                        error: { code: 'PGRST204', message: "Could not find the 'username' column of 'app_users'" },
                      };
                    }
                    const found = [...userRows.values()].find((r) => r[field] === value) || null;
                    return { data: found, error: null };
                  },
                };
              },
            };
          },
          insert(row: Record<string, unknown>) {
            if ('username' in row) {
              return {
                select() {
                  return {
                    single: async () => ({
                      data: null,
                      error: { code: 'PGRST204', message: "Could not find the 'username' column of 'app_users'" },
                    }),
                  };
                },
              };
            }
            userRows.set(String(row.id), row);
            return {
              select() {
                return {
                  single: async () => ({ data: row, error: null }),
                };
              },
            };
          },
          update(patch: Record<string, unknown>) {
            if ('username' in patch) {
              return {
                eq() {
                  return {
                    select() {
                      return {
                        single: async () => ({
                          data: null,
                          error: { code: 'PGRST204', message: "Could not find the 'username' column of 'app_users'" },
                        }),
                      };
                    },
                  };
                },
              };
            }
            return {
              eq(field: string, value: string) {
                const existing = [...userRows.values()].find((r) => r[field] === value);
                const updated = existing ? { ...existing, ...patch } : null;
                if (updated) userRows.set(String(updated.id), updated);
                return {
                  select() {
                    return {
                      single: async () => ({ data: updated, error: null }),
                    };
                  },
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
                return {
                  maybeSingle: async () => {
                    const found = [...settingRows.values()].find((r) => r[field] === value) || null;
                    return { data: found, error: null };
                  },
                };
              },
            };
          },
          upsert: async (row: Record<string, unknown>) => {
            settingRows.set(String(row.key), row);
            return { error: null };
          },
          delete() {
            return {
              eq: async (field: string, value: string) => {
                for (const [k, v] of settingRows.entries()) {
                  if (v[field] === value) settingRows.delete(k);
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
  const created = await adapter.createUser({
    email: 'fallback@codenameamir.ir',
    username: 'fallback_user',
    fullName: 'کاربر آزمایشی',
    phone: '09121112233',
  });
  assert.equal(created.username, 'fallback_user');

  const byUsername = await adapter.findUserByUsername('@Fallback_User');
  assert.ok(byUsername);
  assert.equal(byUsername.id, created.id);
  assert.equal(byUsername.username, 'fallback_user');

  const updated = await adapter.updateUser(created.id, (prev) => ({
    ...prev,
    username: 'fallback_v2',
  }));
  assert.equal(updated?.username, 'fallback_v2');

  const oldLookup = await adapter.findUserByUsername('fallback_user');
  assert.equal(oldLookup, null);
  const newLookup = await adapter.findUserByUsername('fallback_v2');
  assert.equal(newLookup?.id, created.id);
});

test('Security hardening unit checks: aligned password policy and strict avatar MIME/XSS rejection', () => {
  // Password policy requires min 8 chars, at least 1 letter, at least 1 digit
  assert.equal(isValidPasswordPolicy('12345678'), false);
  assert.equal(isValidPasswordPolicy('۱۲۳۴۵۶۷۸'), false);
  assert.equal(isValidPasswordPolicy('abcdefgh'), false);
  assert.equal(isValidPasswordPolicy('Amir12'), false);
  assert.equal(isValidPasswordPolicy('Amir2026'), true);
  assert.equal(isValidPasswordPolicy('امیر۱۲۳۴'), true);

  // Avatar validator rejects SVG XSS vectors, GIF, and javascript: URIs
  assert.equal(
    validateAvatarUrlServer('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+').ok,
    false
  );
  assert.equal(validateAvatarUrlServer('data:image/svg+xml,<svg onload=alert(1)>').ok, false);
  assert.equal(validateAvatarUrlServer('data:image/gif;base64,R0lGODlhAQABAA==').ok, false);
  assert.equal(validateAvatarUrlServer('data:text/html;base64,PGh0bWw+').ok, false);
  assert.equal(validateAvatarUrlServer('javascript:alert(1)').ok, false);

  // Allowed formats pass cleanly
  assert.equal(validateAvatarUrlServer('data:image/jpeg;base64,/9j/4AAQSkZJRg==').ok, true);
  assert.equal(validateAvatarUrlServer('data:image/png;base64,iVBORw0KGgo=').ok, true);
  assert.equal(
    validateAvatarUrlServer('data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=').ok,
    true
  );
  assert.equal(validateAvatarUrlServer('https://cdn.example.com/avatar.jpg').ok, true);
  assert.deepEqual(validateAvatarUrlServer(''), { ok: true, value: undefined });
});

test('HTTP Security Hardening: Helmet headers, password policy, SVG avatar XSS rejection, and rate limits', async () => {
  const issuedOtps = new Map<string, string>();
  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: ALLOWED_ORIGIN,
    },
    storage: createMemoryAuthStorage(),
    disableVite: true,
    onOtpIssued: ({ email, purpose, code }) => {
      issuedOtps.set(`${purpose}::${email}`, code);
    },
    sendEmail: async () => ({
      sent: true,
      provider: 'resend',
      emailId: 'mock_sec_email',
    }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const jar = createCookieJar();

  const apiFetch = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        Origin: ALLOWED_ORIGIN,
        ...(jar.header() ? { cookie: jar.header() } : {}),
        ...(init.headers || {}),
      },
    });
    jar.capture(res);
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    return { res, body };
  };

  try {
    // 1. Helmet security headers & cross-origin API compatibility
    const health = await apiFetch('/api/health', { method: 'GET' });
    assert.equal(health.res.status, 200);
    assert.equal(health.res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.res.headers.get('cross-origin-resource-policy'), 'cross-origin');
    assert.equal(health.res.headers.get('x-frame-options'), 'DENY');
    assert.equal(health.res.headers.get('x-powered-by'), null);

    // 2. Numeric-only password rejected at signup
    const email = 'sec.tester@codenameamir.ir';
    const weakSignup = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email,
        purpose: 'signup',
        fullName: 'تست امنیت',
        phone: '09123456789',
        password: '12345678',
      }),
    });
    assert.equal(weakSignup.res.status, 400);

    // Valid signup succeeds
    const validPw = 'SecurePass2026';
    const okSignup = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email,
        purpose: 'signup',
        fullName: 'تست امنیت',
        phone: '09123456789',
        password: validPw,
      }),
    });
    assert.equal(okSignup.res.status, 200);
    const signupCode = issuedOtps.get(`signup::${email}`);
    assert.ok(signupCode);
    const verified = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, purpose: 'signup', code: signupCode }),
    });
    assert.equal(verified.res.status, 200);

    // Numeric-only password rejected on change-password
    const weakChange = await apiFetch('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: validPw,
        newPassword: '12345678',
      }),
    });
    assert.equal(weakChange.res.status, 400);

    // Numeric-only password rejected on reset-password
    const resetReq = await apiFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email, purpose: 'reset-password' }),
    });
    assert.equal(resetReq.res.status, 200);
    const resetCode = issuedOtps.get(`reset-password::${email}`);
    assert.ok(resetCode);
    const weakReset = await apiFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email,
        purpose: 'reset-password',
        code: resetCode,
        newPassword: '12345678',
      }),
    });
    assert.equal(weakReset.res.status, 400);

    // 3. Stored XSS avatar rejection & allowed raster MIME pass
    const svgAvatar = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        avatarUrl: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+',
      }),
    });
    assert.equal(svgAvatar.res.status, 400);

    const gifAvatar = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        avatarUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
      }),
    });
    assert.equal(gifAvatar.res.status, 400);

    const pngAvatar = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        avatarUrl: 'data:image/png;base64,iVBORw0KGgo=',
      }),
    });
    assert.equal(pngAvatar.res.status, 200);

    const webpAvatar = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        avatarUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
      }),
    });
    assert.equal(webpAvatar.res.status, 200);

    // 4. Rate limits: strict (10 req / 15m) on login-password & orders/:code/verify, moderate (15 req / 15m) on support-tickets
    for (let i = 0; i < 10; i++) {
      const attempt = await apiFetch('/api/auth/login-password', {
        method: 'POST',
        body: JSON.stringify({ email, password: 'WrongPassword1' }),
      });
      assert.equal(attempt.res.status, 401);
    }
    const loginBlocked = await apiFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email, password: validPw }),
    });
    assert.equal(loginBlocked.res.status, 429);

    for (let i = 0; i < 10; i++) {
      const verifyAttempt = await apiFetch('/api/orders/AMIR-00000/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: '09123456789' }),
      });
      assert.equal(verifyAttempt.res.status, 404);
    }
    const verifyBlocked = await apiFetch('/api/orders/AMIR-00000/verify', {
      method: 'POST',
      body: JSON.stringify({ phone: '09123456789' }),
    });
    assert.equal(verifyBlocked.res.status, 429);

    for (let i = 0; i < 15; i++) {
      const ticketAttempt = await apiFetch('/api/support-tickets', {
        method: 'POST',
        body: JSON.stringify({ fullName: 'a' }),
      });
      assert.equal(ticketAttempt.res.status, 400);
    }
    const ticketBlocked = await apiFetch('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'علی رضایی',
        phone: '09123456789',
        message: 'پیام تستی بعد از اتمام سهمیه نرخ ارسال.',
      }),
    });
    assert.equal(ticketBlocked.res.status, 429);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('Google OAuth popup flow: state binding, PKCE, user creation, existing user login, and CSRF guards', async () => {
  const unconfiguredApp = await createServerApp({
    env: {
      NODE_ENV: 'test',
      AUTH_SESSION_SECRET: TEST_SECRET,
      APP_URL: 'https://preview.run.app',
    },
    storage: createMemoryAuthStorage(),
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'mock_unconf' }),
  });
  const unconfServer = http.createServer(unconfiguredApp);
  await new Promise<void>((resolve) => unconfServer.listen(0, '127.0.0.1', resolve));
  const unconfAddr = unconfServer.address() as { port: number };
  const unconfBase = `http://127.0.0.1:${unconfAddr.port}`;
  try {
    const statusRes = await fetch(`${unconfBase}/api/auth/status`);
    assert.equal(statusRes.status, 200);
    const statusBody = (await statusRes.json()) as { googleAuthConfigured?: boolean };
    assert.equal(statusBody.googleAuthConfigured, false);

    const urlRes = await fetch(`${unconfBase}/api/auth/google/url`);
    assert.equal(urlRes.status, 503);
  } finally {
    await new Promise<void>((resolve, reject) =>
      unconfServer.close((err) => (err ? reject(err) : resolve()))
    );
  }

  const storage = createMemoryAuthStorage();
  let mockProfile = {
    sub: 'google-sub-1',
    email: 'google.buyer@example.com',
    emailVerified: true,
    name: 'سارا کریمی',
    picture: 'https://lh3.googleusercontent.com/a/default-user',
  };

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: ALLOWED_ORIGIN,
      APP_URL: 'https://api-preview.run.app',
      GOOGLE_CLIENT_ID: 'test-google-client-id.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'mock_google' }),
    googleOAuthExchange: async (params) => {
      assert.equal(params.redirectUri, 'https://api-preview.run.app/auth/google/callback');
      assert.equal(params.clientId, 'test-google-client-id.apps.googleusercontent.com');
      assert.equal(params.clientSecret, 'test-google-client-secret');
      assert.ok(params.codeVerifier.length >= 32);
      return mockProfile;
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const statusRes = await fetch(`${baseUrl}/api/auth/status`, {
      headers: {
        Origin: ALLOWED_ORIGIN,
        'X-Forwarded-Proto': 'https',
      },
    });
    assert.equal(statusRes.status, 200);
    const statusData = (await statusRes.json()) as { googleAuthConfigured?: boolean };
    assert.equal(statusData.googleAuthConfigured, true);

    // 1. Fetch Google Auth URL and capture browser-bound nonce cookie
    const urlJar = createCookieJar();
    const urlRes = await fetch(`${baseUrl}/api/auth/google/url`, {
      headers: {
        Origin: ALLOWED_ORIGIN,
        'X-Forwarded-Proto': 'https',
      },
    });
    assert.equal(urlRes.status, 200);
    const setCookies = urlJar.capture(urlRes);
    const stateCookieRaw = setCookies.find((c) => c.startsWith('google_oauth_state_nonce='));
    assert.ok(stateCookieRaw, 'Expected google_oauth_state_nonce cookie');
    assert.match(stateCookieRaw!, /HttpOnly/i);
    assert.match(stateCookieRaw!, /SameSite=None/i);
    assert.match(stateCookieRaw!, /Secure/i);
    assert.doesNotMatch(stateCookieRaw!, /Partitioned/i);

    const { url } = (await urlRes.json()) as { url: string };
    const parsedGoogleUrl = new URL(url);
    assert.equal(parsedGoogleUrl.origin, 'https://accounts.google.com');
    assert.equal(
      parsedGoogleUrl.searchParams.get('redirect_uri'),
      'https://api-preview.run.app/auth/google/callback'
    );
    assert.equal(parsedGoogleUrl.searchParams.get('code_challenge_method'), 'S256');
    const state = parsedGoogleUrl.searchParams.get('state') || '';
    assert.ok(state.length >= 32);

    // 2. Callback without cookie must fail with 400 (CSRF protection)
    const missingCookieCb = await fetch(
      `${baseUrl}/auth/google/callback?code=auth-code-1&state=${encodeURIComponent(state)}`,
      { headers: { 'X-Forwarded-Proto': 'https' } }
    );
    assert.equal(missingCookieCb.status, 400);
    const missingCookieHtml = await missingCookieCb.text();
    assert.match(missingCookieHtml, /GOOGLE_AUTH_ERROR/);

    // 3. Issue fresh state and complete callback -> creates new user & sets amir_session
    const freshJar = createCookieJar();
    const urlRes2 = await fetch(`${baseUrl}/api/auth/google/url`, {
      headers: {
        Origin: ALLOWED_ORIGIN,
        'X-Forwarded-Proto': 'https',
      },
    });
    freshJar.capture(urlRes2);
    const { url: url2 } = (await urlRes2.json()) as { url: string };
    const state2 = new URL(url2).searchParams.get('state') || '';

    const cbRes = await fetch(
      `${baseUrl}/auth/google/callback?code=auth-code-2&state=${encodeURIComponent(state2)}`,
      {
        headers: {
          Cookie: freshJar.header(),
          'X-Forwarded-Proto': 'https',
        },
      }
    );
    assert.equal(cbRes.status, 200);
    freshJar.capture(cbRes);
    const cbHtml = await cbRes.text();
    assert.match(cbHtml, /GOOGLE_AUTH_SUCCESS/);
    assert.ok(cbHtml.includes(ALLOWED_ORIGIN));
    assert.ok(freshJar.get('amir_session'), 'Expected amir_session cookie after Google login');

    // Replaying the same state must fail
    const replayRes = await fetch(
      `${baseUrl}/auth/google/callback?code=auth-code-2&state=${encodeURIComponent(state2)}`,
      {
        headers: {
          Cookie: freshJar.header(),
          'X-Forwarded-Proto': 'https',
        },
      }
    );
    assert.equal(replayRes.status, 400);

    // 4. Verify /api/auth/me returns the created Google user
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Origin: ALLOWED_ORIGIN,
        Cookie: freshJar.header(),
        'X-Forwarded-Proto': 'https',
      },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      authenticated: boolean;
      user: { email: string; fullName: string; emailVerified: boolean; avatarUrl?: string } | null;
    };
    assert.equal(meBody.authenticated, true);
    assert.equal(meBody.user?.email, 'google.buyer@example.com');
    assert.equal(meBody.user?.fullName, 'سارا کریمی');
    assert.equal(meBody.user?.emailVerified, true);
    assert.equal(meBody.user?.avatarUrl, 'https://lh3.googleusercontent.com/a/default-user');

    // 5. Trailing slash callback (/auth/google/callback/) logs into existing user
    const jar3 = createCookieJar();
    const urlRes3 = await fetch(`${baseUrl}/api/auth/google/url`, {
      headers: { Origin: ALLOWED_ORIGIN, 'X-Forwarded-Proto': 'https' },
    });
    jar3.capture(urlRes3);
    const state3 = new URL(((await urlRes3.json()) as { url: string }).url).searchParams.get('state') || '';
    const trailingCbRes = await fetch(
      `${baseUrl}/auth/google/callback/?code=auth-code-3&state=${encodeURIComponent(state3)}`,
      {
        headers: { Cookie: jar3.header(), 'X-Forwarded-Proto': 'https' },
      }
    );
    assert.equal(trailingCbRes.status, 200);
    jar3.capture(trailingCbRes);
    assert.ok(jar3.get('amir_session'));

    // 6. Unverified email is rejected
    mockProfile = { ...mockProfile, emailVerified: false };
    const jar4 = createCookieJar();
    const urlRes4 = await fetch(`${baseUrl}/api/auth/google/url`, {
      headers: { Origin: ALLOWED_ORIGIN, 'X-Forwarded-Proto': 'https' },
    });
    jar4.capture(urlRes4);
    const state4 = new URL(((await urlRes4.json()) as { url: string }).url).searchParams.get('state') || '';
    const unverifiedCbRes = await fetch(
      `${baseUrl}/auth/google/callback?code=auth-code-4&state=${encodeURIComponent(state4)}`,
      {
        headers: { Cookie: jar4.header(), 'X-Forwarded-Proto': 'https' },
      }
    );
    assert.equal(unverifiedCbRes.status, 400);

    // 7. Blocked user is rejected with 403
    mockProfile = { ...mockProfile, emailVerified: true };
    const existingUser = await storage.findUserByEmail('google.buyer@example.com');
    assert.ok(existingUser);
    await storage.updateUser(existingUser!.id, (prev) => ({ ...prev, isBlocked: true }));

    const jar5 = createCookieJar();
    const urlRes5 = await fetch(`${baseUrl}/api/auth/google/url`, {
      headers: { Origin: ALLOWED_ORIGIN, 'X-Forwarded-Proto': 'https' },
    });
    jar5.capture(urlRes5);
    const state5 = new URL(((await urlRes5.json()) as { url: string }).url).searchParams.get('state') || '';
    const blockedCbRes = await fetch(
      `${baseUrl}/auth/google/callback?code=auth-code-5&state=${encodeURIComponent(state5)}`,
      {
        headers: { Cookie: jar5.header(), 'X-Forwarded-Proto': 'https' },
      }
    );
    assert.equal(blockedCbRes.status, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

