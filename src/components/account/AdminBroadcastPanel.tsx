import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Mail,
  Megaphone,
  Percent,
  RefreshCw,
  Send,
  Smartphone,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../lib/authApi';
import type {
  NotificationChannel,
  NotificationDeliveryLogItem,
  ResendServiceStatus,
} from '../../types/store';
import { formatDigits, formatPersianDate } from '../../utils/storeLogic';
import { OrderRowSkeleton } from '../Skeleton';

const CHANNEL_OPTIONS: Array<{ id: NotificationChannel; label: string }> = [
  { id: 'in_site', label: 'درون‌سایتی' },
  { id: 'email', label: 'ایمیل' },
  { id: 'sms', label: 'پیامک' },
  { id: 'push', label: 'اعلان Push' },
];

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  in_site: 'درون‌سایتی',
  email: 'ایمیل',
  sms: 'پیامک',
  push: 'Push',
};

const STATUS_LABELS: Record<NotificationDeliveryLogItem['status'], string> = {
  sent: 'ارسال موفق',
  'sandbox-preview': 'ثبت آزمایشی (Sandbox)',
  skipped: 'رد شده (ترجیحات/عدم اشتراک)',
  failed: 'خطای ارسال',
};

export const AdminBroadcastPanel: React.FC = () => {
  const { numeralMode, products, showToast } = useStore();

  // Group broadcast form state
  const [audience, setAudience] = useState<'all' | 'with_orders' | 'newsletter'>('all');
  const [channels, setChannels] = useState<NotificationChannel[]>(['in_site', 'email', 'sms', 'push']);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('/catalog');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Special discount form state
  const [discountProductId, setDiscountProductId] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [discountLabel, setDiscountLabel] = useState('');
  const [discountTitle, setDiscountTitle] = useState('');
  const [discountMessage, setDiscountMessage] = useState('');
  const [discountAudience, setDiscountAudience] = useState<'all' | 'with_orders' | 'newsletter'>('all');
  const [sendingDiscount, setSendingDiscount] = useState(false);

  // Delivery logs
  const [logs, setLogs] = useState<NotificationDeliveryLogItem[]>([]);
  const [logsFilter, setLogsFilter] = useState<'all' | NotificationChannel>('all');
  const [logsLoading, setLogsLoading] = useState(true);
  const [providerStatus, setProviderStatus] = useState<{
    email: ResendServiceStatus;
    sms: { smsConfigured: boolean; provider: string; sender: string | null };
  } | null>(null);

  const loadLogs = useCallback(async (filterChannel: 'all' | NotificationChannel) => {
    setLogsLoading(true);
    try {
      const res = await adminApi.getNotificationLogs({
        ...(filterChannel !== 'all' ? { channel: filterChannel } : {}),
        limit: 60,
      });
      setLogs(Array.isArray(res.logs) ? res.logs : []);
      setProviderStatus(res.providerStatus || null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت گزارش ارسال‌ها.', 'error');
    } finally {
      setLogsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadLogs(logsFilter);
  }, [loadLogs, logsFilter]);

  const toggleChannel = (ch: NotificationChannel) => {
    setChannels((prev) => {
      if (prev.includes(ch)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== ch);
      }
      return [...prev, ch];
    });
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || message.trim().length < 5) {
      showToast('عنوان (حداقل ۳ کاراکتر) و متن پیام (حداقل ۵ کاراکتر) را وارد کنید.', 'error');
      return;
    }
    setSendingBroadcast(true);
    try {
      const res = await adminApi.sendBroadcast({
        audience,
        channels,
        title: title.trim(),
        message: message.trim(),
        link: link.trim() || null,
      });
      showToast(
        `پیام گروهی برای ${formatDigits(res.recipientsCount, numeralMode)} کاربر ارسال شد.`,
        'success'
      );
      setTitle('');
      setMessage('');
      void loadLogs(logsFilter);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال پیام گروهی.', 'error');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleSendSpecialDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (discountTitle.trim().length < 3 || discountMessage.trim().length < 5) {
      showToast('عنوان و متن اطلاع‌رسانی تخفیف ویژه را کامل وارد کنید.', 'error');
      return;
    }
    setSendingDiscount(true);
    try {
      const res = await adminApi.sendSpecialDiscount({
        title: discountTitle.trim(),
        message: discountMessage.trim(),
        couponCode: couponCode.trim() || undefined,
        discountLabel: discountLabel.trim() || undefined,
        productId: discountProductId || undefined,
        audience: discountAudience,
        channels,
      });
      showToast(
        `اطلاع‌رسانی تخفیف ویژه به ${formatDigits(res.recipientsCount, numeralMode)} کاربر ارسال شد.`,
        'success'
      );
      setDiscountTitle('');
      setDiscountMessage('');
      setCouponCode('');
      setDiscountLabel('');
      void loadLogs(logsFilter);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال اطلاع‌رسانی تخفیف.', 'error');
    } finally {
      setSendingDiscount(false);
    }
  };

  return (
    <div data-testid="admin-broadcast-panel" className="space-y-6">
      {/* Provider Status Summary */}
      {providerStatus && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">سرویس ایمیل</p>
              <p className="text-xs text-[#4A5464] dark:text-[#B4BECC]">
                {providerStatus.email.resendConfigured
                  ? `متصل به Resend (${providerStatus.email.fromAddress})`
                  : 'حالت آزمایشی Sandbox فعال است (در جدول گزارش ثبت می‌شود)'}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">سرویس پیامک (SMS)</p>
              <p className="text-xs text-[#4A5464] dark:text-[#B4BECC]">
                {providerStatus.sms.smsConfigured
                  ? `متصل به ${providerStatus.sms.provider}${providerStatus.sms.sender ? ` (سرشماره ${providerStatus.sms.sender})` : ''}`
                  : 'حالت آزمایشی Sandbox فعال است (متن پیامک‌ها در گزارش زیر ثبت می‌شود)'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Forms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Group Broadcast Form */}
        <form
          onSubmit={handleSendBroadcast}
          data-testid="admin-group-broadcast-form"
          className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4"
        >
          <div className="border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
            <h2 className="text-base font-semibold text-[#11161E] dark:text-[#F0F4F8] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.5} />
              <span>ارسال پیام گروهی به کاربران</span>
            </h2>
            <p className="text-xs text-[#576071] dark:text-[#8E99AA] mt-1">
              اطلاعیه‌های عمومی، تغییر ساعت ارسال یا اخبار فروشگاه را هم‌زمان در چند کانال ارسال کنید.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="broadcast-audience" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
              جامعه هدف مخاطبان
            </label>
            <select
              id="broadcast-audience"
              data-testid="broadcast-audience-select"
              value={audience}
              onChange={(e) => setAudience(e.target.value as 'all' | 'with_orders' | 'newsletter')}
              className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
            >
              <option value="all">همه کاربران ثبت‌نام‌شده</option>
              <option value="with_orders">فقط خریداران دارای سفارش</option>
              <option value="newsletter">مشترکین خبرنامه و اطلاعیه‌ها</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">کانال‌های ارسال</span>
            <div className="grid grid-cols-2 gap-2">
              {CHANNEL_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className="min-h-[42px] p-2.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex items-center justify-between text-xs text-[#11161E] dark:text-[#F0F4F8] cursor-pointer"
                >
                  <span>{opt.label}</span>
                  <input
                    type="checkbox"
                    data-testid={`broadcast-channel-${opt.id}`}
                    checked={channels.includes(opt.id)}
                    onChange={() => toggleChannel(opt.id)}
                    className="w-4 h-4 accent-[#1453D6]"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="broadcast-title" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
              عنوان پیام
            </label>
            <input
              id="broadcast-title"
              data-testid="broadcast-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: اطلاعیه ارسال سفارش‌های آخر هفته"
              className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="broadcast-message" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
              متن پیام
            </label>
            <textarea
              id="broadcast-message"
              data-testid="broadcast-message-input"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="متن کامل اطلاعیه برای ارسال در پنل، ایمیل و پیامک"
              className="w-full p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="broadcast-link" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
              مسیر مقصد داخلی (اختیاری)
            </label>
            <input
              id="broadcast-link"
              type="text"
              dir="ltr"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="/catalog"
              className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left font-mono text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
            />
          </div>

          <button
            type="submit"
            disabled={sendingBroadcast}
            data-testid="broadcast-submit-btn"
            className="btn-tap w-full h-11 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" strokeWidth={1.5} />
            <span>{sendingBroadcast ? 'در حال ارسال گروهی...' : 'ارسال پیام گروهی'}</span>
          </button>
        </form>

        {/* Special Discount Announcement Form */}
        <form
          onSubmit={handleSendSpecialDiscount}
          data-testid="admin-special-discount-form"
          className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4"
        >
          <div className="border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
            <h2 className="text-base font-semibold text-[#11161E] dark:text-[#F0F4F8] flex items-center gap-2">
              <Percent className="w-4 h-4 text-[#A84500] dark:text-[#FBBF24]" strokeWidth={1.5} />
              <span>اعلان تخفیف ویژه و کمپین فروش</span>
            </h2>
            <p className="text-xs text-[#576071] dark:text-[#8E99AA] mt-1">
              اعلام کد تخفیف یا جشنواره شگفت‌انگیز به کاربران دارای علاقه به تخفیف‌ها.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="discount-audience" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                مخاطبان کمپین
              </label>
              <select
                id="discount-audience"
                value={discountAudience}
                onChange={(e) =>
                  setDiscountAudience(e.target.value as 'all' | 'with_orders' | 'newsletter')
                }
                className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
              >
                <option value="all">همه کاربران</option>
                <option value="newsletter">مشترکین خبرنامه</option>
                <option value="with_orders">خریداران قبلی</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="discount-product" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                کالای مرتبط (اختیاری)
              </label>
              <select
                id="discount-product"
                value={discountProductId}
                onChange={(e) => setDiscountProductId(e.target.value)}
                className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
              >
                <option value="">همه پیشنهادهای شگفت‌انگیز</option>
                {products.slice(0, 25).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameFa}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="discount-coupon" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                کد تخفیف (اختیاری)
              </label>
              <input
                id="discount-coupon"
                data-testid="discount-coupon-input"
                type="text"
                dir="ltr"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="AMIRVIP"
                className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left font-mono text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="discount-label" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                برچسب مقدار تخفیف
              </label>
              <input
                id="discount-label"
                type="text"
                value={discountLabel}
                onChange={(e) => setDiscountLabel(e.target.value)}
                placeholder="مثال: تا ۲ میلیون تومان تخفیف"
                className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="discount-title" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
              عنوان اعلان تخفیف ویژه
            </label>
            <input
              id="discount-title"
              data-testid="discount-title-input"
              type="text"
              value={discountTitle}
              onChange={(e) => setDiscountTitle(e.target.value)}
              placeholder="مثال: حراج ۴۸ ساعته پرچمداران سامسونگ و اپل"
              className="w-full h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="discount-message" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
              شرح تخفیف ویژه
            </label>
            <textarea
              id="discount-message"
              data-testid="discount-message-input"
              rows={3}
              value={discountMessage}
              onChange={(e) => setDiscountMessage(e.target.value)}
              placeholder="توضیحات شرایط، زمان اعتبار و نحوه استفاده از تخفیف ویژه"
              className="w-full p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
            />
          </div>

          <button
            type="submit"
            disabled={sendingDiscount}
            data-testid="discount-submit-btn"
            className="btn-tap w-full h-11 rounded-lg bg-[#11161E] dark:bg-[#1C2432] hover:bg-[#1E2633] dark:hover:bg-[#253042] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Bell className="w-4 h-4" strokeWidth={1.5} />
            <span>{sendingDiscount ? 'در حال ارسال تخفیف...' : 'ارسال اعلان تخفیف ویژه'}</span>
          </button>
        </form>
      </div>

      {/* Multi-Channel Delivery Logs */}
      <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E8EE] dark:border-[#242E3E] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              گزارش لحظه‌ای ارسال اعلان‌ها (درون‌سایتی، ایمیل، پیامک، Push)
            </h2>
            <p className="text-xs text-[#576071] dark:text-[#8E99AA] mt-0.5">
              وضعیت ارسال واقعی یا شبیه‌سازی‌شده تمام رویدادها و پیام‌های گروهی اخیر.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'in_site', 'email', 'sms', 'push'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                aria-pressed={logsFilter === ch}
                onClick={() => setLogsFilter(ch)}
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                  logsFilter === ch
                    ? 'bg-[#1453D6] border-[#1453D6] text-white'
                    : 'bg-[#F7F8FA] dark:bg-[#10151E] border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC]'
                }`}
              >
                {ch === 'all' ? 'همه کانال‌ها' : CHANNEL_LABELS[ch]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void loadLogs(logsFilter)}
              className="btn-tap min-h-[36px] px-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] hover:border-[#1453D6] dark:hover:border-[#93B4F5] text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>بروزرسانی</span>
            </button>
          </div>
        </div>

        {logsLoading ? (
          <div className="space-y-2.5" aria-busy="true">
            <OrderRowSkeleton />
            <OrderRowSkeleton />
          </div>
        ) : logs.length === 0 ? (
          <p className="p-6 text-center text-xs text-[#576071] dark:text-[#8E99AA] bg-[#F7F8FA] dark:bg-[#10151E] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E]">
            هنوز رکورد ارسالی با این فیلتر ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-2.5">
            {logs.slice(0, 30).map((log) => (
              <div
                key={log.id}
                data-testid={`delivery-log-${log.id}`}
                className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                    {log.title}{' '}
                    <span className="font-normal text-[#576071] dark:text-[#8E99AA]">
                      · {CHANNEL_LABELS[log.channel] || log.channel}
                    </span>
                  </p>
                  <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] line-clamp-2">{log.message}</p>
                  <p className="text-[11px] text-[#576071] dark:text-[#8E99AA] tabular-nums">
                    گیرنده: {log.recipientName || log.recipientEmail || log.recipientPhone || 'کاربر'} ·{' '}
                    {formatPersianDate(log.createdAt, numeralMode)}
                  </p>
                </div>

                <div className="text-left shrink-0 space-y-0.5">
                  <span
                    className={`inline-block text-[11px] font-semibold ${
                      log.status === 'sent'
                        ? 'text-[#067647] dark:text-[#6CE9A6]'
                        : log.status === 'failed'
                        ? 'text-[#B42318] dark:text-[#FDA29B]'
                        : log.status === 'sandbox-preview'
                        ? 'text-[#1453D6] dark:text-[#93B4F5]'
                        : 'text-[#576071] dark:text-[#8E99AA]'
                    }`}
                  >
                    {STATUS_LABELS[log.status] || log.status}
                  </span>
                  {log.provider && (
                    <p dir="ltr" className="text-[10px] font-mono text-[#576071] dark:text-[#8E99AA]">
                      {log.provider}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
