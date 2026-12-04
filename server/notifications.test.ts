import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createServerApp } from '../server.ts';
import { createMemoryAuthStorage, hashPassword } from './authStore.ts';
import { createNotificationDispatcher } from './notificationService.ts';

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

const flushAsync = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

test('NotificationDispatcher dispatches SMS, Email, Push (with subscription detection), and In-Site while respecting user preferences', async () => {
  const storage = createMemoryAuthStorage();
  const user = await storage.createUser({
    email: 'notif-unit@codenameamir.ir',
    fullName: 'امیرحسین رضایی',
    phone: '09125551122',
    passwordHash: hashPassword('UnitPass2026!'),
    role: 'customer',
  });

  const sentEmails: Array<{ to: string; subject: string; html: string }> = [];
  const sentSms: Array<{ to: string; message: string }> = [];

  const notifier = createNotificationDispatcher({
    storage,
    sendEmail: async (payload) => {
      sentEmails.push({
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
      });
      return { sent: true, provider: 'resend', emailId: `email_${sentEmails.length}` };
    },
    sendSms: async (payload) => {
      sentSms.push({ to: payload.to, message: payload.message });
      return {
        sent: true,
        provider: 'kavenegar',
        messageId: `sms_${sentSms.length}`,
        previewBody: payload.message,
      };
    },
  });

  // 1. Dispatch before push subscription -> push logged as sandbox-preview / browser_poll, sms & email & in_site sent
  const first = await notifier.notifyRecipient({
    userId: user.id,
    user,
    type: 'order_placed',
    category: 'ordersAndPayments',
    title: 'سفارش AMIR-10001 ثبت شد',
    message: 'سفارش شما با موفقیت ثبت گردید.',
    link: '/track?code=AMIR-10001',
  });

  assert.deepEqual(first.deliveredChannels.sort(), ['email', 'in_site', 'push', 'sms']);
  assert.ok(first.notificationId);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0]?.to, 'notif-unit@codenameamir.ir');
  assert.equal(sentSms.length, 1);
  assert.equal(sentSms[0]?.to, '09125551122');
  assert.match(sentSms[0]?.message || '', /AMIR-10001/);

  const logsBeforeSub = await storage.listDeliveryLogs({ channel: 'push', limit: 10 });
  assert.equal(logsBeforeSub[0]?.status, 'sandbox-preview');
  assert.equal(logsBeforeSub[0]?.provider, 'browser_poll');

  // 2. Register browser push subscription -> next dispatch logs push as 'sent' via 'web_notification_sw'
  await storage.saveUserPushSubscription(user.id, {
    endpoint: 'web-notif://test-device-1',
    userAgent: 'TestBrowser/1.0',
  });

  await notifier.notifyRecipient({
    userId: user.id,
    user,
    type: 'payment_success',
    category: 'ordersAndPayments',
    title: 'پرداخت موفق',
    message: 'پرداخت شما تایید شد.',
    link: '/track?code=AMIR-10001',
  });

  const logsAfterSub = await storage.listDeliveryLogs({ channel: 'push', limit: 10 });
  assert.equal(logsAfterSub[0]?.status, 'sent');
  assert.equal(logsAfterSub[0]?.provider, 'web_notification_sw');

  // 3. Disable SMS channel and specialDiscounts category -> verify filtering
  await storage.saveNotificationPreferences(user.id, {
    channels: { inSite: true, email: true, sms: false, push: true },
    categories: {
      ordersAndPayments: true,
      priceAndStock: true,
      specialDiscounts: false,
      reviewsAndQuestions: true,
      broadcasts: true,
    },
  });

  const smsCountBefore = sentSms.length;
  const emailCountBefore = sentEmails.length;

  const suppressedPromo = await notifier.notifyRecipient({
    userId: user.id,
    user,
    type: 'special_discount',
    category: 'specialDiscounts',
    title: 'جشنواره ویژه',
    message: '۲۰ درصد تخفیف',
  });
  assert.deepEqual(suppressedPromo.deliveredChannels, []);
  assert.equal(sentSms.length, smsCountBefore);
  assert.equal(sentEmails.length, emailCountBefore);

  const partialChannel = await notifier.notifyRecipient({
    userId: user.id,
    user,
    type: 'broadcast',
    category: 'broadcasts',
    title: 'اطلاعیه ارسال',
    message: 'ارسال امروز انجام می‌شود.',
  });
  assert.equal(partialChannel.deliveredChannels.includes('sms'), false);
  assert.equal(partialChannel.deliveredChannels.includes('email'), true);
  assert.equal(partialChannel.deliveredChannels.includes('in_site'), true);
  assert.equal(sentSms.length, smsCountBefore);
  assert.equal(sentEmails.length, emailCountBefore + 1);
});

test('End-to-End HTTP Notifications: Orders, Payments, Status, Price Drop, Back-in-Stock, Reviews, Q&A, Center, Preferences, Push & Broadcasts', async () => {
  const storage = createMemoryAuthStorage();
  const issuedOtps = new Map<string, string>();
  const capturedEmails: Array<{ to: string; subject: string; tags?: Array<{ name: string; value: string }> }> = [];

  const adminPassword = 'NotifAdminPass2026!';
  await storage.createUser({
    email: 'admin@codenameamir.ir',
    fullName: 'مدیر اطلاع‌رسانی فروشگاه',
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
      capturedEmails.push({
        to: payload.to,
        subject: payload.subject,
        tags: payload.tags,
      });
      return {
        sent: true,
        provider: 'resend',
        emailId: `mock_mail_${capturedEmails.length}`,
      };
    },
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

  const customerFetch = createSession();
  const wishlistCustomerFetch = createSession();
  const adminFetch = createSession();

  try {
    // 1. Register Customer 1 & Customer 2 and log in Admin
    const cust1Email = 'buyer1-notif@codenameamir.ir';
    await customerFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: cust1Email,
        purpose: 'signup',
        fullName: 'سارا محمدی',
        phone: '09121110011',
        password: 'Buyer1Pass2026!',
      }),
    });
    const verify1 = await customerFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: cust1Email,
        purpose: 'signup',
        code: issuedOtps.get(`signup::${cust1Email}`),
      }),
    });
    assert.equal(verify1.res.status, 200);

    const cust2Email = 'wishlist-notif@codenameamir.ir';
    await wishlistCustomerFetch('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: cust2Email,
        purpose: 'signup',
        fullName: 'رضا کریمی',
        phone: '09122220022',
        password: 'Buyer2Pass2026!',
      }),
    });
    const verify2 = await wishlistCustomerFetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: cust2Email,
        purpose: 'signup',
        code: issuedOtps.get(`signup::${cust2Email}`),
      }),
    });
    assert.equal(verify2.res.status, 200);

    // Newsletter guest contact (email)
    const nlRes = await customerFetch('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ contact: 'nl-guest@codenameamir.ir' }),
    });
    assert.equal(nlRes.res.status, 201);

    const adminLogin = await adminFetch(
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    // 2. Register Push Subscription for Customer 1
    const pushSubRes = await customerFetch('/api/notifications/push-subscription', {
      method: 'POST',
      body: JSON.stringify({ endpoint: 'web-notif://sara-chrome-1' }),
    });
    assert.equal(pushSubRes.res.status, 201);
    assert.equal(pushSubRes.body.subscription.endpoint, 'web-notif://sara-chrome-1');

    // 3. Order Placed -> Payment Failed -> Payment Success -> Status Preparing -> Shipped -> Delivered
    const orderRes = await customerFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'سارا محمدی',
        customerPhone: '09121110011',
        city: 'تهران',
        shippingAddress: 'خیابان ولیعصر، بالاتر از پارک ساعی، پلاک ۱۰',
        postalCode: '1511912345',
        deliverySlot: 'express',
        items: [{ productId: 'anker-gan-65w-charger', qty: 1 }],
      }),
    });
    assert.equal(orderRes.res.status, 201);
    const orderCode = orderRes.body.order.orderCode as string;
    await flushAsync();

    // Failed Payment
    const payFailRes = await customerFetch(`/api/orders/${orderCode}/payment`, {
      method: 'POST',
      body: JSON.stringify({ outcome: 'failed', reason: 'عدم تایید رمز پویا' }),
    });
    assert.equal(payFailRes.res.status, 200);
    assert.equal(payFailRes.body.outcome, 'failed');
    assert.equal(payFailRes.body.order.status, 'pending_payment');
    assert.equal(payFailRes.body.order.paymentStatus, 'unpaid');

    // Successful Payment
    const payOkRes = await customerFetch(`/api/orders/${orderCode}/payment`, {
      method: 'POST',
      body: JSON.stringify({ outcome: 'success' }),
    });
    assert.equal(payOkRes.res.status, 200);
    assert.equal(payOkRes.body.outcome, 'success');
    assert.equal(payOkRes.body.order.status, 'paid');
    assert.equal(payOkRes.body.order.paymentStatus, 'paid');
    assert.match(payOkRes.body.shaparakRef, /^SHP-/);

    // Status transitions: preparing -> shipped -> delivered
    for (const nextStatus of ['preparing', 'shipped', 'delivered'] as const) {
      const statusRes = await adminFetch(
        `/api/admin/orders/${orderCode}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus, adminNote: `مرحله ${nextStatus}` }),
        },
        ADMIN_ORIGIN
      );
      assert.equal(statusRes.res.status, 200);
      assert.equal(statusRes.body.order.status, nextStatus);
      await flushAsync();
    }

    const orderNotifsRes = await customerFetch('/api/notifications?category=ordersAndPayments');
    assert.equal(orderNotifsRes.res.status, 200);
    const orderTypes = orderNotifsRes.body.notifications.map((n: { type: string }) => n.type);
    for (const expectedType of [
      'order_placed',
      'payment_failed',
      'payment_success',
      'order_status_changed',
      'order_shipped',
      'order_delivered',
    ]) {
      assert.ok(orderTypes.includes(expectedType), `Missing notification type: ${expectedType}`);
    }

    // 4. Price Drop Alert (Customer 1 subscribes explicitly, Customer 2 has wishlist) + Back-in-Stock
    const priceAlertSub = await customerFetch('/api/price-alerts', {
      method: 'POST',
      body: JSON.stringify({ productId: 'iphone-16-pro-max' }),
    });
    assert.equal(priceAlertSub.res.status, 201);

    const priceAlertList = await customerFetch('/api/price-alerts');
    assert.equal(priceAlertList.res.status, 200);
    assert.ok(priceAlertList.body.productIds.includes('iphone-16-pro-max'));

    const wishlistToggle = await wishlistCustomerFetch('/api/auth/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ productId: 'iphone-16-pro-max' }),
    });
    assert.equal(wishlistToggle.res.status, 200);
    assert.equal(wishlistToggle.body.added, true);

    const pdpBefore = await customerFetch('/api/products/iphone-16-pro-max');
    const originalPrice = pdpBefore.body.product.price as number;

    const priceDropRes = await adminFetch(
      '/api/admin/products/iphone-16-pro-max',
      {
        method: 'PATCH',
        body: JSON.stringify({ price: originalPrice - 2_000_000 }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(priceDropRes.res.status, 200);
    await flushAsync();

    // Set stock to 0 -> subscribe back-in-stock -> restock to 5
    await adminFetch(
      '/api/admin/products/iphone-16-pro-max/inventory',
      {
        method: 'PATCH',
        body: JSON.stringify({ stockCount: 0 }),
      },
      ADMIN_ORIGIN
    );

    const stockAlertSub = await customerFetch('/api/stock-alerts', {
      method: 'POST',
      body: JSON.stringify({ productId: 'iphone-16-pro-max' }),
    });
    assert.equal(stockAlertSub.res.status, 201);

    await adminFetch(
      '/api/admin/products/iphone-16-pro-max/inventory',
      {
        method: 'PATCH',
        body: JSON.stringify({ stockCount: 5 }),
      },
      ADMIN_ORIGIN
    );
    await flushAsync();

    const cust1PriceStock = await customerFetch('/api/notifications?category=priceAndStock');
    const cust1PSTypes = cust1PriceStock.body.notifications.map((n: { type: string }) => n.type);
    assert.ok(cust1PSTypes.includes('price_drop'));
    assert.ok(cust1PSTypes.includes('stock_alert'));

    const cust2PriceStock = await wishlistCustomerFetch('/api/notifications?category=priceAndStock');
    assert.ok(
      cust2PriceStock.body.notifications.some((n: { type: string }) => n.type === 'price_drop'),
      'Wishlist user should receive price_drop notification'
    );

    // 5. Review Submitted -> Review Approved & Question Submitted -> Question Answered
    const reviewCreate = await customerFetch('/api/products/iphone-16-pro-max/reviews', {
      method: 'POST',
      body: JSON.stringify({
        author: 'سارا محمدی',
        rating: 5,
        comment: 'کیفیت دوربین و نمایشگر فوق‌العاده است و ارسال خیلی سریع انجام شد.',
      }),
    });
    assert.equal(reviewCreate.res.status, 201);
    const reviewId = reviewCreate.body.review.id as string;
    await flushAsync();

    const reviewApprove = await adminFetch(
      `/api/admin/reviews/${reviewId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isApproved: true }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(reviewApprove.res.status, 200);
    await flushAsync();

    const qCreate = await customerFetch('/api/products/iphone-16-pro-max/questions', {
      method: 'POST',
      body: JSON.stringify({
        authorName: 'سارا محمدی',
        question: 'آیا این مدل گارانتی ۱۸ ماهه و رجیستری رسمی همتا دارد؟',
      }),
    });
    assert.equal(qCreate.res.status, 201);
    const questionId = qCreate.body.question.id as string;

    const qAnswer = await adminFetch(
      `/api/admin/questions/${questionId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          answer: 'بله، با گارانتی ۱۸ ماهه شرکتی و کد رجیستری قانونی همتا ارسال می‌شود.',
          isApproved: true,
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(qAnswer.res.status, 200);
    await flushAsync();

    const cust1ReviewsQ = await customerFetch('/api/notifications?category=reviewsAndQuestions');
    const rqTypes = cust1ReviewsQ.body.notifications.map((n: { type: string }) => n.type);
    assert.ok(rqTypes.includes('review_submitted'));
    assert.ok(rqTypes.includes('review_approved'));
    assert.ok(rqTypes.includes('question_answered'));

    // 6. Special Discount Campaign & Group Broadcast + User Preferences Enforcement
    // Customer 2 disables specialDiscounts; Customer 1 keeps everything enabled
    const prefUpdateRes = await wishlistCustomerFetch('/api/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify({
        channels: { inSite: true, email: true, sms: false, push: false },
        categories: {
          ordersAndPayments: true,
          priceAndStock: true,
          specialDiscounts: false,
          reviewsAndQuestions: true,
          broadcasts: true,
        },
      }),
    });
    assert.equal(prefUpdateRes.res.status, 200);
    assert.equal(prefUpdateRes.body.preferences.categories.specialDiscounts, false);

    const discountCampRes = await adminFetch(
      '/api/admin/notifications/special-discount',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'تخفیف آخر هفته آیفون ۱۶ پرومکس',
          message: 'کد تخفیف ویژه برای خرید محصولات پرچمدار تا پایان امشب فعال است.',
          couponCode: 'WEEKEND-VIP',
          discountLabel: '۱۵٪ تخفیف ویژه',
          productId: 'iphone-16-pro-max',
          audience: 'all',
          channels: ['in_site', 'email', 'sms', 'push'],
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(discountCampRes.res.status, 201);
    assert.ok(discountCampRes.body.recipientsCount >= 2);

    const cust1Discounts = await customerFetch('/api/notifications?category=specialDiscounts');
    assert.ok(cust1Discounts.body.notifications.some((n: { type: string }) => n.type === 'special_discount'));

    const cust2Discounts = await wishlistCustomerFetch('/api/notifications?category=specialDiscounts');
    assert.equal(cust2Discounts.body.notifications.length, 0);

    // Group Broadcast
    const broadcastRes = await adminFetch(
      '/api/admin/notifications/broadcast',
      {
        method: 'POST',
        body: JSON.stringify({
          audience: 'newsletter',
          channels: ['in_site', 'email', 'sms', 'push'],
          title: 'ساعت کاری جدید پشتیبانی',
          message: 'پشتیبانی فروشگاه موبایل امیر همه‌روزه تا ساعت ۲۲ پاسخگوی شماست.',
          link: '/support',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(broadcastRes.res.status, 201);
    assert.ok(broadcastRes.body.recipientsCount >= 1);

    // Check Delivery Logs Console (in_site, email, sms, push)
    const allLogsRes = await adminFetch('/api/admin/notifications/logs?limit=100', { method: 'GET' }, ADMIN_ORIGIN);
    assert.equal(allLogsRes.res.status, 200);
    assert.ok(allLogsRes.body.providerStatus.email);
    assert.equal(typeof allLogsRes.body.providerStatus.sms.smsConfigured, 'boolean');
    const logChannels = new Set(allLogsRes.body.logs.map((l: { channel: string }) => l.channel));
    for (const ch of ['in_site', 'email', 'sms', 'push']) {
      assert.ok(logChannels.has(ch), `Expected delivery logs for channel ${ch}`);
    }
    assert.ok(
      allLogsRes.body.logs.some(
        (l: { channel: string; status: string; provider: string }) =>
          l.channel === 'push' && l.status === 'sent' && l.provider === 'web_notification_sw'
      ),
      'Expected push delivery log with sent status via web_notification_sw'
    );

    // 7. Notification Center: Read, Unread Filter, Delete Single, Delete Read, Delete All, Unsubscribe Push
    const allBeforeRead = await customerFetch('/api/notifications');
    assert.ok(allBeforeRead.body.notifications.length >= 10);
    const totalBefore = allBeforeRead.body.notifications.length;
    const firstId = allBeforeRead.body.notifications[0].id as string;

    const markOneRes = await customerFetch(`/api/notifications/${firstId}/read`, { method: 'PATCH' });
    assert.equal(markOneRes.res.status, 200);
    assert.equal(markOneRes.body.notification.isRead, true);

    const unreadOnlyRes = await customerFetch('/api/notifications?unreadOnly=true');
    assert.equal(unreadOnlyRes.body.notifications.length, totalBefore - 1);

    const delReadRes = await customerFetch('/api/notifications?readOnly=true', { method: 'DELETE' });
    assert.equal(delReadRes.res.status, 200);
    assert.equal(delReadRes.body.deletedCount, 1);

    const markAllRes = await customerFetch('/api/notifications/read-all', { method: 'PATCH' });
    assert.equal(markAllRes.res.status, 200);
    assert.equal(markAllRes.body.updatedCount, totalBefore - 1);

    const afterReadAll = await customerFetch('/api/notifications');
    assert.equal(afterReadAll.body.unreadCount, 0);

    const secondId = afterReadAll.body.notifications[0].id as string;
    const delOneRes = await customerFetch(`/api/notifications/${secondId}`, { method: 'DELETE' });
    assert.equal(delOneRes.res.status, 200);

    const delAllRes = await customerFetch('/api/notifications', { method: 'DELETE' });
    assert.equal(delAllRes.res.status, 200);
    assert.equal(delAllRes.body.deletedCount, totalBefore - 2);

    const emptyNotifs = await customerFetch('/api/notifications');
    assert.equal(emptyNotifs.body.notifications.length, 0);

    const unsubPushRes = await customerFetch('/api/notifications/push-subscription', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint: 'web-notif://sara-chrome-1' }),
    });
    assert.equal(unsubPushRes.res.status, 200);
    assert.equal(unsubPushRes.body.removed, true);

    const chargerAlertSub = await customerFetch('/api/price-alerts', {
      method: 'POST',
      body: JSON.stringify({ productId: 'anker-gan-65w-charger' }),
    });
    assert.equal(chargerAlertSub.res.status, 201);

    const delPriceAlert = await customerFetch('/api/price-alerts/anker-gan-65w-charger', {
      method: 'DELETE',
    });
    assert.equal(delPriceAlert.res.status, 200);
    assert.equal(delPriceAlert.body.removed, true);

    // Ensure captured emails include expected notifications
    assert.ok(capturedEmails.some((e) => e.to === cust1Email && e.subject.includes(orderCode)));
    assert.ok(capturedEmails.some((e) => e.to === 'nl-guest@codenameamir.ir'));
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});
