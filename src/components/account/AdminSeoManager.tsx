import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../lib/authApi';
import type {
  BrandItem,
  CategoryItem,
  CoreWebVitalsMetricName,
  CoreWebVitalsSample,
  CoreWebVitalsSummaryItem,
  Product,
  SeoAuditIssue,
  SeoRedirectRule,
  SeoSettings,
} from '../../types/store';
import { SITE_ORIGIN } from '../../utils/seo';
import { formatDigits, formatPersianDate } from '../../utils/storeLogic';
import type { NumeralMode } from '../../utils/uiPreferences';
import { getLocalWebVitalsSamples } from '../../utils/webVitals';

type SeoSubTab = 'settings' | 'editor' | 'vitals' | 'audit';
type EditorTargetType = 'product' | 'category' | 'brand';

const DEFAULT_SEO_SETTINGS_STATE: SeoSettings = {
  siteTitle: 'فروشگاه موبایل امیر | خرید گوشی موبایل، تبلت و لوازم جانبی اصل',
  siteDescription:
    'فروشگاه اینترنتی تخصصی موبایل و لوازم جانبی اورجینال با تضمین اصالت، رجیستری قانونی همتا و گارانتی ۱۸ ماهه شرکتی معتبر.',
  defaultOgImage: '/assets/aistudio/logo_9d83163d.png',
  googleSearchConsoleVerification: '',
  googleAnalyticsId: '',
  robotsDisallowPaths: ['/account', '/cart', '/checkout', '/order-confirmed', '/api', '/admin'],
  organization: {
    name: 'فروشگاه موبایل امیر',
    alternateName: 'Amir Mobile Store',
    url: SITE_ORIGIN,
    phone: '021-88889999',
    email: 'support@codenameamir.ir',
    addressFa: 'تهران، خیابان ولیعصر، بالاتر از میدان ونک، پلاک ۲۴۱۰',
    logoUrl: '/assets/aistudio/logo_9d83163d.png',
    sameAs: [],
  },
  redirects: [],
};

const CWV_THRESHOLDS: Record<
  CoreWebVitalsMetricName,
  { labelFa: string; unit: string; good: number; poor: number }
> = {
  LCP: { labelFa: 'بزرگ‌ترین ترسیم محتوایی (LCP)', unit: 'ms', good: 2500, poor: 4000 },
  INP: { labelFa: 'تأخیر تعامل تا رنگ‌دهی بعدی (INP)', unit: 'ms', good: 200, poor: 500 },
  CLS: { labelFa: 'تغییر چیدمان تجمعی (CLS)', unit: '', good: 0.1, poor: 0.25 },
  FCP: { labelFa: 'نخستین ترسیم محتوایی (FCP)', unit: 'ms', good: 1800, poor: 3000 },
  TTFB: { labelFa: 'زمان اولین بایت (TTFB)', unit: 'ms', good: 800, poor: 1800 },
};

function getRatingLabel(rating: 'good' | 'needs-improvement' | 'poor' | null): string {
  if (rating === 'good') return 'خوب';
  if (rating === 'needs-improvement') return 'نیاز به بهبود';
  if (rating === 'poor') return 'ضعیف';
  return 'ثبت‌نشده';
}

function getRatingBadgeClass(rating: 'good' | 'needs-improvement' | 'poor' | null): string {
  if (rating === 'good')
    return 'bg-emerald-50 dark:bg-[#052E1C] text-emerald-700 dark:text-[#6CE9A6] border-emerald-200 dark:border-[#0B5E39]';
  if (rating === 'needs-improvement')
    return 'bg-amber-50 dark:bg-[#2C1E10] text-amber-700 dark:text-[#FBBF24] border-amber-200 dark:border-[#6B3A14]';
  if (rating === 'poor')
    return 'bg-red-50 dark:bg-[#2F1517] text-red-700 dark:text-[#FDA29B] border-red-200 dark:border-[#7A271A]';
  return 'bg-[#F7F8FA] dark:bg-[#10151E] text-[#64748B] dark:text-[#8E99AA] border-[#E4E8EE] dark:border-[#242E3E]';
}

function formatMetricValue(
  name: CoreWebVitalsMetricName,
  value: number | null,
  unit: string,
  numeralMode: NumeralMode
): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const formatted =
    name === 'CLS'
      ? formatDigits(value.toFixed(3), numeralMode)
      : formatDigits(Math.round(value).toLocaleString('en-US'), numeralMode);
  return unit ? `${formatted} ${unit}` : formatted;
}

export const AdminSeoManager: React.FC = () => {
  const {
    products,
    categories,
    brands,
    storeSettings,
    numeralMode,
    refreshProducts,
    refreshCatalogMetadata,
    refreshStoreConfig,
    showToast,
  } = useStore();

  const [subTab, setSubTab] = useState<SeoSubTab>('settings');

  // 1) Global SEO settings + redirects + GSC/GA4
  const [seoForm, setSeoForm] = useState<SeoSettings>(
    () => storeSettings.seoSettings || DEFAULT_SEO_SETTINGS_STATE
  );
  const [disallowText, setDisallowText] = useState<string>(() =>
    (storeSettings.seoSettings?.robotsDisallowPaths || DEFAULT_SEO_SETTINGS_STATE.robotsDisallowPaths).join(
      '\n'
    )
  );
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const [newRedirectFrom, setNewRedirectFrom] = useState('');
  const [newRedirectTo, setNewRedirectTo] = useState('');
  const [newRedirectCode, setNewRedirectCode] = useState<301 | 302>(301);

  // 2) Entity SEO Editor + Gemini SEO copy
  const [targetType, setTargetType] = useState<EditorTargetType>('product');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [entitySlug, setEntitySlug] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [descriptionFa, setDescriptionFa] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [seoContentFa, setSeoContentFa] = useState('');
  const [noindex, setNoindex] = useState(false);
  const [focusKeywords, setFocusKeywords] = useState<string[]>([]);
  const [aiModelUsed, setAiModelUsed] = useState<string | null>(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [entitySaving, setEntitySaving] = useState(false);

  // 3) Core Web Vitals
  const [vitalsLoading, setVitalsLoading] = useState(false);
  const [vitalsSummary, setVitalsSummary] = useState<CoreWebVitalsSummaryItem[]>([]);
  const [vitalsSamples, setVitalsSamples] = useState<CoreWebVitalsSample[]>([]);
  const [vitalsTotal, setVitalsTotal] = useState(0);

  // 4) Technical SEO Audit
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSummary, setAuditSummary] = useState<{
    totalChecked: number;
    errorsCount: number;
    warningsCount: number;
    customProductSeoCount: number;
    customCategorySeoCount: number;
    customBrandSeoCount: number;
  } | null>(null);
  const [auditIssues, setAuditIssues] = useState<SeoAuditIssue[]>([]);
  const [auditFilter, setAuditFilter] = useState<'all' | 'error' | 'warning'>('all');

  const loadSeoSettings = useCallback(async () => {
    setSettingsLoading(true);
    try {
      const fresh = await adminApi.getSeoSettings();
      setSeoForm(fresh);
      setDisallowText((fresh.robotsDisallowPaths || []).join('\n'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت تنظیمات سئو.', 'error');
    } finally {
      setSettingsLoading(false);
    }
  }, [showToast]);

  const loadVitals = useCallback(async () => {
    setVitalsLoading(true);
    try {
      const res = await adminApi.getWebVitalsSummary();
      const localSamples = getLocalWebVitalsSamples();
      const hasServerSamples = res.totalSamples > 0;

      if (hasServerSamples) {
        setVitalsSummary(res.summary);
        setVitalsSamples(res.recentSamples);
        setVitalsTotal(res.totalSamples);
      } else if (localSamples.length > 0) {
        const names: CoreWebVitalsMetricName[] = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'];
        const computedSummary: CoreWebVitalsSummaryItem[] = names.map((name) => {
          const spec = CWV_THRESHOLDS[name];
          const list = localSamples.filter((s) => s.name === name);
          if (list.length === 0) {
            return {
              name,
              labelFa: spec.labelFa,
              unit: spec.unit,
              sampleCount: 0,
              latestValue: null,
              averageValue: null,
              p75Value: null,
              latestRating: null,
              thresholds: { good: spec.good, poor: spec.poor },
            };
          }
          const sorted = list.map((x) => x.value).sort((a, b) => a - b);
          const avg = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
          const p75Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.75));
          return {
            name,
            labelFa: spec.labelFa,
            unit: spec.unit,
            sampleCount: list.length,
            latestValue: list[0].value,
            averageValue: name === 'CLS' ? Number(avg.toFixed(3)) : Math.round(avg),
            p75Value: sorted[p75Idx],
            latestRating: list[0].rating,
            thresholds: { good: spec.good, poor: spec.poor },
          };
        });
        setVitalsSummary(computedSummary);
        setVitalsSamples(localSamples.slice(0, 30));
        setVitalsTotal(localSamples.length);
      } else {
        setVitalsSummary(res.summary);
        setVitalsSamples([]);
        setVitalsTotal(0);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت داده‌های Core Web Vitals.', 'error');
    } finally {
      setVitalsLoading(false);
    }
  }, [showToast]);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    try {
      const res = await adminApi.getSeoAudit();
      setAuditSummary(res.summary);
      setAuditIssues(res.issues);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در اجرای ممیزی فنی سئو.', 'error');
    } finally {
      setAuditLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSeoSettings();
  }, [loadSeoSettings]);

  useEffect(() => {
    if (subTab === 'vitals') void loadVitals();
    if (subTab === 'audit') void loadAudit();
  }, [loadAudit, loadVitals, subTab]);

  // Filtered entities for Tab 2
  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.nameFa.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
    );
  }, [products, searchTerm]);

  const filteredCategories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) => c.label.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  }, [categories, searchTerm]);

  const filteredBrands = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.labelFa || '').toLowerCase().includes(q) ||
        (b.slug || b.id).toLowerCase().includes(q)
    );
  }, [brands, searchTerm]);

  const selectedProduct: Product | undefined = useMemo(
    () => (targetType === 'product' ? products.find((p) => p.id === selectedId) : undefined),
    [products, selectedId, targetType]
  );

  const selectedCategory: CategoryItem | undefined = useMemo(
    () => (targetType === 'category' ? categories.find((c) => c.id === selectedId) : undefined),
    [categories, selectedId, targetType]
  );

  const selectedBrand: BrandItem | undefined = useMemo(
    () => (targetType === 'brand' ? brands.find((b) => b.id === selectedId) : undefined),
    [brands, selectedId, targetType]
  );

  // Auto-select first item when targetType changes or list loads
  useEffect(() => {
    if (targetType === 'product') {
      const currentValid = products.some((p) => p.id === selectedId);
      if (!currentValid && products.length > 0) {
        setSelectedId(products[0].id);
      }
    } else if (targetType === 'category') {
      const currentValid = categories.some((c) => c.id === selectedId);
      if (!currentValid && categories.length > 0) {
        setSelectedId(categories[0].id);
      }
    } else if (targetType === 'brand') {
      const currentValid = brands.some((b) => b.id === selectedId);
      if (!currentValid && brands.length > 0) {
        setSelectedId(brands[0].id);
      }
    }
  }, [brands, categories, products, selectedId, targetType]);

  // Populate editor fields from selected entity
  useEffect(() => {
    setFocusKeywords([]);
    setAiModelUsed(null);
    if (targetType === 'product' && selectedProduct) {
      setEntitySlug(selectedProduct.slug || '');
      setSeoTitle(selectedProduct.seoTitle || '');
      setSeoDescription(selectedProduct.seoDescription || '');
      setDescriptionFa(selectedProduct.descriptionFa || '');
      setImageAlt(selectedProduct.imageAlt || '');
      setSeoContentFa('');
      setNoindex(Boolean(selectedProduct.noindex));
    } else if (targetType === 'category' && selectedCategory) {
      setEntitySlug(selectedCategory.slug || '');
      setSeoTitle(selectedCategory.seoTitle || '');
      setSeoDescription(selectedCategory.seoDescription || '');
      setDescriptionFa(selectedCategory.descriptionFa || '');
      setImageAlt('');
      setSeoContentFa('');
      setNoindex(Boolean(selectedCategory.noindex));
    } else if (targetType === 'brand' && selectedBrand) {
      setEntitySlug(selectedBrand.slug || selectedBrand.id || '');
      setSeoTitle(selectedBrand.seoTitle || '');
      setSeoDescription(selectedBrand.seoDescription || '');
      setDescriptionFa(selectedBrand.descriptionFa || '');
      setImageAlt('');
      setSeoContentFa(selectedBrand.seoContentFa || '');
      setNoindex(Boolean(selectedBrand.noindex));
    }
  }, [selectedBrand, selectedCategory, selectedProduct, targetType]);

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    try {
      const disallowPaths = disallowText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const saved = await adminApi.saveSeoSettings({
        ...seoForm,
        robotsDisallowPaths: disallowPaths,
      });
      setSeoForm(saved);
      setDisallowText((saved.robotsDisallowPaths || []).join('\n'));
      await refreshStoreConfig();
      showToast('تنظیمات سئو و اتصال گوگل با موفقیت ذخیره شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات سئو.', 'error');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleAddRedirect = () => {
    const rawFrom = newRedirectFrom.trim();
    const rawTo = newRedirectTo.trim();
    if (!rawFrom || !rawTo) {
      showToast('مسیر مبدا و مقصد ریدایرکت را وارد کنید.', 'error');
      return;
    }
    const fromPath = rawFrom.startsWith('/') ? rawFrom : `/${rawFrom}`;
    const toPath = rawTo.startsWith('/') || /^https?:\/\//i.test(rawTo) ? rawTo : `/${rawTo}`;
    if (fromPath === toPath) {
      showToast('مسیر مبدا و مقصد نمی‌توانند یکسان باشند.', 'error');
      return;
    }
    const newRule: SeoRedirectRule = {
      id: `redir-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromPath,
      toPath,
      statusCode: newRedirectCode,
      isActive: true,
    };
    setSeoForm((prev) => ({
      ...prev,
      redirects: [newRule, ...prev.redirects],
    }));
    setNewRedirectFrom('');
    setNewRedirectTo('');
    showToast('قانون ریدایرکت به جدول اضافه شد؛ برای اعمال نهایی دکمه ذخیره را بزنید.', 'info');
  };

  const handleToggleRedirect = (id: string) => {
    setSeoForm((prev) => ({
      ...prev,
      redirects: prev.redirects.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r)),
    }));
  };

  const handleDeleteRedirect = (id: string) => {
    setSeoForm((prev) => ({
      ...prev,
      redirects: prev.redirects.filter((r) => r.id !== id),
    }));
  };

  const handleGenerateAiCopy = async () => {
    let payload: Parameters<typeof adminApi.generateSeoContent>[0] | null = null;
    if (targetType === 'product' && selectedProduct) {
      payload = {
        targetType: 'product',
        targetId: selectedProduct.id,
        nameFa: selectedProduct.nameFa,
        nameEn: selectedProduct.nameEn,
        brand: selectedProduct.brand,
        category: selectedProduct.category,
        specsSummary: `${selectedProduct.specs.display} | ${selectedProduct.specs.chipset} | ${selectedProduct.specs.camera} | ${selectedProduct.specs.battery}`,
        currentDescription: descriptionFa || selectedProduct.descriptionFa,
      };
    } else if (targetType === 'category' && selectedCategory) {
      payload = {
        targetType: 'category',
        targetId: selectedCategory.id,
        nameFa: selectedCategory.label,
        nameEn: selectedCategory.titleEn,
        category: selectedCategory.slug,
        currentDescription: descriptionFa || selectedCategory.subtitle,
      };
    } else if (targetType === 'brand' && selectedBrand) {
      payload = {
        targetType: 'brand',
        targetId: selectedBrand.id,
        nameFa: selectedBrand.labelFa || selectedBrand.name,
        nameEn: selectedBrand.name,
        brand: selectedBrand.name,
        currentDescription: seoContentFa || descriptionFa || selectedBrand.descriptionFa,
      };
    }

    if (!payload) return;

    setAiGenerating(true);
    try {
      const { generated } = await adminApi.generateSeoContent(payload);
      if (generated.seoTitle) setSeoTitle(generated.seoTitle);
      if (generated.seoDescription) setSeoDescription(generated.seoDescription);
      if (generated.descriptionFa) setDescriptionFa(generated.descriptionFa);
      if (targetType === 'product' && generated.imageAlt) setImageAlt(generated.imageAlt);
      if (targetType === 'brand' && generated.longContent) setSeoContentFa(generated.longContent);
      setFocusKeywords(Array.isArray(generated.focusKeywords) ? generated.focusKeywords : []);
      setAiModelUsed(generated.model || null);
      showToast('محتوای سئویی جدید تولید شد؛ پیش از ذخیره می‌توانید آن را ویرایش کنید.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در تولید محتوای سئویی هوشمند.', 'error');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSaveEntitySeo = async (e: React.FormEvent) => {
    e.preventDefault();
    setEntitySaving(true);
    try {
      if (targetType === 'product' && selectedProduct) {
        await adminApi.updateProduct(selectedProduct.id, {
          slug: entitySlug.trim() || selectedProduct.slug,
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          descriptionFa: descriptionFa.trim(),
          imageAlt: imageAlt.trim(),
          noindex,
        });
        await refreshProducts();
        showToast(`سئوی محصول «${selectedProduct.nameFa}» ذخیره شد.`, 'success');
      } else if (targetType === 'category' && selectedCategory) {
        await adminApi.saveCategory({
          ...selectedCategory,
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          descriptionFa: descriptionFa.trim(),
          noindex,
        });
        await refreshCatalogMetadata();
        showToast(`سئوی دسته‌بندی «${selectedCategory.label}» ذخیره شد.`, 'success');
      } else if (targetType === 'brand' && selectedBrand) {
        await adminApi.saveBrand({
          ...selectedBrand,
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          descriptionFa: descriptionFa.trim(),
          seoContentFa: seoContentFa.trim(),
          noindex,
        });
        await refreshCatalogMetadata();
        showToast(`سئوی برند «${selectedBrand.labelFa || selectedBrand.name}» ذخیره شد.`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات سئو.', 'error');
    } finally {
      setEntitySaving(false);
    }
  };

  const previewUrl = useMemo(() => {
    const cleanOrigin = (seoForm.organization?.url || SITE_ORIGIN).replace(/\/+$/, '');
    if (targetType === 'product') return `${cleanOrigin}/product/${entitySlug || 'product-slug'}`;
    if (targetType === 'category') return `${cleanOrigin}/category/${entitySlug || 'category-slug'}`;
    return `${cleanOrigin}/brand/${entitySlug || 'brand-slug'}`;
  }, [entitySlug, seoForm.organization?.url, targetType]);

  const previewTitle = useMemo(() => {
    if (seoTitle.trim()) return seoTitle.trim();
    if (targetType === 'product' && selectedProduct) {
      return `${selectedProduct.nameFa} | ${seoForm.organization?.name || 'فروشگاه موبایل امیر'}`;
    }
    if (targetType === 'category' && selectedCategory) {
      return `خرید ${selectedCategory.label} اصل | ${seoForm.organization?.name || 'فروشگاه موبایل امیر'}`;
    }
    if (targetType === 'brand' && selectedBrand) {
      return `محصولات ${selectedBrand.labelFa || selectedBrand.name} | ${seoForm.organization?.name || 'فروشگاه موبایل امیر'}`;
    }
    return seoForm.siteTitle;
  }, [
    selectedBrand,
    selectedCategory,
    selectedProduct,
    seoForm.organization?.name,
    seoForm.siteTitle,
    seoTitle,
    targetType,
  ]);

  const previewDescription = useMemo(() => {
    if (seoDescription.trim()) return seoDescription.trim();
    if (descriptionFa.trim()) return descriptionFa.trim().slice(0, 160);
    return seoForm.siteDescription;
  }, [descriptionFa, seoDescription, seoForm.siteDescription]);

  const filteredAuditIssues = useMemo(() => {
    if (auditFilter === 'all') return auditIssues;
    return auditIssues.filter((issue) => issue.severity === auditFilter);
  }, [auditFilter, auditIssues]);

  const handleJumpToAuditIssue = (issue: SeoAuditIssue) => {
    if (issue.entityType === 'settings') {
      setSubTab('settings');
      return;
    }
    setSearchTerm('');
    setTargetType(issue.entityType);
    setSelectedId(issue.entityId);
    setSubTab('editor');
  };

  return (
    <div className="space-y-6">
      {/* Header & Subtabs */}
      <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E8EE] dark:border-[#242E3E]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F0F4F8]">مدیریت سئو و بهینه‌سازی موتورهای جستجو</h2>
              <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5">
                پیکربندی عنوان و متا، اتصال Search Console و Analytics، ریدایرکت‌ها، Core Web Vitals و تولید محتوای هوشمند
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#334155] dark:text-[#B4BECC] hover:border-[#CBD5E1] dark:hover:border-[#3A475E] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Sitemap.xml</span>
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#334155] dark:text-[#B4BECC] hover:border-[#CBD5E1] dark:hover:border-[#3A475E] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Robots.txt</span>
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-4">
          {[
            { id: 'settings' as SeoSubTab, label: 'تنظیمات عمومی، اتصال گوگل و ریدایرکت', icon: Globe },
            { id: 'editor' as SeoSubTab, label: 'ویرایش سئو و تولید محتوای هوشمند', icon: Sparkles },
            { id: 'vitals' as SeoSubTab, label: 'Core Web Vitals', icon: Activity },
            { id: 'audit' as SeoSubTab, label: 'ممیزی فنی سئو', icon: FileSearch },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#1453D6] text-white border-[#1453D6]'
                    : 'bg-[#F7F8FA] dark:bg-[#10151E] text-[#4A5464] dark:text-[#B4BECC] border-[#E4E8EE] dark:border-[#242E3E] hover:bg-white dark:hover:bg-[#1C2432]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.5} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tab 1: Global Settings, GSC/GA4, Organization Schema, Robots & Redirects */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveGlobalSettings} className="space-y-6">
          <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F0F4F8]">تنظیمات پایه سئو و اتصال ابزارهای گوگل</h3>
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5">
                  تایید مالکیت در Google Search Console، رهگیری بازدید در Google Analytics 4 و اطلاعات پیش‌فرض اشتراک‌گذاری
                </p>
              </div>
              {settingsLoading && (
                <span className="text-xs text-[#64748B] dark:text-[#8E99AA]">در حال بارگذاری...</span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1.5">
                  عنوان پیش‌فرض سایت (Title)
                </label>
                <input
                  type="text"
                  value={seoForm.siteTitle}
                  onChange={(e) => setSeoForm((p) => ({ ...p, siteTitle: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1.5">
                  توضیحات متای پیش‌فرض (Meta Description)
                </label>
                <textarea
                  rows={2}
                  value={seoForm.siteDescription}
                  onChange={(e) => setSeoForm((p) => ({ ...p, siteDescription: e.target.value }))}
                  className="w-full p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1.5">
                  کد تایید Google Search Console
                </label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="google-site-verification token"
                  value={seoForm.googleSearchConsoleVerification}
                  onChange={(e) =>
                    setSeoForm((p) => ({
                      ...p,
                      googleSearchConsoleVerification: e.target.value,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] font-mono focus:outline-none focus:border-[#1453D6]"
                />
                <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA] mt-1">
                  مقدار متای <code>google-site-verification</code> را وارد کنید تا در تگ head کل سایت اعمال شود.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1.5">
                  شناسه تحلیلگر بازدید Google Analytics (GA4)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="G-XXXXXXXXXX"
                  value={seoForm.googleAnalyticsId}
                  onChange={(e) =>
                    setSeoForm((p) => ({ ...p, googleAnalyticsId: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] font-mono focus:outline-none focus:border-[#1453D6]"
                />
                <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA] mt-1">
                  پشتیبانی خودکار از رویدادهای بازدید صفحه و افزودن به سبد خرید (gtag.js).
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1.5">
                  تصویر پیش‌فرض Open Graph و Twitter Card
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={seoForm.defaultOgImage}
                  onChange={(e) => setSeoForm((p) => ({ ...p, defaultOgImage: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] font-mono focus:outline-none focus:border-[#1453D6]"
                />
              </div>
            </div>
          </section>

          {/* Organization Schema + Robots.txt */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F0F4F8]">داده‌های ساختاریافته فروشگاه (Organization Schema)</h3>
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5">
                  مشخصات رسمی فروشگاه برای نمایش در اسکیمای MobilePhoneStore و نتایج گوگل
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">نام فارسی فروشگاه</label>
                  <input
                    type="text"
                    value={seoForm.organization.name}
                    onChange={(e) =>
                      setSeoForm((p) => ({
                        ...p,
                        organization: { ...p.organization, name: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">نام انگلیسی</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={seoForm.organization.alternateName || ''}
                    onChange={(e) =>
                      setSeoForm((p) => ({
                        ...p,
                        organization: { ...p.organization, alternateName: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">تلفن تماس</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={seoForm.organization.phone}
                    onChange={(e) =>
                      setSeoForm((p) => ({
                        ...p,
                        organization: { ...p.organization, phone: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">ایمیل پشتیبانی</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={seoForm.organization.email || ''}
                    onChange={(e) =>
                      setSeoForm((p) => ({
                        ...p,
                        organization: { ...p.organization, email: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">آدرس دامنه اصلی</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={seoForm.organization.url}
                    onChange={(e) =>
                      setSeoForm((p) => ({
                        ...p,
                        organization: { ...p.organization, url: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">نشانی فروشگاه</label>
                  <input
                    type="text"
                    value={seoForm.organization.addressFa || ''}
                    onChange={(e) =>
                      setSeoForm((p) => ({
                        ...p,
                        organization: { ...p.organization, addressFa: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8]"
                  />
                </div>
              </div>
            </section>

            <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F0F4F8]">مسیرهای مسدود در Robots.txt</h3>
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5">
                  هر مسیر غیرضروری را در یک خط جدا وارد کنید تا خزنده‌های جستجوگر آن‌ها را ایندکس نکنند
                </p>
              </div>
              <textarea
                rows={8}
                dir="ltr"
                value={disallowText}
                onChange={(e) => setDisallowText(e.target.value)}
                placeholder="/account&#10;/cart&#10;/checkout"
                className="w-full p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm font-mono text-[#0F172A] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]"
              />
              <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">
                صفحات کاربری، سبد خرید، تسویه‌حساب و نتایج جستجوی داخلی علاوه بر robots.txt با هدر{' '}
                <code dir="ltr">X-Robots-Tag: noindex, nofollow</code> نیز محافظت می‌شوند.
              </p>
            </section>
          </div>

          {/* Redirect Manager */}
          <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.6} />
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F0F4F8]">مدیریت ریدایرکت آدرس‌ها (301 / 302)</h3>
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5">
                  ریدایرکت‌های استاندارد مسیرهای قدیمی به مسیر جدید به‌طور خودکار فعال است؛ از اینجا ریدایرکت‌های اختصاصی اضافه کنید
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-[#F7F8FA] dark:bg-[#10151E] p-3.5 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E]">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-medium text-[#4A5464] dark:text-[#B4BECC] mb-1">مسیر مبدا (قدیمی)</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="/old-phone-url"
                  value={newRedirectFrom}
                  onChange={(e) => setNewRedirectFrom(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-mono text-[#0F172A] dark:text-[#F0F4F8]"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[11px] font-medium text-[#4A5464] dark:text-[#B4BECC] mb-1">مسیر مقصد (جدید)</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="/product/iphone-16-pro-max"
                  value={newRedirectTo}
                  onChange={(e) => setNewRedirectTo(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-mono text-[#0F172A] dark:text-[#F0F4F8]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-[#4A5464] dark:text-[#B4BECC] mb-1">کد وضعیت</label>
                <select
                  value={newRedirectCode}
                  onChange={(e) => setNewRedirectCode(Number(e.target.value) === 302 ? 302 : 301)}
                  className="w-full h-10 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#0F172A] dark:text-[#F0F4F8]"
                >
                  <option value={301}>301 دائمی</option>
                  <option value={302}>302 موقت</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddRedirect}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#1453D6] dark:border-[#5C93FF] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#EEF3FC] dark:hover:bg-[#1B2B4A] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
                  <span>افزودن</span>
                </button>
              </div>
            </div>

            {seoForm.redirects.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-[#8E99AA] py-2">
                هنوز ریدایرکت اختصاصی ثبت نشده است.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#E4E8EE] dark:border-[#242E3E] rounded-xl">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#F7F8FA] dark:bg-[#10151E] text-[#4A5464] dark:text-[#B4BECC] border-b border-[#E4E8EE] dark:border-[#242E3E]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">مبدا</th>
                      <th className="py-2.5 px-3 font-medium">مقصد</th>
                      <th className="py-2.5 px-3 font-medium">نوع</th>
                      <th className="py-2.5 px-3 font-medium">وضعیت</th>
                      <th className="py-2.5 px-3 font-medium text-left">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8EE] dark:divide-[#242E3E]">
                    {seoForm.redirects.map((rule) => (
                      <tr key={rule.id} className="bg-white dark:bg-[#141A24]">
                        <td className="py-2.5 px-3 font-mono text-[#0F172A] dark:text-[#F0F4F8]" dir="ltr">
                          {rule.fromPath}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#1453D6] dark:text-[#93B4F5]" dir="ltr">
                          {rule.toPath}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[#0F172A] dark:text-[#F0F4F8]">{formatDigits(rule.statusCode, numeralMode)}</td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleRedirect(rule.id)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                              rule.isActive
                                ? 'bg-emerald-50 dark:bg-[#052E1C] text-emerald-700 dark:text-[#6CE9A6] border-emerald-200 dark:border-[#0B5E39]'
                                : 'bg-[#F7F8FA] dark:bg-[#10151E] text-[#64748B] dark:text-[#8E99AA] border-[#E4E8EE] dark:border-[#242E3E]'
                            }`}
                          >
                            {rule.isActive ? 'فعال' : 'غیرفعال'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-left">
                          <button
                            type="button"
                            onClick={() => handleDeleteRedirect(rule.id)}
                            aria-label="حذف ریدایرکت"
                            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-red-600 dark:text-[#FDA29B] hover:bg-red-50 dark:hover:bg-[#2F1517] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={settingsSaving}
                className="h-10 px-5 rounded-xl bg-[#1453D6] text-white text-xs font-medium inline-flex items-center gap-2 hover:bg-[#1145B5] disabled:opacity-60 transition-colors"
              >
                <Save className="w-4 h-4" strokeWidth={1.6} />
                <span>{settingsSaving ? 'در حال ذخیره...' : 'ذخیره تنظیمات سئو و ریدایرکت‌ها'}</span>
              </button>
            </div>
          </section>
        </form>
      )}

      {/* Tab 2: Entity SEO Metadata Editor + Gemini AI Copy Generator */}
      {subTab === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Selector Column */}
          <aside className="lg:col-span-4 bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 space-y-4">
            <div className="grid grid-cols-3 gap-1.5 bg-[#F7F8FA] dark:bg-[#10151E] p-1 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E]">
              {[
                { id: 'product' as EditorTargetType, label: 'محصولات' },
                { id: 'category' as EditorTargetType, label: 'دسته‌بندی‌ها' },
                { id: 'brand' as EditorTargetType, label: 'برندها' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={targetType === item.id}
                  onClick={() => {
                    setTargetType(item.id);
                    setSearchTerm('');
                    setSelectedId('');
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                    targetType === item.id
                      ? 'bg-white dark:bg-[#141A24] text-[#1453D6] dark:text-[#93B4F5] border border-[#E4E8EE] dark:border-[#242E3E]'
                      : 'text-[#64748B] dark:text-[#8E99AA] hover:text-[#0F172A] dark:hover:text-[#F0F4F8]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] dark:text-[#8E99AA] absolute right-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
              <input
                type="text"
                placeholder="جستجو بر اساس نام یا اسلاگ..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="جستجو در موارد سئو"
                className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#0F172A] dark:text-[#F0F4F8] placeholder:text-[#737E8F] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
              />
            </div>

            <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-0.5">
              {targetType === 'product' &&
                filteredProducts.map((p) => {
                  const active = p.id === selectedId;
                  const hasCustom = Boolean(p.seoTitle?.trim() && p.seoDescription?.trim());
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedId(p.id)}
                      className={`w-full text-right p-2.5 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] border-[#BFD3FA] dark:border-[#2A4270]'
                          : 'bg-white dark:bg-[#141A24] border-[#E4E8EE] dark:border-[#242E3E] hover:bg-[#F7F8FA] dark:hover:bg-[#10151E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#0F172A] dark:text-[#F0F4F8] line-clamp-1">
                          {p.nameFa}
                        </span>
                        <span
                          className={`text-[10px] shrink-0 ${
                            hasCustom ? 'text-emerald-700 dark:text-[#6CE9A6]' : 'text-[#94A3B8] dark:text-[#8E99AA]'
                          }`}
                        >
                          {hasCustom ? 'تکمیل' : 'خودکار'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] dark:text-[#8E99AA] mt-0.5 truncate" dir="ltr">
                        /product/{p.slug}
                      </div>
                    </button>
                  );
                })}

              {targetType === 'category' &&
                filteredCategories.map((c) => {
                  const active = c.id === selectedId;
                  const hasCustom = Boolean(c.seoTitle?.trim() && c.seoDescription?.trim());
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full text-right p-2.5 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] border-[#BFD3FA] dark:border-[#2A4270]'
                          : 'bg-white dark:bg-[#141A24] border-[#E4E8EE] dark:border-[#242E3E] hover:bg-[#F7F8FA] dark:hover:bg-[#10151E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#0F172A] dark:text-[#F0F4F8] line-clamp-1">
                          {c.label}
                        </span>
                        <span
                          className={`text-[10px] shrink-0 ${
                            hasCustom ? 'text-emerald-700 dark:text-[#6CE9A6]' : 'text-[#94A3B8] dark:text-[#8E99AA]'
                          }`}
                        >
                          {hasCustom ? 'تکمیل' : 'خودکار'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] dark:text-[#8E99AA] mt-0.5 truncate" dir="ltr">
                        /category/{c.slug}
                      </div>
                    </button>
                  );
                })}

              {targetType === 'brand' &&
                filteredBrands.map((b) => {
                  const active = b.id === selectedId;
                  const hasCustom = Boolean(b.seoTitle?.trim() && b.seoDescription?.trim());
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedId(b.id)}
                      className={`w-full text-right p-2.5 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] border-[#BFD3FA] dark:border-[#2A4270]'
                          : 'bg-white dark:bg-[#141A24] border-[#E4E8EE] dark:border-[#242E3E] hover:bg-[#F7F8FA] dark:hover:bg-[#10151E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#0F172A] dark:text-[#F0F4F8] line-clamp-1">
                          {b.labelFa || b.name}
                        </span>
                        <span
                          className={`text-[10px] shrink-0 ${
                            hasCustom ? 'text-emerald-700 dark:text-[#6CE9A6]' : 'text-[#94A3B8] dark:text-[#8E99AA]'
                          }`}
                        >
                          {hasCustom ? 'تکمیل' : 'خودکار'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] dark:text-[#8E99AA] mt-0.5 truncate" dir="ltr">
                        /brand/{b.slug || b.id}
                      </div>
                    </button>
                  );
                })}
            </div>
          </aside>

          {/* Form + SERP Preview Column */}
          <form
            onSubmit={handleSaveEntitySeo}
            className="lg:col-span-8 bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E8EE] dark:border-[#242E3E]">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F0F4F8]">
                  {targetType === 'product' && (selectedProduct?.nameFa || 'انتخاب محصول')}
                  {targetType === 'category' && (selectedCategory?.label || 'انتخاب دسته‌بندی')}
                  {targetType === 'brand' &&
                    (selectedBrand?.labelFa || selectedBrand?.name || 'انتخاب برند')}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA] font-mono mt-0.5" dir="ltr">
                  {previewUrl}
                </p>
              </div>

              <button
                type="button"
                onClick={handleGenerateAiCopy}
                disabled={aiGenerating || (!selectedProduct && !selectedCategory && !selectedBrand)}
                className="h-10 px-3.5 rounded-xl bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#BFD3FA] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E1EBFA] dark:hover:bg-[#243963] disabled:opacity-60 transition-colors shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>
                  {aiGenerating ? 'در حال تولید محتوای سئو...' : 'تولید محتوای سئویی هوشمند'}
                </span>
              </button>
            </div>

            {/* Live Google SERP Preview */}
            <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] space-y-1">
              <div className="text-[11px] text-[#64748B] dark:text-[#8E99AA] mb-1">پیش‌نمایش در نتایج جستجوی گوگل</div>
              <div className="text-xs text-emerald-700 dark:text-[#6CE9A6] font-mono truncate" dir="ltr">
                {previewUrl}
              </div>
              <div className="text-sm font-medium text-[#1A0DAB] dark:text-[#93B4F5] leading-snug line-clamp-1">
                {previewTitle}
              </div>
              <p className="text-xs text-[#475569] dark:text-[#B4BECC] leading-relaxed line-clamp-2">
                {previewDescription}
              </p>
            </div>

            {focusKeywords.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#64748B] dark:text-[#8E99AA]">کلمات کلیدی پیشنهادی{aiModelUsed ? ` (${aiModelUsed})` : ''}:</span>
                {focusKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2.5 py-1 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-[#334155] dark:text-[#B4BECC]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-4">
              {targetType === 'product' && (
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">
                    آدرس استاندارد محصول (Slug)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={entitySlug}
                    onChange={(e) => setEntitySlug(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm font-mono text-[#0F172A] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-[#334155] dark:text-[#B4BECC]">عنوان سئو (SEO Title)</label>
                  <span
                    className={`text-[11px] tabular-nums ${
                      seoTitle.trim().length > 65 ? 'text-amber-700 dark:text-[#FBBF24]' : 'text-[#64748B] dark:text-[#8E99AA]'
                    }`}
                  >
                    {formatDigits(seoTitle.trim().length, numeralMode)} / {formatDigits(65, numeralMode)} کاراکتر
                  </span>
                </div>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="در صورت خالی بودن، عنوان استاندارد خودکار تولید می‌شود"
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] placeholder:text-[#737E8F] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-[#334155] dark:text-[#B4BECC]">
                    توضیحات متا (Meta Description)
                  </label>
                  <span
                    className={`text-[11px] tabular-nums ${
                      seoDescription.trim().length > 165 ? 'text-amber-700 dark:text-[#FBBF24]' : 'text-[#64748B] dark:text-[#8E99AA]'
                    }`}
                  >
                    {formatDigits(seoDescription.trim().length, numeralMode)} / {formatDigits(160, numeralMode)} کاراکتر
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder="توضیح مختصر و جذاب برای نمایش در صفحه نتایج گوگل (۱۲۰ تا ۱۶۰ کاراکتر)"
                  className="w-full p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] placeholder:text-[#737E8F] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">
                  {targetType === 'category'
                    ? 'محتوای راهنمای خرید سئویی دسته‌بندی'
                    : targetType === 'brand'
                    ? 'معرفی کوتاه برند'
                    : 'معرفی سئویی محصول'}
                </label>
                <textarea
                  rows={4}
                  value={descriptionFa}
                  onChange={(e) => setDescriptionFa(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] leading-relaxed focus:outline-none focus:border-[#1453D6]"
                />
              </div>

              {targetType === 'product' && (
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">
                    متن جایگزین تصویر شاخص (Image Alt)
                  </label>
                  <input
                    type="text"
                    value={imageAlt}
                    onChange={(e) => setImageAlt(e.target.value)}
                    placeholder="توضیح دقیق تصویر کالا برای گوگل ایمیج و دسترسی‌پذیری"
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] placeholder:text-[#737E8F] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
              )}

              {targetType === 'brand' && (
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#B4BECC] mb-1">
                    محتوای تخصصی سئوی صفحه برند
                  </label>
                  <textarea
                    rows={4}
                    value={seoContentFa}
                    onChange={(e) => setSeoContentFa(e.target.value)}
                    placeholder="متن تخصصی راهنمای خرید محصولات این برند..."
                    className="w-full p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-sm text-[#0F172A] dark:text-[#F0F4F8] leading-relaxed placeholder:text-[#737E8F] dark:placeholder:text-[#8E99AA] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={noindex}
                  onChange={(e) => setNoindex(e.target.checked)}
                  className="w-4 h-4 accent-[#1453D6] rounded"
                />
                <span className="text-xs text-[#334155] dark:text-[#B4BECC]">
                  جلوگیری از ایندکس این صفحه در گوگل (noindex) و حذف از Sitemap.xml
                </span>
              </label>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E4E8EE] dark:border-[#242E3E]">
              <button
                type="submit"
                disabled={entitySaving || (!selectedProduct && !selectedCategory && !selectedBrand)}
                className="h-10 px-5 rounded-xl bg-[#1453D6] text-white text-xs font-medium inline-flex items-center gap-2 hover:bg-[#1145B5] disabled:opacity-60 transition-colors"
              >
                <Save className="w-4 h-4" strokeWidth={1.6} />
                <span>{entitySaving ? 'در حال ذخیره...' : 'ذخیره اطلاعات سئو'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 3: Core Web Vitals Monitor */}
      {subTab === 'vitals' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F0F4F8]">پایش شاخص‌های حیاتی وب (Core Web Vitals)</h3>
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5 tabular-nums">
                  اندازه‌گیری واقعی LCP، INP، CLS، FCP و TTFB از مرورگر بازدیدکنندگان ({formatDigits(vitalsTotal, numeralMode)} نمونه ثبت‌شده)
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadVitals()}
                disabled={vitalsLoading}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#334155] dark:text-[#B4BECC] inline-flex items-center gap-1.5 hover:bg-white dark:hover:bg-[#1C2432] transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${vitalsLoading ? 'animate-spin motion-reduce:animate-none' : ''}`} strokeWidth={1.6} />
                <span>به‌روزرسانی داده‌ها</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {vitalsSummary.map((item) => (
                <div
                  key={item.name}
                  className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F172A] dark:text-[#F0F4F8]">{item.labelFa}</span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-lg border ${getRatingBadgeClass(
                        item.latestRating
                      )}`}
                    >
                      {getRatingLabel(item.latestRating)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">صدک {formatDigits(75, numeralMode)} (p75)</div>
                      <div className="text-xl font-bold text-[#0F172A] dark:text-[#F0F4F8] tabular-nums mt-0.5" dir="ltr">
                        {formatMetricValue(item.name, item.p75Value, item.unit, numeralMode)}
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">آخرین نمونه</div>
                      <div className="text-xs font-medium text-[#334155] dark:text-[#B4BECC] tabular-nums mt-0.5" dir="ltr">
                        {formatMetricValue(item.name, item.latestValue, item.unit, numeralMode)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#8E99AA] pt-2 border-t border-[#E4E8EE] dark:border-[#242E3E]">
                    <span>حد مطلوب: {formatMetricValue(item.name, item.thresholds.good, item.unit, numeralMode)}</span>
                    <span className="tabular-nums">{formatDigits(item.sampleCount, numeralMode)} نمونه</span>
                  </div>
                </div>
              ))}
            </div>

            {vitalsSamples.length > 0 && (
              <div className="overflow-x-auto border border-[#E4E8EE] dark:border-[#242E3E] rounded-xl">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#F7F8FA] dark:bg-[#10151E] text-[#4A5464] dark:text-[#B4BECC] border-b border-[#E4E8EE] dark:border-[#242E3E]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">شاخص</th>
                      <th className="py-2.5 px-3 font-medium">مقدار</th>
                      <th className="py-2.5 px-3 font-medium">وضعیت</th>
                      <th className="py-2.5 px-3 font-medium">مسیر صفحه</th>
                      <th className="py-2.5 px-3 font-medium">دستگاه</th>
                      <th className="py-2.5 px-3 font-medium">زمان ثبت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8EE] dark:divide-[#242E3E]">
                    {vitalsSamples.slice(0, 15).map((sample) => (
                      <tr key={sample.id} className="bg-white dark:bg-[#141A24]">
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#0F172A] dark:text-[#F0F4F8]">
                          {sample.name}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[#0F172A] dark:text-[#F0F4F8]" dir="ltr">
                          {formatMetricValue(
                            sample.name,
                            sample.value,
                            CWV_THRESHOLDS[sample.name]?.unit || '',
                            numeralMode
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-lg border ${getRatingBadgeClass(
                              sample.rating
                            )}`}
                          >
                            {getRatingLabel(sample.rating)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#4A5464] dark:text-[#B4BECC]" dir="ltr">
                          {sample.path}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748B] dark:text-[#8E99AA]">
                          {sample.deviceType === 'mobile' ? 'موبایل' : 'دسکتاپ'}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748B] dark:text-[#8E99AA] tabular-nums">
                          {formatPersianDate(sample.recordedAt, numeralMode)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 4: Technical SEO Audit */}
      {subTab === 'audit' && (
        <section className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F0F4F8]">ممیزی فنی سئوی فروشگاه</h3>
              <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5">
                بررسی خودکار اسلاگ‌های تکراری، طول عنوان و متا، تصاویر شاخص و اتصال ابزارهای گوگل
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAudit()}
              disabled={auditLoading}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#334155] dark:text-[#B4BECC] inline-flex items-center gap-1.5 hover:bg-white dark:hover:bg-[#1C2432] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin motion-reduce:animate-none' : ''}`} strokeWidth={1.6} />
              <span>اجرای مجدد ممیزی</span>
            </button>
          </div>

          {auditSummary && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E]">
                <div className="text-xs text-[#64748B] dark:text-[#8E99AA]">کل صفحات بررسی‌شده</div>
                <div className="text-lg font-bold text-[#0F172A] dark:text-[#F0F4F8] tabular-nums mt-1">
                  {formatDigits(auditSummary.totalChecked, numeralMode)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-[#2F1517] border border-red-200 dark:border-[#7A271A]">
                <div className="text-xs text-red-700 dark:text-[#FDA29B]">خطاهای بحرانی</div>
                <div className="text-lg font-bold text-red-700 dark:text-[#FDA29B] tabular-nums mt-1">
                  {formatDigits(auditSummary.errorsCount, numeralMode)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-[#2C1E10] border border-amber-200 dark:border-[#6B3A14]">
                <div className="text-xs text-amber-800 dark:text-[#FBBF24]">پیشنهادهای بهبود</div>
                <div className="text-lg font-bold text-amber-800 dark:text-[#FBBF24] tabular-nums mt-1">
                  {formatDigits(auditSummary.warningsCount, numeralMode)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-[#052E1C] border border-emerald-200 dark:border-[#0B5E39]">
                <div className="text-xs text-emerald-700 dark:text-[#6CE9A6]">محصولات با سئوی اختصاصی</div>
                <div className="text-lg font-bold text-emerald-700 dark:text-[#6CE9A6] tabular-nums mt-1">
                  {formatDigits(auditSummary.customProductSeoCount, numeralMode)}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all' as const, label: `همه موارد (${formatDigits(auditIssues.length, numeralMode)})` },
              {
                id: 'error' as const,
                label: `خطاها (${formatDigits(auditIssues.filter((i) => i.severity === 'error').length, numeralMode)})`,
              },
              {
                id: 'warning' as const,
                label: `هشدارها (${formatDigits(auditIssues.filter((i) => i.severity === 'warning').length, numeralMode)})`,
              },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={auditFilter === f.id}
                onClick={() => setAuditFilter(f.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                  auditFilter === f.id
                    ? 'bg-[#1453D6] text-white border-[#1453D6]'
                    : 'bg-[#F7F8FA] dark:bg-[#10151E] text-[#4A5464] dark:text-[#B4BECC] border-[#E4E8EE] dark:border-[#242E3E]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredAuditIssues.length === 0 ? (
            <div className="p-6 rounded-xl bg-emerald-50 dark:bg-[#052E1C] border border-emerald-200 dark:border-[#0B5E39] flex items-center gap-3 text-emerald-800 dark:text-[#6CE9A6] text-xs font-medium">
              <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={1.6} />
              <span>هیچ موردی در این دسته یافت نشد. وضعیت سئوی صفحات عالی است.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAuditIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    {issue.severity === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-red-600 dark:text-[#FDA29B] mt-0.5 shrink-0" strokeWidth={1.7} />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-[#FBBF24] mt-0.5 shrink-0" strokeWidth={1.7} />
                    )}
                    <div>
                      <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F0F4F8]">
                        {issue.entityLabel}
                        <span className="mx-2 text-[#94A3B8]">•</span>
                        <span className="font-mono text-[11px] text-[#64748B] dark:text-[#8E99AA]" dir="ltr">
                          {issue.path}
                        </span>
                      </div>
                      <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] mt-0.5">{issue.message}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJumpToAuditIssue(issue)}
                    className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#1453D6] dark:text-[#93B4F5] hover:border-[#1453D6] transition-colors shrink-0 self-end sm:self-center"
                  >
                    ویرایش سئو
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
