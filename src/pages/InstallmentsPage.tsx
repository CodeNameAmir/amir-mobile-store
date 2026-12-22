import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { InstallmentsPageSkeleton } from '../components/Skeleton';
import { useStore } from '../context/StoreContext';
import {
  buildBreadcrumbJsonLd,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import {
  calculateInstallmentPlan,
  formatDigits,
  formatToman,
} from '../utils/storeLogic';

const TRADE_IN_BASE_VALUES: Record<string, number> = {
  'iphone-14-pro': 54_000_000,
  'iphone-13': 34_000_000,
  's23-ultra': 41_000_000,
  'a54-5g': 13_500_000,
  'xiaomi-13t': 19_000_000,
};

export const InstallmentsPage: React.FC = () => {
  const { products, productsLoading, numeralMode, buildHref, handleLinkClick } = useStore();
  const eligibleProducts = useMemo(
    () => products.filter((p) => p.inStock && p.price >= 10_000_000),
    [products]
  );

  const [selectedProductId, setSelectedProductId] = useState(
    eligibleProducts[0]?.id || 'iphone-16-pro-max'
  );
  const [downPercent, setDownPercent] = useState(30);
  const [months, setMonths] = useState(12);

  // Trade-in estimator state
  const [oldModel, setOldModel] = useState('iphone-14-pro');
  const [conditionMultiplier, setConditionMultiplier] = useState(1);

  const selectedProduct =
    eligibleProducts.find((p) => p.id === selectedProductId) || eligibleProducts[0];
  const basePrice = selectedProduct?.price || 60_000_000;
  const tradeInValue = Math.round((TRADE_IN_BASE_VALUES[oldModel] || 20_000_000) * conditionMultiplier);
  const [applyTradeIn, setApplyTradeIn] = useState(false);

  const effectivePrice = Math.max(5_000_000, basePrice - (applyTradeIn ? tradeInValue : 0));
  const plan = useMemo(
    () => calculateInstallmentPlan(effectivePrice, downPercent, months),
    [effectivePrice, downPercent, months]
  );

  useEffect(() => {
    upsertJsonLdScript(
      'installments-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          { name: 'محاسبه‌گر خرید اقساطی', url: '/installments' },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('installments-breadcrumb-jsonld');
    };
  }, []);

  if (productsLoading) {
    return <InstallmentsPageSkeleton />;
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 md:py-8 space-y-6 sm:space-y-8">
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: 'محاسبه‌گر خرید اقساطی و تعویض' },
        ]}
      />
      {/* Bento Indigo Hero Header */}
      <section className="bento-indigo relative overflow-hidden rounded-[28px] border border-white/15 p-6 sm:p-10 space-y-3 text-white shadow-[0_24px_56px_-20px_rgba(79,70,229,0.5)]">
        <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
        <div className="relative z-10 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-emerald-100 text-xs font-bold">
          <Calculator className="w-4 h-4" strokeWidth={1.75} />
          <span>طرح خرید اقساطی و تعویض گوشی کارکرده امیر</span>
        </div>
        <h1 className="relative z-10 text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
          محاسبه‌گر هوشمند خرید اقساطی و طرح تعویض
        </h1>
        <p className="relative z-10 text-xs sm:text-sm text-zinc-200 max-w-2xl leading-7">
          گوشی پرچمدار دلخواه خود را با پیش‌پرداخت ۲۰ تا ۵۰ درصد و اقساط ۶ تا ۱۸ ماهه انتخاب کنید یا گوشی فعلی خود را به‌عنوان پیش‌پرداخت تحویل دهید.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Calculator Controls */}
        <div className="lg:col-span-7 surface-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <label htmlFor="inst-product" className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] block">
              {formatDigits(1, numeralMode)}. انتخاب محصول مورد نظر برای خرید اقساطی
            </label>
            <select
              id="inst-product"
              value={selectedProduct?.id || ''}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm font-medium text-[#111114] dark:text-[#F8F9FA] focus:bg-white dark:focus:bg-[#0F131C] focus:outline-none focus:border-[var(--accent)]"
            >
              {eligibleProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameFa} — {formatToman(p.price, numeralMode)} تومان
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
              {formatDigits(2, numeralMode)}. درصد پیش‌پرداخت اولیه
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[20, 30, 40, 50].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  aria-pressed={downPercent === pct}
                  onClick={() => setDownPercent(pct)}
                  className={`h-11 rounded-xl text-xs font-semibold transition-all tabular-nums ${
                    downPercent === pct
                      ? 'btn-primary text-white border border-transparent'
                      : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#111114] dark:text-[#F8F9FA] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)]/40 dark:hover:border-[var(--accent)]/40'
                  }`}
                >
                  {formatDigits(pct, numeralMode)}٪ پیش‌پرداخت
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
              {formatDigits(3, numeralMode)}. مدت زمان بازپرداخت اقساط
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[6, 9, 12, 18].map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={months === m}
                  onClick={() => setMonths(m)}
                  className={`h-11 rounded-lg text-xs font-medium transition-colors tabular-nums ${
                    months === m
                      ? 'bg-[#111114] text-white'
                      : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#111114] dark:text-[#F8F9FA] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[#D1D5DB] dark:hover:border-[#3A4A64]'
                  }`}
                >
                  {formatDigits(m, numeralMode)} ماهه
                </button>
              ))}
            </div>
          </div>

          {/* Trade-In Estimator Box */}
          <div className="p-5 rounded-xl bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-[#3F3F46] dark:text-[#B4B8C2]" strokeWidth={1.5} />
                طرح تعویض گوشی کارکرده (اختیاری)
              </p>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyTradeIn}
                  onChange={(e) => setApplyTradeIn(e.target.checked)}
                  className="w-4 h-4 accent-[#111114]"
                />
                <span>اعمال مبلغ تعویض در محاسبه</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="tradein-old-model" className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2] block">
                  مدل گوشی فعلی شما
                </label>
                <select
                  id="tradein-old-model"
                  value={oldModel}
                  onChange={(e) => setOldModel(e.target.value)}
                  className="w-full h-11 sm:h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#111114] dark:text-[#F8F9FA]"
                >
                  <option value="iphone-14-pro">iPhone 14 Pro (۲۵۶ گیگ)</option>
                  <option value="iphone-13">iPhone 13 (۱۲۸ گیگ)</option>
                  <option value="s23-ultra">Galaxy S23 Ultra</option>
                  <option value="a54-5g">Galaxy A54 5G</option>
                  <option value="xiaomi-13t">Xiaomi 13T Pro</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="tradein-condition" className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2] block">
                  سلامت ظاهری و باتری
                </label>
                <select
                  id="tradein-condition"
                  value={conditionMultiplier}
                  onChange={(e) => setConditionMultiplier(Number(e.target.value))}
                  className="w-full h-11 sm:h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#111114] dark:text-[#F8F9FA]"
                >
                  <option value={1}>در حد نو بدون خط‌وخش (باتری بالای ۹۰٪)</option>
                  <option value={0.88}>تمیز و سالم با کارکرد عادی</option>
                  <option value={0.74}>دارای خط‌وخش جزئی یا باتری تعویض</option>
                </select>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between text-xs">
              <span className="font-medium text-[#3F3F46] dark:text-[#B4B8C2]">ارزش برآوردی تعویض</span>
              <span className="font-semibold text-[#067647] dark:text-[#6CE9A6] tabular-nums">
                {formatToman(tradeInValue, numeralMode)} تومان
              </span>
            </div>
          </div>
        </div>

        {/* Results Summary Card */}
        <aside className="lg:col-span-5 bento-card p-6 sm:p-8 space-y-5 sticky top-28">
          <div className="flex items-center justify-between border-b border-[#E4E6EB] dark:border-[#27272A] pb-4">
            <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">خلاصه اقساط ماهانه شما</h2>
            <span className="px-2.5 py-1 rounded-md bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] text-[11px] font-medium tabular-nums">
              کارمزد ماهانه {formatDigits(plan.monthlyRatePercent, numeralMode)}٪
            </span>
          </div>

          <div className="p-5 rounded-xl bg-[#13171F] dark:bg-[#0B0F15] border border-[#232936] dark:border-[#27272A] text-white space-y-1">
            <p className="text-xs text-[#94A3B8]">
              مبلغ هر قسط ({formatDigits(plan.months, numeralMode)} قسط)
            </p>
            <p
              data-testid="installment-monthly-payment"
              className="text-2xl sm:text-3xl font-semibold tabular-nums"
            >
              {formatToman(plan.monthlyPayment, numeralMode)}{' '}
              <span className="text-xs font-normal text-[#A3B0C2]">تومان / ماه</span>
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between text-[#3F3F46] dark:text-[#B4B8C2]">
              <span>قیمت نقدی کالا</span>
              <span className="font-medium text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                {formatToman(basePrice, numeralMode)} تومان
              </span>
            </div>
            {applyTradeIn && (
              <div className="flex justify-between text-[#067647] dark:text-[#6CE9A6] font-medium">
                <span>کسر بابت گوشی کارکرده</span>
                <span className="tabular-nums">{formatToman(tradeInValue, numeralMode)}- تومان</span>
              </div>
            )}
            <div className="flex justify-between text-[#3F3F46] dark:text-[#B4B8C2]">
              <span>پیش‌پرداخت نقدی ({formatDigits(plan.downPaymentPercent, numeralMode)}٪)</span>
              <span className="font-semibold text-[var(--accent)] dark:text-[var(--accent)] tabular-nums">
                {formatToman(plan.downPaymentAmount, numeralMode)} تومان
              </span>
            </div>
            <div className="flex justify-between text-[#3F3F46] dark:text-[#B4B8C2]">
              <span>مبلغ تسهیلات باقی‌مانده</span>
              <span className="font-medium text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                {formatToman(plan.financedAmount, numeralMode)} تومان
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#E4E6EB] dark:border-[#27272A] text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
              <span>جمع کل پرداختی با اقساط</span>
              <span className="tabular-nums">{formatToman(plan.totalPayableWithPlan, numeralMode)} تومان</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-[#3F3F46] dark:text-[#B4B8C2] space-y-1.5 leading-6">
            <p className="font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#3F3F46] dark:text-[#B4B8C2]" strokeWidth={1.5} />
              مدارک مورد نیاز خرید اقساطی
            </p>
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#067647] dark:text-[#6CE9A6] shrink-0" strokeWidth={1.5} />
              چک صیادی بنفش یا اعتبارسنجی بانکی آنلاین
            </p>
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#067647] dark:text-[#6CE9A6] shrink-0" strokeWidth={1.5} />
              تحویل فوری دستگاه هم‌زمان با تایید اعتبار
            </p>
          </div>

          <p
            data-testid="installments-estimate-disclaimer"
            className="p-3 rounded-lg bg-[#FFF7ED] dark:bg-[#2C1810] border border-[#F5D6BE] dark:border-[#6B3A14] text-[#EA580C] dark:text-[#FBBF24] text-[11px] leading-5"
          >
            توجه: محاسبات این بخش برآورد تقریبی بوده و ثبت نهایی خرید اقساطی یا معاوضه منوط به اعتبارسنجی، کارشناسی حضوری دستگاه و تایید تیم فروش است.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            {selectedProduct && (
              <a
                href={buildHref(`/product/${selectedProduct.slug}`)}
                onClick={(e) => handleLinkClick(e, `/product/${selectedProduct.slug}`)}
                className="h-11 sm:h-10 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Smartphone className="w-4 h-4" strokeWidth={1.5} />
                <span>مشاهده محصول</span>
              </a>
            )}
            <a
              href={buildHref('/contact')}
              onClick={(e) => handleLinkClick(e, '/contact')}
              className="h-11 sm:h-10 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>درخواست مشاوره</span>
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
};
