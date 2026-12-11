import React, { useEffect, useState } from 'react';
import { BookOpen, ShieldCheck } from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { useStore } from '../context/StoreContext';
import {
  buildBreadcrumbJsonLd,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { formatDigits } from '../utils/storeLogic';

interface LegalSection {
  id: string;
  title: string;
  body: string;
  bullets?: string[];
}

const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'general',
    title: '۱. قوانین عمومی و نحوه ثبت سفارش',
    body: 'تمامی فعالیت‌های فروشگاه موبایل امیر در چارچوب قوانین تجارت الکترونیک جمهوری اسلامی ایران انجام می‌شود. ثبت سفارش در وب‌سایت، تایید پیش‌فاکتور و انتخاب شیوه پرداخت به معنای مطالعه و پذیرش شرایط خرید، قیمت‌گذاری لحظه‌ای و ضوابط ارسال مندرج در این صفحه است.',
  },
  {
    id: 'warranty',
    title: '۲. ضمانت اصالت کالا، گارانتی شرکتی و رجیستری همتا',
    body: 'تمامی گوشی‌های هوشمند عرضه‌شده در فروشگاه موبایل امیر دارای پلمپ اصلی کارخانه، گارانتی ۱۸ ماهه شرکت‌های معتبر ایران (مدیا پردازش، داریا همراه پایتخت، هماهنگ، صدرتل و تسکو) و کد رجیستری رسمی سامانه همتا هستند. شناسه IMEI دستگاه پیش از ارسال روی فاکتور ثبت شده و انتقال مالکیت سیم‌کارت به نام خریدار انجام می‌شود.',
  },
  {
    id: 'return',
    title: '۳. شرایط ۷ روز مهلت بازگشت و تعویض کالا',
    body: 'مشتریان گرامی تا ۷ روز تقویمی پس از تحویل کالا، در صورت وجود هرگونه مغایرت فنی، ایراد سخت‌افزاری کارخانه‌ای یا عدم تطابق پارت‌نامبر با مشخصات سفارش، حق بازگشت و تعویض بی‌قیدوشرط دارند. حفظ بسته‌بندی اصلی، برچسب گارانتی و عدم آسیب فیزیکی برای استفاده از این ضمانت الزامی است.',
  },
  {
    id: 'shipping-installments',
    title: '۴. ضوابط ارسال، تحویل حضوری و خرید اقساطی',
    body: 'سفارش‌های شهر تهران با پیک اختصاصی در بازه ۳ ساعته و سفارش‌های سایر شهرها با پست پیشتاز یا تیپاکس بیمه‌شده ارسال می‌شوند. خریداران اقساطی یا متقاضیان طرح تعویض گوشی کارکرده ملزم به ارائه مدارک هویتی معتبر و تکمیل ارزیابی کارشناسی دستگاه در زمان تحویل هستند.',
  },
  {
    id: 'ip',
    title: '۵. حقوق مالکیت فکری و محتوای فنی',
    body: 'طراحی رابط کاربری، بررسی‌های تخصصی، جداول مقایسه و مستندات مجله موبایل امیر متعلق به فروشگاه موبایل امیر بوده و هرگونه استفاده تجاری یا بازنشر محتوا بدون مجوز کتبی ممنوع است.',
  },
];

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'collected-data',
    title: '۱. اطلاعاتی که برای ارائه خدمات دریافت می‌شوند',
    body: 'فروشگاه موبایل امیر تنها حداقل اطلاعات ضروری برای پردازش سفارش، ارسال مرسوله و فعال‌سازی قانونی دستگاه‌ها را دریافت و نگهداری می‌کند:',
    bullets: [
      'مشخصات هویتی و تماس: نام و نام خانوادگی، نشانی ایمیل، شماره موبایل جهت هماهنگی پیک و دریافت کد تایید، و کد ملی در صورت نیاز به صدور فاکتور رسمی یا انتقال مالکیت رجیستری همتا.',
      'اطلاعات ارسال و حساب کاربری: نشانی پستی، کد پستی، تاریخچه سفارش‌ها، کالاهای ذخیره‌شده در فهرست علاقه‌مندی و تیکت‌های پشتیبانی.',
    ],
  },
  {
    id: 'processing-purpose',
    title: '۲. هدف و مبنای قانونی پردازش داده‌ها',
    body: 'تمامی داده‌های ثبت‌شده منحصراً برای پردازش خرید، بسته‌بندی بیمه‌شده، ارسال کد رهگیری، ثبت انتقال مالکیت قانونی در سامانه همتا، احراز هویت امن حساب کاربری، پیشگیری از تراکنش‌های جعلی و پاسخگویی به درخواست‌های گارانتی استفاده می‌شوند. ارسال خبرنامه یا اعلان کاهش قیمت تنها در صورت فعال‌سازی داوطلبانه توسط خود کاربر انجام می‌گیرد.',
  },
  {
    id: 'cookies-storage',
    title: '۳. کوکی‌های امنیتی و حافظه محلی مرورگر',
    body: 'برای عملکرد صحیح سبد خرید، نگهداری نشست احراز هویت، ذخیره تنظیمات حالت روشن/تاریک، فرمت اعداد فارسی/انگلیسی و فهرست مقایسه محصولات از کوکی‌های ضروری (HttpOnly) و حافظه محلی مرورگر استفاده می‌شود. هیچ کوکی ردیابی تبلیغاتی شخص ثالثی روی صفحات فروشگاه فعال نیست.',
  },
  {
    id: 'security-measures',
    title: '۴. رمزنگاری، احراز هویت و کنترل دسترسی پایگاه داده',
    body: 'تمامی ارتباطات وب‌سایت روی بستر رمزنگاری‌شده HTTPS برقرار می‌شوند. رمز عبور کاربران روی سرور با الگوریتم امن و نمک یکتا هش شده و هرگز به شکل متن ساده ذخیره نمی‌شود. دسترسی به داده‌های سفارش‌ها و پروفایل با سیاست‌های جداسازی دسترسی سطح سطر (RLS) و نشست‌های با قابلیت لغو فوری محافظت می‌گردد.',
  },
  {
    id: 'third-party-sharing',
    title: '۵. محدودیت اشتراک‌گذاری اطلاعات با شرکای ارسال و پرداخت',
    body: 'فروشگاه موبایل امیر تحت هیچ شرایطی اطلاعات شخصی یا شماره تماس مشتریان را به شرکت‌های بازاریابی یا اشخاص ثالث نمی‌فروشد. تنها اطلاعات حداقلی مورد نیاز برای تحویل بسته (نام گیرنده، شماره تماس و نشانی) در اختیار شرکت‌های حمل‌ونقل (پیک تهران، پست پیشتاز، تیپاکس) و اطلاعات ضروری تراکنش به درگاه پرداخت شاپرک و سامانه همتا منتقل می‌شود.',
  },
  {
    id: 'user-rights',
    title: '۶. حقوق کاربران، مدیریت نشست‌ها و حذف حساب',
    body: 'کاربران در هر زمان می‌توانند از طریق پنل حساب کاربری اطلاعات پروفایل و نشانی‌های خود را ویرایش کنند، نشست‌های فعال سایر دستگاه‌ها را ببندند، دریافت ایمیل‌های اطلاع‌رسانی را متوقف نمایند یا اقدام به حذف دائمی حساب کاربری کنند. برای پیگیری درخواست‌های حریم خصوصی، تیم امنیت از طریق بخش تیکت و صفحه تماس پاسخگوی شماست.',
  },
];

interface TermsPageProps {
  initialSection?: 'terms' | 'privacy';
}

export const TermsPage: React.FC<TermsPageProps> = ({ initialSection = 'terms' }) => {
  const { buildHref, handleLinkClick, numeralMode } = useStore();
  const isPrivacy = initialSection === 'privacy';
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;
  const [activeId, setActiveId] = useState(sections[0].id);

  useEffect(() => {
    setActiveId(isPrivacy ? PRIVACY_SECTIONS[0].id : TERMS_SECTIONS[0].id);
  }, [isPrivacy]);

  const jumpTo = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(`legal-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    upsertJsonLdScript(
      'terms-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          {
            name: isPrivacy ? 'سیاست حفظ حریم خصوصی' : 'قوانین و شرایط گارانتی',
            url: isPrivacy ? '/privacy' : '/terms',
          },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('terms-breadcrumb-jsonld');
    };
  }, [isPrivacy]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-6">
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          {
            label: isPrivacy ? 'سیاست حفظ حریم خصوصی' : 'قوانین و شرایط گارانتی',
          },
        ]}
      />
      <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 sm:p-10 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium">
          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          <span>{isPrivacy ? 'حفاظت از داده‌ها و امنیت حساب' : 'ضوابط خرید، ضمانت و مرجوعی'}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
          {isPrivacy
            ? 'سیاست حفظ حریم خصوصی و امنیت داده‌های مشتریان'
            : 'قوانین، مقررات و شرایط گارانتی فروشگاه موبایل امیر'}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC]">
          {formatDigits(
            isPrivacy
              ? 'آخرین به‌روزرسانی: آبان 1404 · شرح کامل نحوه گردآوری، رمزنگاری و حقوق کاربران در قبال داده‌های شخصی'
              : 'آخرین به‌روزرسانی: آبان 1404 · ضوابط ثبت سفارش، گارانتی ۱۸ ماهه، رجیستری همتا و مهلت بازگشت کالا',
            numeralMode
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Table of contents */}
        <aside
          aria-label="فهرست بخش‌ها"
          className="lg:col-span-4 bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-2 lg:sticky lg:top-28"
        >
          <p className="text-xs font-semibold text-[#4A5464] dark:text-[#B4BECC] pb-2 border-b border-[#E4E8EE] dark:border-[#242E3E]">
            فهرست بخش‌ها
          </p>
          {sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              aria-current={activeId === sec.id ? 'location' : undefined}
              onClick={() => jumpTo(sec.id)}
              className={`w-full min-h-[44px] text-right px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                activeId === sec.id
                  ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] font-semibold'
                  : 'text-[#4A5464] dark:text-[#B4BECC] hover:bg-[#F7F8FA] dark:hover:bg-[#1C2432] hover:text-[#11161E] dark:hover:text-[#F0F4F8]'
              }`}
            >
              {formatDigits(sec.title, numeralMode)}
            </button>
          ))}
          <div className="pt-2 border-t border-[#E4E8EE] dark:border-[#242E3E]">
            <a
              href={buildHref(isPrivacy ? '/terms' : '/privacy')}
              onClick={(e) => handleLinkClick(e, isPrivacy ? '/terms' : '/privacy')}
              className="min-h-[44px] px-3.5 rounded-lg text-xs font-medium text-[#1453D6] dark:text-[#93B4F5] hover:bg-[#F7F8FA] dark:hover:bg-[#1C2432] flex items-center transition-colors"
            >
              {isPrivacy ? 'مشاهده شرایط گارانتی و قوانین خرید' : 'مشاهده سیاست حفظ حریم خصوصی'}
            </a>
          </div>
        </aside>

        {/* Sections content */}
        <div className="lg:col-span-8 space-y-4">
          {sections.map((sec) => (
            <article
              key={sec.id}
              id={`legal-${sec.id}`}
              className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 sm:p-8 space-y-3 scroll-mt-28"
            >
              <h2 className="text-base sm:text-lg font-semibold text-[#11161E] dark:text-[#F0F4F8] flex items-center gap-2">
                <ShieldCheck
                  className="w-5 h-5 text-[#1453D6] dark:text-[#93B4F5] shrink-0"
                  strokeWidth={1.5}
                />
                <span>{formatDigits(sec.title, numeralMode)}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] leading-8">
                {formatDigits(sec.body, numeralMode)}
              </p>
              {sec.bullets && sec.bullets.length > 0 && (
                <ul className="space-y-2.5 pt-2 border-t border-[#F1F3F6] dark:border-[#242E3E] text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] leading-7 list-disc pr-5">
                  {sec.bullets.map((bullet, idx) => (
                    <li key={idx}>{formatDigits(bullet, numeralMode)}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}

          <div className="bg-[#F1F3F6] dark:bg-[#10151E] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8]">
              {isPrivacy
                ? 'پرسشی درباره امنیت داده‌ها یا درخواست حذف اطلاعات حساب دارید؟'
                : 'پرسشی درباره شرایط گارانتی، رجیستری یا ۷ روز مهلت بازگشت دارید؟'}
            </p>
            <a
              href={buildHref('/contact')}
              onClick={(e) => handleLinkClick(e, '/contact')}
              className="min-h-[44px] px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center transition-colors"
            >
              گفتگو با پشتیبانی
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
