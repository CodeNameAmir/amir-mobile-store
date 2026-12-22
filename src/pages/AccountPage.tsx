import React, { Suspense } from 'react';
import { Heart, Package } from 'lucide-react';
import { AccountPageSkeleton, AuthPageSkeleton } from '../components/Skeleton';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { formatDigits, formatPersianDate, formatToman } from '../utils/storeLogic';

const AccountDashboard = lazyWithRetry(() =>
  import('../components/account/AccountDashboard').then((m) => ({ default: m.AccountDashboard }))
);
const AuthPanel = lazyWithRetry(() =>
  import('../components/account/AuthPanel').then((m) => ({ default: m.AuthPanel }))
);

export const AccountPage: React.FC = () => {
  const {
    user,
    authLoading,
    orders,
    wishlist,
    products,
    buildHref,
    handleLinkClick,
    numeralMode,
  } = useStore();
  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  if (authLoading && !user) {
    return <AuthPageSkeleton />;
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-8">
      {user ? (
        <Suspense fallback={<AccountPageSkeleton />}>
          <AccountDashboard user={user} />
        </Suspense>
      ) : (
        <>
          <Suspense fallback={<AuthPageSkeleton />}>
            <AuthPanel />
          </Suspense>

          {/* Guest Local Orders & Wishlist Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 min-w-0 bento-card p-6 sm:p-8 space-y-4">
              <h2 className="text-base font-semibold text-[#0A0D14] dark:text-[#F4F6FB] flex items-center gap-2">
                <Package className="w-5 h-5 text-[#4F46E5] dark:text-[#A5B4FC]" strokeWidth={1.5} />
                <span className="tabular-nums">
                  سفارش‌های این مرورگر ({formatDigits(orders.length, numeralMode)})
                </span>
              </h2>
              {orders.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#F4F5F7] dark:bg-[#0D111A] border border-[#E2E5EB] dark:border-[#1E2638] text-center space-y-3">
                  <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] leading-6">
                    در این مرورگر هنوز سفارشی ثبت نشده است. پس از ورود به حساب کاربری، سفارش‌های ثبت‌شده در حساب شما نمایش داده می‌شوند.
                  </p>
                  <a
                    href={buildHref('/tracking')}
                    onClick={(e) => handleLinkClick(e, '/tracking')}
                    className="min-h-[40px] px-4 rounded-lg bg-[#EEF2FF] dark:bg-[#1E1B4B] border border-[#D4E2FC] dark:border-[#2A4270] text-[#4F46E5] dark:text-[#A5B4FC] text-xs font-medium inline-flex items-center transition-colors"
                  >
                    پیگیری با کد سفارش
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => (
                    <div
                      key={ord.orderCode}
                      className="p-4 rounded-xl bg-[#F4F5F7] dark:bg-[#0D111A] border border-[#E2E5EB] dark:border-[#1E2638] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] tabular-nums">
                          <span
                            dir="ltr"
                            className="text-sm font-semibold font-mono text-[#4F46E5] dark:text-[#A5B4FC]"
                          >
                            {ord.orderCode}
                          </span>{' '}
                          <span className="mx-1 text-[#5C6678] dark:text-[#828FA6]">|</span>
                          {formatPersianDate(ord.createdAt, numeralMode)}
                        </p>
                        <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] tabular-nums">
                          تحویل‌گیرنده: {ord.customerName}{' '}
                          <span className="mx-1 text-[#5C6678] dark:text-[#828FA6]">|</span>{' '}
                          <strong className="text-[#0A0D14] dark:text-[#F4F6FB] font-semibold">
                            {formatToman(ord.totalAmount, numeralMode)} تومان
                          </strong>
                        </p>
                      </div>
                      <a
                        href={buildHref(`/tracking/${ord.orderCode}`)}
                        onClick={(e) => handleLinkClick(e, `/tracking/${ord.orderCode}`)}
                        className="min-h-[40px] px-3.5 py-2 rounded-full btn-primary text-white text-xs font-semibold self-start sm:self-auto inline-flex items-center transition-colors"
                      >
                        رهگیری مرسوله
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 min-w-0 bento-card p-6 sm:p-8 space-y-4">
              <h2 className="text-base font-semibold text-[#0A0D14] dark:text-[#F4F6FB] flex items-center gap-2">
                <Heart className="w-5 h-5 text-[#B42318] dark:text-[#FDA29B]" strokeWidth={1.5} />
                <span className="tabular-nums">
                  علاقه‌مندی‌های این مرورگر ({formatDigits(wishlistProducts.length, numeralMode)})
                </span>
              </h2>
              {wishlistProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  {wishlistProducts.slice(0, 2).map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-[#F4F5F7] dark:bg-[#0D111A] border border-[#E2E5EB] dark:border-[#1E2638] text-center space-y-3">
                  <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5]">
                    هنوز محصولی به علاقه‌مندی‌ها اضافه نکرده‌اید.
                  </p>
                  <a
                    href={buildHref('/catalog')}
                    onClick={(e) => handleLinkClick(e, '/catalog')}
                    className="min-h-[40px] px-4 rounded-lg bg-[#EEF2FF] dark:bg-[#1E1B4B] border border-[#D4E2FC] dark:border-[#2A4270] text-[#4F46E5] dark:text-[#A5B4FC] text-xs font-medium inline-flex items-center transition-colors"
                  >
                    مشاهده فروشگاه
                  </a>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
