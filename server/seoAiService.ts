import { GoogleGenAI, Type } from '@google/genai';

export interface SeoGenerationInput {
  targetType: 'product' | 'category' | 'brand';
  nameFa: string;
  nameEn?: string;
  brand?: string;
  category?: string;
  specsSummary?: string;
  currentDescription?: string;
}

export interface SeoGenerationResult {
  seoTitle: string;
  seoDescription: string;
  descriptionFa: string;
  longContent: string;
  imageAlt: string;
  focusKeywords: string[];
  model: string;
}

export class SeoAiConfigError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'SeoAiConfigError';
    this.statusCode = statusCode;
  }
}

export async function generateSeoContentWithGemini(
  input: SeoGenerationInput
): Promise<SeoGenerationResult> {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new SeoAiConfigError(
      'کلید سرویس هوش مصنوعی (GEMINI_API_KEY) روی سرور تنظیم نشده است.',
      503
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const model = 'gemini-4-hydrogen';
  const targetLabel =
    input.targetType === 'product'
      ? 'محصول موبایل/دیجیتال'
      : input.targetType === 'category'
      ? 'صفحه دسته‌بندی فروشگاه'
      : 'صفحه اختصاصی برند';

  const prompt = [
    `شما متخصص ارشد سئو و تولید محتوای تجارت الکترونیک به زبان فارسی برای «فروشگاه موبایل امیر» هستید.`,
    `برای یک ${targetLabel} داده‌های سئو و محتوای استاندارد، دقیق، غیرتبلیغاتی و کاملاً متناسب با جستجوی کاربران ایرانی بنویسید.`,
    ``,
    `مشخصات ورودی:`,
    `- نام فارسی: ${input.nameFa}`,
    input.nameEn ? `- نام انگلیسی: ${input.nameEn}` : '',
    input.brand ? `- برند: ${input.brand}` : '',
    input.category ? `- دسته‌بندی: ${input.category}` : '',
    input.specsSummary ? `- ویژگی‌ها / مشخصات فنی: ${input.specsSummary}` : '',
    input.currentDescription ? `- توضیحات فعلی: ${input.currentDescription.slice(0, 500)}` : '',
    ``,
    `الزامات دقیق خروجی:`,
    `1. seoTitle: عنوان متا بین ۵۰ تا ۶۵ کاراکتر با نام محصول/صفحه و برند فروشگاه موبایل امیر (بدون علامت تعجب و بدون ایموجی).`,
    `2. seoDescription: توضیحات متا بین ۱۲۰ تا ۱۵۸ کاراکتر شامل مزیت خرید از موبایل امیر (رجیستری همتا، گارانتی ۱۸ ماهه، ارسال سریع).`,
    `3. descriptionFa: معرفی کوتاه و خوانای فارسی در ۲ تا ۳ جمله برای ابتدای صفحه.`,
    `4. longContent: محتوای تخصصی سئویی ۲ تا ۳ پاراگراف درباره ویژگی‌ها، ارزش خرید، راهنمای انتخاب و نکات اصالت.`,
    `5. imageAlt: متن جایگزین استاندارد و توصیفی برای تصویر شاخص به زبان فارسی.`,
    `6. focusKeywords: ۳ تا ۵ کلیدواژه کانونی جستجوی فارسی.`,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      temperature: 0.4,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          seoTitle: { type: Type.STRING },
          seoDescription: { type: Type.STRING },
          descriptionFa: { type: Type.STRING },
          longContent: { type: Type.STRING },
          imageAlt: { type: Type.STRING },
          focusKeywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'seoTitle',
          'seoDescription',
          'descriptionFa',
          'longContent',
          'imageAlt',
          'focusKeywords',
        ],
      },
    },
  });

  const text = (response.text || '').trim();
  if (!text) {
    throw new SeoAiConfigError('پاسخ معتبری از سرویس هوش مصنوعی دریافت نشد.', 502);
  }

  let parsed: Partial<SeoGenerationResult>;
  try {
    parsed = JSON.parse(text) as Partial<SeoGenerationResult>;
  } catch {
    throw new SeoAiConfigError('ساختار پاسخ هوش مصنوعی قابل پردازش نبود.', 502);
  }

  return {
    seoTitle: String(parsed.seoTitle || '').trim().slice(0, 90),
    seoDescription: String(parsed.seoDescription || '').trim().slice(0, 180),
    descriptionFa: String(parsed.descriptionFa || '').trim(),
    longContent: String(parsed.longContent || '').trim(),
    imageAlt: String(parsed.imageAlt || '').trim().slice(0, 160),
    focusKeywords: Array.isArray(parsed.focusKeywords)
      ? parsed.focusKeywords.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 6)
      : [],
    model,
  };
}
