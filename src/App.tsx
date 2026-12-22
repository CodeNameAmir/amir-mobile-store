import React, { Suspense } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  PhoneCall,
  RotateCcw,
  Settings,
  Wrench,
  X,
} from 'lucide-react';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Navbar } from './components/Navbar';
import { RouteTransitionBar } from './components/RouteTransitionBar';
import { StoreProvider, useStore } from './context/StoreContext';
import {
  isChunkLoadError,
  lazyWithRetry,
  purgeBrowserCachesAndUpdateSW,
  triggerCacheBustingReload,
} from './utils/lazyWithRetry';
import {
  formatDigits,
  isExternalHttpUrl,
  sanitizeAssetUrl,
  sanitizeLinkUrl,
} from './utils/storeLogic';
import { HomePage } from './pages/HomePage';

const AboutPage = lazyWithRetry(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const AccountPage = lazyWithRetry(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const BlogDetailPage = lazyWithRetry(() =>
  import('./pages/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage }))
);
const BlogListPage = lazyWithRetry(() =>
  import('./pages/BlogListPage').then((m) => ({ default: m.BlogListPage }))
);
const BrandPage = lazyWithRetry(() =>
  import('./pages/BrandPage').then((m) => ({ default: m.BrandPage }))
);
const CartCheckoutPage = lazyWithRetry(() =>
  import('./pages/CartCheckoutPage').then((m) => ({ default: m.CartCheckoutPage }))
);
const CatalogPage = lazyWithRetry(() =>
  import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const ComparePage = lazyWithRetry(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage }))
);
const ContactPage = lazyWithRetry(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazyWithRetry(() =>
  import('./pages/FaqPage').then((m) => ({ default: m.FaqPage }))
);
const InstallmentsPage = lazyWithRetry(() =>
  import('./pages/InstallmentsPage').then((m) => ({ default: m.InstallmentsPage }))
);
const OrderConfirmationPage = lazyWithRetry(() =>
  import('./pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage }))
);
const OrderTrackingPage = lazyWithRetry(() =>
  import('./pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage }))
);
const ProductDetailPage = lazyWithRetry(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const PublicProfilePage = lazyWithRetry(() =>
  import('./pages/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage }))
);
const NotFoundPage = lazyWithRetry(() =>
  import('./pages/StatusPages').then((m) => ({ default: m.NotFoundPage }))
);
const ServerStatusPage = lazyWithRetry(() =>
  import('./pages/StatusPages').then((m) => ({ default: m.ServerStatusPage }))
);
const TermsPage = lazyWithRetry(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const BackToTopButton = lazyWithRetry(() =>
  import('./components/BackToTopButton').then((m) => ({ default: m.BackToTopButton }))
);
const CartDrawer = lazyWithRetry(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const CompareTray = lazyWithRetry(() =>
  import('./components/CompareTray').then((m) => ({ default: m.CompareTray }))
);
const MobileMenuDrawer = lazyWithRetry(() =>
  import('./components/MobileMenuDrawer').then((m) => ({ default: m.MobileMenuDrawer }))
);

const PageRouteFallback: React.FC = () => (
  <div
    role="status"
    aria-label="در حال بارگذاری صفحه"
    className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12"
  >
    <div className="surface-card rounded-2xl p-8 sm:p-10 space-y-4">
      <div className="h-5 w-48 skeleton-shimmer rounded-lg" />
      <div className="h-4 w-3/4 skeleton-shimmer rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
        <div className="h-40 skeleton-shimmer rounded-2xl" />
        <div className="h-40 skeleton-shimmer rounded-2xl" />
        <div className="h-40 skeleton-shimmer rounded-2xl" />
      </div>
      <p className="text-xs text-[#63666E] dark:text-[#8C919C]">در حال بارگذاری بخش مورد نظر...</p>
    </div>
  </div>
);

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

class StoreErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, isChunkError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      isChunkError: isChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error) {
    console.error('[StoreErrorBoundary]', error);
  }

  private handleReloadFresh = () => {
    void purgeBrowserCachesAndUpdateSW().finally(() => {
      triggerCacheBustingReload();
    });
  };

  private handleResetAndGoHome = () => {
    try {
      window.localStorage.removeItem('amir_mobile_cart_v1');
      window.localStorage.removeItem('amir_mobile_user_v1');
    } catch {
      // Ignore storage errors
    }
    void purgeBrowserCachesAndUpdateSW().finally(() => {
      triggerCacheBustingReload('/');
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          role="alert"
          className="min-h-screen bg-[#F6F7F9] dark:bg-[#09090B] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full surface-card rounded-3xl p-8 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#FEF3F2] dark:bg-[#3A1717] text-[#B42318] dark:text-[#FDA29B] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h1 className="text-lg font-semibold text-[#111114] dark:text-[#F8F9FA]">
              {this.state.isChunkError
                ? 'نسخه جدیدی از فروشگاه منتشر شده است'
                : 'خطایی در نمایش صفحه رخ داد'}
            </h1>
            <p className="text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-7">
              {this.state.isChunkError
                ? 'برای دریافت فایل‌های به‌روزشده و نمایش بدون خطای صفحه، روی دکمه زیر کلیک کنید.'
                : 'ممکن است نسخه ذخیره‌شده مرورگر قدیمی شده باشد. با بارگذاری مجدد می‌توانید بدون مشکل ادامه دهید.'}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleReloadFresh}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-full btn-primary text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
                <span>به‌روزرسانی و بارگذاری مجدد</span>
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, isChunkError: false })}
                className="w-full sm:w-auto min-h-[44px] px-4 rounded-lg border border-[#D8DBE2] dark:border-[#323238] bg-white dark:bg-[#18181B] hover:bg-[#F6F7F9] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] text-sm font-medium inline-flex items-center justify-center transition-colors"
              >
                تلاش مجدد
              </button>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={this.handleResetAndGoHome}
                className="text-xs text-[#63666E] dark:text-[#8C919C] hover:text-[#111114] dark:hover:text-[#F4F6FB] underline underline-offset-4 transition-colors py-1"
              >
                پاک‌سازی حافظه موقت و بازگشت به صفحه اصلی
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ToastStack: React.FC = () => {
  const { toasts, dismissToast, buildHref, handleLinkClick, cartDrawerOpen, mobileMenuOpen } = useStore();

  if (cartDrawerOpen || mobileMenuOpen) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-20 md:bottom-auto md:top-16 lg:top-[128px] left-4 md:left-auto md:right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] no-print pointer-events-none"
    >
      {toasts.slice(-2).map((toast) => (
        <div
          key={toast.id}
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
          className={`pointer-events-auto relative overflow-hidden rounded-2xl px-4 py-3 shadow-xl backdrop-blur-md flex items-center justify-between gap-3 text-xs font-medium border ui-toast-enter ${
            toast.tone === 'error'
              ? 'bg-[#991B1B]/95 text-white border-[#B91C1C]'
              : toast.tone === 'info'
              ? 'bg-[#0F172A]/95 text-white border-white/15'
              : 'bg-[#0B0F17]/95 text-white border-white/12'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.image ? (
              <div className="w-8 h-8 rounded-lg bg-white overflow-hidden shrink-0 border border-white/15">
                <img
                  src={toast.image}
                  alt={toast.message || 'تصویر محصول'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : toast.tone === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-[#FDA29B] shrink-0" strokeWidth={1.5} />
            ) : toast.tone === 'info' ? (
              <Info className="w-4 h-4 text-[var(--accent-bright)] shrink-0" strokeWidth={1.5} />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#6CE9A6] shrink-0" strokeWidth={1.5} />
            )}
            <div className="min-w-0 flex flex-col gap-1">
              <span className="leading-5">{toast.message}</span>
              {toast.actionHref && toast.actionLabel && (
                <a
                  href={buildHref(toast.actionHref)}
                  onClick={(e) =>
                    handleLinkClick(e, toast.actionHref!, () => dismissToast(toast.id))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-bright)] hover:text-white transition-colors self-start"
                >
                  <span>{toast.actionLabel}</span>
                  <ArrowLeft className="w-3 h-3" strokeWidth={1.75} />
                </a>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="بستن اعلان"
            className="w-7 h-7 rounded-md flex items-center justify-center text-white/75 hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <span
            aria-hidden="true"
            className={`toast-progress absolute bottom-0 left-0 right-0 h-[2px] ${
              toast.tone === 'error'
                ? 'bg-[#FDA29B]/70'
                : toast.tone === 'info'
                ? 'bg-[#6EE7B7]/70'
                : 'bg-[#6CE9A6]/75'
            }`}
          />
        </div>
      ))}
    </div>
  );
};

const StoreShell: React.FC = () => {
  const {
    route,
    compareIds,
    storeSettings,
    user,
    buildHref,
    handleLinkClick,
    numeralMode,
    cartDrawerOpen,
    mobileMenuOpen,
  } = useStore();
  const showCompareSpacer =
    compareIds.length > 0 &&
    !['compare', 'cart', 'checkout', 'account', 'order-confirmed', 'tracking'].includes(route.page);

  const maintenance = storeSettings.maintenance;
  const isAdminBypass = user?.role === 'admin' && maintenance?.allowAdminBypass !== false;
  const showMaintenanceScreen =
    Boolean(maintenance?.enabled) && !isAdminBypass && route.page !== 'account';

  const storeName = storeSettings.identity?.storeName || 'فروشگاه موبایل امیر';
  const storeLogo = sanitizeAssetUrl(storeSettings.identity?.logoUrl, '/assets/logo-nobg-96.webp');
  const contactPhone = storeSettings.contact?.phone || storeSettings.supportPhone;
  const contactEmail = storeSettings.contact?.supportEmail || storeSettings.contact?.email;

  const pageKey = (() => {
    switch (route.page) {
      case 'category':
        return `category:${route.slug}`;
      case 'brand':
        return `brand:${route.slug}`;
      case 'product':
        return `product:${route.slug}`;
      case 'blog-detail':
        return `blog:${route.slug}`;
      case 'public-profile':
        return `profile:${route.username}`;
      case 'order-confirmed':
        return `order-confirmed:${route.code}`;
      case 'tracking':
        return `tracking:${route.code ?? ''}`;
      default:
        return route.page;
    }
  })();

  const initialPageKeyRef = React.useRef(pageKey);
  const hasNavigated = pageKey !== initialPageKeyRef.current;

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'catalog':
      case 'category':
        return <CatalogPage />;
      case 'brands':
        return <BrandPage mode="directory" />;
      case 'brand':
        return <BrandPage mode="detail" slug={route.slug} />;
      case 'product':
        return <ProductDetailPage slug={route.slug} />;
      case 'blog':
        return <BlogListPage />;
      case 'blog-detail':
        return <BlogDetailPage slug={route.slug} />;
      case 'compare':
        return <ComparePage />;
      case 'installments':
        return <InstallmentsPage />;
      case 'cart':
        return <CartCheckoutPage mode="cart" />;
      case 'checkout':
        return <CartCheckoutPage mode="checkout" />;
      case 'order-confirmed':
        return <OrderConfirmationPage orderCode={route.code} />;
      case 'tracking':
        return <OrderTrackingPage initialCode={route.code} />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'faq':
        return <FaqPage />;
      case 'terms':
        return <TermsPage />;
      case 'privacy':
        return <TermsPage initialSection="privacy" />;
      case 'account':
        return <AccountPage />;
      case 'public-profile':
        return <PublicProfilePage username={route.username} />;
      case 'status':
        return <ServerStatusPage />;
      case 'not-found':
      default:
        return <NotFoundPage missingPath={route.page === 'not-found' ? route.path : '/'} />;
    }
  };

  if (showMaintenanceScreen) {
    const activeSocials = [
      { key: 'instagram', label: 'اینستاگرام', url: storeSettings.contact?.socialLinks?.instagram },
      { key: 'telegram', label: 'تلگرام', url: storeSettings.contact?.socialLinks?.telegram },
      { key: 'whatsapp', label: 'واتساپ', url: storeSettings.contact?.socialLinks?.whatsapp },
      { key: 'website', label: 'وب‌سایت', url: storeSettings.contact?.socialLinks?.website },
    ].filter((s) => isExternalHttpUrl(s.url));

    return (
      <div
        dir="rtl"
        data-testid="store-maintenance-page"
        className="min-h-screen bg-[#F6F7F9] dark:bg-[#09090B] text-[#111114] dark:text-[#F8F9FA] flex flex-col"
      >
        <RouteTransitionBar />
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="max-w-lg w-full bento-card p-6 sm:p-10 text-center space-y-6">
            <div className="flex flex-col items-center gap-3">
              <img
                src={storeLogo}
                alt={`لوگوی ${storeName}`}
                width={56}
                height={56}
                className="w-14 h-14 object-contain"
              />
              <span className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                {storeName}
              </span>
            </div>

            <div className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center mx-auto">
              <Wrench className="w-6 h-6" strokeWidth={1.5} />
            </div>

            <div className="space-y-2.5">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
                {maintenance?.title || 'فروشگاه موقتاً در حال بروزرسانی است'}
              </h1>
              <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-7">
                {maintenance?.message ||
                  'هم‌اکنون در حال ارتقای زیرساخت و بروزرسانی موجودی انبار هستیم. لطفاً دقایقی دیگر مجدداً سر بزنید.'}
              </p>
              {maintenance?.expectedReturnLabel && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)]">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{formatDigits(maintenance.expectedReturnLabel, numeralMode)}</span>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#E4E6EB] dark:border-[#27272A] space-y-2 text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
              {contactPhone && (
                <p className="inline-flex items-center justify-center gap-2 w-full tabular-nums-fa">
                  <PhoneCall className="w-4 h-4 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                  <span>پشتیبانی تلفنی:</span>
                  <a
                    href={`tel:${contactPhone.replace(/[^0-9+]/g, '')}`}
                    className="font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)]"
                  >
                    <span dir="ltr" className="inline-block tabular-nums-fa">
                      {formatDigits(contactPhone, numeralMode)}
                    </span>
                  </a>
                </p>
              )}
              {contactEmail && (
                <p className="inline-flex items-center justify-center gap-2 w-full">
                  <Mail className="w-4 h-4 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                  <span dir="ltr" className="font-mono text-[#111114] dark:text-[#F8F9FA]">
                    {contactEmail}
                  </span>
                </p>
              )}
              {storeSettings.schedule?.workingHoursFa && (
                <p className="text-[11px] text-[#63666E] dark:text-[#8C919C]">
                  ساعات پاسخگویی: {formatDigits(storeSettings.schedule.workingHoursFa, numeralMode)}
                </p>
              )}
            </div>

            {activeSocials.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {activeSocials.map((s) => {
                  const safeUrl = sanitizeLinkUrl(s.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={s.key}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] transition-colors"
                    >
                      {s.label}
                    </a>
                  );
                })}
              </div>
            )}

            <div className="pt-2">
              <a
                href={buildHref('/account')}
                onClick={(e) => handleLinkClick(e, '/account')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#63666E] dark:text-[#8C919C] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors"
              >
                <Settings className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>ورود مدیر فروشگاه</span>
              </a>
            </div>
          </div>
        </main>
        <ToastStack />
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#F6F7F9] dark:bg-[#09090B] text-[#111114] dark:text-[#F8F9FA] ${
        showCompareSpacer ? 'pb-36 md:pb-20' : 'pb-[76px] md:pb-0'
      }`}
    >
      <a href="#main-content" className="skip-link no-print">
        پرش به محتوای اصلی
      </a>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {hasNavigated ? `مسیر صفحه تغییر کرد: ${typeof document !== 'undefined' ? document.title : ''}` : ''}
      </div>
      <RouteTransitionBar />
      {Boolean(maintenance?.enabled) && isAdminBypass && (
        <div
          role="status"
          data-testid="maintenance-admin-preview-banner"
          className="bg-[#FFF7ED] dark:bg-[#2C1810] border-b border-[#F5D6BE] dark:border-[#6B3A14] text-[#EA580C] dark:text-[#FBBF24] text-xs py-2 px-4 no-print"
        >
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-medium">
              <Wrench className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>حالت تعمیر و نگهداری برای مشتریان فعال است (پیش‌نمایش مدیر)</span>
            </span>
            <a
              href={buildHref('/account?tab=general-settings')}
              onClick={(e) => handleLinkClick(e, '/account?tab=general-settings')}
              className="font-semibold underline underline-offset-4 hover:opacity-80"
            >
              تنظیمات عمومی
            </a>
          </div>
        </div>
      )}
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <div key={pageKey} className={hasNavigated ? 'ui-enter' : undefined}>
          <Suspense fallback={<PageRouteFallback />}>{renderPage()}</Suspense>
        </div>
      </main>
      <Footer />
      {compareIds.length > 0 && (
        <Suspense fallback={null}>
          <CompareTray />
        </Suspense>
      )}
      <MobileBottomNav />
      {mobileMenuOpen && (
        <Suspense fallback={null}>
          <MobileMenuDrawer />
        </Suspense>
      )}
      {cartDrawerOpen && (
        <Suspense fallback={null}>
          <CartDrawer />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <BackToTopButton />
      </Suspense>
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <StoreErrorBoundary>
      <StoreProvider>
        <StoreShell />
      </StoreProvider>
    </StoreErrorBoundary>
  );
}
