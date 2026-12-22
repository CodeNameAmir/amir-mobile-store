import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  KeyRound,
  Lock,
  MapPin,
  MessageSquareText,
  Navigation,
  Package,
  Search,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { EmptyState } from '../components/StateFeedback';
import { TrackingPageSkeleton } from '../components/Skeleton';
import { useStore } from '../context/StoreContext';
import type { OrderLookupResult, OrderRecord, OrderStatus } from '../types/store';
import {
  formatDigits,
  formatPersianDate,
  formatToman,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getShippingCarrierLabel,
} from '../utils/storeLogic';

interface OrderTrackingPageProps {
  initialCode?: string;
}

const STATUS_INDEX: Record<OrderStatus, number> = {
  pending_payment: 0,
  paid: 0,
  preparing: 1,
  shipped: 2,
  delivered: 3,
  cancelled: -1,
  expired: -1,
};

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت موفق',
  preparing: 'در حال آماده‌سازی در انبار',
  shipped: 'تحویل به پیک / پست',
  delivered: 'تحویل‌شده به خریدار',
  cancelled: 'لغو شده',
  expired: 'منقضی‌شده',
};

export const OrderTrackingPage: React.FC<OrderTrackingPageProps> = ({ initialCode }) => {
  const {
    orders,
    numeralMode,
    lookupOrder,
    verifyGuestOrder,
    processOrderPayment,
    cancelCustomerOrder,
    buildHref,
    handleLinkClick,
    showToast,
  } = useStore();
  const defaultCode = initialCode || orders[0]?.orderCode || '';
  const [searchCode, setSearchCode] = useState(defaultCode);
  const [lookup, setLookup] = useState<OrderLookupResult | null>(null);
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(defaultCode));
  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState<'success' | 'failed' | null>(null);

  useEffect(() => {
    let active = true;
    const target = (initialCode || orders[0]?.orderCode || '').trim().toUpperCase();
    setSearchCode(target);
    setVerifyError(null);
    if (!target) {
      setOrder(null);
      setLookup(null);
      setNotFoundCode(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    lookupOrder(target)
      .then((res) => {
        if (!active) return;
        setLookup(res);
        if (!res.found) {
          setOrder(null);
          setNotFoundCode(target);
        } else {
          setOrder(res.order);
          setNotFoundCode(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLookup(null);
        setOrder(null);
        setNotFoundCode(target);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialCode, orders, lookupOrder]);

  const refreshOrderFromServer = async (codeToRefresh?: string) => {
    const code = (codeToRefresh || order?.orderCode || searchCode).trim().toUpperCase();
    if (!code) return;
    const res = await lookupOrder(code);
    setLookup(res);
    if (res.order) {
      setOrder(res.order);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchCode.trim().toUpperCase().replace(/^#/, '');
    if (!cleaned) return;
    setLoading(true);
    setVerifyError(null);
    try {
      const res = await lookupOrder(cleaned);
      setLookup(res);
      if (!res.found) {
        setOrder(null);
        setNotFoundCode(cleaned);
      } else {
        setOrder(res.order);
        setNotFoundCode(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = (lookup?.summary?.orderCode || searchCode).trim().toUpperCase();
    if (!code) return;
    setVerifyError(null);
    setVerifying(true);
    try {
      const verified = await verifyGuestOrder(code, verifyPhone);
      setOrder(verified);
      setLookup({
        found: true,
        authorized: true,
        requiresVerification: false,
        isGuestOrder: true,
        order: verified,
      });
      showToast('اطلاعات سفارش تایید و نمایش داده شد.', 'success');
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'شماره موبایل تایید نشد.');
    } finally {
      setVerifying(false);
    }
  };

  const currentStage = order ? STATUS_INDEX[order.status] ?? 0 : 0;

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 space-y-6">
      {/* Bento Obsidian Order Lookup Hero */}
      <section className="bento-obsidian relative overflow-hidden rounded-[28px] border border-white/10 p-6 sm:p-9 space-y-4 text-white shadow-[0_20px_50px_-22px_rgba(9,12,20,0.55)]">
        <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white">
              پیگیری لحظه‌ای وضعیت سفارش
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD5E1] mt-1.5">
              شماره سفارش خود را برای مشاهده موقعیت مرسوله و آخرین وضعیت ثبت‌شده در پایگاه داده وارد کنید.
            </p>
          </div>

          <form onSubmit={handleLookup} className="flex items-center gap-2.5 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <input
                type="text"
                dir="ltr"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                placeholder="AMIR-10492"
                aria-label="شماره سفارش"
                className="w-full h-11 pr-4 pl-9 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-sm font-medium font-mono text-left text-white placeholder:text-white/55 focus:outline-none focus:border-[#34D399]"
              />
              <Search className="w-4 h-4 text-white/70 absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] h-11 px-6 rounded-full bg-white hover:bg-[var(--accent-soft)] disabled:opacity-60 text-[#111114] text-xs sm:text-sm font-extrabold shrink-0 transition-colors"
            >
              {loading ? 'در حال جستجو...' : 'جستجو'}
            </button>
          </form>
        </div>
      </section>

      {loading ? (
        <TrackingPageSkeleton />
      ) : notFoundCode ? (
        <EmptyState
          testId="tracking-not-found-state"
          icon={<Search className="w-7 h-7" strokeWidth={1.5} />}
          title={`سفارشی با شماره ${notFoundCode} پیدا نشد`}
          description="لطفاً شماره سفارش را دقیقاً مطابق رسید ثبت سفارش وارد کنید."
          actionLabel="مشاهده فروشگاه"
          actionHref="/catalog"
        />
      ) : !order && lookup?.requiresVerification && lookup.summary ? (
        <section className="bento-card p-6 sm:p-8 max-w-2xl mx-auto space-y-5">
          <div className="flex items-center gap-3 border-b border-[#E4E6EB] dark:border-[#27272A] pb-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#111114] dark:text-[#F8F9FA]">
                سفارش <span dir="ltr">{lookup.summary.orderCode}</span> —{' '}
                {STATUS_LABELS[lookup.summary.status]}
              </h2>
              <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-0.5 tabular-nums">
                تاریخ ثبت: {formatPersianDate(lookup.summary.createdAt, numeralMode)} ·{' '}
                {getShippingCarrierLabel(lookup.summary.shippingCarrier, lookup.summary.deliverySlot)}
              </p>
            </div>
          </div>

          {lookup.isGuestOrder ? (
            <form onSubmit={handleVerifyGuest} className="space-y-4">
              <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
                برای مشاهده آدرس، کد تحویل و جزئیات کامل این سفارش مهمان، شماره موبایل ثبت‌شده هنگام خرید را وارد کنید:
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="tel"
                  dir="ltr"
                  value={verifyPhone}
                  onChange={(e) => setVerifyPhone(e.target.value)}
                  placeholder="09123456789"
                  aria-label="شماره موبایل تایید سفارش"
                  aria-invalid={verifyError ? true : undefined}
                  aria-describedby={verifyError ? 'track-verify-err' : undefined}
                  className="flex-1 h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-sm text-left text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#60A5FA]"
                />
                <button
                  type="submit"
                  disabled={verifying}
                  data-testid="verify-guest-order-btn"
                  className="min-h-[44px] h-11 px-6 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold shrink-0 transition-colors"
                >
                  {verifying ? 'در حال بررسی...' : 'تایید و مشاهده جزئیات'}
                </button>
              </div>
              {verifyError && (
                <p id="track-verify-err" role="alert" className="text-xs font-medium text-[#B42318] dark:text-[#FDA29B]">
                  {verifyError}
                </p>
              )}
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
                این سفارش متعلق به یک حساب کاربری ثبت‌شده است. برای حفظ حریم خصوصی و مشاهده جزئیات کامل، لطفاً وارد حساب کاربری خود شوید.
              </p>
              <a
                href={buildHref('/account')}
                onClick={(e) => handleLinkClick(e, '/account')}
                className="min-h-[44px] h-11 px-6 rounded-full btn-primary text-white text-xs sm:text-sm font-semibold inline-flex items-center transition-colors"
              >
                ورود به حساب کاربری
              </a>
            </div>
          )}
        </section>
      ) : !order ? (
        <EmptyState
          testId="tracking-empty-state"
          icon={<Package className="w-7 h-7" strokeWidth={1.5} />}
          title="شماره سفارش خود را در کادر بالا وارد کنید"
          description="پس از ثبت خرید، کد پیگیری با پیشوند AMIR صادر می‌شود و وضعیت لحظه‌ای مرسوله از این بخش قابل مشاهده است."
          actionLabel="مشاهده فروشگاه"
          actionHref="/catalog"
        />
      ) : order ? (
        <>
          {/* Status Summary + Progress */}
          <section className="bento-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E6EB] dark:border-[#27272A] pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-[var(--accent)] dark:text-[var(--accent)] font-mono">
                    شماره مرسوله: <span dir="ltr">{order.orderCode}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#EBEDF1] dark:bg-[#18181B] text-[#111114] dark:text-[#F8F9FA] font-medium">
                    وضعیت سفارش: {STATUS_LABELS[order.status]}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2]">
                    پرداخت: {getPaymentStatusLabel(order.paymentStatus)}
                  </span>
                  {order.paymentMethod && (
                    <span className="px-2 py-0.5 rounded-md bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA]">
                      {getPaymentMethodLabel(order.paymentMethod)}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                  تحویل‌گیرنده: {order.customerName} — مبلغ کل: {formatToman(order.totalAmount, numeralMode)} تومان
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {order.status === 'cancelled' ? (
                  <div className="px-4 py-2 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs font-semibold inline-flex items-center gap-2">
                    <XCircle className="w-4 h-4" strokeWidth={1.5} />
                    <span>سفارش لغو شده است</span>
                  </div>
                ) : order.status === 'expired' ? (
                  <div
                    data-testid="tracking-expired-badge"
                    className="px-4 py-2 rounded-lg bg-[#FFFAEB] dark:bg-[#2C1810] border border-[#FEDF89] dark:border-[#6B3A14] text-[#B54708] dark:text-[#FBBF24] text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <Clock className="w-4 h-4" strokeWidth={1.5} />
                    <span>سفارش منقضی‌شده</span>
                  </div>
                ) : (
                  <div className="px-4 py-2 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-semibold inline-flex items-center gap-2 tabular-nums">
                    <KeyRound className="w-4 h-4" strokeWidth={1.5} />
                    <span>پین تحویل امن به پیک: {formatDigits(order.deliveryPin, numeralMode)}</span>
                  </div>
                )}

                {(order.status === 'pending_payment' ||
                  order.status === 'paid' ||
                  order.status === 'preparing') &&
                  (!cancelConfirmOpen ? (
                    <button
                      type="button"
                      onClick={() => setCancelConfirmOpen(true)}
                      data-testid="tracking-cancel-order-btn"
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] hover:bg-[#FEE4E2] dark:hover:bg-[#3F1B1E] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs font-semibold transition-colors"
                    >
                      لغو سفارش
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A]">
                      <span className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">لغو شود؟</span>
                      <button
                        type="button"
                        disabled={cancellingOrder}
                        onClick={async () => {
                          setCancellingOrder(true);
                          try {
                            const updated = await cancelCustomerOrder(order.orderCode);
                            setOrder(updated);
                            setCancelConfirmOpen(false);
                          } catch (err) {
                            showToast(
                              err instanceof Error ? err.message : 'لغو سفارش امکان‌پذیر نیست.',
                              'error'
                            );
                            void refreshOrderFromServer(order.orderCode);
                          } finally {
                            setCancellingOrder(false);
                          }
                        }}
                        data-testid="tracking-confirm-cancel-btn"
                        className="btn-tap min-h-[32px] px-2.5 py-1 rounded bg-[#B42318] hover:bg-[#912018] text-white text-[11px] font-semibold disabled:opacity-60 transition-colors"
                      >
                        {cancellingOrder ? '...' : 'تایید لغو'}
                      </button>
                      <button
                        type="button"
                        disabled={cancellingOrder}
                        onClick={() => setCancelConfirmOpen(false)}
                        className="btn-tap min-h-[32px] px-2.5 py-1 rounded bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2] text-[11px] transition-colors"
                      >
                        انصراف
                      </button>
                    </div>
                  ))}
              </div>
            </div>

            {order.adminNote && (
              <div className="p-3.5 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                <MessageSquareText className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] shrink-0" strokeWidth={1.5} />
                <span>یادداشت واحد ارسال: {order.adminNote}</span>
              </div>
            )}

            {order.status !== 'cancelled' &&
              order.status !== 'expired' &&
              order.paymentStatus !== 'paid' && (
                <div
                  data-testid="tracking-payment-actions"
                  className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <CreditCard className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] mt-0.5 shrink-0" strokeWidth={1.5} />
                    <div>
                      <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
                        سفارش در انتظار تکمیل پرداخت است
                      </p>
                      <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] mt-0.5">
                        برای نهایی‌سازی ارسال یا ثبت وضعیت ناموفق درگاه از گزینه‌های روبرو استفاده کنید.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={paymentBusy !== null}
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
                      className="btn-tap min-h-[40px] px-4 rounded-lg bg-[#067647] hover:bg-[#05603A] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      {paymentBusy === 'success' ? 'در حال تایید...' : 'پرداخت موفق'}
                    </button>
                    <button
                      type="button"
                      disabled={paymentBusy !== null}
                      onClick={async () => {
                        setPaymentBusy('failed');
                        try {
                          const updated = await processOrderPayment(order.orderCode, 'failed', {
                            reason: 'تراکنش در درگاه بانکی ناموفق بود.',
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
                      className="btn-tap min-h-[40px] px-3.5 rounded-lg bg-white dark:bg-[#111114] hover:bg-[#FEF3F2] dark:hover:bg-[#2F1517] border border-[#E4E6EB] dark:border-[#27272A] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium whitespace-nowrap transition-colors"
                    >
                      پرداخت ناموفق
                    </button>
                  </div>
                </div>
              )}

            {order.status === 'expired' ? (
              <div
                data-testid="tracking-expired-banner"
                className="p-5 rounded-xl bg-[#FFFAEB] dark:bg-[#2C1810] border border-[#FEDF89] dark:border-[#6B3A14] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[#B54708] dark:text-[#FBBF24]"
              >
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">
                      این سفارش منقضی شده است
                    </p>
                    <p className="text-xs leading-6">
                      موجودی کالاها و کد تخفیف استفاده‌شده به انبار بازگردانده شده است. امکان لغو یا ارسال این سفارش وجود ندارد.
                    </p>
                  </div>
                </div>
                <a
                  href={buildHref('/catalog')}
                  onClick={(e) => handleLinkClick(e, '/catalog')}
                  className="btn-tap min-h-[40px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#B54708] hover:bg-[#93370D] text-white text-xs font-semibold shrink-0 text-center transition-colors"
                >
                  مشاهده محصولات و خرید مجدد
                </a>
              </div>
            ) : order.status === 'cancelled' ? (
              <div className="p-5 rounded-xl bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] flex items-start gap-3 text-[#B42318] dark:text-[#FDA29B]">
                <XCircle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">این سفارش لغو شده است</p>
                  <p className="text-xs leading-6">
                    موجودی کالاهای سفارش به انبار بازگردانده شده و فرآیند ارسال متوقف گردیده است.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {[
                  { title: 'ثبت و تایید سفارش', sub: formatPersianDate(order.createdAt, numeralMode) },
                  { title: 'ثبت IMEI و کنترل کیفیت', sub: 'پردازش انبار مرکزی' },
                  { title: 'تحویل به تیپاکس / پست / پیک', sub: 'در مسیر ارسال به مقصد' },
                  { title: 'تحویل نهایی به خریدار', sub: `نشانی: ${order.city || 'تهران'}` },
                ].map((st, idx) => {
                  const done = idx < currentStage;
                  const active = idx === currentStage;
                  return (
                    <div
                      key={st.title}
                      className={`p-4 rounded-xl border ${
                        active
                          ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border-[var(--accent)] dark:border-[#6EE7B7]'
                          : done
                          ? 'bg-[#F6F7F9] dark:bg-[#0E0E11] border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)]'
                          : 'bg-[#F6F7F9] dark:bg-[#0E0E11] border-[#E4E6EB] dark:border-[#27272A] opacity-70'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-1.5 tabular-nums">
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            active || done ? 'text-[var(--accent)] dark:text-[var(--accent)]' : 'text-[#63666E] dark:text-[#8C919C]'
                          }`}
                          strokeWidth={1.5}
                        />
                        <span>
                          {formatDigits(idx + 1, numeralMode)}. {st.title}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] mt-1 tabular-nums">{st.sub}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Route Illustration + IMEI Verification */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Schematic Tehran Route Map + Courier */}
            <div className="lg:col-span-7 bento-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                  <span>مسیر ارسال سفارش</span>
                </h3>
                <span className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]">
                  {getShippingCarrierLabel(order.shippingCarrier, order.deliverySlot)}
                </span>
              </div>

              <div className="relative h-56 rounded-xl bg-[#F3F5F8] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden p-5 flex flex-col justify-between">
                {/* Clean RTL schematic vector grid (Origin right -> Courier mid -> Destination left) */}
                <svg
                  className="absolute inset-0 w-full h-full opacity-55"
                  viewBox="0 0 600 220"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M0 55 H600 M0 110 H600 M0 165 H600" className="stroke-[#DCE1E8] dark:stroke-[#1E2638]" strokeWidth="1" />
                  <path d="M120 0 V220 M280 0 V220 M440 0 V220" className="stroke-[#DCE1E8] dark:stroke-[#1E2638]" strokeWidth="1" />
                  <path
                    d="M510 65 C420 65, 390 105, 300 95 C210 85, 175 155, 90 155"
                    className="stroke-[#059669] dark:stroke-[#6EE7B7]"
                    strokeWidth="3.5"
                    strokeDasharray="8 6"
                    strokeLinecap="round"
                  />
                  <circle cx="510" cy="65" r="7" className="fill-[#13171F] dark:fill-[#F4F6FB]" />
                  <circle cx="300" cy="95" r="9" className="fill-[#059669] dark:fill-[#6EE7B7]" />
                  <circle cx="90" cy="155" r="7" className="fill-[#EA580C] dark:fill-[#FBBF24]" />
                </svg>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium">
                    مبدا: انبار مرکزی تهران
                  </span>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                      order.status === 'cancelled'
                        ? 'bg-[#B42318] text-white'
                        : order.status === 'expired'
                        ? 'bg-[#B54708] text-white'
                        : order.status === 'delivered'
                        ? 'bg-[#067647] text-white'
                        : 'bg-[#111114] text-white'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>
                      {order.status === 'cancelled'
                        ? 'لغو شده'
                        : order.status === 'expired'
                        ? 'منقضی‌شده'
                        : order.status === 'delivered'
                        ? 'تحویل داده شده'
                        : order.status === 'shipped'
                        ? 'در مسیر ارسال'
                        : order.status === 'preparing'
                        ? 'در حال بسته‌بندی'
                        : order.status === 'paid'
                        ? 'در صف پردازش انبار'
                        : 'در انتظار پرداخت'}
                    </span>
                  </span>
                </div>

                <div className="relative z-10 bg-white dark:bg-[#111114] rounded-lg p-3 border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24] shrink-0" strokeWidth={1.5} />
                    <p className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] truncate">
                      مقصد: {order.city ? `${order.city}، ` : ''}
                      {order.shippingAddress}
                    </p>
                  </div>
                  <a
                    href={buildHref(`/order-confirmed/${order.orderCode}`)}
                    onClick={(e) => handleLinkClick(e, `/order-confirmed/${order.orderCode}`)}
                    className="min-h-[32px] inline-flex items-center text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent)] hover:underline shrink-0"
                  >
                    مشاهده فاکتور
                  </a>
                </div>
              </div>
            </div>

            {/* IMEI & Timeline */}
            <div className="lg:col-span-5 bento-card p-6 space-y-5">
              <div className="p-4 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent)]">
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                  <span>گواهی رجیستری و اصالت سامانه همتا</span>
                </div>
                <p className="text-xs text-[#111114] dark:text-[#F8F9FA] leading-6">
                  شناسه دستگاه (IMEI):{' '}
                  {order.imeiSample && order.imeiSample.trim() ? (
                    <span dir="ltr" className="font-semibold font-mono text-[var(--accent)] dark:text-[var(--accent)] tabular-nums">
                      {formatDigits(order.imeiSample, numeralMode)}
                    </span>
                  ) : (
                    <span className="text-[#3F3F46] dark:text-[#B4B8C2]">
                      پس از تایید سفارش و در مرحله آماده‌سازی انبار ثبت می‌شود
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">
                  کد فعال‌سازی رجیستری به محض تحویل بسته به شماره {formatDigits(order.customerPhone, numeralMode)} ارسال می‌شود.
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                  <Package className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                  <span>رویدادهای مرسوله</span>
                </h3>
                <ul className="space-y-2.5 text-xs">
                  <li className="p-3 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between">
                    <span className="font-medium text-[#111114] dark:text-[#F8F9FA]">وضعیت پردازش در انبار</span>
                    <span className="text-[#3F3F46] dark:text-[#B4B8C2]">
                      {order.status === 'cancelled'
                        ? 'لغو شده'
                        : order.status === 'expired'
                        ? 'منقضی‌شده'
                        : order.status === 'pending_payment'
                        ? 'در انتظار تکمیل پرداخت'
                        : STATUS_LABELS[order.status]}
                    </span>
                  </li>
                  <li className="p-3 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between">
                    <span className="font-medium text-[#111114] dark:text-[#F8F9FA]">ثبت سفارش و صدور پیش‌فاکتور</span>
                    <span className="text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">{formatPersianDate(order.createdAt, numeralMode)}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
