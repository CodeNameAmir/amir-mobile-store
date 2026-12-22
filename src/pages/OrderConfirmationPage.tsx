import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Lock,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Phone,
  Printer,
  Send,
  ShieldCheck,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import { EmptyState } from '../components/StateFeedback';
import { OrderConfirmationSkeleton } from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { resolveFallbackProductImage } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import type { OrderLookupResult, OrderRecord } from '../types/store';
import {
  formatCartItemDisplayTitle,
  formatDigits,
  formatPersianDate,
  formatStorePrice,
  getOrderFlowStage,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getShippingCarrierLabel,
  getStoreCurrencyLabel,
} from '../utils/storeLogic';

interface OrderConfirmationPageProps {
  orderCode: string;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({ orderCode }) => {
  const {
    numeralMode,
    storeSettings,
    lookupOrder,
    verifyGuestOrder,
    processOrderPayment,
    cancelCustomerOrder,
    buildHref,
    handleLinkClick,
    showToast,
  } = useStore();
  const [lookup, setLookup] = useState<OrderLookupResult | null>(null);
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState<'success' | 'failed' | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setVerifyError(null);
    lookupOrder(orderCode)
      .then((res) => {
        if (!active) return;
        setLookup(res);
        setOrder(res.order);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLookup(null);
        setOrder(null);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderCode, lookupOrder]);

  const refreshOrderFromServer = async () => {
    const res = await lookupOrder(orderCode);
    setLookup(res);
    if (res.order) {
      setOrder(res.order);
    }
  };

  const handleVerifyGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    setVerifying(true);
    try {
      const verifiedOrder = await verifyGuestOrder(orderCode, verifyPhone);
      setOrder(verifiedOrder);
      setLookup({
        found: true,
        authorized: true,
        requiresVerification: false,
        isGuestOrder: true,
        order: verifiedOrder,
      });
      showToast('هویت سفارش تایید شد.', 'success');
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'خطا در تایید شماره موبایل سفارش.');
    } finally {
      setVerifying(false);
    }
  };

  const copyText = (value: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    showToast(`${label} در حافظه کپی شد.`, 'info');
  };

  if (loading) {
    return <OrderConfirmationSkeleton />;
  }

  if (!order && lookup?.requiresVerification) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12">
        <div className="max-w-lg mx-auto bento-card p-7 sm:p-9 space-y-5 text-center">
          <div className="w-14 h-14 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" strokeWidth={1.5} />
          </div>
          <div className="space-y-2">
            <h1 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA]">
              تایید دسترسی به فاکتور سفارش <span dir="ltr">{orderCode}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
              {lookup.isGuestOrder
                ? 'برای حفاظت از اطلاعات شخصی، جهت مشاهده جزئیات و فاکتور این سفارش مهمان، شماره موبایل ثبت‌شده را وارد کنید.'
                : 'این سفارش متعلق به یک حساب کاربری ثبت‌شده است. برای مشاهده فاکتور، ابتدا وارد حساب کاربری خود شوید.'}
            </p>
          </div>

          {lookup.isGuestOrder ? (
            <form onSubmit={handleVerifyGuest} className="space-y-3 text-right">
              <label htmlFor="confirm-verify-phone" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                شماره موبایل ثبت‌شده در سفارش
              </label>
              <input
                id="confirm-verify-phone"
                type="tel"
                dir="ltr"
                value={verifyPhone}
                onChange={(e) => setVerifyPhone(e.target.value)}
                placeholder="09123456789"
                aria-invalid={verifyError ? true : undefined}
                aria-describedby={verifyError ? 'confirm-verify-error' : undefined}
                className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-sm text-left text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#60A5FA]"
              />
              {verifyError && (
                <p id="confirm-verify-error" role="alert" className="text-xs font-medium text-[#B42318] dark:text-[#FDA29B]">
                  {verifyError}
                </p>
              )}
              <button
                type="submit"
                disabled={verifying}
                className="w-full min-h-[44px] h-11 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                {verifying ? 'در حال بررسی...' : 'تایید و نمایش فاکتور'}
              </button>
            </form>
          ) : (
            <a
              href={buildHref('/account')}
              onClick={(e) => handleLinkClick(e, '/account')}
              className="w-full min-h-[44px] h-11 rounded-full btn-primary text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-colors"
            >
              ورود به حساب کاربری
            </a>
          )}
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-14">
        <div className="max-w-lg mx-auto">
          <EmptyState
            testId="order-confirmation-not-found"
            icon={<PackageCheck className="w-7 h-7" strokeWidth={1.5} />}
            title={`سفارشی با شماره ${orderCode} یافت نشد`}
            description="ممکن است شماره سفارش اشتباه وارد شده باشد یا سفارش در پایگاه داده ثبت نشده باشد."
            actionLabel="پیگیری سفارش دیگر"
            actionHref="/tracking"
            secondaryLabel="بازگشت به فروشگاه"
            secondaryHref="/catalog"
          />
        </div>
      </div>
    );
  }

  const flow = getOrderFlowStage(order.status);
  const paymentStatusLabel = getPaymentStatusLabel(order.paymentStatus);
  const hasShaparakRef = Boolean(order.shaparakRef && order.shaparakRef.trim());

  const stages = [
    {
      title:
        order.paymentStatus === 'paid' || order.status === 'paid'
          ? `${formatDigits(1, numeralMode)}. ثبت و تایید پرداخت`
          : `${formatDigits(1, numeralMode)}. ثبت سفارش (در انتظار پرداخت)`,
      desc: formatPersianDate(order.createdAt, numeralMode),
      icon: CheckCircle2,
    },
    {
      title: `${formatDigits(2, numeralMode)}. بررسی انبار و IMEI`,
      desc: `ثبت سریال دستگاه و فعال‌سازی گارانتی شرکتی ${formatDigits(18, numeralMode)} ماهه`,
      icon: ShieldCheck,
    },
    {
      title: `${formatDigits(3, numeralMode)}. بسته‌بندی و ارسال`,
      desc: `پلمپ امنیتی و تحویل به ${getShippingCarrierLabel(order.shippingCarrier, order.deliverySlot)}`,
      icon: PackageCheck,
    },
    {
      title: `${formatDigits(4, numeralMode)}. تحویل به خریدار`,
      desc: `تحویل درب منزل با ارائه پین امنیتی (${formatDigits(order.deliveryPin, numeralMode)})`,
      icon: Truck,
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 space-y-6">
      {/* Dynamic Status Header Banner */}
      <section className="bento-card p-6 sm:p-10 text-center space-y-5">
        <div
          className={`w-14 h-14 rounded-xl border flex items-center justify-center mx-auto ${
            flow.isCancelled
              ? 'bg-[#FEF3F2] dark:bg-[#2F1517] border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B]'
              : flow.isExpired
              ? 'bg-[#FFFAEB] dark:bg-[#2C1810] border-[#FEDF89] dark:border-[#6B3A14] text-[#B54708] dark:text-[#FBBF24]'
              : flow.isDelivered
              ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6]'
              : 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)]'
          }`}
        >
          {flow.isCancelled ? (
            <XCircle className="w-7 h-7" strokeWidth={1.5} />
          ) : flow.isExpired ? (
            <Clock className="w-7 h-7" strokeWidth={1.5} />
          ) : flow.isDelivered ? (
            <CheckCircle2 className="w-7 h-7" strokeWidth={1.5} />
          ) : (
            <ShieldCheck className="w-7 h-7" strokeWidth={1.5} />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span
            data-testid="invoice-status-badge"
            className={`inline-block px-3 py-1 rounded-lg border text-xs font-medium ${
              flow.isCancelled
                ? 'bg-[#FEF3F2] dark:bg-[#2F1517] border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B]'
                : flow.isExpired
                ? 'bg-[#FFFAEB] dark:bg-[#2C1810] border-[#FEDF89] dark:border-[#6B3A14] text-[#B54708] dark:text-[#FBBF24]'
                : flow.isDelivered
                ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6]'
                : 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)]'
            }`}
          >
            وضعیت سفارش: {flow.badgeLabel}
          </span>
          <span
            data-testid="invoice-payment-status-badge"
            className={`inline-block px-3 py-1 rounded-lg border text-xs font-medium ${
              order.paymentStatus === 'paid'
                ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6]'
                : 'bg-[#F6F7F9] dark:bg-[#0E0E11] border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2]'
            }`}
          >
            وضعیت پرداخت: {paymentStatusLabel}
          </span>
          {order.paymentMethod && (
            <span
              data-testid="invoice-payment-method-badge"
              className="inline-block px-3 py-1 rounded-lg border border-[#E4E6EB] dark:border-[#27272A] bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium"
            >
              روش انتخابی: {getPaymentMethodLabel(order.paymentMethod)}
            </span>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">{flow.headlineText}</h1>
        <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] max-w-2xl mx-auto leading-7">
          {flow.summaryText}
        </p>

        {!flow.isCancelled &&
          !flow.isExpired &&
          Boolean(storeSettings.messages?.orderSuccessMessage?.trim()) && (
            <div
              data-testid="order-success-custom-message"
              className="max-w-2xl mx-auto px-4 py-2.5 rounded-xl bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-xs font-medium text-[#067647] dark:text-[#6CE9A6]"
            >
              {storeSettings.messages?.orderSuccessMessage}
            </div>
          )}

        {/* Order Code + Payment Ref */}
        <div className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]">شماره سفارش:</span>
            <div className="flex items-center gap-2">
              <span
                data-testid="confirmed-order-code"
                dir="ltr"
                className="text-sm sm:text-base font-semibold font-mono text-[var(--accent)] dark:text-[var(--accent)]"
              >
                {order.orderCode}
              </span>
              <button
                type="button"
                onClick={() => copyText(order.orderCode, 'شماره سفارش')}
                aria-label="کپی شماره سفارش"
                className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg bg-white dark:bg-[#111114] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] border border-[#E4E6EB] dark:border-[#27272A] inline-flex items-center justify-center transition-colors"
              >
                <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]">وضعیت / کد رهگیری پرداخت:</span>
            {hasShaparakRef ? (
              <div className="flex items-center gap-2">
                <span dir="ltr" className="text-sm sm:text-base font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                  {formatDigits(order.shaparakRef, numeralMode)}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(order.shaparakRef, 'کد پیگیری')}
                  aria-label="کپی کد پیگیری"
                  className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg bg-white dark:bg-[#111114] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] border border-[#E4E6EB] dark:border-[#27272A] inline-flex items-center justify-center transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            ) : (
              <span
                data-testid="invoice-payment-unpaid-note"
                className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]"
              >
                {paymentStatusLabel}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Dynamic 4-Stage Fulfillment Status */}
      <section
        data-testid="invoice-fulfillment-section"
        className="bento-card p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">وضعیت پردازش زنجیره تامین</h2>
          <span
            data-testid="invoice-active-stage-label"
            className={`text-xs font-medium ${
              flow.isCancelled
                ? 'text-[#B42318] dark:text-[#FDA29B]'
                : flow.isExpired
                ? 'text-[#B54708] dark:text-[#FBBF24]'
                : flow.isDelivered
                ? 'text-[#067647] dark:text-[#6CE9A6]'
                : 'text-[var(--accent)] dark:text-[var(--accent)]'
            }`}
          >
            وضعیت فعلی: {flow.badgeLabel}
          </span>
        </div>

        {order.adminNote && (
          <div className="p-3.5 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
            <MessageSquareText className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] shrink-0" strokeWidth={1.5} />
            <span>یادداشت واحد ارسال: {order.adminNote}</span>
          </div>
        )}

        {flow.isCancelled ? (
          <div className="p-5 rounded-xl bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] flex items-start gap-3 text-[#B42318] dark:text-[#FDA29B]">
            <XCircle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="space-y-1">
              <p className="text-sm font-semibold">این سفارش لغو شده است</p>
              <p className="text-xs leading-6">
                پردازش ارسال متوقف گردیده است. در صورت نیاز به راهنمایی بیشتر می‌توانید شماره سفارش خود را با پشتیبانی مطرح کنید.
              </p>
            </div>
          </div>
        ) : flow.isExpired ? (
          <div
            data-testid="invoice-expired-notice"
            className="p-5 rounded-xl bg-[#FFFAEB] dark:bg-[#2C1810] border border-[#FEDF89] dark:border-[#6B3A14] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[#B54708] dark:text-[#FBBF24]"
          >
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="space-y-1">
                <p className="text-sm font-semibold">این سفارش منقضی شده است</p>
                <p className="text-xs leading-6">
                  موجودی کالاها و کد تخفیف استفاده‌شده به سامانه بازگردانده شده است. برای خرید مجدد می‌توانید سفارش جدیدی ثبت کنید.
                </p>
              </div>
            </div>
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="btn-tap min-h-[40px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#B54708] hover:bg-[#93370D] text-white text-xs font-semibold shrink-0 text-center transition-colors"
            >
              ثبت سفارش جدید
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stages.map((stage, idx) => {
              const IconComp = stage.icon;
              const isCompleted =
                idx < flow.activeStageIndex || (flow.isDelivered && idx === flow.activeStageIndex);
              const isActive = !flow.isDelivered && idx === flow.activeStageIndex;
              const statusText = isCompleted
                ? 'تکمیل شده'
                : isActive
                ? 'مرحله فعلی'
                : 'در انتظار';

              return (
                <div
                  key={stage.title}
                  data-testid={`invoice-stage-${idx}`}
                  data-stage-state={isCompleted ? 'completed' : isActive ? 'active' : 'pending'}
                  className={`p-4 rounded-xl space-y-2 transition-colors ${
                    isActive
                      ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border-2 border-[var(--accent)] dark:border-[#6EE7B7]'
                      : isCompleted
                      ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39]'
                      : 'bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <IconComp
                      className={`w-5 h-5 ${
                        isCompleted
                          ? 'text-[#067647] dark:text-[#6CE9A6]'
                          : isActive
                          ? 'text-[var(--accent)] dark:text-[var(--accent)]'
                          : 'text-[#63666E] dark:text-[#8C919C]'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span
                      className={`text-[11px] font-medium ${
                        isCompleted
                          ? 'text-[#067647] dark:text-[#6CE9A6]'
                          : isActive
                          ? 'text-[var(--accent)] dark:text-[var(--accent)] font-semibold'
                          : 'text-[#63666E] dark:text-[#8C919C]'
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">{stage.title}</p>
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">{stage.desc}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Details 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Items Summary */}
        <div className="lg:col-span-7 bento-card p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E4E6EB] dark:border-[#27272A] pb-3">
            <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums">
              اقلام سفارش ({formatDigits(order.items.length, numeralMode)} کالا)
            </h2>
            <span className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]">فاکتور رسمی الکترونیک</span>
          </div>

          <div className="space-y-3">
            {order.items.map((item) => {
              const displayTitle = formatCartItemDisplayTitle(item.nameFa, item.storageLabel);
              return (
              <div
                key={item.key}
                className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center gap-3.5"
              >
                <div className="w-16 h-16 rounded-lg bg-white border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden shrink-0">
                  <SmartImage
                    src={item.image}
                    fallbackSrc={resolveFallbackProductImage(item.nameFa, item.slug)}
                    alt={displayTitle}
                    optimizeWidth={160}
                    sizes="64px"
                    width={64}
                    height={64}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <a
                    href={buildHref(`/product/${item.slug}`)}
                    onClick={(e) => handleLinkClick(e, `/product/${item.slug}`)}
                    className="text-xs sm:text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] line-clamp-1 transition-colors"
                  >
                    {displayTitle}
                  </a>
                  <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">
                    {item.colorName} · {item.storageLabel} · {formatDigits(item.qty, numeralMode)} عدد
                  </p>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums shrink-0">
                  {formatStorePrice(item.unitPrice * item.qty, storeSettings, numeralMode).formatted}
                </p>
              </div>
              );
            })}
          </div>

          <div className="border-t border-[#E4E6EB] dark:border-[#27272A] pt-4 space-y-2.5 text-xs">
            <div className="flex justify-between text-[#3F3F46] dark:text-[#B4B8C2]">
              <span>
                {(order.productDiscount ?? 0) > 0
                  ? 'قیمت اولیه کالاها:'
                  : 'جمع قیمت کالاها:'}
              </span>
              <span className="font-medium text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                {formatStorePrice(order.subtotal + (order.productDiscount || 0), storeSettings, numeralMode).formatted}
              </span>
            </div>
            {(order.productDiscount ?? 0) > 0 && (
              <div className="flex justify-between text-[#067647] dark:text-[#6CE9A6] font-medium">
                <span>تخفیف شگفت‌انگیز کالاها:</span>
                <span data-testid="invoice-product-discount" className="tabular-nums">
                  {formatStorePrice(order.productDiscount || 0, storeSettings, numeralMode).value}-{' '}
                  {getStoreCurrencyLabel(storeSettings)}
                </span>
              </div>
            )}
            {order.couponDiscount > 0 && (
              <div className="flex justify-between text-[#067647] dark:text-[#6CE9A6] font-medium">
                <span>تخفیف کد ({order.couponCode || 'تخفیف'}):</span>
                <span data-testid="invoice-coupon-discount" className="tabular-nums">
                  {formatStorePrice(order.couponDiscount, storeSettings, numeralMode).value}-{' '}
                  {getStoreCurrencyLabel(storeSettings)}
                </span>
              </div>
            )}
            {(order.taxAmount ?? 0) > 0 && (
              <div className="flex justify-between text-[#3F3F46] dark:text-[#B4B8C2]">
                <span>{storeSettings.currencyAndTax?.tax?.labelFa || 'مالیات بر ارزش افزوده'}:</span>
                <span data-testid="invoice-tax-amount" className="font-medium text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                  {formatStorePrice(order.taxAmount ?? 0, storeSettings, numeralMode).formatted}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#3F3F46] dark:text-[#B4B8C2]">
              <span>روش ارسال ({getShippingCarrierLabel(order.shippingCarrier, order.deliverySlot)}):</span>
              <span className="font-medium text-[var(--accent)] dark:text-[var(--accent)] tabular-nums">
                {order.shippingCost === 0
                  ? 'رایگان'
                  : formatStorePrice(order.shippingCost, storeSettings, numeralMode).formatted}
              </span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-[#E4E6EB] dark:border-[#27272A] text-sm sm:text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">
              <span>مبلغ نهایی سفارش:</span>
              <span className="text-[var(--accent)] dark:text-[var(--accent)] tabular-nums">
                {formatStorePrice(order.totalAmount, storeSettings, numeralMode).formatted}
              </span>
            </div>
          </div>
        </div>

        {/* Recipient Info + Actions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bento-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] border-b border-[#E4E6EB] dark:border-[#27272A] pb-3">
              مشخصات تحویل‌گیرنده
            </h2>
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-[#3F3F46] dark:text-[#B4B8C2]">نام و نام خانوادگی</p>
                  <p className="font-semibold text-[#111114] dark:text-[#F8F9FA] mt-0.5">{order.customerName}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-[#3F3F46] dark:text-[#B4B8C2]">شماره تماس هماهنگی</p>
                  <p dir="ltr" className="font-semibold text-[#111114] dark:text-[#F8F9FA] mt-0.5 tabular-nums">
                    {formatDigits(order.customerPhone, numeralMode)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-[#3F3F46] dark:text-[#B4B8C2]">نشانی تحویل</p>
                  <p className="font-medium text-[#111114] dark:text-[#F8F9FA] mt-0.5 leading-6 tabular-nums">
                    {order.city ? `${order.city}، ` : ''}
                    {order.shippingAddress} (کد پستی: {formatDigits(order.postalCode, numeralMode)})
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bento-card p-6 space-y-3 no-print">
            <h2 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">اقدامات بعدی</h2>

            {order.status !== 'cancelled' &&
              order.status !== 'expired' &&
              order.paymentStatus !== 'paid' && (
                <div
                  data-testid="order-payment-gateway-card"
                  className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
                    <CreditCard className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                    <span>تکمیل پرداخت آنلاین شاپرک</span>
                  </div>
                  <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] leading-5">
                    این سفارش در انتظار پرداخت است. می‌توانید نتیجه تراکنش درگاه را ثبت کنید تا تاییدیه و اعلان وضعیت ارسال شود.
                  </p>
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={paymentBusy !== null}
                      data-testid="confirm-payment-success-btn"
                      onClick={async () => {
                        setPaymentBusy('success');
                        try {
                          const updated = await processOrderPayment(order.orderCode, 'success');
                          setOrder(updated);
                        } catch (err) {
                          showToast(
                            err instanceof Error ? err.message : 'خطا در تایید پرداخت.',
                            'error'
                          );
                        } finally {
                          setPaymentBusy(null);
                        }
                      }}
                      className="btn-tap w-full h-11 rounded-lg bg-[#067647] hover:bg-[#05603A] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                    >
                      {paymentBusy === 'success' ? 'در حال تایید...' : 'پرداخت موفق و تایید نهایی'}
                    </button>
                    <button
                      type="button"
                      disabled={paymentBusy !== null}
                      data-testid="confirm-payment-failed-btn"
                      onClick={async () => {
                        setPaymentBusy('failed');
                        try {
                          const updated = await processOrderPayment(order.orderCode, 'failed', {
                            reason: 'تراکنش در درگاه ناموفق بود یا توسط کاربر لغو شد.',
                          });
                          setOrder(updated);
                        } catch (err) {
                          showToast(
                            err instanceof Error ? err.message : 'خطا در ثبت نتیجه پرداخت.',
                            'error'
                          );
                        } finally {
                          setPaymentBusy(null);
                        }
                      }}
                      className="btn-tap w-full h-10 rounded-lg bg-white dark:bg-[#111114] hover:bg-[#FEF3F2] dark:hover:bg-[#2F1517] border border-[#E4E6EB] dark:border-[#27272A] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium transition-colors"
                    >
                      {paymentBusy === 'failed' ? 'در حال ثبت...' : 'شبیه‌سازی پرداخت ناموفق'}
                    </button>
                  </div>
                </div>
              )}

            <a
              href={buildHref(`/tracking/${order.orderCode}`)}
              onClick={(e) => handleLinkClick(e, `/tracking/${order.orderCode}`)}
              data-testid="open-live-tracking-btn"
              className="btn-tap w-full h-11 rounded-full btn-primary text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" strokeWidth={1.5} />
              <span>پیگیری لحظه‌ای وضعیت مرسوله</span>
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-tap w-full h-10 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Printer className="w-4 h-4" strokeWidth={1.5} />
              <span>چاپ رسید سفارش و فاکتور رسمی</span>
            </button>

            {(order.status === 'pending_payment' ||
              order.status === 'paid' ||
              order.status === 'preparing') &&
              (!cancelConfirmOpen ? (
                <button
                  type="button"
                  onClick={() => setCancelConfirmOpen(true)}
                  data-testid="cancel-order-btn"
                  className="btn-tap w-full h-10 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] hover:bg-[#FEE4E2] dark:hover:bg-[#3F1B1E] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <XCircle className="w-4 h-4" strokeWidth={1.5} />
                  <span>لغو سفارش</span>
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] space-y-2.5">
                  <p className="text-xs font-medium text-[#B42318] dark:text-[#FDA29B]">
                    آیا از لغو این سفارش مطمئن هستید؟ موجودی کالاها به انبار بازگردانده می‌شود.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={cancelling}
                      data-testid="confirm-cancel-order-btn"
                      onClick={async () => {
                        setCancelling(true);
                        try {
                          const updated = await cancelCustomerOrder(order.orderCode);
                          setOrder(updated);
                          setCancelConfirmOpen(false);
                        } catch (err) {
                          showToast(
                            err instanceof Error ? err.message : 'لغو سفارش امکان‌پذیر نیست.',
                            'error'
                          );
                          void refreshOrderFromServer();
                        } finally {
                          setCancelling(false);
                        }
                      }}
                      className="btn-tap flex-1 h-10 rounded-lg bg-[#B42318] hover:bg-[#912018] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                    >
                      {cancelling ? 'در حال لغو...' : 'تایید لغو سفارش'}
                    </button>
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={() => setCancelConfirmOpen(false)}
                      className="btn-tap px-4 h-10 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2] text-xs font-medium transition-colors"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              ))}

            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="w-full min-h-[40px] text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>بازگشت به فروشگاه و ادامه خرید</span>
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
