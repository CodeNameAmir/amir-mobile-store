import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Headphones,
  Monitor,
  Moon,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Sun,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { storeApi } from '../lib/authApi';
import { formatDigits, toEnglishDigits } from '../utils/storeLogic';
import { TempBuildCommitSection } from './TempBuildCommitSection';

export const Footer: React.FC = () => {
  const {
    buildHref,
    handleLinkClick,
    showToast,
    storeSettings,
    themePreference,
    setThemePreference,
    numeralMode,
    setNumeralMode,
  } = useStore();
  const [newsletterInput, setNewsletterInput] = useState('');
  const [newsletterMode, setNewsletterMode] = useState<'subscribe' | 'unsubscribe'>('subscribe');
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [unsubscribedNotice, setUnsubscribedNotice] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterInput.trim();
    const normalizedPhone = toEnglishDigits(trimmed).replace(/[\s-]/g, '');
    const emailCandidate = trimmed.toLowerCase();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailCandidate);
    const isPhone = /^09\d{9}$/.test(normalizedPhone);

    if (!isEmail && !isPhone) {
      showToast('لطفاً یک ایمیل معتبر یا شماره موبایل ۱۱ رقمی با ۰۹ وارد کنید.', 'error');
      return;
    }

    const normalizedContact = isEmail ? emailCandidate : normalizedPhone;
    setNewsletterBusy(true);
    try {
      if (newsletterMode === 'unsubscribe') {
        const res = await storeApi.unsubscribeNewsletter(normalizedContact);
        setUnsubscribedNotice(true);
        setSubscribed(false);
        setNewsletterInput('');
        showToast(
          res.unsubscribed
            ? 'اشتراک شما در خبرنامه با موفقیت لغو شد.'
            : 'نشانی واردشده در فهرست خبرنامه فعال یافت نشد.',
          res.unsubscribed ? 'success' : 'info'
        );
      } else {
        await storeApi.subscribeNewsletter(normalizedContact);
        setSubscribed(true);
        setUnsubscribedNotice(false);
        setNewsletterInput('');
        showToast('عضویت شما در خبرنامه تخفیف‌های امیر با موفقیت ثبت شد.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ثبت درخواست خبرنامه.', 'error');
    } finally {
      setNewsletterBusy(false);
    }
  };

  return (
    <footer className="below-fold-auto mt-16 bg-white dark:bg-[#141A24] border-t border-[#E4E8EE] dark:border-[#242E3E] no-print transition-colors">
      {/* 4 Trust Pillars */}
      <div className="bg-[#F1F3F6] dark:bg-[#10151E] border-b border-[#E4E8EE] dark:border-[#242E3E]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">ضمانت اصالت ۱۰۰٪</p>
              <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] mt-0.5">کد رجیستری رسمی همتا و گارانتی معتبر</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">تحویل فوری و اکسپرس</p>
              <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] mt-0.5">ارسال ۳ ساعته در تهران و ۱ روزه سراسر کشور</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">۷ روز مهلت بازگشت</p>
              <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] mt-0.5">تضمین بازگشت وجه در صورت مغایرت فنی</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">پشتیبانی تخصصی</p>
              <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] mt-0.5">مشاوره پیش از خرید و رهگیری لحظه‌ای</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Brand Description */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/logo-nobg-96.webp"
              alt="لوگوی فروشگاه موبایل امیر"
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div>
              <h2 className="text-base font-semibold text-[#11161E] dark:text-[#F0F4F8]">فروشگاه موبایل امیر</h2>
              <p className="text-xs font-normal text-[#576071] dark:text-[#8E99AA]">فروشگاه تخصصی پرچمداران و تجهیزات شارژ</p>
            </div>
          </div>
          <p className="text-xs leading-6 text-[#4A5464] dark:text-[#B4BECC]">
            مرجع تخصصی فروش گوشی‌های هوشمند پرچمدار، تبلت‌ها، ساعت‌های هوشمند و لوازم جانبی اورجینال برندهای اپل، سامسونگ، شیائومی، هواوی و انکر با گارانتی معتبر ۱۸ ماهه شرکتی و شفافیت کامل رجیستری همتا.
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] tabular-nums-fa">
            <PhoneCall className="w-4 h-4 text-[#4A5464] dark:text-[#B4BECC]" strokeWidth={1.5} />
            شماره تماس: {formatDigits(storeSettings.supportPhone, numeralMode)} (شنبه تا پنجشنبه {formatDigits('۹ الی ۲۱', numeralMode)})
          </div>
        </div>

        {/* Quick Access */}
        <div className="lg:col-span-2 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">دسترسی سریع</h3>
          <ul className="space-y-0.5 text-xs text-[#4A5464] dark:text-[#B4BECC]">
            <li>
              <a
                href={buildHref('/category/phones')}
                onClick={(e) => handleLinkClick(e, '/category/phones')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                گوشی‌های پرچمدار
              </a>
            </li>
            <li>
              <a
                href={buildHref('/category/chargers')}
                onClick={(e) => handleLinkClick(e, '/category/chargers')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                شارژر و پاوربانک GaN
              </a>
            </li>
            <li>
              <a
                href={buildHref('/category/audio')}
                onClick={(e) => handleLinkClick(e, '/category/audio')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                هدفون و ایرپاد
              </a>
            </li>
            <li>
              <a
                href={buildHref('/brands')}
                onClick={(e) => handleLinkClick(e, '/brands')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                برندهای رسمی
              </a>
            </li>
            <li>
              <a
                href={buildHref('/catalog?cat=offers')}
                onClick={(e) => handleLinkClick(e, '/catalog?cat=offers')}
                className="hover:text-[#A84500] dark:hover:text-[#FBBF24] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                تخفیف‌های شگفت‌انگیز
              </a>
            </li>
            <li>
              <a
                href={buildHref('/compare')}
                onClick={(e) => handleLinkClick(e, '/compare')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                مقایسه تخصصی موبایل‌ها
              </a>
            </li>
            <li>
              <a
                href={buildHref('/installments')}
                onClick={(e) => handleLinkClick(e, '/installments')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                محاسبه‌گر خرید اقساطی و تعویض
              </a>
            </li>
            <li>
              <a
                href={buildHref('/tracking')}
                onClick={(e) => handleLinkClick(e, '/tracking')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                پیگیری سفارش‌ها
              </a>
            </li>
            <li>
              <a
                href={buildHref('/blog')}
                onClick={(e) => handleLinkClick(e, '/blog')}
                data-testid="footer-blog-link"
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                مجله تخصصی موبایل
              </a>
            </li>
          </ul>
        </div>

        {/* Customer Service */}
        <div className="lg:col-span-2 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">خدمات مشتریان</h3>
          <ul className="space-y-0.5 text-xs text-[#4A5464] dark:text-[#B4BECC]">
            <li>
              <a
                href={buildHref('/about')}
                onClick={(e) => handleLinkClick(e, '/about')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                درباره فروشگاه امیر
              </a>
            </li>
            <li>
              <a
                href={buildHref('/terms')}
                onClick={(e) => handleLinkClick(e, '/terms')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                شرایط گارانتی و قوانین خرید
              </a>
            </li>
            <li>
              <a
                href={buildHref('/privacy')}
                onClick={(e) => handleLinkClick(e, '/privacy')}
                data-testid="footer-privacy-link"
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                سیاست حفظ حریم خصوصی
              </a>
            </li>
            <li>
              <a
                href={buildHref('/faq')}
                onClick={(e) => handleLinkClick(e, '/faq')}
                data-testid="footer-faq-link"
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                پرسش‌های متداول (FAQ)
              </a>
            </li>
            <li>
              <a
                href={buildHref('/contact')}
                onClick={(e) => handleLinkClick(e, '/contact')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                تماس و ثبت تیکت پشتیبانی
              </a>
            </li>
            <li>
              <a
                href={buildHref('/account')}
                onClick={(e) => handleLinkClick(e, '/account')}
                className="hover:text-[#1453D6] dark:hover:text-[#93B4F5] transition-colors inline-flex items-center py-1.5 min-h-[36px]"
              >
                حساب کاربری و سفارش‌ها
              </a>
            </li>
          </ul>
        </div>

        {/* Newsletter + Guarantees */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              {newsletterMode === 'unsubscribe' ? 'لغو عضویت خبرنامه' : 'خبرنامه تخفیف‌ها'}
            </h3>
            <button
              type="button"
              data-testid="newsletter-mode-toggle"
              onClick={() => {
                setNewsletterMode((m) => (m === 'subscribe' ? 'unsubscribe' : 'subscribe'));
                setSubscribed(false);
                setUnsubscribedNotice(false);
              }}
              className="text-[11px] font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline py-1"
            >
              {newsletterMode === 'unsubscribe' ? 'بازگشت به عضویت' : 'لغو عضویت'}
            </button>
          </div>
          <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] leading-6">
            {newsletterMode === 'unsubscribe'
              ? 'ایمیل یا شماره موبایل ثبت‌شده را وارد کنید تا ارسال پیام‌های خبرنامه متوقف شود.'
              : 'از جدیدترین موجودی‌های پرچمداران، جشنواره‌های فصلی و اطلاع‌رسانی تخفیف‌ها مطلع شوید.'}
          </p>

          <form onSubmit={handleSubscribe} className="flex items-center gap-2">
            <label htmlFor="footer-newsletter-input" className="sr-only">
              ایمیل یا شماره موبایل برای خبرنامه
            </label>
            <input
              id="footer-newsletter-input"
              type="text"
              dir="ltr"
              value={newsletterInput}
              onChange={(e) => setNewsletterInput(e.target.value)}
              placeholder="name@example.com / 0912..."
              data-testid="newsletter-contact-input"
              className="flex-1 h-11 sm:h-10 px-3 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#10151E] focus:border-[#1453D6] dark:focus:border-[#60A5FA] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={newsletterBusy}
              data-testid="newsletter-submit-btn"
              className="h-11 sm:h-10 px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-60 text-white text-xs font-semibold transition-colors shrink-0"
            >
              {newsletterBusy
                ? 'ارسال...'
                : newsletterMode === 'unsubscribe'
                ? 'لغو عضویت'
                : 'عضویت'}
            </button>
          </form>

          {subscribed && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#067647] dark:text-[#6CE9A6]">
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              شما با موفقیت عضو خبرنامه شدید.
            </p>
          )}
          {unsubscribedNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5464] dark:text-[#B4BECC]">
              <CheckCircle2 className="w-4 h-4 text-[#067647] dark:text-[#6CE9A6]" strokeWidth={1.5} />
              درخواست لغو اشتراک خبرنامه ثبت شد.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <div className="px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-[11px] font-medium text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#4A5464] dark:text-[#B4BECC]" strokeWidth={1.5} />
              رجیستری قانونی همتا
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-[11px] font-medium text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#4A5464] dark:text-[#B4BECC]" strokeWidth={1.5} />
              ضمانت اصالت و پلمپ کالا
            </div>
          </div>
        </div>
      </div>

      {/* Temporary GitHub Commit Section (removable in the future) */}
      <TempBuildCommitSection />

      {/* Bottom Legal Bar + Theme / Numeral Quick Preferences */}
      <div className="border-t border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-3 text-[11px] text-[#576071] dark:text-[#8E99AA]">
          <p>
            © {formatDigits('۱۴۰۴', numeralMode)} فروشگاه موبایل امیر — تمامی حقوق مادی و معنوی محفوظ است.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              role="group"
              aria-label="تنظیم تم نمایشی"
              className="inline-flex items-center rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] p-0.5"
            >
              {(
                [
                  { id: 'light', label: 'روشن', icon: Sun },
                  { id: 'dark', label: 'تاریک', icon: Moon },
                  { id: 'system', label: 'سیستم', icon: Monitor },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = themePreference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`footer-theme-${id}`}
                    aria-pressed={active}
                    onClick={() => setThemePreference(id)}
                    className={`h-8 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                      active
                        ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5]'
                        : 'text-[#4A5464] dark:text-[#B4BECC] hover:text-[#11161E] dark:hover:text-[#F0F4F8]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="نوع نمایش اعداد"
              className="inline-flex items-center rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] p-0.5"
            >
              <button
                type="button"
                data-testid="footer-numeral-fa"
                aria-pressed={numeralMode === 'fa'}
                onClick={() => setNumeralMode('fa')}
                className={`h-8 px-2.5 rounded-md text-[11px] font-medium transition-colors ${
                  numeralMode === 'fa'
                    ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5]'
                    : 'text-[#4A5464] dark:text-[#B4BECC] hover:text-[#11161E] dark:hover:text-[#F0F4F8]'
                }`}
              >
                اعداد فارسی
              </button>
              <button
                type="button"
                data-testid="footer-numeral-en"
                aria-pressed={numeralMode === 'en'}
                onClick={() => setNumeralMode('en')}
                className={`h-8 px-2.5 rounded-md text-[11px] font-medium transition-colors ${
                  numeralMode === 'en'
                    ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5]'
                    : 'text-[#4A5464] dark:text-[#B4BECC] hover:text-[#11161E] dark:hover:text-[#F0F4F8]'
                }`}
              >
                English (123)
              </button>
            </div>
          </div>

          <p className="font-normal">
            تضمین اصالت کالا و شفافیت قیمت‌گذاری
          </p>
        </div>
      </div>
    </footer>
  );
};
