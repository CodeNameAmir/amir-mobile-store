import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createServerApp } from '../server.ts';
import { createMemoryAuthStorage, hashPassword } from './authStore.ts';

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

interface CapturedEmail {
  to: string;
  subject: string;
  html: string;
  idempotencyKey?: string;
  tags?: Array<{ name: string; value: string }>;
}

test('Support ticket emails cover creation, status change, admin reply, RBAC, and toggle settings', async () => {
  const storage = createMemoryAuthStorage();
  const capturedEmails: CapturedEmail[] = [];

  const adminPassword = 'TicketAdminPass2026!';
  await storage.createUser({
    email: 'admin@codenameamir.ir',
    fullName: 'مدیر پشتیبانی فروشگاه',
    phone: '09120001111',
    passwordHash: hashPassword(adminPassword),
    role: 'admin',
  });

  const customerPassword = 'TicketUserPass2026!';
  await storage.createUser({
    email: 'buyer-ticket@codenameamir.ir',
    fullName: 'مریم کاظمی',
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
    sendEmail: async (payload) => {
      capturedEmails.push({
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        idempotencyKey: payload.idempotencyKey,
        tags: payload.tags,
      });
      return {
        sent: true,
        provider: 'resend',
        emailId: `tkt_mail_${capturedEmails.length}`,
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

  const guestFetch = createSession();
  const customerFetch = createSession();
  const adminFetch = createSession();

  try {
    // Log in customer & admin
    const custLogin = await customerFetch('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'buyer-ticket@codenameamir.ir', password: customerPassword }),
    });
    assert.equal(custLogin.res.status, 200);

    const adminLogin = await adminFetch(
      '/api/auth/login-password',
      {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@codenameamir.ir', password: adminPassword }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(adminLogin.res.status, 200);

    // 1. Invalid email returns 400
    const badEmailRes = await guestFetch('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'مهمان تست',
        phone: '09127778899',
        email: 'not-an-email',
        department: 'فروش و مشاوره تخصصی',
        message: 'این یک پیام تستی معتبر با طول کافی است.',
      }),
    });
    assert.equal(badEmailRes.res.status, 400);

    // 2. Authenticated user submits ticket with HTML characters -> confirmation email sent & HTML-escaped
    const userTicketRes = await customerFetch('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'مریم کاظمی',
        phone: '09123334455',
        department: 'پیگیری سفارش و ارسال',
        orderCode: 'AMIR-5544',
        message: 'سلام <script>alert(1)</script> لطفاً وضعیت بسته را بررسی کنید.',
      }),
    });
    assert.equal(userTicketRes.res.status, 201);
    assert.equal(userTicketRes.body.notifications.emailDispatched, true);
    const userTicket = userTicketRes.body.ticket;
    assert.equal(userTicket.email, 'buyer-ticket@codenameamir.ir');

    assert.equal(capturedEmails.length, 1);
    assert.equal(capturedEmails[0].to, 'buyer-ticket@codenameamir.ir');
    assert.match(capturedEmails[0].subject, new RegExp(`ثبت تیکت پشتیبانی ${userTicket.ticketCode}`));
    assert.equal(capturedEmails[0].html.includes('<script>'), false);
    assert.ok(capturedEmails[0].html.includes('&lt;script&gt;'));

    // 3. Guest user submits ticket with explicit email -> confirmation email sent to guest
    const guestTicketRes = await guestFetch('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'علی احمدی',
        phone: '09198887766',
        email: 'guest-ticket@codenameamir.ir',
        department: 'خدمات گارانتی شرکتی و همتا',
        message: 'سوال درباره فعال‌سازی کد رجیستری همتا دارم.',
      }),
    });
    assert.equal(guestTicketRes.res.status, 201);
    assert.equal(guestTicketRes.body.notifications.emailDispatched, true);
    const guestTicket = guestTicketRes.body.ticket;
    assert.equal(capturedEmails.length, 2);
    assert.equal(capturedEmails[1].to, 'guest-ticket@codenameamir.ir');

    // 4. RBAC check: unauthenticated & non-admin blocked from /api/admin/tickets
    const unauthAdmin = await guestFetch('/api/admin/tickets', {}, ADMIN_ORIGIN);
    assert.equal(unauthAdmin.res.status, 401);
    const nonAdmin = await customerFetch('/api/admin/tickets', {}, ADMIN_ORIGIN);
    assert.equal(nonAdmin.res.status, 403);

    // Admin can list tickets with email field included
    const listRes = await adminFetch('/api/admin/tickets', {}, ADMIN_ORIGIN);
    assert.equal(listRes.res.status, 200);
    assert.equal(listRes.body.total, 2);
    const listedUserTicket = listRes.body.items.find(
      (x: { ticket_code: string }) => x.ticket_code === userTicket.ticketCode
    );
    assert.equal(listedUserTicket?.email, 'buyer-ticket@codenameamir.ir');

    // 5. Admin updates status open -> in_progress -> sends status-change email
    const statusRes = await adminFetch(
      `/api/admin/tickets/${encodeURIComponent(userTicket.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'in_progress' }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(statusRes.res.status, 200);
    assert.equal(statusRes.body.notifications.statusChangedDispatched, true);
    assert.equal(statusRes.body.notifications.replyDispatched, false);
    assert.equal(capturedEmails.length, 3);
    assert.equal(capturedEmails[2].to, 'buyer-ticket@codenameamir.ir');
    assert.match(capturedEmails[2].subject, /تغییر وضعیت تیکت/);

    // 6. Admin sends reply via POST /api/admin/tickets/:id/reply -> sends reply email
    const replyRes = await adminFetch(
      `/api/admin/tickets/${encodeURIComponent(userTicket.id)}/reply`,
      {
        method: 'POST',
        body: JSON.stringify({
          adminReply: 'مرسوله شما به پست تحویل شد و کد رهگیری در پروفایل قرار گرفت.',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(replyRes.res.status, 200);
    assert.equal(replyRes.body.notifications.replyDispatched, true);
    assert.equal(capturedEmails.length, 4);
    assert.equal(capturedEmails[3].to, 'buyer-ticket@codenameamir.ir');
    assert.match(capturedEmails[3].subject, /پاسخ پشتیبانی به تیکت/);
    assert.ok(capturedEmails[3].html.includes('کد رهگیری در پروفایل قرار گرفت'));

    // 7. Admin updates BOTH status (in_progress -> resolved) and adminReply together on guest ticket -> sends BOTH emails with distinct keys
    const combinedRes = await adminFetch(
      `/api/admin/tickets/${encodeURIComponent(guestTicket.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          adminReply: 'کد همتا با موفقیت تایید و فعال شد.',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(combinedRes.res.status, 200);
    assert.equal(combinedRes.body.notifications.statusChangedDispatched, true);
    assert.equal(combinedRes.body.notifications.replyDispatched, true);
    assert.equal(capturedEmails.length, 6);
    assert.equal(capturedEmails[4].to, 'guest-ticket@codenameamir.ir');
    assert.equal(capturedEmails[5].to, 'guest-ticket@codenameamir.ir');
    assert.notEqual(capturedEmails[4].idempotencyKey, capturedEmails[5].idempotencyKey);

    // Verify customer sees adminReply and updated status in /api/support-tickets/mine
    const mineRes = await customerFetch('/api/support-tickets/mine');
    assert.equal(mineRes.res.status, 200);
    const updatedMine = mineRes.body.tickets.find(
      (t: { ticketCode: string }) => t.ticketCode === userTicket.ticketCode
    );
    assert.equal(updatedMine.status, 'in_progress');
    assert.match(updatedMine.adminReply, /کد رهگیری در پروفایل قرار گرفت/);

    // 8. Admin disables ticket email toggles via PUT /api/admin/settings -> suppresses emails
    const settingsRes = await adminFetch(
      '/api/admin/settings',
      {
        method: 'PUT',
        body: JSON.stringify({
          notifications: {
            email: {
              enabled: true,
              sendOnTicketCreated: false,
              sendOnTicketStatusChanged: false,
              sendOnTicketReply: false,
            },
          },
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(settingsRes.res.status, 200);

    const countBeforeDisabled = capturedEmails.length;
    const silentCreate = await customerFetch('/api/support-tickets', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'مریم کاظمی',
        phone: '09123334455',
        department: 'فروش و مشاوره تخصصی',
        message: 'تست غیرفعال بودن ایمیل ثبت تیکت در تنظیمات مدیر.',
      }),
    });
    assert.equal(silentCreate.res.status, 201);
    assert.equal(silentCreate.body.notifications.emailDispatched, false);

    const silentUpdate = await adminFetch(
      `/api/admin/tickets/${encodeURIComponent(silentCreate.body.ticket.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          adminReply: 'پاسخ بدون ارسال ایمیل طبق تنظیمات.',
        }),
      },
      ADMIN_ORIGIN
    );
    assert.equal(silentUpdate.res.status, 200);
    assert.equal(silentUpdate.body.notifications.statusChangedDispatched, false);
    assert.equal(silentUpdate.body.notifications.replyDispatched, false);
    assert.equal(capturedEmails.length, countBeforeDisabled);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
