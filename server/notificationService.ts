import crypto from 'node:crypto';
import type { AuthStorageAdapter, StoredOrderRecord, StoredUserRecord } from './authStore.ts';
import {
  buildBackInStockEmailContent,
  buildGeneralNotificationEmailContent,
  buildOrderReceiptEmailContent,
  buildTicketCreatedEmailContent,
  buildTicketReplyEmailContent,
  buildTicketStatusChangedEmailContent,
} from './emailTemplates.ts';
import type { sendEmailWithResend } from './resendService.ts';
import { sendSmsMessage, type sendSmsMessage as SendSmsFn } from './smsService.ts';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  normalizeOrderStatus,
  normalizePhone,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationEventType,
  type NotificationPreferencesDTO,
  type OrderStatus,
  type ProductDTO,
  type ProductQuestionDTO,
  type ProductReviewDTO,
  type SupportTicketDTO,
} from './storeData.ts';

function formatToman(amount: number): string {
  return new Intl.NumberFormat('fa-IR').format(Math.max(0, Math.round(amount)));
}

function renderSmsTemplate(
  template: string | undefined,
  fallback: string,
  vars: Record<string, string>
): string {
  const base = (template || '').trim();
  if (!base) return fallback;
  let rendered = base;
  for (const [key, value] of Object.entries(vars)) {
    rendered = rendered.split(`{${key}}`).join(value);
  }
  return rendered;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
  preparing: 'در حال آماده‌سازی',
  shipped: 'ارسال‌شده به پست/پیک',
  delivered: 'تحویل‌داده‌شده',
  cancelled: 'لغوشده',
  expired: 'منقضی‌شده',
};

export interface NotificationDispatcherDeps {
  storage: AuthStorageAdapter;
  sendEmail: typeof sendEmailWithResend;
  sendSms?: typeof SendSmsFn;
  siteUrl?: string;
}

export interface DispatchUserEventInput {
  userId?: string | null;
  user?: StoredUserRecord | null;
  email?: string | null;
  phone?: string | null;
  recipientName?: string | null;
  type: NotificationEventType | string;
  category: NotificationCategory;
  title: string;
  message: string;
  smsMessage?: string;
  link?: string | null;
  channels?: NotificationChannel[];
  forceCategory?: boolean;
  broadcastId?: string | null;
  metadata?: Record<string, unknown>;
  emailContent?: { subject: string; html: string };
  emailTag?: string;
  idempotencySeed?: string;
}

export function createNotificationDispatcher(deps: NotificationDispatcherDeps) {
  const { storage, sendEmail } = deps;
  const sendSms = deps.sendSms || sendSmsMessage;
  const siteUrl = (deps.siteUrl || 'https://codenameamir.ir').replace(/\/+$/, '');

  function buildFullLink(link?: string | null): string | undefined {
    if (!link) return undefined;
    if (/^https?:\/\//i.test(link)) return link;
    const normalized = link.startsWith('/') ? link : `/${link}`;
    return `${siteUrl}/#${normalized}`;
  }

  async function resolveTicketRecipient(
    ticket: SupportTicketDTO,
    explicitEmail?: string | null
  ): Promise<{
    user: StoredUserRecord | null;
    userId: string | null;
    email: string | null;
  }> {
    let user: StoredUserRecord | null = null;
    if (ticket.userId) {
      user = await storage.findUserById(ticket.userId).catch(() => null);
    }
    if (!user && ticket.phone) {
      user = await storage.findUserByPhone(ticket.phone).catch(() => null);
    }
    const cleanExplicit = (explicitEmail || '').trim().toLowerCase();
    const cleanTicketEmail = (ticket.email || '').trim().toLowerCase();
    const cleanUserEmail = (user?.email || '').trim().toLowerCase();
    const email = cleanExplicit || cleanTicketEmail || cleanUserEmail || null;
    return {
      user,
      userId: user?.id || ticket.userId || null,
      email,
    };
  }

  const TICKET_STATUS_LABELS: Record<'open' | 'in_progress' | 'resolved', string> = {
    open: 'باز (در انتظار بررسی)',
    in_progress: 'در حال بررسی کارشناس',
    resolved: 'پاسخ‌داده‌شده / بسته‌شده',
  };

  async function notifyRecipient(input: DispatchUserEventInput): Promise<{
    deliveredChannels: NotificationChannel[];
    notificationId?: string;
  }> {
    let user = input.user || null;
    if (!user && input.userId) {
      user = await storage.findUserById(input.userId).catch(() => null);
    }

    const userId = user?.id || input.userId || null;
    const email = (input.email ?? user?.email ?? '').trim().toLowerCase() || null;
    const phoneRaw = input.phone ?? user?.phone ?? '';
    const phone = /^09\d{9}$/.test(normalizePhone(phoneRaw)) ? normalizePhone(phoneRaw) : null;
    const recipientName = input.recipientName || user?.fullName || undefined;

    let prefs: NotificationPreferencesDTO = {
      channels: { ...DEFAULT_NOTIFICATION_PREFERENCES.channels },
      categories: { ...DEFAULT_NOTIFICATION_PREFERENCES.categories },
    };
    if (userId) {
      prefs = await storage.getNotificationPreferences(userId).catch(() => prefs);
    }

    if (!input.forceCategory && prefs.categories[input.category] === false) {
      return { deliveredChannels: [] };
    }

    const requested: NotificationChannel[] = input.channels && input.channels.length > 0
      ? input.channels
      : ['in_site', 'email', 'sms', 'push'];

    const storeSettings = await storage.getStoreSettings().catch(() => null);
    const adminNotifs = storeSettings?.notifications;
    const storeName = storeSettings?.identity?.storeName || 'فروشگاه موبایل امیر';

    const isChannelEnabled = (ch: NotificationChannel): boolean => {
      if (!requested.includes(ch)) return false;
      if (ch === 'email' && adminNotifs?.email?.enabled === false) return false;
      if (ch === 'sms' && adminNotifs?.sms?.enabled === false) return false;
      if (!userId) return true;
      if (ch === 'in_site') return prefs.channels.inSite !== false;
      if (ch === 'email') return prefs.channels.email !== false;
      if (ch === 'sms') return prefs.channels.sms !== false;
      if (ch === 'push') return prefs.channels.push !== false;
      return false;
    };

    const deliveredChannels: NotificationChannel[] = [];
    const activeChannelsForRecord: NotificationChannel[] = [];
    if (userId && isChannelEnabled('in_site')) activeChannelsForRecord.push('in_site');
    if (email && isChannelEnabled('email')) activeChannelsForRecord.push('email');
    if (phone && isChannelEnabled('sms')) activeChannelsForRecord.push('sms');
    if (userId && isChannelEnabled('push')) activeChannelsForRecord.push('push');

    let notificationId: string | undefined;

    // 1. In-site notification (+ Push metadata tag when enabled)
    if (userId && isChannelEnabled('in_site')) {
      const created = await storage
        .createUserNotification({
          userId,
          type: input.type,
          category: input.category,
          title: input.title,
          message: input.message,
          link: input.link ?? null,
          channels: activeChannelsForRecord.length > 0 ? activeChannelsForRecord : ['in_site'],
          metadata: input.metadata,
        })
        .catch(() => null);
      if (created) {
        notificationId = created.id;
        deliveredChannels.push('in_site');
        await storage
          .createDeliveryLog({
            userId,
            recipientEmail: email,
            recipientPhone: phone,
            recipientName: recipientName ?? null,
            channel: 'in_site',
            type: input.type,
            category: input.category,
            title: input.title,
            message: input.message,
            status: 'sent',
            provider: 'in_site',
            externalId: created.id,
            broadcastId: input.broadcastId ?? null,
          })
          .catch(() => undefined);
      }
    }

    // 2. Push notification delivery log & subscription check
    if (userId && isChannelEnabled('push')) {
      const subs = await storage.getUserPushSubscriptions(userId).catch(() => []);
      deliveredChannels.push('push');
      await storage
        .createDeliveryLog({
          userId,
          recipientEmail: email,
          recipientPhone: phone,
          recipientName: recipientName ?? null,
          channel: 'push',
          type: input.type,
          category: input.category,
          title: input.title,
          message: input.message,
          status: subs.length > 0 ? 'sent' : 'sandbox-preview',
          provider: subs.length > 0 ? 'web_notification_sw' : 'browser_poll',
          externalId: subs[0]?.id ?? null,
          errorMessage: subs.length > 0 ? null : 'اشتراک فعال مرورگر ثبت نشده؛ هنگام باز بودن صفحه نمایش داده می‌شود.',
          broadcastId: input.broadcastId ?? null,
        })
        .catch(() => undefined);
    }

    // 3. Email dispatch
    if (email && isChannelEnabled('email')) {
      const emailPayload =
        input.emailContent ||
        buildGeneralNotificationEmailContent({
          recipientName,
          subject: `${input.title} — ${storeName}`,
          heading: input.title,
          body: input.message,
          ctaLabel: input.link ? 'مشاهده جزئیات' : undefined,
          ctaUrl: buildFullLink(input.link),
        });
      const footerSig = (adminNotifs?.email?.footerSignature || '').trim();
      const htmlWithSignature = footerSig
        ? `${emailPayload.html}<div style="margin-top:12px;text-align:center;color:#64748b;font-size:11px;">${footerSig
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')}</div>`
        : emailPayload.html;
      const idemp =
        input.idempotencySeed ||
        `notif-${input.type}-${userId || email}-${crypto.randomUUID()}`;

      const emailRes = await sendEmail({
        to: email,
        subject: emailPayload.subject,
        html: htmlWithSignature,
        idempotencyKey: idemp,
        tags: [{ name: 'category', value: input.emailTag || String(input.type) }],
        ...(adminNotifs?.email?.replyToEmail ? { replyTo: adminNotifs.email.replyToEmail } : {}),
        ...(adminNotifs?.email?.senderName ? { fromName: adminNotifs.email.senderName } : {}),
      }).catch((err) => ({
        sent: false,
        provider: 'resend' as const,
        emailId: undefined,
        errorMessage: err instanceof Error ? err.message : 'Email send failed',
      }));

      deliveredChannels.push('email');
      await storage
        .createDeliveryLog({
          userId,
          recipientEmail: email,
          recipientPhone: phone,
          recipientName: recipientName ?? null,
          channel: 'email',
          type: input.type,
          category: input.category,
          title: input.title,
          message: emailPayload.subject,
          status: emailRes.sent
            ? 'sent'
            : emailRes.provider === 'sandbox-preview'
            ? 'sandbox-preview'
            : 'failed',
          provider: emailRes.provider,
          externalId: emailRes.emailId ?? null,
          errorMessage: emailRes.errorMessage ?? null,
          broadcastId: input.broadcastId ?? null,
        })
        .catch(() => undefined);
    }

    // 4. SMS dispatch
    if (phone && isChannelEnabled('sms')) {
      const smsText =
        input.smsMessage ||
        `${storeName}\n${input.title}\n${input.message}`;
      const smsRes = await sendSms({
        to: phone,
        message: smsText,
        idempotencyKey: input.idempotencySeed ? `sms-${input.idempotencySeed}` : undefined,
      });

      deliveredChannels.push('sms');
      await storage
        .createDeliveryLog({
          userId,
          recipientEmail: email,
          recipientPhone: phone,
          recipientName: recipientName ?? null,
          channel: 'sms',
          type: input.type,
          category: input.category,
          title: input.title,
          message: smsRes.previewBody,
          status: smsRes.sent
            ? 'sent'
            : smsRes.provider === 'sandbox-preview'
            ? 'sandbox-preview'
            : 'failed',
          provider: smsRes.provider,
          externalId: smsRes.messageId ?? null,
          errorMessage: smsRes.errorMessage ?? null,
          broadcastId: input.broadcastId ?? null,
        })
        .catch(() => undefined);
    }

    return { deliveredChannels, notificationId };
  }

  return {
    notifyRecipient,

    // 1. Order Placed
    async notifyOrderPlaced(order: StoredOrderRecord, explicitEmail?: string) {
      const storeSettings = await storage.getStoreSettings().catch(() => null);
      const storeName = storeSettings?.identity?.storeName || 'فروشگاه موبایل امیر';
      const totalFormatted = formatToman(order.totalAmount);
      const email = explicitEmail || order.customerEmail || null;
      const emailContent = buildOrderReceiptEmailContent({
        fullName: order.customerName,
        orderCode: order.orderCode,
        totalFormatted,
        itemsCount: order.items.length,
      });
      const channels: NotificationChannel[] = ['in_site', 'push'];
      if (storeSettings?.notifications?.email?.sendOnOrderPlaced !== false) channels.push('email');
      if (storeSettings?.notifications?.sms?.sendOnOrderPlaced !== false) channels.push('sms');

      const smsText = renderSmsTemplate(
        storeSettings?.notifications?.sms?.orderPlacedTemplate,
        `${storeName}: سفارش ${order.orderCode} به مبلغ ${totalFormatted} تومان ثبت شد. کد تحویل: ${order.deliveryPin}`,
        {
          storeName,
          orderCode: order.orderCode,
          total: totalFormatted,
          pin: order.deliveryPin,
        }
      );

      return notifyRecipient({
        userId: order.userId,
        email,
        phone: order.customerPhone,
        recipientName: order.customerName,
        type: 'order_placed',
        category: 'ordersAndPayments',
        title: `ثبت سفارش ${order.orderCode}`,
        message: `سفارش شما شامل ${new Intl.NumberFormat('fa-IR').format(order.items.length)} کالا به مبلغ ${totalFormatted} تومان با موفقیت ثبت شد و آماده پرداخت است.`,
        smsMessage: smsText,
        channels,
        link: `/track?code=${encodeURIComponent(order.orderCode)}`,
        emailContent,
        emailTag: 'order_receipt',
        idempotencySeed: `order-placed-${order.orderCode}`,
        metadata: { orderCode: order.orderCode, totalAmount: order.totalAmount },
      });
    },

    // 2. Payment Success / Payment Failed
    async notifyPaymentResult(params: {
      order: StoredOrderRecord;
      outcome: 'success' | 'failed';
      reason?: string;
    }) {
      const { order, outcome, reason } = params;
      const totalFormatted = formatToman(order.totalAmount);
      const isSuccess = outcome === 'success';
      const title = isSuccess
        ? `پرداخت موفق سفارش ${order.orderCode}`
        : `پرداخت ناموفق سفارش ${order.orderCode}`;
      const message = isSuccess
        ? `پرداخت مبلغ ${totalFormatted} تومان با کد پیگیری ${order.shaparakRef || 'شاپرک'} تایید شد و سفارش در صف پردازش قرار گرفت.`
        : `تراکنش پرداخت سفارش ${order.orderCode} به مبلغ ${totalFormatted} تومان ناموفق بود${reason ? ` (${reason})` : ''}. می‌توانید مجدداً پرداخت را تکرار کنید.`;

      const storeSettings = await storage.getStoreSettings().catch(() => null);
      const storeName = storeSettings?.identity?.storeName || 'فروشگاه موبایل امیر';
      const channels: NotificationChannel[] = ['in_site', 'push'];
      if (storeSettings?.notifications?.email?.sendOnPaymentResult !== false) channels.push('email');
      if (storeSettings?.notifications?.sms?.sendOnPaymentResult !== false) channels.push('sms');

      const emailContent = buildGeneralNotificationEmailContent({
        recipientName: order.customerName,
        subject: `${title} — ${storeName}`,
        heading: isSuccess ? 'تراکنش پرداخت با موفقیت انجام شد' : 'تراکنش پرداخت ناموفق بود',
        body: message,
        highlightLabel: isSuccess ? 'کد رهگیری پرداخت' : 'مبلغ قابل پرداخت',
        highlightValue: isSuccess ? order.shaparakRef || order.orderCode : `${totalFormatted} تومان`,
        ctaLabel: isSuccess ? 'پیگیری سفارش' : 'تلاش مجدد برای پرداخت',
        ctaUrl: buildFullLink(`/track?code=${encodeURIComponent(order.orderCode)}`),
        tone: isSuccess ? 'success' : 'danger',
      });

      return notifyRecipient({
        userId: order.userId,
        email: order.customerEmail,
        phone: order.customerPhone,
        recipientName: order.customerName,
        type: isSuccess ? 'payment_success' : 'payment_failed',
        category: 'ordersAndPayments',
        title,
        message,
        channels,
        smsMessage: isSuccess
          ? `${storeName}: پرداخت سفارش ${order.orderCode} (${totalFormatted} تومان) تایید شد. کد رهگیری: ${order.shaparakRef}`
          : `${storeName}: پرداخت سفارش ${order.orderCode} ناموفق بود. برای پرداخت مجدد به پیگیری سفارش مراجعه کنید.`,
        link: `/track?code=${encodeURIComponent(order.orderCode)}`,
        emailContent,
        emailTag: isSuccess ? 'payment_success' : 'payment_failed',
        idempotencySeed: `payment-${outcome}-${order.orderCode}-${Date.now()}`,
        metadata: {
          orderCode: order.orderCode,
          outcome,
          shaparakRef: order.shaparakRef,
        },
      });
    },

    // 3. Order Status Changed (including Shipped & Delivered specializations)
    async notifyOrderStatusChanged(params: {
      order: StoredOrderRecord;
      previousStatus: OrderStatus;
      adminNote?: string;
    }) {
      const { order, previousStatus, adminNote } = params;
      const nextStatus = normalizeOrderStatus(order.status);
      if (previousStatus === nextStatus) return { deliveredChannels: [] };

      let type: NotificationEventType = 'order_status_changed';
      let title = `تغییر وضعیت سفارش ${order.orderCode}`;
      let message = `وضعیت سفارش ${order.orderCode} از «${ORDER_STATUS_LABELS[previousStatus] || previousStatus}» به «${ORDER_STATUS_LABELS[nextStatus] || nextStatus}» تغییر یافت.`;
      let tone: 'info' | 'success' | 'danger' | 'warning' = 'info';

      if (nextStatus === 'shipped') {
        type = 'order_shipped';
        title = `ارسال سفارش ${order.orderCode}`;
        message = `سفارش شما بسته‌بندی و تحویل ناوگان ارسال شد. لطفاً هنگام تحویل کد ${order.deliveryPin} را به مامور ارسال ارائه دهید.`;
        tone = 'info';
      } else if (nextStatus === 'delivered') {
        type = 'order_delivered';
        title = `تحویل سفارش ${order.orderCode}`;
        message = `سفارش ${order.orderCode} با موفقیت تحویل داده شد. از خرید شما از فروشگاه موبایل امیر سپاسگزاریم.`;
        tone = 'success';
      } else if (nextStatus === 'preparing') {
        title = `در حال آماده‌سازی سفارش ${order.orderCode}`;
        message = `سفارش ${order.orderCode} وارد مرحله کنترل کیفیت و بسته‌بندی در انبار شد.`;
      } else if (nextStatus === 'cancelled') {
        title = `لغو سفارش ${order.orderCode}`;
        message = `سفارش ${order.orderCode} لغو شد${adminNote ? ` (${adminNote})` : ''}.`;
        tone = 'danger';
      }

      if (adminNote && nextStatus !== 'cancelled') {
        message = `${message} یادداشت: ${adminNote}`;
      }

      const storeSettings = await storage.getStoreSettings().catch(() => null);
      const storeName = storeSettings?.identity?.storeName || 'فروشگاه موبایل امیر';
      const channels: NotificationChannel[] = ['in_site', 'push'];
      if (storeSettings?.notifications?.email?.sendOnStatusChanged !== false) channels.push('email');
      if (storeSettings?.notifications?.sms?.sendOnStatusChanged !== false) channels.push('sms');
      const statusLabel = ORDER_STATUS_LABELS[nextStatus] || nextStatus;

      const emailContent = buildGeneralNotificationEmailContent({
        recipientName: order.customerName,
        subject: `${title} — ${storeName}`,
        heading: title,
        body: message,
        highlightLabel: 'وضعیت فعلی سفارش',
        highlightValue: statusLabel,
        ctaLabel: 'مشاهده وضعیت سفارش',
        ctaUrl: buildFullLink(`/track?code=${encodeURIComponent(order.orderCode)}`),
        tone,
      });

      const smsText = renderSmsTemplate(
        storeSettings?.notifications?.sms?.statusChangedTemplate,
        `${storeName}: ${title}. وضعیت جدید: ${statusLabel}`,
        {
          storeName,
          orderCode: order.orderCode,
          status: statusLabel,
          pin: order.deliveryPin,
        }
      );

      return notifyRecipient({
        userId: order.userId,
        email: order.customerEmail,
        phone: order.customerPhone,
        recipientName: order.customerName,
        type,
        category: 'ordersAndPayments',
        title,
        message,
        channels,
        smsMessage: smsText,
        link: `/track?code=${encodeURIComponent(order.orderCode)}`,
        emailContent,
        emailTag: type,
        idempotencySeed: `order-status-${order.orderCode}-${nextStatus}-${Date.now()}`,
        metadata: {
          orderCode: order.orderCode,
          previousStatus,
          status: nextStatus,
        },
      });
    },

    // 4. Back in Stock Alerts
    async notifyBackInStock(info: {
      productId: string;
      variantId?: string | null;
      stockCount: number;
    }) {
      if (info.stockCount <= 0) return;
      const [product, pendingAlerts] = await Promise.all([
        storage.findProductByIdOrSlug(info.productId).catch(() => null),
        storage.findPendingStockAlerts(info.productId, info.variantId).catch(() => []),
      ]);
      if (!product || pendingAlerts.length === 0) return;

      await storage.markStockAlertsNotified(pendingAlerts.map((a) => a.id)).catch(() => undefined);

      const seenRecipients = new Set<string>();
      const priceFormatted = formatToman(product.price);
      const emailContent = buildBackInStockEmailContent({
        productName: product.nameFa,
        productSlug: product.slug,
        priceFormatted,
        siteUrl,
      });

      const storeSettings = await storage.getStoreSettings().catch(() => null);
      const backInStockChannels: NotificationChannel[] =
        storeSettings?.notifications?.sms?.sendOnBackInStock === false
          ? ['in_site', 'email', 'push']
          : ['in_site', 'email', 'sms', 'push'];

      for (const alert of pendingAlerts) {
        const dedupKey = alert.userId || alert.email.trim().toLowerCase();
        if (!dedupKey || seenRecipients.has(dedupKey)) continue;
        seenRecipients.add(dedupKey);

        await notifyRecipient({
          userId: alert.userId,
          email: alert.email,
          type: 'stock_alert',
          category: 'priceAndStock',
          title: `موجود شدن «${product.nameFa}»`,
          message: `کالای «${product.nameFa}» با قیمت روز ${priceFormatted} تومان در انبار شارژ شد و اکنون قابل سفارش است.`,
          smsMessage: `موبایل امیر: کالای «${product.nameFa}» دوباره موجود شد (${priceFormatted} تومان).`,
          channels: backInStockChannels,
          link: `/product/${product.slug}`,
          emailContent,
          emailTag: 'back_in_stock',
          idempotencySeed: `stock-alert-${alert.id}`,
          metadata: { productId: product.id, price: product.price },
        });
      }
    },

    // 5. Price Drop Alerts (Price Alert Subscribers + Wishlist Subscribers)
    async notifyPriceDrop(params: {
      product: ProductDTO;
      previousPrice: number;
      newPrice: number;
    }) {
      const { product, previousPrice, newPrice } = params;
      if (!Number.isFinite(previousPrice) || !Number.isFinite(newPrice) || newPrice >= previousPrice) {
        return { notifiedCount: 0 };
      }

      const [pendingPriceAlerts, wishlistUsers] = await Promise.all([
        storage.findPendingPriceAlerts(product.id).catch(() => []),
        storage.listWishlistSubscribers(product.id).catch(() => []),
      ]);

      const eligibleAlertIds = pendingPriceAlerts
        .filter((a) => !a.targetPriceToman || newPrice <= a.targetPriceToman)
        .map((a) => a.id);

      if (eligibleAlertIds.length > 0) {
        await storage.markPriceAlertsNotified(eligibleAlertIds).catch(() => undefined);
      }

      const dropPercent = Math.max(1, Math.round(((previousPrice - newPrice) / previousPrice) * 100));
      const newFormatted = formatToman(newPrice);
      const prevFormatted = formatToman(previousPrice);

      const title = `کاهش قیمت «${product.nameFa}» (${new Intl.NumberFormat('fa-IR').format(dropPercent)}٪ ارزان‌تر)`;
      const message = `قیمت «${product.nameFa}» از ${prevFormatted} تومان به ${newFormatted} تومان کاهش یافت.`;

      const emailContent = buildGeneralNotificationEmailContent({
        subject: `${title} — فروشگاه موبایل امیر`,
        heading: 'خبر خوش! کاهش قیمت کالا',
        body: message,
        highlightLabel: 'قیمت جدید کالا',
        highlightValue: `${newFormatted} تومان (قبل: ${prevFormatted} تومان)`,
        ctaLabel: 'مشاهده محصول و خرید',
        ctaUrl: buildFullLink(`/product/${product.slug}`),
        tone: 'success',
      });

      const seen = new Set<string>();
      let notifiedCount = 0;

      for (const alert of pendingPriceAlerts) {
        if (alert.targetPriceToman && newPrice > alert.targetPriceToman) continue;
        const key = alert.userId || alert.email.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        await notifyRecipient({
          userId: alert.userId,
          email: alert.email,
          phone: alert.phone,
          type: 'price_drop',
          category: 'priceAndStock',
          title,
          message,
          smsMessage: `موبایل امیر: کاهش قیمت «${product.nameFa}» به ${newFormatted} تومان.`,
          link: `/product/${product.slug}`,
          emailContent,
          emailTag: 'price_drop',
          metadata: { productId: product.id, previousPrice, newPrice, dropPercent },
        });
        notifiedCount += 1;
      }

      for (const user of wishlistUsers) {
        if (seen.has(user.id) || seen.has(user.email.toLowerCase())) continue;
        seen.add(user.id);
        await notifyRecipient({
          userId: user.id,
          user,
          type: 'price_drop',
          category: 'priceAndStock',
          title,
          message,
          smsMessage: `موبایل امیر: کالای علاقه‌مندی شما «${product.nameFa}» ارزان شد (${newFormatted} تومان).`,
          link: `/product/${product.slug}`,
          emailContent,
          emailTag: 'price_drop',
          metadata: { productId: product.id, previousPrice, newPrice, dropPercent },
        });
        notifiedCount += 1;
      }

      return { notifiedCount };
    },

    // 6. Special Discounts Campaign
    async notifySpecialDiscount(params: {
      title: string;
      message: string;
      couponCode?: string;
      discountLabel?: string;
      product?: ProductDTO | null;
      channels?: NotificationChannel[];
      audience?: 'all' | 'with_orders' | 'newsletter';
    }) {
      const broadcastId = `discount-${Date.now()}`;
      const { users, newsletterContacts } = await storage.listBroadcastRecipients(
        params.audience || 'all'
      );
      const link = params.product ? `/product/${params.product.slug}` : '/catalog?deal=true';

      const emailContent = buildGeneralNotificationEmailContent({
        subject: `${params.title} — پیشنهاد ویژه فروشگاه موبایل امیر`,
        heading: params.title,
        body: params.message,
        highlightLabel: params.couponCode ? 'کد تخفیف اختصاصی' : params.discountLabel ? 'میزان تخفیف' : undefined,
        highlightValue: params.couponCode || params.discountLabel,
        ctaLabel: params.product ? `مشاهده ${params.product.nameFa}` : 'مشاهده تخفیف‌های ویژه',
        ctaUrl: buildFullLink(link),
        tone: 'warning',
      });

      let recipientsCount = 0;
      const emailed = new Set<string>();
      const phoned = new Set<string>();

      for (const u of users) {
        emailed.add(u.email.toLowerCase());
        if (u.phone) phoned.add(normalizePhone(u.phone));
        const res = await notifyRecipient({
          userId: u.id,
          user: u,
          type: 'special_discount',
          category: 'specialDiscounts',
          title: params.title,
          message: params.message,
          link,
          channels: params.channels,
          broadcastId,
          emailContent,
          emailTag: 'special_discount',
          metadata: {
            couponCode: params.couponCode,
            productId: params.product?.id,
          },
        });
        if (res.deliveredChannels.length > 0) recipientsCount += 1;
      }

      for (const nl of newsletterContacts) {
        if (nl.type === 'email' && !emailed.has(nl.contact.toLowerCase())) {
          emailed.add(nl.contact.toLowerCase());
          await notifyRecipient({
            email: nl.contact,
            type: 'special_discount',
            category: 'specialDiscounts',
            title: params.title,
            message: params.message,
            link,
            channels: ['email'],
            broadcastId,
            emailContent,
            emailTag: 'special_discount',
          });
          recipientsCount += 1;
        } else if (nl.type === 'phone' && !phoned.has(normalizePhone(nl.contact))) {
          phoned.add(normalizePhone(nl.contact));
          await notifyRecipient({
            phone: nl.contact,
            type: 'special_discount',
            category: 'specialDiscounts',
            title: params.title,
            message: params.message,
            link,
            channels: ['sms'],
            broadcastId,
          });
          recipientsCount += 1;
        }
      }

      return { broadcastId, recipientsCount };
    },

    // 7. Review Submitted & Review Approved
    async notifyReviewEvent(params: {
      event: 'submitted' | 'approved' | 'rejected';
      review: ProductReviewDTO;
      product: ProductDTO;
      user?: StoredUserRecord | null;
    }) {
      const userId = params.user?.id || params.review.userId;
      if (!userId) return { deliveredChannels: [] };

      const isSubmitted = params.event === 'submitted';
      const isApproved = params.event === 'approved';
      const type: NotificationEventType = isSubmitted
        ? 'review_submitted'
        : isApproved
        ? 'review_approved'
        : 'system';

      const title = isSubmitted
        ? `ثبت دیدگاه برای «${params.product.nameFa}»`
        : isApproved
        ? `تایید و انتشار دیدگاه شما روی «${params.product.nameFa}»`
        : `بررسی دیدگاه شما روی «${params.product.nameFa}»`;

      const message = isSubmitted
        ? `دیدگاه شما با امتیاز ${new Intl.NumberFormat('fa-IR').format(params.review.rating)} از ۵ برای «${params.product.nameFa}» ثبت شد و پس از تایید ناظر در صفحه محصول منتشر می‌شود.`
        : isApproved
        ? `دیدگاه ارزشمند شما برای محصول «${params.product.nameFa}» تایید و هم‌اکنون در صفحه کالا منتشر شد.`
        : `متأسفانه دیدگاه ثبت‌شده شما برای «${params.product.nameFa}» به دلیل مغایرت با قوانین انتشار تایید نشد.`;

      return notifyRecipient({
        userId,
        user: params.user,
        type,
        category: 'reviewsAndQuestions',
        title,
        message,
        smsMessage: `موبایل امیر: ${title}`,
        link: `/product/${params.product.slug}`,
        emailTag: type,
        metadata: { productId: params.product.id, reviewId: params.review.id },
      });
    },

    // 8. Product Q&A Answered
    async notifyQuestionAnswered(params: {
      question: ProductQuestionDTO;
      product: ProductDTO | null;
    }) {
      if (!params.question.userId) return { deliveredChannels: [] };
      const productName = params.product?.nameFa || 'محصول فروشگاه';
      const link = params.product ? `/product/${params.product.slug}` : '/account?tab=notifications';
      const answerSnippet = (params.question.answer || '').slice(0, 140);
      const title = `پاسخ به پرسش شما درباره «${productName}»`;
      const message = `کارشناس فروشگاه به پرسش شما پاسخ داد: «${answerSnippet}${
        (params.question.answer || '').length > 140 ? '...' : ''
      }»`;

      return notifyRecipient({
        userId: params.question.userId,
        type: 'question_answered',
        category: 'reviewsAndQuestions',
        title,
        message,
        smsMessage: `موبایل امیر: به پرسش شما درباره «${productName}» پاسخ داده شد.`,
        link,
        emailTag: 'question_answered',
        metadata: {
          productId: params.question.productId,
          questionId: params.question.id,
        },
      });
    },

    // 9. Admin Group Broadcast Message
    async sendGroupBroadcast(params: {
      audience: 'all' | 'with_orders' | 'newsletter' | 'selected';
      userIds?: string[];
      channels: NotificationChannel[];
      title: string;
      message: string;
      link?: string | null;
    }) {
      const broadcastId = `brd-${Date.now()}-${crypto.randomInt(100, 999)}`;
      const { users, newsletterContacts } = await storage.listBroadcastRecipients(
        params.audience,
        params.userIds
      );

      let recipientsCount = 0;
      const emailed = new Set<string>();
      const phoned = new Set<string>();
      const channelCounts: Record<NotificationChannel, number> = {
        in_site: 0,
        email: 0,
        sms: 0,
        push: 0,
      };

      const emailContent = buildGeneralNotificationEmailContent({
        subject: `${params.title} — فروشگاه موبایل امیر`,
        heading: params.title,
        body: params.message,
        ctaLabel: params.link ? 'مشاهده در فروشگاه' : undefined,
        ctaUrl: buildFullLink(params.link),
        tone: 'info',
      });

      for (const user of users) {
        emailed.add(user.email.toLowerCase());
        if (user.phone) phoned.add(normalizePhone(user.phone));
        const res = await notifyRecipient({
          userId: user.id,
          user,
          type: 'broadcast',
          category: 'broadcasts',
          title: params.title,
          message: params.message,
          link: params.link ?? null,
          channels: params.channels,
          broadcastId,
          emailContent,
          emailTag: 'broadcast',
          metadata: { broadcastId, audience: params.audience },
        });
        if (res.deliveredChannels.length > 0) {
          recipientsCount += 1;
          for (const ch of res.deliveredChannels) {
            channelCounts[ch] = (channelCounts[ch] || 0) + 1;
          }
        }
      }

      if (params.audience === 'newsletter') {
        for (const nl of newsletterContacts) {
          if (
            nl.type === 'email' &&
            params.channels.includes('email') &&
            !emailed.has(nl.contact.toLowerCase())
          ) {
            emailed.add(nl.contact.toLowerCase());
            const res = await notifyRecipient({
              email: nl.contact,
              type: 'broadcast',
              category: 'broadcasts',
              title: params.title,
              message: params.message,
              link: params.link ?? null,
              channels: ['email'],
              broadcastId,
              emailContent,
              emailTag: 'broadcast',
            });
            if (res.deliveredChannels.length > 0) {
              recipientsCount += 1;
              channelCounts.email += 1;
            }
          } else if (
            nl.type === 'phone' &&
            params.channels.includes('sms') &&
            !phoned.has(normalizePhone(nl.contact))
          ) {
            phoned.add(normalizePhone(nl.contact));
            const res = await notifyRecipient({
              phone: nl.contact,
              type: 'broadcast',
              category: 'broadcasts',
              title: params.title,
              message: params.message,
              link: params.link ?? null,
              channels: ['sms'],
              broadcastId,
            });
            if (res.deliveredChannels.length > 0) {
              recipientsCount += 1;
              channelCounts.sms += 1;
            }
          }
        }
      }

      return {
        broadcastId,
        recipientsCount,
        channelCounts,
      };
    },

    // 10. Support Ticket Created
    async notifyTicketCreated(ticket: SupportTicketDTO, explicitEmail?: string | null) {
      const storeSettings = await storage.getStoreSettings().catch(() => null);
      const storeName = storeSettings?.identity?.storeName || 'فروشگاه موبایل امیر';
      const recipient = await resolveTicketRecipient(ticket, explicitEmail);
      if (!recipient.userId && !recipient.email) {
        return { deliveredChannels: [] as NotificationChannel[] };
      }

      const emailAllowed = storeSettings?.notifications?.email?.sendOnTicketCreated !== false;
      const channels: NotificationChannel[] = emailAllowed
        ? ['in_site', 'email', 'push']
        : ['in_site', 'push'];

      const trackingUrl = buildFullLink('/account?tab=tickets');
      const emailContent = buildTicketCreatedEmailContent({
        fullName: ticket.fullName,
        ticketCode: ticket.ticketCode,
        department: ticket.department,
        orderCode: ticket.orderCode || undefined,
        message: ticket.message,
        storeName,
        trackingUrl,
      });

      return notifyRecipient({
        userId: recipient.userId,
        user: recipient.user,
        email: recipient.email,
        phone: ticket.phone,
        recipientName: ticket.fullName,
        type: 'ticket_created',
        category: 'reviewsAndQuestions',
        forceCategory: true,
        title: `ثبت تیکت پشتیبانی ${ticket.ticketCode}`,
        message: `تیکت شما در دپارتمان «${ticket.department}» با کد پیگیری ${ticket.ticketCode} ثبت شد و در صف بررسی کارشناسان قرار گرفت.`,
        channels,
        link: '/account?tab=tickets',
        emailContent,
        emailTag: 'ticket_created',
        idempotencySeed: `ticket-created-${ticket.ticketCode}`,
        metadata: {
          ticketCode: ticket.ticketCode,
          department: ticket.department,
          status: ticket.status,
        },
      });
    },

    // 11. Support Ticket Status Changed
    async notifyTicketStatusChanged(params: {
      ticket: SupportTicketDTO;
      previousStatus: 'open' | 'in_progress' | 'resolved';
      adminReply?: string;
      explicitEmail?: string | null;
    }) {
      const { ticket, previousStatus, adminReply, explicitEmail } = params;
      if (previousStatus === ticket.status) {
        return { deliveredChannels: [] as NotificationChannel[] };
      }

      const storeSettings = await storage.getStoreSettings().catch(() => null);
      const storeName = storeSettings?.identity?.storeName || 'فروشگاه موبایل امیر';
      const recipient = await resolveTicketRecipient(ticket, explicitEmail);
      if (!recipient.userId && !recipient.email) {
        return { deliveredChannels: [] as NotificationChannel[] };
      }

      const emailAllowed = storeSettings?.notifications?.email?.sendOnTicketStatusChanged !== false;
      const channels: NotificationChannel[] = emailAllowed
        ? ['in_site', 'email', 'push']
        : ['in_site', 'push'];

      const prevLabel = TICKET_STATUS_LABELS[previousStatus] || previousStatus;
      const nextLabel = TICKET_STATUS_LABELS[ticket.status] || ticket.status;
      const trackingUrl = buildFullLink('/account?tab=tickets');
      const emailContent = buildTicketStatusChangedEmailContent({
        fullName: ticket.fullName,
        ticketCode: ticket.ticketCode,
        department: ticket.department,
        previousStatus,
        nextStatus: ticket.status,
        adminReply,
        storeName,
        trackingUrl,
      });

      return notifyRecipient({
        userId: recipient.userId,
        user: recipient.user,
        email: recipient.email,
        phone: ticket.phone,
        recipientName: ticket.fullName,
        type: 'ticket_status_changed',
        category: 'reviewsAndQuestions',
        forceCategory: true,
        title: `تغییر وضعیت تیکت ${ticket.ticketCode} به «${nextLabel}»`,
        message: `وضعیت تیکت ${ticket.ticketCode} از «${prevLabel}» به «${nextLabel}» تغییر یافت.`,
        channels,
        link: '/account?tab=tickets',
        emailContent,
        emailTag: 'ticket_status_changed',
        idempotencySeed: `ticket-status-${ticket.ticketCode}-${ticket.status}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        metadata: {
          ticketCode: ticket.ticketCode,
          previousStatus,
          status: ticket.status,
        },
      });
    },

    // 12. Support Ticket Admin Reply
    async notifyTicketReplied(params: {
      ticket: SupportTicketDTO;
      adminReply: string;
      explicitEmail?: string | null;
    }) {
      const cleanReply = params.adminReply.trim();
      if (!cleanReply) {
        return { deliveredChannels: [] as NotificationChannel[] };
      }

      const { ticket, explicitEmail } = params;
      const storeSettings = await storage.getStoreSettings().catch(() => null);
      const storeName = storeSettings?.identity?.storeName || 'فروشگاه موبایل امیر';
      const recipient = await resolveTicketRecipient(ticket, explicitEmail);
      if (!recipient.userId && !recipient.email) {
        return { deliveredChannels: [] as NotificationChannel[] };
      }

      const emailAllowed = storeSettings?.notifications?.email?.sendOnTicketReply !== false;
      const channels: NotificationChannel[] = emailAllowed
        ? ['in_site', 'email', 'push']
        : ['in_site', 'push'];

      const trackingUrl = buildFullLink('/account?tab=tickets');
      const emailContent = buildTicketReplyEmailContent({
        fullName: ticket.fullName,
        ticketCode: ticket.ticketCode,
        department: ticket.department,
        status: ticket.status,
        adminReply: cleanReply,
        storeName,
        trackingUrl,
      });

      const snippet = cleanReply.length > 140 ? `${cleanReply.slice(0, 140)}...` : cleanReply;

      return notifyRecipient({
        userId: recipient.userId,
        user: recipient.user,
        email: recipient.email,
        phone: ticket.phone,
        recipientName: ticket.fullName,
        type: 'ticket_reply',
        category: 'reviewsAndQuestions',
        forceCategory: true,
        title: `پاسخ پشتیبانی به تیکت ${ticket.ticketCode}`,
        message: `پاسخ کارشناس برای تیکت ${ticket.ticketCode}: «${snippet}»`,
        channels,
        link: '/account?tab=tickets',
        emailContent,
        emailTag: 'ticket_reply',
        idempotencySeed: `ticket-reply-${ticket.ticketCode}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        metadata: {
          ticketCode: ticket.ticketCode,
          status: ticket.status,
        },
      });
    },
  };
}

export type NotificationDispatcher = ReturnType<typeof createNotificationDispatcher>;
