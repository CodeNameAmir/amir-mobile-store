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

export const AboutPage: React.FC = () => {
  const { buildHref, handleLinkClick } = useStore();

  useEffect(() => {
    upsertJsonLdScript(
      'about-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          { name: 'درباره ما', url: '/about' },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('about-breadcrumb-jsonld');
    };
  }, []);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 space-y-12">
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: 'درباره فروشگاه موبایل امیر' },
        ]}
      />
      {/* Story Hero */}
      <section className="bg-white rounded-2xl border border-[#E4E8EE] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 p-7 sm:p-12 space-y-5 flex flex-col justify-center">
          <span className="inline-block w-fit px-3 py-1 rounded-lg bg-[#EEF3FC] border border-[#D4E2FC] text-[#1453D6] text-xs font-medium">
            داستان فروشگاه موبایل امیر
          </span>
          <h1 className="text-2xl sm:text-4xl font-semibold text-[#11161E] leading-snug">
            تعریف دوباره خرید مطمئن موبایل و تکنولوژی در ایران
          </h1>
          <p className="text-sm text-[#4A5464] leading-7">
            فروشگاه موبایل امیر با تمرکز بر اصالت صددرصدی، شفافیت کامل رجیستری همتا، تست فنی ۱۸ مرحله‌ای و خدمات پس از فروش واقعی شکل گرفته تا تجربه خرید آنلاین پرچمداران اپل، سامسونگ و شیائومی بدون هیچ نگرانی باشد.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="h-11 px-6 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>مشاهده محصولات</span>
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </a>
            <a
              href={buildHref('/contact')}
              onClick={(e) => handleLinkClick(e, '/contact')}
              className="h-11 px-5 rounded-lg bg-[#F1F3F6] hover:bg-[#E4E8EE] text-[#11161E] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
            >
              ارتباط با کارشناسان
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 h-72 lg:h-auto lg:min-h-[400px] bg-[#F3F5F8] border-t lg:border-t-0 lg:border-r border-[#E4E8EE]">
          <SmartImage
            src={STORE_ASSETS.aboutLab}
            alt="آزمایشگاه کنترل کیفیت فروشگاه موبایل امیر"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* 4 Key Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { value: '۱۰۰٪', label: 'اصالت پلمپ و استعلام قانونی همتا' },
          { value: '۷ روز', label: 'مهلت تعویض و بازگشت در مغایرت فنی' },
          { value: '۱۸ مرحله', label: 'بازرسی کیفی پارت‌نامبر و اصالت' },
          { value: '۳ ساعته', label: 'بازه‌ تحویل اکسپرس در شهر تهران' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-xl border border-[#E4E8EE] p-6 text-center space-y-1.5"
          >
            <p className="text-2xl sm:text-3xl font-semibold text-[#1453D6] tabular-nums-fa">
              {stat.value}
            </p>
            <p className="text-xs font-medium text-[#4A5464]">{stat.label}</p>
          </div>
        ))}
      </section>

      {/* 4 Organizational Pillars */}
      <section className="space-y-5">
        <h2 className="text-xl sm:text-2xl font-semibold text-[#11161E]">ارکان کیفیت در موبایل امیر</h2>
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
              className="bg-white rounded-xl border border-[#E4E8EE] p-6 space-y-3"
            >
              <div className="w-10 h-10 rounded-lg bg-[#EEF3FC] border border-[#D4E2FC] text-[#1453D6] flex items-center justify-center">
                {pillar.icon}
              </div>
              <h3 className="text-sm font-semibold text-[#11161E]">{pillar.title}</h3>
              <p className="text-xs text-[#4A5464] leading-6">{pillar.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Lab Showcase + Accreditations */}
      <section className="bg-[#F1F3F6] rounded-2xl border border-[#E4E8EE] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-xl sm:text-2xl font-semibold text-[#11161E]">
            پروتکل بازرسی ۱۸ مرحله‌ای پیش از ارسال
          </h2>
          <p className="text-xs sm:text-sm text-[#4A5464] leading-7">
            هیچ دستگاهی بدون ثبت شناسه IMEI در فاکتور رسمی و بررسی اصالت لیبل پلمپ از انبار خارج نمی‌شود. کارشناسان ما پارت‌نامبرهای منطقه‌ای (ZAA، CH، گارانتی شرکتی سامسونگ و پک گلوبال شیائومی) را دقیقاً مطابق صفحه محصول تطبیق می‌دهند.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-medium text-[#11161E]">
            {[
              'تطبیق IMEI روی جعبه با سامانه همتا',
              'کنترل لیبل پلمپ کارخانه (Apple / Samsung)',
              'ثبت کد رهگیری گارانتی ۱۸ ماهه در فاکتور',
              'بسته‌بندی حباب‌دار و پلمپ امنیتی مرسوله',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 bg-white border border-[#E4E8EE] p-3 rounded-lg">
                <CheckCircle2 className="w-4 h-4 text-[#1453D6] shrink-0" strokeWidth={1.5} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E4E8EE] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#1453D6] font-semibold text-sm">
            <Award className="w-5 h-5" strokeWidth={1.5} />
            <span>تعهد به اصالت و رضایت خریدار</span>
          </div>
          <p className="text-xs text-[#4A5464] leading-6">
            تمامی کالاهای ارائه‌شده در فروشگاه موبایل امیر پیش از ارسال از نظر سلامت پلمپ، کد رجیستری همتا و مشخصات فنی بررسی می‌شوند و با ضمانت‌نامه رسمی و پشتیبانی مستمر به دست شما می‌رسند.
          </p>
          <a
            href={buildHref('/contact')}
            onClick={(e) => handleLinkClick(e, '/contact')}
            className="w-full h-10 rounded-lg bg-[#F1F3F6] hover:bg-[#E4E8EE] text-[#11161E] text-xs font-semibold transition-colors inline-flex items-center justify-center"
          >
            گفتگو با کارشناسان پشتیبانی
          </a>
        </div>
      </section>
    </div>
  );
};
