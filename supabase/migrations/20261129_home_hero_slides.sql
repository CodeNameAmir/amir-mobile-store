-- =============================================================================
-- Homepage Promotional Hero Slider Configuration (store_settings.home_hero_slides)
-- Safe & Idempotent: Seeds the 4 default slides pointing to real products.
-- =============================================================================

INSERT INTO public.store_settings (key, value)
VALUES (
  'home_hero_slides',
  '[
    {
      "id": "slide-iphone-18-pro-max",
      "productId": "iphone-18-pro-max-zaa-256",
      "badge": "پرچمدار جدید اپل · نسخه ZAA",
      "title": "آیفون ۱۸ پرو مکس ZAA با تراشه A20 Pro و نمایشگر ۶.۹ اینچی",
      "subtitle": "حافظه ۲۵۶ گیگابایت و رم ۱۲ گیگابایت، دوربین ۴۸ مگاپیکسلی با دیافراگم متغیر و ۱۸ ماه گارانتی امیر سرویس (نات اکتیو بدون کد رجیستری).",
      "ctaLabel": "خرید iPhone 18 Pro Max",
      "ctaHref": "/product/iphone-18-pro-max-zaa-256",
      "secondaryLabel": "مشاهده تمام گوشی‌ها",
      "secondaryHref": "/catalog?cat=phones",
      "image": "https://dkstatics-public.digikala.com/digikala-products/ebc7743211c9981e056c1ee468895d226d5179fd_1795349921.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90",
      "discountBadge": "۲۵٪ تخفیف",
      "captionTitle": "iPhone 18 Pro Max ZAA · ۲۵۶ گیگ",
      "captionSub": "",
      "sortOrder": 1,
      "isActive": true
    },
    {
      "id": "slide-galaxy-s26-ultra",
      "productId": "galaxy-s26-ultra-256-vietnam",
      "badge": "پرچمدار سامسونگ · ساخت ویتنام",
      "title": "گلکسی S26 اولترا با دوربین ۲۰۰ مگاپیکسلی و قلم S-Pen",
      "subtitle": "نسخه ۲۵۶ گیگابایت و رم ۱۲ گیگابایت با پردازنده Snapdragon 8 Elite Gen 5، نمایشگر ۶.۹ اینچی AMOLED 120Hz و گارانتی ۱۸ ماهه صدرتل + کد همتا.",
      "ctaLabel": "خرید Galaxy S26 Ultra",
      "ctaHref": "/product/galaxy-s26-ultra-256-vietnam",
      "secondaryLabel": "مشاهده گوشی‌های سامسونگ",
      "secondaryHref": "/catalog?brand=Samsung",
      "image": "https://dkstatics-public.digikala.com/digikala-products/f763c68074bc2007562135176a588d2324593b63_1779812739.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90",
      "discountBadge": "۸٪ تخفیف",
      "captionTitle": "Galaxy S26 Ultra · ویتنام",
      "captionSub": "",
      "sortOrder": 2,
      "isActive": true
    },
    {
      "id": "slide-apple-airpods-pro-3",
      "productId": "apple-airpods-pro-3",
      "badge": "نسل سوم ایرپاد پرو · ۱۰ ساعت باتری",
      "title": "هدفون بی‌سیم AirPods Pro 3 با حذف نویز فعال پیشرفته",
      "subtitle": "پخش صدای محیطی Transparency، ۵ سایز سری سیلیکونی، کیس شارژ USB-C مقاوم در برابر رطوبت و عرق همراه با ۱۸ ماه گارانتی شرکتی.",
      "ctaLabel": "خرید AirPods Pro 3",
      "ctaHref": "/product/apple-airpods-pro-3",
      "secondaryLabel": "مشاهده هدفون و ایرپاد",
      "secondaryHref": "/catalog?cat=audio",
      "image": "https://dkstatics-public.digikala.com/digikala-products/c260af43bb31e5ca486bcd92f80df4c7b3e7cef4_1786571908.jpg?x-oss-process=image/resize,m_lfit,h_800,w_800/quality,q_90",
      "discountBadge": "۲٪ تخفیف",
      "captionTitle": "Apple AirPods Pro 3 · USB-C",
      "captionSub": "",
      "sortOrder": 3,
      "isActive": true
    },
    {
      "id": "slide-apple-watch-ultra-2",
      "productId": "apple-watch-ultra-2",
      "badge": "ساعت هوشمند تیتانیوم · ۴۹ میلی‌متر",
      "title": "اپل واچ اولترا ۲ با بدنه تیتانیوم و ۷۲ ساعت شارژدهی",
      "subtitle": "نمایشگر Retina OLED با روشنایی ۳۰۰۰ نیت، GPS دوفرکانسه دقیق، سنسور ECG و مقاومت تا عمق ۱۰۰ متر همراه با گارانتی ۱۸ ماهه امیر سرویس.",
      "ctaLabel": "خرید Apple Watch Ultra 2",
      "ctaHref": "/product/apple-watch-ultra-2",
      "secondaryLabel": "مشاهده ساعت‌های هوشمند",
      "secondaryHref": "/catalog?cat=smartwatches",
      "image": "",
      "discountBadge": "۱۰٪ تخفیف",
      "captionTitle": "Apple Watch Ultra 2 · تیتانیوم",
      "captionSub": "",
      "sortOrder": 4,
      "isActive": true
    }
  ]'::jsonb
)
ON CONFLICT (key) DO NOTHING;
