import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { resolveProductImage } from '../../data/catalog';
import { adminApi } from '../../lib/authApi';
import type { HomeSlideItem, Product } from '../../types/store';
import {
  buildSlideDraftFromProduct,
  resolveHomeSlidesForStorefront,
} from '../../utils/homeSlider';
import { formatToman, toPersianDigits } from '../../utils/storeLogic';

interface SlideFormState {
  id: string;
  productId: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  image: string;
  discountBadge: string;
  captionTitle: string;
  captionSub: string;
  sortOrder: number;
  isActive: boolean;
}

function slideToFormState(slide: HomeSlideItem): SlideFormState {
  return {
    id: slide.id,
    productId: slide.productId || '',
    badge: slide.badge || '',
    title: slide.title || '',
    subtitle: slide.subtitle || '',
    ctaLabel: slide.ctaLabel || '',
    ctaHref: slide.ctaHref || '',
    secondaryLabel: slide.secondaryLabel || '',
    secondaryHref: slide.secondaryHref || '',
    image: slide.image || '',
    discountBadge: slide.discountBadge || '',
    captionTitle: slide.captionTitle || '',
    captionSub: slide.captionSub || '',
    sortOrder: slide.sortOrder ?? 1,
    isActive: slide.isActive !== false,
  };
}

function emptyFormState(nextOrder: number): SlideFormState {
  return {
    id: '',
    productId: '',
    badge: '',
    title: '',
    subtitle: '',
    ctaLabel: 'مشاهده محصول',
    ctaHref: '/catalog',
    secondaryLabel: 'مشاهده کاتالوگ',
    secondaryHref: '/catalog',
    image: '',
    discountBadge: '',
    captionTitle: '',
    captionSub: '',
    sortOrder: nextOrder,
    isActive: true,
  };
}

export const AdminHomeSliderManager: React.FC = () => {
  const {
    products,
    setHomeSlides,
    showToast,
    buildHref,
    handleLinkClick,
  } = useStore();

  const [slides, setSlides] = useState<HomeSlideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editorMode, setEditorMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [form, setForm] = useState<SlideFormState>(() => emptyFormState(1));
  const [formError, setFormError] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const syncStorefrontSlides = useCallback(
    (allSlides: HomeSlideItem[]) => {
      const sorted = [...allSlides].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      setSlides(sorted);
      setHomeSlides(sorted.filter((slide) => slide.isActive !== false));
    },
    [setHomeSlides]
  );

  const loadSlides = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminApi.listHomeSlides();
      syncStorefrontSlides(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت لیست اسلایدها.');
    } finally {
      setLoading(false);
    }
  }, [syncStorefrontSlides]);

  useEffect(() => {
    void loadSlides();
  }, [loadSlides]);

  const productIndex = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const sorted = [...products].sort((a, b) => (a.releaseOrder ?? 999) - (b.releaseOrder ?? 999));
    if (!q) return sorted;
    return sorted.filter(
      (p) =>
        p.nameFa.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        (p.modelName || '').toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
    );
  }, [productQuery, products]);

  const selectedProduct = useMemo(
    () => (form.productId ? productIndex.get(form.productId) : undefined),
    [form.productId, productIndex]
  );

  const previewSlide = useMemo(() => {
    const draft: HomeSlideItem = {
      id: form.id || 'preview',
      productId: form.productId || undefined,
      badge: form.badge || '',
      title: form.title || 'عنوان اسلاید نمونه فروشگاه امیر موبایل',
      subtitle: form.subtitle || '',
      ctaLabel: form.ctaLabel || 'مشاهده محصول',
      ctaHref: form.ctaHref || '/catalog',
      secondaryLabel: form.secondaryLabel || 'مشاهده کاتالوگ',
      secondaryHref: form.secondaryHref || '/catalog',
      image: form.image || '',
      discountBadge: form.discountBadge || undefined,
      captionTitle: form.captionTitle || '',
      captionSub: form.captionSub || '',
      sortOrder: form.sortOrder,
      isActive: true,
    };
    return resolveHomeSlidesForStorefront([draft], products, (linked, slide) =>
      resolveProductImage(
        linked?.image,
        linked?.id || slide?.productId || '',
        linked?.brand,
        linked?.category
      )
    )[0];
  }, [form, products]);

  const resolvedListSlides = useMemo(
    () =>
      resolveHomeSlidesForStorefront(
        slides.map((s) => ({ ...s, isActive: true })),
        products,
        (linked, slide) =>
          resolveProductImage(
            linked?.image,
            linked?.id || slide?.productId || '',
            linked?.brand,
            linked?.category
          )
      ),
    [slides, products]
  );

  const resolvedById = useMemo(() => {
    const map = new Map<string, (typeof resolvedListSlides)[number]>();
    for (const item of resolvedListSlides) {
      map.set(item.id, item);
    }
    return map;
  }, [resolvedListSlides]);

  const openCreateForm = () => {
    const nextOrder =
      slides.length > 0 ? Math.max(...slides.map((s) => s.sortOrder ?? 0)) + 1 : 1;
    setForm(emptyFormState(nextOrder));
    setFormError(null);
    setProductQuery('');
    setEditorMode('create');
  };

  const openEditForm = (slide: HomeSlideItem) => {
    setForm(slideToFormState(slide));
    setFormError(null);
    setProductQuery('');
    setEditorMode('edit');
  };

  const closeEditor = () => {
    setEditorMode('closed');
    setFormError(null);
  };

  const applyProductToForm = (productId: string) => {
    const target = productIndex.get(productId);
    if (!target) {
      setForm((prev) => ({ ...prev, productId: '' }));
      return;
    }
    const generated = buildSlideDraftFromProduct(
      target,
      form.sortOrder,
      editorMode === 'edit' ? form.id : undefined
    );
    setForm((prev) => ({
      ...prev,
      productId: target.id,
      badge: generated.badge || '',
      title: generated.title,
      subtitle: generated.subtitle || '',
      ctaLabel: generated.ctaLabel || 'مشاهده محصول',
      ctaHref: generated.ctaHref || `/product/${target.slug}`,
      secondaryLabel: generated.secondaryLabel || 'مشاهده کاتالوگ',
      secondaryHref: generated.secondaryHref || '/catalog',
      image: generated.image || '',
      discountBadge: generated.discountBadge || '',
      captionTitle: generated.captionTitle || '',
      captionSub: '',
    }));
  };

  const handleProductSelectChange = (productId: string) => {
    if (!productId) {
      setForm((prev) => ({ ...prev, productId: '' }));
      return;
    }
    if (editorMode === 'create' || !form.title.trim()) {
      applyProductToForm(productId);
    } else {
      setForm((prev) => ({ ...prev, productId }));
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.title.trim()) {
      setFormError('عنوان اصلی اسلاید نمی‌تواند خالی باشد.');
      return;
    }

    setBusy(true);
    try {
      const payload: Partial<HomeSlideItem> & { title: string } = {
        productId: form.productId.trim() || undefined,
        badge: form.badge.trim(),
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        ctaLabel: form.ctaLabel.trim() || 'مشاهده محصول',
        ctaHref: form.ctaHref.trim() || '/catalog',
        secondaryLabel: form.secondaryLabel.trim() || 'مشاهده کاتالوگ',
        secondaryHref: form.secondaryHref.trim() || '/catalog',
        image: form.image.trim(),
        discountBadge: form.discountBadge.trim(),
        captionTitle: form.captionTitle.trim(),
        captionSub: form.captionSub.trim(),
        sortOrder: Number.isFinite(Number(form.sortOrder)) ? Number(form.sortOrder) : 1,
        isActive: form.isActive,
      };

      if (editorMode === 'edit' && form.id) {
        const res = await adminApi.updateHomeSlide(form.id, payload);
        syncStorefrontSlides(res.slides);
        showToast('تغییرات اسلاید با موفقیت ذخیره شد.', 'success');
      } else {
        const res = await adminApi.createHomeSlide(payload);
        syncStorefrontSlides(res.slides);
        showToast('اسلاید جدید به اسلایدر صفحه اصلی اضافه شد.', 'success');
      }
      setEditorMode('closed');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات اسلاید.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (slide: HomeSlideItem) => {
    setBusy(true);
    try {
      const nextActive = slide.isActive === false;
      const res = await adminApi.updateHomeSlide(slide.id, { isActive: nextActive });
      syncStorefrontSlides(res.slides);
      showToast(
        nextActive ? 'اسلاید در صفحه اصلی فعال شد.' : 'اسلاید در صفحه اصلی مخفی شد.',
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در تغییر وضعیت اسلاید.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveSlide = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= slides.length) return;
    const reordered = [...slides];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const normalized = reordered.map((item, idx) => ({
      ...item,
      sortOrder: idx + 1,
    }));

    setBusy(true);
    try {
      const saved = await adminApi.saveHomeSlides(normalized);
      syncStorefrontSlides(saved);
      showToast('ترتیب نمایش اسلایدها به‌روزرسانی شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در جابه‌جایی اسلاید.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSlide = async (id: string) => {
    setBusy(true);
    try {
      const res = await adminApi.deleteHomeSlide(id);
      syncStorefrontSlides(res.slides);
      setConfirmDeleteId(null);
      if (editorMode === 'edit' && form.id === id) {
        setEditorMode('closed');
      }
      showToast('اسلاید با موفقیت حذف شد.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف اسلاید.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefaults = async () => {
    setBusy(true);
    try {
      const saved = await adminApi.resetHomeSlides();
      syncStorefrontSlides(saved);
      setConfirmResetOpen(false);
      setEditorMode('closed');
      showToast('اسلایدر صفحه اصلی به ۴ محصول پیش‌فرض بازگردانی شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در بازگردانی اسلایدر.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const activeCount = slides.filter((s) => s.isActive !== false).length;

  return (
    <div className="space-y-6" data-testid="admin-home-slider-manager">
      {/* Header */}
      <section className="bg-white rounded-2xl border border-[#E4E8EE] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-semibold text-[#11161E]">
                مدیریت اسلایدر صفحه اصلی
              </h1>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#EEF3FC] border border-[#D4E2FC] text-[#1453D6] text-xs font-medium tabular-nums-fa">
                {toPersianDigits(activeCount)} فعال از {toPersianDigits(slides.length)} اسلاید
              </span>
            </div>
            <p className="text-xs text-[#4A5464] leading-6">
              محصولات ویژه صفحه نخست را انتخاب، ویرایش و اولویت‌بندی کنید. با اتصال اسلاید به یک محصول، قیمت لحظه‌ای و تخفیف آن به‌صورت خودکار به‌روز می‌شود.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={buildHref('/')}
              onClick={(e) => handleLinkClick(e, '/')}
              data-testid="slider-manager-view-home-link"
              className="h-10 px-3.5 rounded-lg bg-[#F7F8FA] hover:bg-[#F1F3F6] border border-[#E4E8EE] text-[#11161E] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
              <span>مشاهده صفحه اصلی</span>
            </a>
            <button
              type="button"
              disabled={busy || loading}
              onClick={() => setConfirmResetOpen((prev) => !prev)}
              data-testid="slider-reset-defaults-trigger"
              className="h-10 px-3.5 rounded-lg bg-[#F7F8FA] hover:bg-[#F1F3F6] border border-[#E4E8EE] text-[#4A5464] hover:text-[#11161E] text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
              <span>بازگردانی ۴ پیش‌فرض</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={openCreateForm}
              data-testid="slider-add-new-btn"
              className="h-10 px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>افزودن اسلاید جدید</span>
            </button>
          </div>
        </div>

        {confirmResetOpen && (
          <div
            data-testid="slider-reset-confirm-box"
            className="p-4 rounded-xl bg-[#FDF1E8] border border-[#F5D6BE] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p className="text-xs text-[#11161E]">
              با بازگردانی، فهرست فعلی اسلایدر به ۴ محصول پیش‌فرض فروشگاه (iPhone 18 Pro Max، Galaxy S26 Ultra، AirPods Pro 3 و Apple Watch Ultra 2) برمی‌گردد.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={handleResetDefaults}
                data-testid="slider-reset-confirm-btn"
                className="h-9 px-4 rounded-lg bg-[#11161E] hover:bg-[#1F2733] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                تایید بازگردانی
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="h-9 px-3 rounded-lg bg-white border border-[#E4E8EE] text-xs font-medium text-[#4A5464]"
              >
                انصراف
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Create / Edit Form + Live Preview */}
      {editorMode !== 'closed' && (
        <section
          data-testid="slider-editor-panel"
          className="bg-white rounded-2xl border border-[#D4E2FC] p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E4E8EE]">
            <div>
              <h2 className="text-base font-semibold text-[#11161E]">
                {editorMode === 'edit' ? 'ویرایش اسلاید صفحه اصلی' : 'ایجاد اسلاید جدید'}
              </h2>
              <p className="text-xs text-[#4A5464] mt-0.5">
                می‌توانید یکی از محصولات کاتالوگ را انتخاب کرده و اطلاعات آن را خودکار پر کنید یا متن و لینک دلخواه بنویسید.
              </p>
            </div>
            <button
              type="button"
              onClick={closeEditor}
              className="h-9 px-3.5 rounded-lg bg-[#F7F8FA] hover:bg-[#F1F3F6] border border-[#E4E8EE] text-xs font-medium text-[#4A5464]"
            >
              بستن فرم
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSaveForm} className="xl:col-span-7 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FEF3F2] border border-[#FECDCA] text-xs font-medium text-[#B42318]"
                >
                  {formError}
                </div>
              )}

              {/* Product Selector Box */}
              <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="slide-product-select" className="text-xs font-semibold text-[#11161E]">
                    اتصال به محصول کاتالوگ (اختیاری)
                  </label>
                  {form.productId && (
                    <button
                      type="button"
                      onClick={() => applyProductToForm(form.productId)}
                      data-testid="slider-autofill-product-btn"
                      className="h-8 px-3 rounded-lg bg-[#EEF3FC] hover:bg-[#DCE7FA] border border-[#D4E2FC] text-[#1453D6] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>پر کردن خودکار از اطلاعات محصول</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5 relative">
                    <Search
                      className="w-4 h-4 text-[#737E8F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.5}
                    />
                    <input
                      type="text"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder="جستجو در محصولات..."
                      aria-label="جستجوی محصول برای اسلاید"
                      data-testid="slider-product-search"
                      className="w-full h-10 pr-9 pl-3 rounded-lg bg-white border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                    />
                  </div>
                  <div className="sm:col-span-7">
                    <select
                      id="slide-product-select"
                      value={form.productId}
                      onChange={(e) => handleProductSelectChange(e.target.value)}
                      data-testid="slider-product-select"
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                    >
                      <option value="">بدون اتصال به محصول (بنر دلخواه)</option>
                      {filteredProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.modelName || p.nameFa} — {formatToman(p.price)} تومان
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedProduct && selectedProduct.images && selectedProduct.images.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] text-[#4A5464]">
                      انتخاب تصویر از گالری محصول:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedProduct.images.slice(0, 6).map((imgUrl, idx) => {
                        const selected = form.image === imgUrl;
                        return (
                          <button
                            key={`${imgUrl}-${idx}`}
                            type="button"
                            onClick={() => setForm((prev) => ({ ...prev, image: imgUrl }))}
                            className={`w-12 h-12 rounded-lg bg-white border overflow-hidden p-1 transition-colors ${
                              selected
                                ? 'border-[#1453D6] ring-2 ring-[#1453D6]/20'
                                : 'border-[#E4E8EE] hover:border-[#C2CAD6]'
                            }`}
                            title={`تصویر ${toPersianDigits(idx + 1)}`}
                          >
                            <img
                              src={imgUrl}
                              alt=""
                              className="w-full h-full object-contain"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="slide-badge" className="text-xs font-medium text-[#11161E] block">
                    برچسب بالای تیتر
                  </label>
                  <input
                    id="slide-badge"
                    type="text"
                    dir="auto"
                    value={form.badge}
                    onChange={(e) => setForm((prev) => ({ ...prev, badge: e.target.value }))}
                    placeholder="مثال: پرچمدار جدید اپل · نسخه ZAA"
                    data-testid="slider-input-badge"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="slide-discount" className="text-xs font-medium text-[#11161E] block">
                    نشان تخفیف / برچسب کارت
                  </label>
                  <input
                    id="slide-discount"
                    type="text"
                    dir="auto"
                    value={form.discountBadge}
                    onChange={(e) => setForm((prev) => ({ ...prev, discountBadge: e.target.value }))}
                    placeholder="در صورت خالی ماندن، از تخفیف محصول خوانده می‌شود"
                    data-testid="slider-input-discount"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="slide-title" className="text-xs font-medium text-[#11161E] block">
                  عنوان اصلی اسلاید <span className="text-[#B42318]">*</span>
                </label>
                <input
                  id="slide-title"
                  type="text"
                  dir="auto"
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="عنوان شاخص اسلاید را بنویسید"
                  data-testid="slider-input-title"
                  className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs sm:text-sm text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="slide-subtitle" className="text-xs font-medium text-[#11161E] block">
                  توضیح کوتاه اسلاید
                </label>
                <textarea
                  id="slide-subtitle"
                  rows={2}
                  dir="auto"
                  value={form.subtitle}
                  onChange={(e) => setForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                  placeholder="مشخصات کلیدی، گارانتی و نکات مهم محصول..."
                  data-testid="slider-input-subtitle"
                  className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="slide-cta-label" className="text-xs font-medium text-[#11161E] block">
                    متن دکمه اصلی
                  </label>
                  <input
                    id="slide-cta-label"
                    type="text"
                    dir="auto"
                    value={form.ctaLabel}
                    onChange={(e) => setForm((prev) => ({ ...prev, ctaLabel: e.target.value }))}
                    data-testid="slider-input-cta-label"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="slide-cta-href" className="text-xs font-medium text-[#11161E] block">
                    لینک دکمه اصلی
                  </label>
                  <input
                    id="slide-cta-href"
                    type="text"
                    dir="ltr"
                    value={form.ctaHref}
                    onChange={(e) => setForm((prev) => ({ ...prev, ctaHref: e.target.value }))}
                    placeholder="/product/iphone-18-pro-max-zaa-256"
                    data-testid="slider-input-cta-href"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-left text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="slide-sec-label" className="text-xs font-medium text-[#11161E] block">
                    متن دکمه دوم
                  </label>
                  <input
                    id="slide-sec-label"
                    type="text"
                    dir="auto"
                    value={form.secondaryLabel}
                    onChange={(e) => setForm((prev) => ({ ...prev, secondaryLabel: e.target.value }))}
                    data-testid="slider-input-secondary-label"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="slide-sec-href" className="text-xs font-medium text-[#11161E] block">
                    لینک دکمه دوم
                  </label>
                  <input
                    id="slide-sec-href"
                    type="text"
                    dir="ltr"
                    value={form.secondaryHref}
                    onChange={(e) => setForm((prev) => ({ ...prev, secondaryHref: e.target.value }))}
                    placeholder="/catalog?cat=phones"
                    data-testid="slider-input-secondary-href"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-left text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="slide-image" className="text-xs font-medium text-[#11161E] block">
                  آدرس تصویر اسلاید (اختیاری؛ خالی بماند تصویر محصول متصل نمایش داده می‌شود)
                </label>
                <input
                  id="slide-image"
                  type="text"
                  dir="ltr"
                  value={form.image}
                  onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
                  placeholder="https://..."
                  data-testid="slider-input-image"
                  className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-left text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="slide-caption-title" className="text-xs font-medium text-[#11161E] block">
                    تیتر باکس تصویر
                  </label>
                  <input
                    id="slide-caption-title"
                    type="text"
                    dir="auto"
                    value={form.captionTitle}
                    onChange={(e) => setForm((prev) => ({ ...prev, captionTitle: e.target.value }))}
                    data-testid="slider-input-caption-title"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="slide-caption-sub" className="text-xs font-medium text-[#11161E] block">
                    زیرعنوان باکس (خالی = قیمت زنده)
                  </label>
                  <input
                    id="slide-caption-sub"
                    type="text"
                    dir="auto"
                    value={form.captionSub}
                    onChange={(e) => setForm((prev) => ({ ...prev, captionSub: e.target.value }))}
                    placeholder="خودکار از قیمت محصول"
                    data-testid="slider-input-caption-sub"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="slide-sort-order" className="text-xs font-medium text-[#11161E] block">
                    ترتیب نمایش
                  </label>
                  <input
                    id="slide-sort-order"
                    type="number"
                    min={1}
                    max={99}
                    dir="ltr"
                    value={form.sortOrder}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sortOrder: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    data-testid="slider-input-sort-order"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] text-xs text-left text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#11161E] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                  data-testid="slider-input-active"
                  className="w-4 h-4 accent-[#1453D6] rounded"
                />
                <span>نمایش فعال این اسلاید در صفحه اصلی فروشگاه</span>
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="slider-save-btn"
                  className="h-10 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                  <span>
                    {busy
                      ? 'در حال ذخیره...'
                      : editorMode === 'edit'
                      ? 'ذخیره تغییرات اسلاید'
                      : 'ثبت اسلاید جدید'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={closeEditor}
                  className="h-10 px-4 rounded-lg bg-[#F7F8FA] hover:bg-[#F1F3F6] border border-[#E4E8EE] text-xs font-medium text-[#4A5464]"
                >
                  انصراف
                </button>
              </div>
            </form>

            {/* Live Card Preview */}
            <div className="xl:col-span-5 space-y-3">
              <p className="text-xs font-semibold text-[#11161E]">پیش‌نمایش زنده اسلاید</p>
              <div className="rounded-2xl bg-[#F7F8FA] border border-[#E4E8EE] p-4 space-y-4">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#E4E8EE]">
                  {previewSlide?.resolvedImage ? (
                    <img
                      src={previewSlide.resolvedImage}
                      alt={previewSlide.title}
                      className={`w-full h-full ${
                        previewSlide.resolvedImage.includes('dkstatics-public.digikala.com')
                          ? 'object-contain bg-white p-3'
                          : 'object-cover'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#737E8F]">
                      <ImageIcon className="w-8 h-8" strokeWidth={1.5} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#11161E]/80 via-[#11161E]/15 to-transparent pointer-events-none" />
                  <div className="absolute bottom-3 right-3 left-3 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <p className="text-[11px] text-white/80 truncate">
                        {previewSlide?.captionTitle}
                      </p>
                      <p className="text-xs font-semibold tabular-nums-fa truncate">
                        {previewSlide?.captionSub || 'پیشنهاد ویژه فروشگاه'}
                      </p>
                    </div>
                    {previewSlide?.discountBadge && (
                      <span className="shrink-0 px-2 py-0.5 rounded-md bg-white/95 text-[#11161E] text-[11px] font-semibold">
                        {previewSlide.discountBadge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {previewSlide?.badge && (
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#EEF3FC] border border-[#D4E2FC] text-[#1453D6] text-[11px] font-medium">
                      {previewSlide.badge}
                    </span>
                  )}
                  <h3 className="text-sm font-semibold text-[#11161E] leading-6">
                    {previewSlide?.title}
                  </h3>
                  {previewSlide?.subtitle && (
                    <p className="text-xs text-[#4A5464] leading-5 line-clamp-2">
                      {previewSlide.subtitle}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="h-8 px-3 rounded-lg bg-[#1453D6] text-white text-[11px] font-semibold inline-flex items-center">
                      {previewSlide?.ctaLabel}
                    </span>
                    <span className="h-8 px-3 rounded-lg bg-white border border-[#E4E8EE] text-[#11161E] text-[11px] font-medium inline-flex items-center">
                      {previewSlide?.secondaryLabel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Slides List */}
      <section className="bg-white rounded-2xl border border-[#E4E8EE] p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#11161E]">فهرست اسلایدهای ثبت‌شده</h2>
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void loadSlides()}
            className="h-9 px-3 rounded-lg bg-[#F7F8FA] hover:bg-[#F1F3F6] border border-[#E4E8EE] text-xs font-medium text-[#4A5464] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            <span>به‌روزرسانی</span>
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] animate-pulse"
              />
            ))}
          </div>
        ) : slides.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] text-center space-y-3">
            <p className="text-sm font-medium text-[#11161E]">هیچ اسلایدی در اسلایدر ثبت نشده است.</p>
            <p className="text-xs text-[#4A5464]">
              می‌توانید یک اسلاید جدید بسازید یا ۴ اسلاید پیش‌فرض فروشگاه را بازگردانی کنید.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={openCreateForm}
                className="h-9 px-4 rounded-lg bg-[#1453D6] text-white text-xs font-semibold"
              >
                افزودن اسلاید جدید
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="h-9 px-4 rounded-lg bg-white border border-[#E4E8EE] text-xs font-medium text-[#11161E]"
              >
                بازگردانی ۴ اسلاید پیش‌فرض
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {slides.map((slide, idx) => {
              const resolved = resolvedById.get(slide.id);
              const linked = slide.productId ? productIndex.get(slide.productId) : undefined;
              const isActive = slide.isActive !== false;
              const imgSrc = resolved?.resolvedImage || slide.image || '';

              return (
                <div
                  key={slide.id}
                  data-testid={`slider-item-${slide.id}`}
                  className={`p-4 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-[#F7F8FA] border-[#E4E8EE]'
                      : 'bg-white border-dashed border-[#D0D7E2] opacity-80'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-20 h-16 rounded-lg bg-white border border-[#E4E8EE] overflow-hidden shrink-0 flex items-center justify-center">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={slide.title}
                            className={`w-full h-full ${
                              imgSrc.includes('dkstatics-public.digikala.com')
                                ? 'object-contain p-1'
                                : 'object-cover'
                            }`}
                          />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-[#737E8F]" strokeWidth={1.5} />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-white border border-[#E4E8EE] text-[11px] font-mono text-[#4A5464] tabular-nums-fa">
                            ترتیب {toPersianDigits(idx + 1)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                              isActive
                                ? 'bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647]'
                                : 'bg-[#F1F3F6] border border-[#E4E8EE] text-[#4A5464]'
                            }`}
                          >
                            {isActive ? 'فعال' : 'مخفی'}
                          </span>
                          {linked && (
                            <span className="px-2 py-0.5 rounded bg-[#EEF3FC] border border-[#D4E2FC] text-[#1453D6] text-[11px] font-medium tabular-nums-fa">
                              {linked.modelName || linked.nameFa} · {formatToman(linked.price)} تومان
                            </span>
                          )}
                          {resolved?.discountBadge && (
                            <span className="px-2 py-0.5 rounded bg-[#FDF1E8] border border-[#F5D6BE] text-[#A84500] text-[11px] font-medium">
                              {resolved.discountBadge}
                            </span>
                          )}
                        </div>

                        <h3 className="text-xs sm:text-sm font-semibold text-[#11161E] truncate">
                          {slide.title}
                        </h3>
                        <p className="text-[11px] text-[#4A5464] truncate">
                          لینک دکمه: <span dir="ltr" className="font-mono">{resolved?.ctaHref || slide.ctaHref}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={() => void handleMoveSlide(idx, -1)}
                        aria-label={`انتقال اسلاید ${slide.title} به بالا`}
                        title="انتقال به بالا"
                        className="w-9 h-9 rounded-lg bg-white border border-[#E4E8EE] hover:border-[#C2CAD6] text-[#4A5464] hover:text-[#11161E] inline-flex items-center justify-center transition-colors disabled:opacity-40"
                      >
                        <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === slides.length - 1}
                        onClick={() => void handleMoveSlide(idx, 1)}
                        aria-label={`انتقال اسلاید ${slide.title} به پایین`}
                        title="انتقال به پایین"
                        className="w-9 h-9 rounded-lg bg-white border border-[#E4E8EE] hover:border-[#C2CAD6] text-[#4A5464] hover:text-[#11161E] inline-flex items-center justify-center transition-colors disabled:opacity-40"
                      >
                        <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleActive(slide)}
                        data-testid={`slider-toggle-${slide.id}`}
                        className="h-9 px-3 rounded-lg bg-white border border-[#E4E8EE] hover:border-[#C2CAD6] text-xs font-medium text-[#11161E] inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                      >
                        {isActive ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-[#4A5464]" strokeWidth={1.5} />
                            <span>مخفی کردن</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 text-[#067647]" strokeWidth={1.5} />
                            <span>فعال‌سازی</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEditForm(slide)}
                        data-testid={`slider-edit-${slide.id}`}
                        className="h-9 px-3 rounded-lg bg-[#EEF3FC] hover:bg-[#DCE7FA] border border-[#D4E2FC] text-[#1453D6] text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>ویرایش</span>
                      </button>
                      {confirmDeleteId === slide.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteSlide(slide.id)}
                            data-testid={`slider-confirm-delete-${slide.id}`}
                            className="h-9 px-3 rounded-lg bg-[#B42318] hover:bg-[#912018] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            تایید حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-9 px-2.5 rounded-lg bg-white border border-[#E4E8EE] text-xs text-[#4A5464]"
                          >
                            لغو
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(slide.id)}
                          data-testid={`slider-delete-${slide.id}`}
                          aria-label={`حذف اسلاید ${slide.title}`}
                          className="w-9 h-9 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] hover:bg-[#FEE4E2] text-[#B42318] inline-flex items-center justify-center transition-colors disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
