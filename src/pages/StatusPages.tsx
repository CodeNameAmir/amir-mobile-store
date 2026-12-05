import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Database,
  Globe,
  RefreshCw,
  Search,
  Server,
} from 'lucide-react';
import { StatusDiagSkeleton } from '../components/Skeleton';
import { ErrorState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import { storeApi, type BackendHealthResponse } from '../lib/authApi';
import { formatDigits } from '../utils/storeLogic';

interface NotFoundPageProps {
  missingPath: string;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ missingPath }) => {
  const { buildHref, handleLinkClick, navigateToCatalog, numeralMode } = useStore();
  const [query, setQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigateToCatalog({ category: 'all', searchQuery: query });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mx-auto bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8 sm:p-12 text-center space-y-6">
        <p className="text-6xl font-semibold text-[#1453D6] dark:text-[#93B4F5] tabular-nums">
          {formatDigits(404, numeralMode)}
        </p>
        <h1 className="text-xl sm:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
          صفحه مورد نظر در فروشگاه موبایل امیر یافت نشد
        </h1>
        <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] leading-7">
          مسیر{' '}
          <code
            dir="ltr"
            className="px-2 py-0.5 rounded bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] font-mono"
          >
            {missingPath}
          </code>{' '}
          وجود ندارد یا جابه‌جا شده است. می‌توانید محصول مورد نظر خود را مستقیماً جستجو کنید.
        </p>

        <form onSubmit={handleSearch} className="flex items-center gap-2 max-w-md mx-auto">
          <div className="relative flex-1">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی آیفون، گلکسی، شارژر"
              aria-label="جستجوی محصول"
              className="w-full h-11 pr-10 pl-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
            />
            <Search
              className="w-4 h-4 text-[#576071] dark:text-[#8E99AA] absolute right-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold shrink-0 transition-colors"
          >
            جستجو
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <a
            href={buildHref('/')}
            onClick={(e) => handleLinkClick(e, '/')}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium inline-flex items-center transition-colors"
          >
            بازگشت به صفحه اصلی
          </a>
          <a
            href={buildHref('/catalog?cat=phones')}
            onClick={(e) => handleLinkClick(e, '/catalog?cat=phones', () => navigateToCatalog({ category: 'phones' }))}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-[#11161E] dark:text-[#F0F4F8] text-xs font-medium inline-flex items-center transition-colors"
          >
            گوشی‌های موبایل
          </a>
          <a
            href={buildHref('/catalog?cat=offers')}
            onClick={(e) =>
              handleLinkClick(e, '/catalog?cat=offers', () =>
                navigateToCatalog({ category: 'offers', discountedOnly: true })
              )
            }
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#FDF1E8] dark:bg-[#2C1E10] border border-[#F5D6BE] dark:border-[#6B3A14] text-[#A84500] dark:text-[#FBBF24] text-xs font-medium inline-flex items-center transition-colors"
          >
            پیشنهادات ویژه
          </a>
        </div>
      </div>
    </div>
  );
};

export const ServerStatusPage: React.FC = () => {
  const { buildHref, handleLinkClick, user, authLoading, numeralMode } = useStore();
  const isAdmin = user?.role === 'admin';
  const [health, setHealth] = useState<BackendHealthResponse | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [checkedAt, setCheckedAt] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const runCheck = useCallback(async () => {
    if (!isAdmin) return;
    setChecking(true);
    setErrorMessage(null);
    const start = performance.now();
    try {
      const res = await storeApi.getHealth();
      setLatencyMs(Math.round(performance.now() - start));
      setHealth(res);
      setCheckedAt(new Date().toLocaleTimeString('fa-IR'));
    } catch (err) {
      setLatencyMs(Math.round(performance.now() - start));
      setHealth(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'خطا در برقراری ارتباط با سرویس API.'
      );
      setCheckedAt(new Date().toLocaleTimeString('fa-IR'));
    } finally {
      setChecking(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      runCheck();
    }
  }, [isAdmin, runCheck]);

  if (authLoading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12">
        <div className="max-w-2xl mx-auto bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8">
          <StatusDiagSkeleton />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-14">
        <div className="max-w-lg mx-auto bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
            دسترسی محدود به صفحه وضعیت فنی
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] leading-7">
            مشاهده جزئیات زیرساخت و گزارش‌های فنی سیستم تنها برای مدیران تاییدشده فروشگاه امکان‌پذیر است.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <a
              href={buildHref('/')}
              onClick={(e) => handleLinkClick(e, '/')}
              className="min-h-[44px] px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>بازگشت به صفحه اصلی</span>
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </a>
            <a
              href={buildHref('/contact')}
              onClick={(e) => handleLinkClick(e, '/contact')}
              className="min-h-[44px] px-5 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#E4E8EE] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-xs font-medium inline-flex items-center transition-colors"
            >
              تماس با پشتیبانی
            </a>
          </div>
        </div>
      </div>
    );
  }

  const isHealthy = Boolean(health?.ok && health?.storage?.ok);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12">
      <div className="max-w-3xl mx-auto bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E8EE] dark:border-[#242E3E] pb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center shrink-0">
              <Server className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                پایش وضعیت فنی سرویس‌ها (پنل مدیر)
              </h1>
              <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] mt-0.5 tabular-nums">
                آخرین بررسی زنده: {checkedAt ? formatDigits(checkedAt, numeralMode) : 'در حال بررسی...'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={runCheck}
            disabled={checking}
            className="min-h-[40px] px-4 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#E4E8EE] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            <span>تست مجدد اتصال</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] space-y-2">
            <div className="flex items-center justify-between">
              <Globe className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.5} />
              <CheckCircle2 className="w-4 h-4 text-[#067647] dark:text-[#6CE9A6]" strokeWidth={1.5} />
            </div>
            <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">مسیریابی اپلیکیشن</p>
            <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] leading-5">
              مسیریابی SPA فعال است و تمام ارتباطات داده از طریق سرور اختصاصی انجام می‌شود.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] space-y-2">
            <div className="flex items-center justify-between">
              <Cloud className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.5} />
              {checking ? (
                <RefreshCw className="w-4 h-4 text-[#1453D6] dark:text-[#93B4F5] animate-spin" strokeWidth={1.5} />
              ) : health ? (
                <CheckCircle2 className="w-4 h-4 text-[#067647] dark:text-[#6CE9A6]" strokeWidth={1.5} />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#A84500] dark:text-[#FBBF24]" strokeWidth={1.5} />
              )}
            </div>
            <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">سرویس API فروشگاه</p>
            <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] leading-5 tabular-nums">
              {checking
                ? 'در حال بررسی پاسخ سرویس...'
                : health
                ? `متصل و فعال (${formatDigits(latencyMs ?? 0, numeralMode)} میلی‌ثانیه)`
                : 'سرویس در دسترس نیست.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] space-y-2">
            <div className="flex items-center justify-between">
              <Database className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.5} />
              {checking ? (
                <RefreshCw className="w-4 h-4 text-[#1453D6] dark:text-[#93B4F5] animate-spin" strokeWidth={1.5} />
              ) : isHealthy ? (
                <CheckCircle2 className="w-4 h-4 text-[#067647] dark:text-[#6CE9A6]" strokeWidth={1.5} />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#A84500] dark:text-[#FBBF24]" strokeWidth={1.5} />
              )}
            </div>
            <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">وضعیت ذخیره‌سازی</p>
            <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] leading-5">
              {checking
                ? 'در حال استعلام وضعیت ذخیره‌سازی...'
                : isHealthy
                ? 'پایگاه‌داده متصل و آماده پاسخ‌گویی است.'
                : 'وضعیت ذخیره‌سازی در دسترس نیست.'}
            </p>
          </div>
        </div>

        {checking && !health ? (
          <StatusDiagSkeleton />
        ) : !health && errorMessage ? (
          <ErrorState
            title="عدم دسترسی به سرویس API"
            message={errorMessage}
            onRetry={runCheck}
          />
        ) : null}

        <div className="flex justify-end">
          <a
            href={buildHref('/')}
            onClick={(e) => handleLinkClick(e, '/')}
            className="min-h-[44px] px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <span>بازگشت به صفحه اصلی</span>
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </div>
      </div>
    </div>
  );
};
