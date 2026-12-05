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

interface LegalSection {
  id: string;
  title: string;
  body: string;
  bullets?: string[];
}

const SECTIONS: LegalSection[] = [
  {
    id: 'general',
    title: '۱. قوانین عمومی و نحوه استفاده از فروشگاه',
    body: 'تمامی فعالیت‌های فروشگاه موبایل امیر در چارچوب قوانین تجارت الکترونیک جمهوری اسلامی ایران انجام می‌شود. ثبت سفارش در سایت به معنای مطالعه و پذیرش شرایط مندرج در این صفحه است.',
  },
  {
    id: 'warranty',
    title: '۲. ضمانت اصالت، گارانتی شرکتی و رجیستری همتا',
    body: 'تمامی گوشی‌های هوشمند عرضه‌شده در فروشگاه موبایل امیر دارای پلمپ اصلی کارخانه، گارانتی ۱۸ ماهه شرکت‌های معتبر ایران (مدیا پردازش، داریا همراه پایتخت، هماهنگ، صدرتل و تسکو) و کد رجیستری رسمی سامانه همتا هستند. شناسه IMEI دستگاه پیش از ارسال روی فاکتور ثبت شده و مالکیت سیم‌کارت به نام خریدار منتقل می‌گردد.',
  },
  {
    id: 'return',
    title: '۳. شرایط ۷ روز مهلت بازگشت و تعویض کالا',
    body: 'مشتریان گرامی تا ۷ روز تقویمی پس از تحویل کالا، در صورت وجود هرگونه مغایرت فنی، ایراد سخت‌افزاری کارخانه‌ای یا عدم تطابق پارت‌نامبر با مشخصات سفارش، حق بازگشت و تعویض بی‌قیدوشرط دارند. حفظ بسته‌بندی اصلی و عدم آسیب فیزیکی برای استفاده از این ضمانت الزامی است.',
  },
  {
    id: 'privacy',
    title: '۴. سیاست حفظ حریم خصوصی و حفاظت از اطلاعات مشتریان',
    body: 'فروشگاه موبایل امیر متعهد به حفاظت از حریم خصوصی و امنیت داده‌های شخصی مشتریان است. داده‌های شما تنها در حداقل میزان ضروری برای ارائه خدمات فروش، ارسال سفارش و پشتیبانی نگهداری و پردازش می‌شوند:',
    bullets: [
      'اطلاعات جمع‌آوری‌شده: نام و نام خانوادگی، نشانی ایمیل، شماره تلفن همراه، نشانی پستی و کد پستی برای ارسال مرسوله، کد ملی (در صورت ثبت برای صدور فاکتور رسمی و انتقال مالکیت رجیستری همتا) و تاریخچه سفارش‌ها و تیکت‌های پشتیبانی.',
      'هدف و مبنای پردازش: پردازش، بسته‌بندی و تحویل سفارش، فعال‌سازی رجیستری قانونی همتا، احراز هویت امن حساب کاربری، پیشگیری از تقلب و سوءاستفاده، و ارسال اعلان‌های قیمت/موجودی یا خبرنامه صرفاً در صورت انتخاب و رضایت کاربر.',
      'امنیت نگهداری و انتقال: کلیه ارتباطات از طریق بستر رمزنگاری‌شده HTTPS انجام می‌شود. رمز عبور کاربران در سمت سرور با الگوریتم امن و نمک یکتا هش شده و هرگز به صورت متن ساده ذخیره یا نمایش داده نمی‌شود. توکن‌های نشست در کوکی امن HttpOnly با قابلیت انقضا و چرخش خودکار نگهداری شده و دسترسی مستقیم به پایگاه داده با سیاست‌های Row Level Security (RLS) محدود است.',
      'عدم واگذاری به اشخاص ثالث: اطلاعات شخصی مشتریان به هیچ شرکت تبلیغاتی یا شخص ثالثی فروخته یا اجاره داده نمی‌شود و تنها در حد ضرورت تحویل کالا در اختیار شرکت‌های معتبر حمل‌ونقل (پست، تیپاکس، پیک) و سامانه‌های قانونی همتا و درگاه پرداخت شاپرک قرار می‌گیرد.',
      'حقوق کاربران: شما می‌توانید در هر زمان از طریق پنل حساب کاربری، اطلاعات پروفایل و آدرس‌های خود را ویرایش کنید، نشست‌های فعال روی سایر دستگاه‌ها را ببندید، اشتراک خبرنامه و اعلان‌ها را لغو نمایید یا از بخش «امنیت حساب» اقدام به حذف دائمی حساب کاربری خود کنید.',
      'پاسخگویی و پشتیبانی حریم خصوصی: برای پرسش‌ها یا درخواست‌های مرتبط با حذف یا اصلاح داده‌های شخصی، می‌توانید از طریق صفحه تماس و تیکت پشتیبانی با تیم امنیت و خدمات مشتریان در ارتباط باشید.',
    ],
  },
  {
    id: 'ip',
    title: '۵. حقوق مالکیت فکری و فنی',
    body: 'طراحی رابط کاربری، محتوای تخصصی و مستندات فنی مجله موبایل امیر متعلق به فروشگاه موبایل امیر بوده و هرگونه استفاده تجاری یا بازنشر بدون مجوز کتبی ممنوع است.',
  },
];

interface TermsPageProps {
  initialSection?: 'terms' | 'privacy';
}

export const TermsPage: React.FC<TermsPageProps> = ({ initialSection = 'terms' }) => {
  const { buildHref, handleLinkClick } = useStore();
  const [activeId, setActiveId] = useState(
    initialSection === 'privacy' ? 'privacy' : SECTIONS[0].id
  );

  const jumpTo = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(`terms-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (initialSection === 'privacy') {
      setActiveId('privacy');
      const el = document.getElementById('terms-privacy');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [initialSection]);

  useEffect(() => {
    const isPrivacy = initialSection === 'privacy';
    upsertJsonLdScript(
      'terms-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          {
            name: isPrivacy ? 'سیاست حفظ حریم خصوصی' : 'شرایط گارانتی و حریم خصوصی',
            url: isPrivacy ? '/privacy' : '/terms',
          },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('terms-breadcrumb-jsonld');
    };
  }, [initialSection]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 space-y-6">
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          {
            label:
              initialSection === 'privacy'
                ? 'سیاست حفظ حریم خصوصی'
                : 'شرایط گارانتی و حریم خصوصی',
          },
        ]}
      />
      <div className="bg-white rounded-2xl border border-[#E4E8EE] p-6 sm:p-10 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#EEF3FC] border border-[#D4E2FC] text-[#1453D6] text-xs font-medium">
          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          <span>مستندات حقوقی و ضمانت مشتریان</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#11161E]">
          {initialSection === 'privacy'
            ? 'سیاست حفظ حریم خصوصی و امنیت داده‌های مشتریان'
            : 'قوانین و مقررات، شرایط گارانتی و حریم خصوصی'}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A5464]">
          آخرین به‌روزرسانی: آبان ۱۴۰۴ · منطبق با استاندارد خدمات مشتریان و حفاظت داده‌های فروشگاه موبایل امیر
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Table of contents */}
        <aside className="lg:col-span-4 bg-white rounded-xl border border-[#E4E8EE] p-5 space-y-2 sticky top-28">
          <p className="text-xs font-semibold text-[#4A5464] pb-2 border-b border-[#E4E8EE]">
            فهرست بخش‌ها
          </p>
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => jumpTo(sec.id)}
              className={`w-full text-right px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                activeId === sec.id
                  ? 'bg-[#EEF3FC] text-[#1453D6] font-semibold'
                  : 'text-[#4A5464] hover:bg-[#F7F8FA] hover:text-[#11161E]'
              }`}
            >
              {sec.title}
            </button>
          ))}
        </aside>

        {/* Sections content */}
        <div className="lg:col-span-8 space-y-4">
          {SECTIONS.map((sec) => (
            <article
              key={sec.id}
              id={`terms-${sec.id}`}
              className="bg-white rounded-2xl border border-[#E4E8EE] p-6 sm:p-8 space-y-3 scroll-mt-28"
            >
              <h2 className="text-base sm:text-lg font-semibold text-[#11161E] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#1453D6] shrink-0" strokeWidth={1.5} />
                <span>{sec.title}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#4A5464] leading-8">{sec.body}</p>
              {sec.bullets && sec.bullets.length > 0 && (
                <ul className="space-y-2.5 pt-2 border-t border-[#F1F3F6] text-xs sm:text-sm text-[#4A5464] leading-7 list-disc pr-5">
                  {sec.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}

          <div className="bg-[#F1F3F6] rounded-xl border border-[#E4E8EE] p-5 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs font-medium text-[#11161E]">
              پرسشی درباره شرایط گارانتی، مرجوعی یا حریم خصوصی دارید؟
            </p>
            <a
              href={buildHref('/contact')}
              onClick={(e) => handleLinkClick(e, '/contact')}
              className="h-10 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center transition-colors"
            >
              گفتگو با پشتیبانی
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
