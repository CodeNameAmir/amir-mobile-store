import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Cpu,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { STORE_ASSETS } from '../data/assets';
import {
  buildBreadcrumbJsonLd,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { formatDigits } from '../utils/storeLogic';

export const AboutPage: React.FC = () => {
  const { buildHref, handleLinkClick, numeralMode, storeSettings } = useStore();
  const storeName = storeSettings.identity?.storeName || 'فروشگاه موبایل امیر';

  useEffect(() => {
    upsertJsonLdScript(
      'about-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: storeName, url: '/' },
          { name: 'درباره ما', url: '/about' },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('about-breadcrumb-jsonld');
    };
  }, [storeName]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-10 sm:space-y-12">
      <Breadcrumb
        items={[
          { label: storeName, href: '/' },
          { label: `درباره ${storeName}` },
        ]}
      />
      {/* Story Hero */}
      <section className="bento-obsidian relative overflow-hidden rounded-[28px] border border-white/10 grid grid-cols-1 lg:grid-cols-12 items-stretch text-white shadow-[0_24px_60px_-24px_rgba(9,12,20,0.65)]">
        <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
        <div className="relative z-10 lg:col-span-6 p-7 sm:p-12 space-y-5 flex flex-col justify-center">
          <span className="inline-block w-fit px-3.5 py-1 rounded-full bg-white/12 border border-white/15 text-[#C7D2FE] text-xs font-bold">
            داستان {storeName}
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-snug text-balance">
            تعریف دوباره خرید مطمئن موبایل و تکنولوژی در ایران
          </h1>
          <p className="text-sm text-[#CBD5E1] leading-7">
            {storeName} با تمرکز بر اصالت صددرصدی، شفافیت کامل رجیستری همتا، تست فنی ۱۸ مرحله‌ای و خدمات پس از فروش واقعی شکل گرفته تا تجربه خرید آنلاین پرچمداران اپل، سامسونگ و شیائومی بدون هیچ نگرانی باشد.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="btn-primary min-h-[44px] px-5 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
            >
              <span>مشاهده محصولات</span>
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            </a>
            <a
              href={buildHref('/contact')}
              onClick={(e) => handleLinkClick(e, '/contact')}
              className="text-xs sm:text-sm font-medium text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] hover:underline underline-offset-4 inline-flex items-center py-1.5 transition-colors"
            >
              ارتباط با کارشناسان
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 h-72 lg:h-auto lg:min-h-[400px] bg-[#F3F5F8] dark:bg-[#18181B] border-t lg:border-t-0 lg:border-r border-[#E4E6EB] dark:border-[#27272A]">
          <SmartImage
            src={STORE_ASSETS.aboutLab}
            fallbackSrc={STORE_ASSETS.aboutLab}
            alt="آزمایشگاه کنترل کیفیت فروشگاه موبایل امیر"
            loading="eager"
            fetchPriority="high"
            optimizeWidth={800}
            sizes="(max-width: 1024px) 92vw, 680px"
            width={800}
            height={520}
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* 4 Key Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { value: formatDigits('100٪', numeralMode), label: 'اصالت پلمپ و استعلام قانونی همتا' },
          { value: formatDigits('7 روز', numeralMode), label: 'مهلت تعویض و بازگشت در مغایرت فنی' },
          { value: formatDigits('18 مرحله', numeralMode), label: 'بازرسی کیفی پارت‌نامبر و اصالت' },
          { value: formatDigits('3 ساعته', numeralMode), label: 'بازه‌ تحویل اکسپرس در شهر تهران' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="surface-card rounded-2xl p-6 text-center space-y-1.5"
          >
            <p className="text-2xl sm:text-3xl font-extrabold text-[var(--accent)] dark:text-[var(--accent)] tabular-nums">
              {stat.value}
            </p>
            <p className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]">{stat.label}</p>
          </div>
        ))}
      </section>

      {/* 4 Organizational Pillars */}
      <section className="space-y-5">
        <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
          ارکان کیفیت در موبایل امیر
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />,
              title: 'ضمانت معتبر ۱۸ ماهه شرکتی',
              desc: 'پوشش کامل قطعات اصلی، ارائه گوشی جایگزین و شفافیت کامل در خدمات تعمیرات.',
            },
            {
              icon: <Cpu className="w-5 h-5" strokeWidth={1.5} />,
              title: 'تست پارت‌نامبر و اصالت',
              desc: 'تطبیق شماره سریال، پلمپ کارخانه و سلامت لوازم جانبی پیش از ارسال.',
            },
            {
              icon: <Truck className="w-5 h-5" strokeWidth={1.5} />,
              title: 'لجستیک امن ضدضربه',
              desc: 'بسته‌بندی سه لایه همراه با بیمه کامل مرسوله و پین تحویل امن خریدار.',
            },
            {
              icon: <Users className="w-5 h-5" strokeWidth={1.5} />,
              title: 'مشاوره بی‌طرفانه خرید',
              desc: 'مقایسه دقیق نیاز شما با پردازنده، دوربین و باتری گوشی‌ها پیش از ثبت سفارش.',
            },
          ].map((pillar) => (
            <div
              key={pillar.title}
              className="surface-card rounded-2xl p-6 space-y-3"
            >
              <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center">
                {pillar.icon}
              </div>
              <h3 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                {pillar.title}
              </h3>
              <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6">{pillar.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Lab Showcase + Accreditations */}
      <section className="bg-[#EBEDF1] dark:bg-[#0E0E11] rounded-2xl border border-[#E4E6EB] dark:border-[#27272A] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
            پروتکل بازرسی ۱۸ مرحله‌ای پیش از ارسال
          </h2>
          <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] leading-7">
            هیچ دستگاهی بدون ثبت شناسه IMEI در فاکتور رسمی و بررسی اصالت لیبل پلمپ از انبار خارج نمی‌شود. کارشناسان ما پارت‌نامبرهای منطقه‌ای (ZAA، CH، گارانتی شرکتی سامسونگ و پک گلوبال شیائومی) را دقیقاً مطابق صفحه محصول تطبیق می‌دهند.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-medium text-[#111114] dark:text-[#F8F9FA]">
            {[
              'تطبیق IMEI روی جعبه با سامانه همتا',
              'کنترل لیبل پلمپ کارخانه (Apple / Samsung)',
              'ثبت کد رهگیری گارانتی ۱۸ ماهه در فاکتور',
              'بسته‌بندی حباب‌دار و پلمپ امنیتی مرسوله',
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] p-3 rounded-lg"
              >
                <CheckCircle2
                  className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] shrink-0"
                  strokeWidth={1.5}
                />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[var(--accent)] dark:text-[var(--accent)] font-semibold text-sm">
            <Award className="w-5 h-5" strokeWidth={1.5} />
            <span>تعهد به اصالت و رضایت خریدار</span>
          </div>
          <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
            تمامی کالاهای ارائه‌شده در فروشگاه موبایل امیر پیش از ارسال از نظر سلامت پلمپ، کد رجیستری همتا و مشخصات فنی بررسی می‌شوند و با ضمانت‌نامه رسمی و پشتیبانی مستمر به دست شما می‌رسند.
          </p>
          <a
            href={buildHref('/contact')}
            onClick={(e) => handleLinkClick(e, '/contact')}
            className="w-full min-h-[44px] rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] text-xs font-semibold transition-colors inline-flex items-center justify-center"
          >
            گفتگو با کارشناسان پشتیبانی
          </a>
        </div>
      </section>
    </div>
  );
};
