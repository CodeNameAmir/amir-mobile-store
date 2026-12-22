import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Headphones,
  Mail,
  MapPin,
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
import {
  formatDigits,
  isExternalHttpUrl,
  sanitizeAssetUrl,
  sanitizeLinkUrl,
  toEnglishDigits,
} from '../utils/storeLogic';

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

  const storeName = storeSettings.identity?.storeName || 'فروشگاه موبایل امیر';
  const storeTagline =
    storeSettings.identity?.tagline || 'فروشگاه تخصصی پرچمداران و تجهیزات شارژ';
  const storeLogoUrl = sanitizeAssetUrl(
    storeSettings.identity?.logoUrl,
    '/assets/logo-nobg-96.webp'
  );
  const supportPhone = storeSettings.contact?.phone || storeSettings.supportPhone;
  const contactEmail = storeSettings.contact?.supportEmail || storeSettings.contact?.email;
  const contactAddress = storeSettings.contact?.addressFa;
  const mapUrl = sanitizeLinkUrl(storeSettings.contact?.mapUrl);
  const workingHoursText =
    storeSettings.schedule?.workingHoursFa || 'شنبه تا پنجشنبه ۹ الی ۲۱';
  const showTrustPillars = storeSettings.footer?.showTrustPillars !== false;
  const showNewsletter = storeSettings.footer?.showNewsletter !== false;

  const activeSocialLinks = [
    { key: 'instagram', label: 'اینستاگرام', url: storeSettings.contact?.socialLinks?.instagram },
    { key: 'telegram', label: 'تلگرام', url: storeSettings.contact?.socialLinks?.telegram },
    { key: 'whatsapp', label: 'واتساپ', url: storeSettings.contact?.socialLinks?.whatsapp },
    { key: 'aparat', label: 'آپارات', url: storeSettings.contact?.socialLinks?.aparat },
    { key: 'youtube', label: 'یوتیوب', url: storeSettings.contact?.socialLinks?.youtube },
    { key: 'linkedin', label: 'لینکدین', url: storeSettings.contact?.socialLinks?.linkedin },
    { key: 'twitter', label: 'ایکس', url: storeSettings.contact?.socialLinks?.twitter },
    { key: 'website', label: 'وب‌سایت', url: storeSettings.contact?.socialLinks?.website },
  ].filter((item) => isExternalHttpUrl(item.url));

  const quickLinks = (
    storeSettings.footer?.quickLinks && storeSettings.footer.quickLinks.length > 0
      ? storeSettings.footer.quickLinks
      : [
          { id: 'fq-1', label: 'گوشی‌های پرچمدار', href: '/category/phones', isActive: true },
          { id: 'fq-2', label: 'شارژر و پاوربانک GaN', href: '/category/chargers', isActive: true },
          { id: 'fq-3', label: 'هدفون و ایرپاد', href: '/category/audio', isActive: true },
          { id: 'fq-4', label: 'برندهای رسمی', href: '/brands', isActive: true },
          { id: 'fq-5', label: 'تخفیف‌های شگفت‌انگیز', href: '/catalog?cat=offers', isActive: true },
          { id: 'fq-6', label: 'مقایسه تخصصی موبایل‌ها', href: '/compare', isActive: true },
          { id: 'fq-7', label: 'محاسبه‌گر خرید اقساطی و تعویض', href: '/installments', isActive: true },
          { id: 'fq-8', label: 'پیگیری سفارش‌ها', href: '/tracking', isActive: true },
          { id: 'fq-9', label: 'مجله تخصصی موبایل', href: '/blog', isActive: true },
        ]
  ).filter((item) => item.isActive !== false && sanitizeLinkUrl(item.href));

  const customerServiceLinks = (
    storeSettings.footer?.customerServiceLinks &&
    storeSettings.footer.customerServiceLinks.length > 0
      ? storeSettings.footer.customerServiceLinks
      : [
          { id: 'fc-1', label: `درباره ${storeName}`, href: '/about', isActive: true },
          { id: 'fc-2', label: 'شرایط گارانتی و قوانین خرید', href: '/terms', isActive: true },
          { id: 'fc-3', label: 'سیاست حفظ حریم خصوصی', href: '/privacy', isActive: true },
          { id: 'fc-4', label: 'پرسش‌های متداول (FAQ)', href: '/faq', isActive: true },
          { id: 'fc-5', label: 'تماس و ثبت تیکت پشتیبانی', href: '/contact', isActive: true },
          { id: 'fc-6', label: 'حساب کاربری و سفارش‌ها', href: '/account', isActive: true },
        ]
  ).filter((item) => item.isActive !== false && sanitizeLinkUrl(item.href));

  return (
    <footer className="below-fold-auto mt-20 bg-[#F4F5F7] dark:bg-[#07090E] no-print transition-colors">
      {/* 4 Trust Pillars Bento Row */}
      {showTrustPillars && (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 pb-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          <div className="bento-card p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">ضمانت اصالت ۱۰۰٪</p>
              <p className="text-[11px] sm:text-xs text-[#3E4756] dark:text-[#A8B2C5] mt-0.5">کد رجیستری رسمی همتا و گارانتی معتبر</p>
            </div>
          </div>

          <div className="bento-card p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#ECFDF3] dark:bg-[#092B1E] text-[#067647] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">تحویل فوری و اکسپرس</p>
              <p className="text-[11px] sm:text-xs text-[#3E4756] dark:text-[#A8B2C5] mt-0.5">ارسال ۳ ساعته در تهران و ۱ روزه سراسر کشور</p>
            </div>
          </div>

          <div className="bento-card p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF7ED] dark:bg-[#2C1810] text-[#EA580C] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">۷ روز مهلت بازگشت</p>
              <p className="text-[11px] sm:text-xs text-[#3E4756] dark:text-[#A8B2C5] mt-0.5">تضمین بازگشت وجه در صورت مغایرت فنی</p>
            </div>
          </div>

          <div className="bento-card p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EEF2FF] dark:bg-[#1E2242] text-[#4338CA] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">پشتیبانی تخصصی</p>
              <p className="text-[11px] sm:text-xs text-[#3E4756] dark:text-[#A8B2C5] mt-0.5">مشاوره پیش از خرید و رهگیری لحظه‌ای</p>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Main Architectural Footer */}
      <div className="bg-white dark:bg-[#0C1018] border-t border-[#0A0D14]/[0.08] dark:border-white/[0.08]">

      {/* Main Footer Columns */}
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Brand Description */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src={storeLogoUrl}
              alt={`لوگوی ${storeName}`}
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div>
              <h2 className="text-base font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                {storeSettings.footer?.aboutTitle || storeName}
              </h2>
              <p className="text-xs font-normal text-[#5C6678] dark:text-[#828FA6]">
                {storeTagline}
              </p>
            </div>
          </div>
          <p className="text-xs leading-6 text-[#3E4756] dark:text-[#A8B2C5]">
            {storeSettings.footer?.aboutText ||
              'مرجع تخصصی فروش گوشی‌های هوشمند پرچمدار، تبلت‌ها، ساعت‌های هوشمند و لوازم جانبی اورجینال برندهای اپل، سامسونگ، شیائومی، هواوی و انکر با گارانتی معتبر ۱۸ ماهه شرکتی و شفافیت کامل رجیستری همتا.'}
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-[#EBEDF1] dark:bg-[#151B28] text-xs font-medium text-[#0A0D14] dark:text-[#F4F6FB] tabular-nums-fa">
            <PhoneCall className="w-4 h-4 text-[#3E4756] dark:text-[#A8B2C5] shrink-0" strokeWidth={1.5} />
            <span>
              شماره تماس:{' '}
              <span dir="ltr" className="inline-block tabular-nums-fa">
                {formatDigits(supportPhone, numeralMode)}
              </span>{' '}
              ({formatDigits(workingHoursText, numeralMode)})
            </span>
          </div>

          {(contactEmail || contactAddress) && (
            <div className="space-y-1.5 text-[11px] text-[#3E4756] dark:text-[#A8B2C5]">
              {contactEmail && (
                <p className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#5C6678] dark:text-[#828FA6] shrink-0" strokeWidth={1.5} />
                  <a
                    href={`mailto:${contactEmail}`}
                    dir="ltr"
                    className="font-mono hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
                  >
                    {contactEmail}
                  </a>
                </p>
              )}
              {contactAddress && (
                <p className="flex items-start gap-2 leading-5">
                  <MapPin className="w-3.5 h-3.5 text-[#5C6678] dark:text-[#828FA6] shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>
                    {formatDigits(contactAddress, numeralMode)}
                    {mapUrl && isExternalHttpUrl(mapUrl) && (
                      <>
                        {' '}
                        <a
                          href={mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#4F46E5] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-0.5 font-medium"
                        >
                          <span>(نقشه)</span>
                          <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                        </a>
                      </>
                    )}
                  </span>
                </p>
              )}
            </div>
          )}

          {activeSocialLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {activeSocialLinks.map((social) => {
                const safeHref = sanitizeLinkUrl(social.url);
                if (!safeHref) return null;
                return (
                  <a
                    key={social.key}
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-md bg-[#F4F5F7] dark:bg-[#0D111A] border border-[#E2E5EB] dark:border-[#1E2638] hover:border-[#4F46E5] dark:hover:border-[#818CF8] text-[11px] font-medium text-[#0A0D14] dark:text-[#F4F6FB] transition-colors"
                  >
                    {social.label}
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Access */}
        <div className="lg:col-span-2 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">دسترسی سریع</h3>
          <ul className="space-y-0.5 text-xs text-[#3E4756] dark:text-[#A8B2C5]">
            {quickLinks.map((link) => {
              const safeHref = sanitizeLinkUrl(link.href) || '/';
              const external = isExternalHttpUrl(safeHref);
              const isOffer = safeHref.includes('offers');
              return (
                <li key={link.id}>
                  <a
                    href={external ? safeHref : buildHref(safeHref)}
                    target={external ? '_blank' : undefined}
                    rel={external ? 'noopener noreferrer' : undefined}
                    onClick={external ? undefined : (e) => handleLinkClick(e, safeHref)}
                    className={`${
                      isOffer
                        ? 'hover:text-[#EA580C] dark:hover:text-[#FBBF24]'
                        : 'hover:text-[#4F46E5] dark:hover:text-[#A5B4FC]'
                    } transition-colors inline-flex items-center py-1.5 min-h-[44px] sm:min-h-[36px]`}
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Customer Service */}
        <div className="lg:col-span-2 space-y-2.5">
          <h3 className="text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">خدمات مشتریان</h3>
          <ul className="space-y-0.5 text-xs text-[#3E4756] dark:text-[#A8B2C5]">
            {customerServiceLinks.map((link) => {
              const safeHref = sanitizeLinkUrl(link.href) || '/';
              const external = isExternalHttpUrl(safeHref);
              return (
                <li key={link.id}>
                  <a
                    href={external ? safeHref : buildHref(safeHref)}
                    target={external ? '_blank' : undefined}
                    rel={external ? 'noopener noreferrer' : undefined}
                    onClick={external ? undefined : (e) => handleLinkClick(e, safeHref)}
                    data-testid={
                      safeHref === '/privacy'
                        ? 'footer-privacy-link'
                        : safeHref === '/faq'
                        ? 'footer-faq-link'
                        : undefined
                    }
                    className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors inline-flex items-center py-1.5 min-h-[44px] sm:min-h-[36px]"
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Newsletter + Guarantees */}
        <div className="lg:col-span-4 space-y-4">
          {showNewsletter && (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                  {newsletterMode === 'unsubscribe'
                    ? 'لغو عضویت خبرنامه'
                    : storeSettings.footer?.newsletterTitle || 'خبرنامه تخفیف‌ها'}
                </h3>
                <button
                  type="button"
                  data-testid="newsletter-mode-toggle"
                  onClick={() => {
                    setNewsletterMode((m) => (m === 'subscribe' ? 'unsubscribe' : 'subscribe'));
                    setSubscribed(false);
                    setUnsubscribedNotice(false);
                  }}
                  className="text-[11px] font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline py-1"
                >
                  {newsletterMode === 'unsubscribe' ? 'بازگشت به عضویت' : 'لغو عضویت'}
                </button>
              </div>
              <p className="text-xs text-[#3E4756] dark:text-[#A8B2C5] leading-6">
                {newsletterMode === 'unsubscribe'
                  ? 'ایمیل یا شماره موبایل ثبت‌شده را وارد کنید تا ارسال پیام‌های خبرنامه متوقف شود.'
                  : storeSettings.footer?.newsletterDescription ||
                    'از جدیدترین موجودی‌های پرچمداران، جشنواره‌های فصلی و اطلاع‌رسانی تخفیف‌ها مطلع شوید.'}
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
                  className="flex-1 h-11 px-4 rounded-full bg-[#EBEDF1] dark:bg-[#151B28] border border-[#E2E5EB] dark:border-[#1E2638] text-xs text-left text-[#0A0D14] dark:text-[#F4F6FB] placeholder:text-[#5C6678] dark:placeholder:text-[#828FA6] focus:bg-white dark:focus:bg-[#0D111A] focus:border-[#4F46E5] dark:focus:border-[#818CF8] focus:ring-4 focus:ring-[#4F46E5]/10 focus:outline-none transition-all"
                />
                <button
                  type="submit"
                  disabled={newsletterBusy}
                  data-testid="newsletter-submit-btn"
                  className="btn-primary h-11 px-5 rounded-full disabled:opacity-60 text-white text-xs font-bold shrink-0"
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
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3E4756] dark:text-[#A8B2C5]">
                  <CheckCircle2 className="w-4 h-4 text-[#067647] dark:text-[#6CE9A6]" strokeWidth={1.5} />
                  درخواست لغو اشتراک خبرنامه ثبت شد.
                </p>
              )}
            </>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <div className="px-3 py-2 rounded-lg bg-[#F4F5F7] dark:bg-[#0D111A] border border-[#E2E5EB] dark:border-[#1E2638] text-[11px] font-medium text-[#0A0D14] dark:text-[#F4F6FB] inline-flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#3E4756] dark:text-[#A8B2C5]" strokeWidth={1.5} />
              رجیستری قانونی همتا
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F4F5F7] dark:bg-[#0D111A] border border-[#E2E5EB] dark:border-[#1E2638] text-[11px] font-medium text-[#0A0D14] dark:text-[#F4F6FB] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#3E4756] dark:text-[#A8B2C5]" strokeWidth={1.5} />
              ضمانت اصالت و پلمپ کالا
            </div>
          </div>
        </div>
      </div>

      </div>
      {/* Bottom Legal Bar + Theme / Numeral Quick Preferences */}
      <div className="border-t border-[#E2E5EB] dark:border-[#1E2638] bg-[#F4F5F7] dark:bg-[#07090E]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-3 text-[11px] text-[#5C6678] dark:text-[#828FA6]">
          <p>
            {formatDigits(
              storeSettings.footer?.copyrightText ||
                `© ۱۴۰۵ ${storeName} — تمامی حقوق مادی و معنوی محفوظ است.`,
              numeralMode
            )}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              role="group"
              aria-label="تنظیم تم نمایشی"
              className="inline-flex items-center rounded-lg bg-white dark:bg-[#0F131C] border border-[#E2E5EB] dark:border-[#1E2638] p-0.5"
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
                        ? 'bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC]'
                        : 'text-[#3E4756] dark:text-[#A8B2C5] hover:text-[#0A0D14] dark:hover:text-[#F4F6FB]'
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
              className="inline-flex items-center rounded-lg bg-white dark:bg-[#0F131C] border border-[#E2E5EB] dark:border-[#1E2638] p-0.5"
            >
              <button
                type="button"
                data-testid="footer-numeral-fa"
                aria-pressed={numeralMode === 'fa'}
                onClick={() => setNumeralMode('fa')}
                className={`h-8 px-2.5 rounded-md text-[11px] font-medium transition-colors ${
                  numeralMode === 'fa'
                    ? 'bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC]'
                    : 'text-[#3E4756] dark:text-[#A8B2C5] hover:text-[#0A0D14] dark:hover:text-[#F4F6FB]'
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
                    ? 'bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC]'
                    : 'text-[#3E4756] dark:text-[#A8B2C5] hover:text-[#0A0D14] dark:hover:text-[#F4F6FB]'
                }`}
              >
                English (123)
              </button>
            </div>
          </div>

          <p className="font-normal">
            {storeSettings.footer?.rightTagline || 'تضمین اصالت کالا و شفافیت قیمت‌گذاری'}
          </p>
        </div>
      </div>
    </footer>
  );
};
