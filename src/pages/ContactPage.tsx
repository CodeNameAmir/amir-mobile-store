import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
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
import { formatDigits, validateContactForm } from '../utils/storeLogic';

export const ContactPage: React.FC = () => {
  const { buildHref, handleLinkClick, showToast, numeralMode } = useStore();
  useEffect(() => {
    upsertJsonLdScript(
      'contact-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          { name: 'تماس با ما', url: '/contact' },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('contact-breadcrumb-jsonld');
    };
  }, []);
  const [form, setForm] = useState<ContactFormData>({
    fullName: '',
    phone: '',
    department: 'فروش و مشاوره تخصصی',
    orderCode: '',
    message: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicket | null>(null);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateContactForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSending(true);
    try {
      const res = await storeApi.submitSupportTicket({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        department: form.department,
        orderCode: form.orderCode.trim(),
        message: form.message.trim(),
      });
      setSubmittedTicket(res.ticket);
      setForm({
        fullName: '',
        phone: '',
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
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: 'تماس و پشتیبانی' },
        ]}
      />
      <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 sm:p-10 space-y-3">
        <span className="inline-block px-3 py-1 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium">
          مرکز ارتباط و پشتیبانی مشتریان
        </span>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
          همیشه در دسترس برای مشاوره خرید و پیگیری سفارش شما
        </h1>
        <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] max-w-2xl leading-7">
          اگر پیش از خرید نیاز به راهنمایی درباره پارت‌نامبر، کد رجیستری همتا یا شرایط گارانتی ۱۸ ماهه شرکتی (مدیا پردازش، داریا همراه، هماهنگ و آواژنگ) دارید، از طریق فرم زیر یا تماس تلفنی با ما در ارتباط باشید.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Support Ticket Form */}
        <div className="lg:col-span-7 bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 sm:p-8 space-y-6">
          <h2 className="text-lg font-semibold text-[#11161E] dark:text-[#F0F4F8]">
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
              <p className="text-xs leading-6 text-[#11161E] dark:text-[#E2E8F0]">
                کارشناسان دپارتمان {submittedTicket.department} در کوتاه‌ترین زمان با شماره{' '}
                <span dir="ltr" className="font-mono">{formatDigits(submittedTicket.phone, numeralMode)}</span> تماس می‌گیرند.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="cnt-name" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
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
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
                />
                {errors.fullName && (
                  <p id="cnt-name-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cnt-phone" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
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
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-left text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
                />
                {errors.phone && (
                  <p id="cnt-phone-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="cnt-dept" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  بخش مربوطه
                </label>
                <select
                  id="cnt-dept"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]"
                >
                  <option value="فروش و مشاوره تخصصی">فروش و مشاوره تخصصی</option>
                  <option value="پیگیری سفارش و ارسال">پیگیری سفارش و ارسال</option>
                  <option value="خدمات گارانتی شرکتی و همتا">خدمات گارانتی شرکتی و همتا</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cnt-order" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  شماره سفارش (اختیاری)
                </label>
                <input
                  id="cnt-order"
                  type="text"
                  dir="ltr"
                  value={form.orderCode}
                  onChange={(e) => setForm((p) => ({ ...p, orderCode: e.target.value }))}
                  placeholder="AMIR-10492"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-left text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cnt-msg" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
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
                className="w-full p-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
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
              className="min-h-[44px] px-6 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" strokeWidth={1.5} />
              <span>{sending ? 'در حال ثبت...' : 'ثبت و ارسال پیام'}</span>
            </button>
          </form>
        </div>

        {/* Direct Contact & Store Location */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              راه‌های ارتباط مستقیم
            </h2>
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex items-center gap-3">
                <PhoneCall className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5] shrink-0" strokeWidth={1.5} />
                <div>
                  <p className="text-[#4A5464] dark:text-[#B4BECC]">خط ویژه پشتیبانی و مشاوره</p>
                  <p dir="ltr" className="font-semibold text-[#11161E] dark:text-[#F0F4F8] tabular-nums mt-0.5 text-right">
                    {formatDigits('021-88889999', numeralMode)}
                  </p>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex items-center gap-3">
                <Mail className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5] shrink-0" strokeWidth={1.5} />
                <div>
                  <p className="text-[#4A5464] dark:text-[#B4BECC]">پست الکترونیک</p>
                  <p dir="ltr" className="font-semibold font-mono text-[#11161E] dark:text-[#F0F4F8] mt-0.5">
                    info@amirmobile.ir
                  </p>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex items-center gap-3">
                <Clock className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5] shrink-0" strokeWidth={1.5} />
                <div>
                  <p className="text-[#4A5464] dark:text-[#B4BECC]">ساعات پاسخگویی</p>
                  <p className="font-semibold text-[#11161E] dark:text-[#F0F4F8] mt-0.5 tabular-nums">
                    {formatDigits('شنبه تا پنجشنبه · 9:00 الی 21:00', numeralMode)}
                  </p>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-[#4A5464] dark:text-[#B4BECC]">دفتر مرکزی و مرکز تحویل حضوری</p>
                  <p className="font-medium text-[#11161E] dark:text-[#F0F4F8] mt-0.5 leading-6">
                    {formatDigits(
                      'تهران، خیابان میرداماد، مجتمع کامپیوتر پایتخت، طبقه همکف، واحد 104',
                      numeralMode
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#F1F3F6] dark:bg-[#10151E] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              <Headphones className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.5} />
              <span>دسترسی سریع خدمات</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={buildHref('/tracking')}
                onClick={(e) => handleLinkClick(e, '/tracking')}
                className="min-h-[44px] p-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] hover:bg-[#1453D6] hover:border-[#1453D6] text-[#11161E] dark:text-[#F0F4F8] hover:text-white text-xs font-medium transition-colors inline-flex items-center justify-center text-center"
              >
                رهگیری مرسوله
              </a>
              <a
                href={buildHref('/terms')}
                onClick={(e) => handleLinkClick(e, '/terms')}
                className="min-h-[44px] p-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] hover:bg-[#1453D6] hover:border-[#1453D6] text-[#11161E] dark:text-[#F0F4F8] hover:text-white text-xs font-medium transition-colors inline-flex items-center justify-center text-center"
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
