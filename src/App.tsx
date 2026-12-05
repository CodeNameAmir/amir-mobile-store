import React, { Suspense } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import { BackToTopButton } from './components/BackToTopButton';
import { CartDrawer } from './components/CartDrawer';
import { CompareTray } from './components/CompareTray';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileMenuDrawer } from './components/MobileMenuDrawer';
import { Navbar } from './components/Navbar';
import { RouteTransitionBar } from './components/RouteTransitionBar';
import { StoreProvider, useStore } from './context/StoreContext';
import {
  isChunkLoadError,
  lazyWithRetry,
  purgeBrowserCachesAndUpdateSW,
  triggerCacheBustingReload,
} from './utils/lazyWithRetry';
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

const PageRouteFallback: React.FC = () => (
  <div
    role="status"
    aria-label="در حال بارگذاری صفحه"
    className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12"
  >
    <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8 sm:p-10 space-y-4">
      <div className="h-5 w-48 skeleton-shimmer rounded" />
      <div className="h-4 w-3/4 skeleton-shimmer rounded" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
        <div className="h-36 skeleton-shimmer rounded-xl" />
        <div className="h-36 skeleton-shimmer rounded-xl" />
        <div className="h-36 skeleton-shimmer rounded-xl" />
      </div>
      <p className="text-xs text-[#576071] dark:text-[#8E99AA]">در حال بارگذاری بخش مورد نظر...</p>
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
          className="min-h-screen bg-[#F7F8FA] dark:bg-[#0D1117] text-[#11161E] dark:text-[#F0F4F8] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#FEF3F2] dark:bg-[#3A1717] text-[#B42318] dark:text-[#FDA29B] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h1 className="text-lg font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              {this.state.isChunkError
                ? 'نسخه جدیدی از فروشگاه منتشر شده است'
                : 'خطایی در نمایش صفحه رخ داد'}
            </h1>
            <p className="text-sm text-[#4A5464] dark:text-[#B4BECC] leading-7">
              {this.state.isChunkError
                ? 'برای دریافت فایل‌های به‌روزشده و نمایش بدون خطای صفحه، روی دکمه زیر کلیک کنید.'
                : 'ممکن است نسخه ذخیره‌شده مرورگر قدیمی شده باشد. با بارگذاری مجدد می‌توانید بدون مشکل ادامه دهید.'}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleReloadFresh}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
                <span>به‌روزرسانی و بارگذاری مجدد</span>
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, isChunkError: false })}
                className="w-full sm:w-auto min-h-[44px] px-4 rounded-lg border border-[#DCE1E8] dark:border-[#2A3548] bg-white dark:bg-[#1C2432] hover:bg-[#F7F8FA] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-sm font-medium inline-flex items-center justify-center transition-colors"
              >
                تلاش مجدد
              </button>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={this.handleResetAndGoHome}
                className="text-xs text-[#576071] dark:text-[#8E99AA] hover:text-[#11161E] dark:hover:text-[#F0F4F8] underline underline-offset-4 transition-colors py-1"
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
  const { toasts, dismissToast, buildHref, handleLinkClick } = useStore();

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-20 md:bottom-auto md:top-20 left-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] no-print pointer-events-none"
    >
      {toasts.slice(-2).map((toast) => (
        <div
          key={toast.id}
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
          className={`pointer-events-auto relative overflow-hidden rounded-xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-xs font-medium border ui-toast-enter ${
            toast.tone === 'error'
              ? 'bg-[#B42318] text-white border-[#912018]'
              : toast.tone === 'info'
              ? 'bg-[#1E2530] text-white border-[#2E3746]'
              : 'bg-[#13171F] text-white border-[#252C38]'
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
              <Info className="w-4 h-4 text-[#93B4F5] shrink-0" strokeWidth={1.5} />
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
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#93B4F5] hover:text-white transition-colors self-start"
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
                ? 'bg-[#93B4F5]/70'
                : 'bg-[#6CE9A6]/75'
            }`}
          />
        </div>
      ))}
    </div>
  );
};

const StoreShell: React.FC = () => {
  const { route, compareIds } = useStore();
  const showCompareSpacer = compareIds.length > 0 && route.page !== 'compare';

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

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0D1117] text-[#11161E] dark:text-[#F0F4F8] ${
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
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <div key={pageKey} className={hasNavigated ? 'ui-enter' : undefined}>
          <Suspense fallback={<PageRouteFallback />}>{renderPage()}</Suspense>
        </div>
      </main>
      <Footer />
      <CompareTray />
      <MobileBottomNav />
      <MobileMenuDrawer />
      <CartDrawer />
      <BackToTopButton />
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
