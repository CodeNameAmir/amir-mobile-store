import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Headphones,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { storeApi } from '../lib/authApi';
import { toEnglishDigits } from '../utils/storeLogic';
import { TempBuildCommitSection } from './TempBuildCommitSection';

export const Footer: React.FC = () => {
  const { buildHref, handleLinkClick, showToast, storeSettings } = useStore();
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
    <footer className="below-fold-auto mt-16 bg-white border-t border-[#E4E8EE] no-print">
      {/* 4 Trust Pillars */}
      <div className="bg-[#F1F3F6] border-b border-[#E4E8EE]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#E4E8EE] text-[#4A5464] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E]">ضمانت اصالت ۱۰۰٪</p>
              <p className="text-xs text-[#4A5464] mt-0.5">کد رجیستری رسمی همتا و گارانتی معتبر</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#E4E8EE] text-[#4A5464] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E]">تحویل فوری و اکسپرس</p>
              <p className="text-xs text-[#4A5464] mt-0.5">ارسال ۳ ساعته در تهران و ۱ روزه سراسر کشور</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#E4E8EE] text-[#4A5464] flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E]">۷ روز مهلت بازگشت</p>
              <p className="text-xs text-[#4A5464] mt-0.5">تضمین بازگشت وجه در صورت مغایرت فنی</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#E4E8EE] text-[#4A5464] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#11161E]">پشتیبانی تخصصی</p>
              <p className="text-xs text-[#4A5464] mt-0.5">مشاوره پیش از خرید و رهگیری لحظه‌ای</p>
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
              <h2 className="text-base font-semibold text-[#11161E]">فروشگاه موبایل امیر</h2>
              <p className="text-xs font-normal text-[#576071]">فروشگاه تخصصی پرچمداران و تجهیزات شارژ</p>
            </div>
          </div>
          <p className="text-xs leading-6 text-[#4A5464]">
            مرجع تخصصی فروش گوشی‌های هوشمند پرچمدار، تبلت‌ها، ساعت‌های هوشمند و لوازم جانبی اورجینال برندهای اپل، سامسونگ، شیائومی، هواوی و انکر با گارانتی معتبر ۱۸ ماهه شرکتی و شفافیت کامل رجیستری همتا.
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F1F3F6] text-xs font-medium text-[#11161E] tabular-nums-fa">
            <PhoneCall className="w-4 h-4 text-[#4A5464]" strokeWidth={1.5} />
            شماره تماس: {storeSettings.supportPhone} (شنبه تا پنجشنبه ۹ الی ۲۱)
          </div>
        </div>

        {/* Quick Access */}
        <div className="lg:col-span-2 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#11161E]">دسترسی سریع</h3>
          <ul className="space-y-0.5 text-xs text-[#4A5464]">
            <li>
              <a
                href={buildHref('/category/phones')}
                onClick={(e) => handleLinkClick(e, '/category/phones')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                گوشی‌های پرچمدار
              </a>
            </li>
            <li>
              <a
                href={buildHref('/category/chargers')}
                onClick={(e) => handleLinkClick(e, '/category/chargers')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                شارژر و پاوربانک GaN
              </a>
            </li>
            <li>
              <a
                href={buildHref('/category/audio')}
                onClick={(e) => handleLinkClick(e, '/category/audio')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                هدفون و ایرپاد
              </a>
            </li>
            <li>
              <a
                href={buildHref('/brands')}
                onClick={(e) => handleLinkClick(e, '/brands')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                برندهای رسمی
              </a>
            </li>
            <li>
              <a
                href={buildHref('/catalog?cat=offers')}
                onClick={(e) => handleLinkClick(e, '/catalog?cat=offers')}
                className="hover:text-[#A84500] transition-colors inline-flex items-center py-1"
              >
                تخفیف‌های شگفت‌انگیز
              </a>
            </li>
            <li>
              <a
                href={buildHref('/compare')}
                onClick={(e) => handleLinkClick(e, '/compare')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                مقایسه تخصصی موبایل‌ها
              </a>
            </li>
            <li>
              <a
                href={buildHref('/installments')}
                onClick={(e) => handleLinkClick(e, '/installments')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                محاسبه‌گر خرید اقساطی و تعویض
              </a>
            </li>
            <li>
              <a
                href={buildHref('/tracking')}
                onClick={(e) => handleLinkClick(e, '/tracking')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                پیگیری سفارش‌ها
              </a>
            </li>
            <li>
              <a
                href={buildHref('/blog')}
                onClick={(e) => handleLinkClick(e, '/blog')}
                data-testid="footer-blog-link"
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                مجله تخصصی موبایل
              </a>
            </li>
          </ul>
        </div>

        {/* Customer Service */}
        <div className="lg:col-span-2 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#11161E]">خدمات مشتریان</h3>
          <ul className="space-y-0.5 text-xs text-[#4A5464]">
            <li>
              <a
                href={buildHref('/about')}
                onClick={(e) => handleLinkClick(e, '/about')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                درباره فروشگاه امیر
              </a>
            </li>
            <li>
              <a
                href={buildHref('/terms')}
                onClick={(e) => handleLinkClick(e, '/terms')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                شرایط گارانتی و قوانین خرید
              </a>
            </li>
            <li>
              <a
                href={buildHref('/privacy')}
                onClick={(e) => handleLinkClick(e, '/privacy')}
                data-testid="footer-privacy-link"
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                سیاست حفظ حریم خصوصی
              </a>
            </li>
            <li>
              <a
                href={buildHref('/faq')}
                onClick={(e) => handleLinkClick(e, '/faq')}
                data-testid="footer-faq-link"
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                پرسش‌های متداول (FAQ)
              </a>
            </li>
            <li>
              <a
                href={buildHref('/contact')}
                onClick={(e) => handleLinkClick(e, '/contact')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                تماس و ثبت تیکت پشتیبانی
              </a>
            </li>
            <li>
              <a
                href={buildHref('/account')}
                onClick={(e) => handleLinkClick(e, '/account')}
                className="hover:text-[#1453D6] transition-colors inline-flex items-center py-1"
              >
                حساب کاربری و سفارش‌ها
              </a>
            </li>
          </ul>
        </div>

        {/* Newsletter + Guarantees */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#11161E]">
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
              className="text-[11px] font-medium text-[#1453D6] hover:underline"
            >
              {newsletterMode === 'unsubscribe' ? 'بازگشت به عضویت' : 'لغو عضویت'}
            </button>
          </div>
          <p className="text-xs text-[#4A5464] leading-6">
            {newsletterMode === 'unsubscribe'
              ? 'ایمیل یا شماره موبایل ثبت‌شده را وارد کنید تا ارسال پیام‌های خبرنامه متوقف شود.'
              : 'از جدیدترین موجودی‌های پرچمداران، جشنواره‌های فصلی و اطلاع‌رسانی تخفیف‌ها مطلع شوید.'}
          </p>

          <form onSubmit={handleSubscribe} className="flex items-center gap-2">
            <input
              type="text"
              dir="ltr"
              value={newsletterInput}
              onChange={(e) => setNewsletterInput(e.target.value)}
              placeholder="name@example.com / 0912..."
              data-testid="newsletter-contact-input"
              className="flex-1 h-10 px-3 rounded-lg bg-[#F1F3F6] border border-[#E4E8EE] text-xs text-left text-[#11161E] placeholder:text-[#576071] focus:bg-white focus:border-[#1453D6] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={newsletterBusy}
              data-testid="newsletter-submit-btn"
              className="h-10 px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-60 text-white text-xs font-semibold transition-colors shrink-0"
            >
              {newsletterBusy
                ? 'ارسال...'
                : newsletterMode === 'unsubscribe'
                ? 'لغو عضویت'
                : 'عضویت'}
            </button>
          </form>

          {subscribed && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#067647]">
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              شما با موفقیت عضو خبرنامه شدید.
            </p>
          )}
          {unsubscribedNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5464]">
              <CheckCircle2 className="w-4 h-4 text-[#067647]" strokeWidth={1.5} />
              درخواست لغو اشتراک خبرنامه ثبت شد.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <div className="px-3 py-2 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-[11px] font-medium text-[#11161E] inline-flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#4A5464]" strokeWidth={1.5} />
              رجیستری قانونی همتا
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-[11px] font-medium text-[#11161E] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#4A5464]" strokeWidth={1.5} />
              ضمانت اصالت و پلمپ کالا
            </div>
          </div>
        </div>
      </div>

      {/* Temporary GitHub Commit Section (removable in the future) */}
      <TempBuildCommitSection />

      {/* Bottom Legal Bar */}
      <div className="border-t border-[#E4E8EE] bg-[#F7F8FA]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#576071]">
          <p>
            © ۱۴۰۴ فروشگاه موبایل امیر — تمامی حقوق مادی و معنوی محفوظ است.
          </p>
          <p className="font-normal">
            تضمین اصالت کالا و شفافیت قیمت‌گذاری
          </p>
        </div>
      </div>
    </footer>
  );
};
