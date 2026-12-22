import React, { useEffect, useState } from 'react';
import {
  CalendarX2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Headphones,
  Mail,
  MapPin,
  PhoneCall,
  Send,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useStore } from '../context/StoreContext';
import { storeApi } from '../lib/authApi';
import type { ContactFormData, SupportTicket } from '../types/store';
import {
  buildBreadcrumbJsonLd,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { formatDigits, sanitizeLinkUrl, validateContactForm } from '../utils/storeLogic';

const SOCIAL_LABELS: Record<string, string> = {
  instagram: 'اینستاگرام',
  telegram: 'تلگرام',
  whatsapp: 'واتساپ',
  aparat: 'آپارات',
  youtube: 'یوتیوب',
  linkedin: 'لینکدین',
  twitter: 'ایکس / توییتر',
  website: 'وب‌سایت',
};

export const ContactPage: React.FC = () => {
  const { buildHref, handleLinkClick, showToast, numeralMode, storeSettings, user } = useStore();
  const storeName = storeSettings.identity?.storeName || 'فروشگاه موبایل امیر';
  const contactPhone = storeSettings.contact?.phone || storeSettings.supportPhone || '۰۲۱-۸۸۸۸۹۹۹۹';
  const secondaryPhone = storeSettings.contact?.secondaryPhone || '';
  const contactEmail =
    storeSettings.contact?.supportEmail || storeSettings.contact?.email || 'support@codenameamir.ir';
  const addressFa =
    storeSettings.contact?.addressFa ||
    'تهران، خیابان ولیعصر، تقاطع طالقانی، مجتمع تجاری نور، طبقه همکف، پلاک ۱۲';
  const postalCode = storeSettings.contact?.postalCode || '';
  const safeMapUrl = sanitizeLinkUrl(storeSettings.contact?.mapUrl);
  const activeSocials = Object.entries(storeSettings.contact?.socialLinks || {})
    .map(([key, val]) => ({ key, label: SOCIAL_LABELS[key] || key, href: sanitizeLinkUrl(val) }))
    .filter((entry): entry is { key: string; label: string; href: string } => Boolean(entry.href));

  const workingDaysFa = storeSettings.schedule?.workingDaysFa || 'شنبه تا پنج‌شنبه (به‌جز تعطیلات رسمی)';
  const workingHoursFa = storeSettings.schedule?.workingHoursFa || '۹:۳۰ تا ۲۰:۳۰';
  const supportHoursFa = storeSettings.schedule?.supportHoursFa || 'شنبه تا پنج‌شنبه ۹ تا ۲۱';
  const holidayNotice = storeSettings.schedule?.holidayNotice || '';
  const activeHolidays = (storeSettings.schedule?.holidays || []).filter((h) => h.isActive !== false);

  useEffect(() => {
    upsertJsonLdScript(
      'contact-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: storeName, url: '/' },
          { name: 'تماس با ما', url: '/contact' },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('contact-breadcrumb-jsonld');
    };
  }, [storeName]);
  const [form, setForm] = useState<ContactFormData>({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    email: user?.email || '',
    department: 'فروش و مشاوره تخصصی',
    orderCode: '',
    message: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicket | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || user.fullName || '',
      phone: prev.phone || user.phone || '',
      email: prev.email || user.email || '',
    }));
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateContactForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSending(true);
    try {
      const cleanEmail = (form.email || '').trim();
      const res = await storeApi.submitSupportTicket({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: cleanEmail || undefined,
        department: form.department,
        orderCode: form.orderCode.trim(),
        message: form.message.trim(),
      });
      setSubmittedTicket(res.ticket);
      setForm({
        fullName: user?.fullName || '',
        phone: user?.phone || '',
        email: user?.email || '',
        department: 'فروش و مشاوره تخصصی',
        orderCode: '',
        message: '',
      });
      showToast(`تیکت پشتیبانی ${res.ticket.ticketCode} با موفقیت ثبت شد.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ثبت پیام پشتیبانی.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-8">
      <Breadcrumb
        items={[
          { label: storeName, href: '/' },
          { label: 'تماس و پشتیبانی' },
        ]}
      />
      <section className="bento-card p-6 sm:p-10 space-y-3">
        <span className="inline-block px-3 py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium">
          مرکز ارتباط و پشتیبانی مشتریان
        </span>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#111114] dark:text-[#F8F9FA]">
          همیشه در دسترس برای مشاوره خرید و پیگیری سفارش شما
        </h1>
        <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] max-w-2xl leading-7">
          اگر پیش از خرید نیاز به راهنمایی درباره پارت‌نامبر، کد رجیستری همتا یا شرایط گارانتی ۱۸ ماهه شرکتی (مدیا پردازش، داریا همراه، هماهنگ و آواژنگ) دارید، از طریق فرم زیر یا تماس تلفنی با ما در ارتباط باشید.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Support Ticket Form */}
        <div className="lg:col-span-7 bento-card p-6 sm:p-8 space-y-6">
          <h2 className="text-lg font-semibold text-[#111114] dark:text-[#F8F9FA]">
            ارسال پیام و ثبت تیکت پشتیبانی
          </h2>

          {submittedTicket && (
            <div
              role="status"
              className="p-4 rounded-xl bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6] space-y-1"
            >
              <p className="text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={1.5} />
                <span>
                  پیام شما با کد رهگیری <span dir="ltr" className="font-mono">{submittedTicket.ticketCode}</span> ثبت شد.
                </span>
              </p>
              <p className="text-xs leading-6 text-[#111114] dark:text-[#E2E8F0]">
                کارشناسان دپارتمان {submittedTicket.department} در کوتاه‌ترین زمان با شماره{' '}
                <span dir="ltr" className="font-mono">{formatDigits(submittedTicket.phone, numeralMode)}</span> تماس می‌گیرند
                {submittedTicket.email ? (
                  <>
                    {' '}و تاییدیه ثبت، تغییر وضعیت و پاسخ کارشناس به نشانی{' '}
                    <span dir="ltr" className="font-mono">{submittedTicket.email}</span> ایمیل خواهد شد.
                  </>
                ) : (
                  '.'
                )}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="cnt-name" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  نام و نام خانوادگی
                </label>
                <input
                  id="cnt-name"
                  type="text"
                  value={form.fullName}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? 'cnt-name-err' : undefined}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="نام خود را بنویسید"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                />
                {errors.fullName && (
                  <p id="cnt-name-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cnt-phone" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  شماره موبایل تماس
                </label>
                <input
                  id="cnt-phone"
                  type="tel"
                  dir="ltr"
                  value={form.phone}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'cnt-phone-err' : undefined}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="09123456789"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                />
                {errors.phone && (
                  <p id="cnt-phone-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cnt-email" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                ایمیل جهت اطلاع‌رسانی و دریافت پاسخ (اختیاری)
              </label>
              <input
                id="cnt-email"
                type="email"
                dir="ltr"
                value={form.email || ''}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'cnt-email-err' : undefined}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
              />
              {errors.email && (
                <p id="cnt-email-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="cnt-dept" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  بخش مربوطه
                </label>
                <select
                  id="cnt-dept"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="فروش و مشاوره تخصصی">فروش و مشاوره تخصصی</option>
                  <option value="پیگیری سفارش و ارسال">پیگیری سفارش و ارسال</option>
                  <option value="خدمات گارانتی شرکتی و همتا">خدمات گارانتی شرکتی و همتا</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cnt-order" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  شماره سفارش (اختیاری)
                </label>
                <input
                  id="cnt-order"
                  type="text"
                  dir="ltr"
                  value={form.orderCode}
                  onChange={(e) => setForm((p) => ({ ...p, orderCode: e.target.value }))}
                  placeholder="AMIR-10492"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cnt-msg" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                شرح پیام یا درخواست
              </label>
              <textarea
                id="cnt-msg"
                rows={4}
                value={form.message}
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'cnt-msg-err' : undefined}
                onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="سوال یا توضیحات خود را اینجا بنویسید"
                className="w-full p-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
              />
              {errors.message && (
                <p id="cnt-msg-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                  {errors.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={sending}
              className="min-h-[44px] px-6 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" strokeWidth={1.5} />
              <span>{sending ? 'در حال ثبت...' : 'ثبت و ارسال پیام'}</span>
            </button>
          </form>
        </div>

        {/* Direct Contact & Store Location */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bento-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">
              راه‌های ارتباط مستقیم
            </h2>
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center gap-3">
                <PhoneCall className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)] shrink-0" strokeWidth={1.5} />
                <div className="min-w-0">
                  <p className="text-[#3F3F46] dark:text-[#B4B8C2]">خط ویژه پشتیبانی و مشاوره</p>
                  <div className="flex flex-wrap items-center gap-3 mt-0.5">
                    <a
                      href={`tel:${contactPhone.replace(/[^0-9+]/g, '')}`}
                      dir="ltr"
                      className="font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] tabular-nums text-right"
                    >
                      {formatDigits(contactPhone, numeralMode)}
                    </a>
                    {secondaryPhone && (
                      <a
                        href={`tel:${secondaryPhone.replace(/[^0-9+]/g, '')}`}
                        dir="ltr"
                        className="font-medium text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] tabular-nums"
                      >
                        {formatDigits(secondaryPhone, numeralMode)}
                      </a>
                    )}
                  </div>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center gap-3">
                <Mail className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)] shrink-0" strokeWidth={1.5} />
                <div className="min-w-0">
                  <p className="text-[#3F3F46] dark:text-[#B4B8C2]">پست الکترونیک</p>
                  <a
                    href={`mailto:${contactEmail}`}
                    dir="ltr"
                    className="font-semibold font-mono text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] mt-0.5 inline-block break-all"
                  >
                    {contactEmail}
                  </a>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-start gap-3">
                <Clock className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-1">
                  <p className="text-[#3F3F46] dark:text-[#B4B8C2]">روزها و ساعات کاری</p>
                  <p className="font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                    {formatDigits(`${workingDaysFa} · ${workingHoursFa}`, numeralMode)}
                  </p>
                  {supportHoursFa && (
                    <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] tabular-nums">
                      پاسخگویی پشتیبانی: {formatDigits(supportHoursFa, numeralMode)}
                    </p>
                  )}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-1.5">
                  <p className="text-[#3F3F46] dark:text-[#B4B8C2]">دفتر مرکزی و مرکز تحویل حضوری</p>
                  <p className="font-medium text-[#111114] dark:text-[#F8F9FA] leading-6">
                    {formatDigits(addressFa, numeralMode)}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    {postalCode && (
                      <span className="text-[#63666E] dark:text-[#8C919C] tabular-nums">
                        کد پستی: <span dir="ltr" className="font-mono">{formatDigits(postalCode, numeralMode)}</span>
                      </span>
                    )}
                    {safeMapUrl && (
                      <a
                        href={safeMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                      >
                        <span>مشاهده روی نقشه</span>
                        <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {activeSocials.length > 0 && (
              <div className="pt-2 border-t border-[#E4E6EB] dark:border-[#27272A] space-y-2.5">
                <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
                  شبکه‌های اجتماعی رسمی
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeSocials.map((soc) => (
                    <a
                      key={soc.key}
                      href={soc.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{soc.label}</span>
                      <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {(holidayNotice || activeHolidays.length > 0) && (
            <div
              data-testid="contact-holidays-card"
              className="bento-card p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                <CalendarX2 className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24]" strokeWidth={1.5} />
                <span>روزهای تعطیل و وضعیت ارسال</span>
              </div>
              {holidayNotice && (
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
                  {holidayNotice}
                </p>
              )}
              {activeHolidays.length > 0 && (
                <div className="space-y-2 pt-1">
                  {activeHolidays.map((holiday) => (
                    <div
                      key={holiday.id}
                      className="px-3 py-2 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-[#111114] dark:text-[#F8F9FA]">
                        {holiday.title}
                      </span>
                      <span dir="ltr" className="text-[11px] font-mono text-[#63666E] dark:text-[#8C919C] tabular-nums">
                        {formatDigits(holiday.dateJalali, numeralMode)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-[#EBEDF1] dark:bg-[#0E0E11] rounded-2xl border border-[#E4E6EB] dark:border-[#27272A] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
              <Headphones className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
              <span>دسترسی سریع خدمات</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={buildHref('/tracking')}
                onClick={(e) => handleLinkClick(e, '/tracking')}
                className="min-h-[44px] p-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:bg-[#27272A] hover:border-[var(--accent)] text-[#111114] dark:text-[#F8F9FA] hover:text-white text-xs font-medium transition-colors inline-flex items-center justify-center text-center"
              >
                رهگیری مرسوله
              </a>
              <a
                href={buildHref('/terms')}
                onClick={(e) => handleLinkClick(e, '/terms')}
                className="min-h-[44px] p-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:bg-[#27272A] hover:border-[var(--accent)] text-[#111114] dark:text-[#F8F9FA] hover:text-white text-xs font-medium transition-colors inline-flex items-center justify-center text-center"
              >
                شرایط گارانتی و مرجوعی
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
