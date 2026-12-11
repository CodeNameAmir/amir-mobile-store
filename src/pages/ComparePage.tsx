import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Scale,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { ComparePageSkeleton } from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { EmptyState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import { hydrateProduct, resolveFallbackProductImage } from '../data/catalog';
import { storeApi } from '../lib/authApi';
import type { Product } from '../types/store';
import type { NumeralMode } from '../utils/uiPreferences';
import {
  buildBreadcrumbJsonLd,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { computeCompareWinners, formatDigits, formatToman } from '../utils/storeLogic';
import { useTemporarilyAdded } from '../utils/useTemporarilyAdded';

interface CompareProductHeaderCardProps {
  product: Product;
  href: string;
  numeralMode: NumeralMode;
  onNavigate: (e: React.MouseEvent<HTMLAnchorElement>, path: string) => void;
  onRemove: (id: string) => void;
  onAddToCart: (product: Product) => void;
}

const CompareProductHeaderCard: React.FC<CompareProductHeaderCardProps> = ({
  product,
  href,
  numeralMode,
  onNavigate,
  onRemove,
  onAddToCart,
}) => {
  const { recentlyAdded, triggerAdded } = useTemporarilyAdded(1400);

  return (
    <div className="ui-enter bg-white dark:bg-[#141A24] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 space-y-3 relative card-lift">
      <button
        type="button"
        onClick={() => onRemove(product.id)}
        aria-label={`حذف ${product.nameFa}`}
        className="btn-tap absolute top-2.5 left-2.5 w-9 h-9 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#FEF3F2] dark:hover:bg-[#3A1717] text-[#4A5464] dark:text-[#B4BECC] hover:text-[#B42318] dark:hover:text-[#FDA29B] flex items-center justify-center z-10"
      >
        <X className="w-4 h-4" strokeWidth={1.5} />
      </button>
      <div className="h-36 sm:h-40 w-full max-w-[180px] mx-auto rounded-lg bg-white border border-[#E4E8EE] dark:border-[#242E3E] overflow-hidden p-2">
        <SmartImage
          src={product.image}
          fallbackSrc={resolveFallbackProductImage(product.brand, product.category)}
          alt={product.nameFa}
          optimizeWidth={240}
          width={180}
          height={160}
          containerClassName="w-full h-full bg-white"
          className="w-full h-full object-contain"
        />
      </div>
      <a
        href={href}
        onClick={(e) => onNavigate(e, `/product/${product.slug}`)}
        className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] hover:text-[#1453D6] dark:hover:text-[#93B4F5] text-right line-clamp-2 leading-5 min-h-[40px] block"
      >
        {product.nameFa}
      </a>
      <div className="flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1 font-medium text-[#11161E] dark:text-[#F0F4F8] tabular-nums">
          <Star className="w-3.5 h-3.5 text-[#A84500] dark:text-[#FBBF24] fill-[#A84500] dark:fill-[#FBBF24]" strokeWidth={1.5} />
          {formatDigits(product.rating, numeralMode)}
        </span>
        <span className="font-semibold text-[#1453D6] dark:text-[#93B4F5] tabular-nums">
          {formatToman(product.price, numeralMode)} تومان
        </span>
      </div>
      <button
        type="button"
        disabled={!product.inStock}
        data-added={recentlyAdded ? 'true' : undefined}
        onClick={() => {
          onAddToCart(product);
          triggerAdded();
        }}
        className={`btn-tap w-full h-10 sm:h-9 rounded-lg disabled:opacity-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
          recentlyAdded
            ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6]'
            : 'bg-[#F7F8FA] dark:bg-[#10151E] hover:bg-[#EAECEF] dark:hover:bg-[#1C2432] border border-[#DCE1E8] dark:border-[#2A3548] text-[#11161E] dark:text-[#F0F4F8]'
        }`}
      >
        {recentlyAdded ? (
          <span key="added" className="ui-pop inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" strokeWidth={2} />
            <span>اضافه شد</span>
          </span>
        ) : (
          <span key="add" className="inline-flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{product.inStock ? 'افزودن به سبد' : 'ناموجود'}</span>
          </span>
        )}
      </button>
    </div>
  );
};

interface CompareRow {
  key: string;
  label: string;
  render: (p: Product, mode: NumeralMode) => string;
}

const CORE_COMPARE_ROWS: CompareRow[] = [
  { key: 'brand', label: 'برند سازنده', render: (p) => p.brand },
  {
    key: 'price',
    label: 'قیمت نقدی',
    render: (p, mode) => (p.inStock ? `${formatToman(p.price, mode)} تومان` : 'ناموجود'),
  },
  { key: 'display', label: 'صفحه‌نمایش', render: (p, mode) => formatDigits(`${p.specs.display} (${p.specs.displayDetails})`, mode) },
  { key: 'chipset', label: 'تراشه و پردازنده', render: (p, mode) => formatDigits(`${p.specs.chipset} (${p.specs.chipsetDetails})`, mode) },
  { key: 'camera', label: 'دوربین / سنسور', render: (p, mode) => formatDigits(`${p.specs.camera} — ${p.specs.cameraDetails}`, mode) },
  { key: 'battery', label: 'باتری و شارژ', render: (p, mode) => formatDigits(`${p.specs.battery} — ${p.specs.batteryDetails}`, mode) },
  { key: 'ram', label: 'حافظه رم (RAM)', render: (p, mode) => formatDigits(p.specs.ram, mode) },
  { key: 'storage', label: 'حافظه پایه', render: (p, mode) => formatDigits(p.specs.storageDefault, mode) },
  { key: 'os', label: 'سیستم‌عامل', render: (p, mode) => formatDigits(p.specs.os, mode) },
  { key: 'warranty', label: 'گارانتی و خدمات', render: (p, mode) => formatDigits(p.warranty, mode) },
];

export const ComparePage: React.FC = () => {
  const {
    products,
    productsLoading,
    compareIds,
    toggleCompare,
    clearCompare,
    addToCart,
    numeralMode,
    buildHref,
    handleLinkClick,
  } = useStore();
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [detailedById, setDetailedById] = useState<Record<string, Product>>({});

  const baseSelectedProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  // Hydrate structured attributeValues from PDP endpoint for compared products
  useEffect(() => {
    let active = true;
    const missing = baseSelectedProducts.filter(
      (p) => !detailedById[p.id] && !(p.attributeValues && p.attributeValues.length > 0)
    );
    if (missing.length === 0) return;

    Promise.allSettled(missing.map((p) => storeApi.getProductBySlug(p.slug))).then((results) => {
      if (!active) return;
      const patch: Record<string, Product> = {};
      results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value?.product) {
          const hydrated = hydrateProduct(res.value.product);
          patch[hydrated.id] = hydrated;
        }
      });
      if (Object.keys(patch).length > 0) {
        setDetailedById((prev) => ({ ...prev, ...patch }));
      }
    });

    return () => {
      active = false;
    };
  }, [baseSelectedProducts, detailedById]);

  const selectedProducts = useMemo(
    () =>
      baseSelectedProducts.map((p) => {
        const detailed = detailedById[p.id];
        return detailed ? { ...p, ...detailed } : p;
      }),
    [baseSelectedProducts, detailedById]
  );

  const availableToAdd = useMemo(
    () => products.filter((p) => !compareIds.includes(p.id) && p.inStock),
    [products, compareIds]
  );

  const allRows = useMemo(() => {
    const attrMeta = new Map<string, string>();
    for (const p of selectedProducts) {
      for (const attr of p.attributeValues || []) {
        if (attr.code && !attrMeta.has(attr.code)) {
          attrMeta.set(attr.code, attr.nameFa || attr.nameEn || attr.code);
        }
      }
    }
    const attrRows: CompareRow[] = Array.from(attrMeta.entries()).map(([code, label]) => ({
      key: `attr:${code}`,
      label,
      render: (p, mode) => formatDigits(p.attributeValues?.find((a) => a.code === code)?.displayValue || '—', mode),
    }));

    const customLabels: string[] = [];
    const seen = new Set<string>();
    for (const p of selectedProducts) {
      for (const spec of p.customSpecs || []) {
        const lbl = spec.label.trim();
        if (lbl && !seen.has(lbl)) {
          seen.add(lbl);
          customLabels.push(lbl);
        }
      }
    }
    const customRows: CompareRow[] = customLabels.map((lbl, idx) => ({
      key: `custom-${idx}-${lbl}`,
      label: lbl,
      render: (p, mode) => formatDigits(p.customSpecs?.find((s) => s.label.trim() === lbl)?.value || '—', mode),
    }));
    return [...CORE_COMPARE_ROWS, ...attrRows, ...customRows];
  }, [selectedProducts]);

  const visibleRows = useMemo(() => {
    if (!onlyDifferences || selectedProducts.length < 2) return allRows;
    return allRows.filter((row) => {
      const values = selectedProducts.map((p) => row.render(p, numeralMode));
      return new Set(values).size > 1;
    });
  }, [allRows, onlyDifferences, selectedProducts, numeralMode]);

  const winners = useMemo(
    () => computeCompareWinners(selectedProducts),
    [selectedProducts]
  );

  useEffect(() => {
    upsertJsonLdScript(
      'compare-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          { name: 'مقایسه تخصصی محصولات', url: '/compare' },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('compare-breadcrumb-jsonld');
    };
  }, []);

  if (productsLoading) {
    return <ComparePageSkeleton />;
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 md:py-8 space-y-6">
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: 'مقایسه تخصصی محصولات' },
        ]}
      />
      <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium">
            <Scale className="w-4 h-4" strokeWidth={1.5} />
            <span>مقایسه تخصصی مشخصات فنی</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8] tabular-nums">
            مقایسه کنار هم محصولات ({formatDigits(selectedProducts.length, numeralMode)} از {formatDigits(3, numeralMode)})
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC]">
            مشخصات نمایشگر، تراشه، دوربین، باتری، مشخصات ویژه و قیمت گوشی‌ها را به‌صورت دقیق مقایسه کنید.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {selectedProducts.length >= 2 && (
            <label className="inline-flex items-center gap-2 px-3.5 py-2.5 sm:py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyDifferences}
                onChange={(e) => setOnlyDifferences(e.target.checked)}
                className="w-4 h-4 accent-[#1453D6]"
              />
              <span>فقط نمایش تفاوت‌ها</span>
            </label>
          )}
          {selectedProducts.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="h-11 sm:h-10 px-4 rounded-lg bg-[#FEF3F2] dark:bg-[#3A1717] hover:bg-[#FEE4E2] dark:hover:bg-[#4D1E1E] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              <span>پاک کردن لیست</span>
            </button>
          )}
        </div>
      </div>

      {/* Add product selector if slots remain */}
      {selectedProducts.length < 3 && (
        <div className="bg-[#F1F3F6] dark:bg-[#10151E] rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5 tabular-nums">
            <Plus className="w-4 h-4 text-[#4A5464] dark:text-[#B4BECC]" strokeWidth={1.5} />
            افزودن محصول برای مقایسه ({formatDigits(3 - selectedProducts.length, numeralMode)} جایگاه خالی)
          </span>
          <select
            aria-label="افزودن محصول به مقایسه"
            value=""
            onChange={(e) => {
              if (e.target.value) toggleCompare(e.target.value);
            }}
            className="h-11 sm:h-10 px-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] sm:w-80 focus:outline-none focus:border-[#1453D6]"
          >
            <option value="">انتخاب یک گوشی یا گجت</option>
            {availableToAdd.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nameFa} — {formatToman(p.price, numeralMode)} تومان
              </option>
            ))}
          </select>
        </div>
      )}

      {selectedProducts.length === 0 ? (
        <EmptyState
          icon={<Scale className="w-7 h-7" strokeWidth={1.5} />}
          title="هنوز محصولی برای مقایسه انتخاب نشده است"
          description="از منوی بالا محصولات مورد نظر خود را انتخاب کنید یا در صفحه فروشگاه روی دکمه مقایسه کلیک نمایید."
          actionLabel="مشاهده محصولات فروشگاه"
          actionHref="/catalog"
        />
      ) : (
        <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-right border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E]">
                  <th className="w-44 p-5 text-xs font-semibold text-[#4A5464] dark:text-[#B4BECC] align-top">
                    مشخصات فنی
                  </th>
                  {selectedProducts.map((product) => (
                    <th key={product.id} className="p-5 align-top min-w-[210px]">
                      <CompareProductHeaderCard
                        product={product}
                        href={buildHref(`/product/${product.slug}`)}
                        numeralMode={numeralMode}
                        onNavigate={handleLinkClick}
                        onRemove={toggleCompare}
                        onAddToCart={(prod) => addToCart(prod)}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E8EE] dark:divide-[#242E3E] text-xs" data-testid="compare-spec-rows">
                {visibleRows.map((row) => (
                  <tr key={row.key} className="hover:bg-[#F7F8FA] dark:hover:bg-[#10151E]">
                    <td className="p-4 font-medium text-[#4A5464] dark:text-[#B4BECC] bg-[#F7F8FA]/60 dark:bg-[#10151E]/60">
                      {row.label}
                    </td>
                    {selectedProducts.map((p) => {
                      const isWinner = selectedProducts.length >= 2 && winners[row.key] === p.id;
                      return (
                        <td
                          key={p.id}
                          data-winner={isWinner ? 'true' : undefined}
                          className={`p-4 tabular-nums leading-6 transition-colors ${
                            isWinner
                              ? 'bg-[#ECFDF3]/70 dark:bg-[#052E1C]/60 text-[#067647] dark:text-[#6CE9A6] font-semibold'
                              : 'font-medium text-[#11161E] dark:text-[#F0F4F8]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span>{row.render(p, numeralMode)}</span>
                            {isWinner && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6] text-[10px] font-semibold shrink-0">
                                <Check className="w-3 h-3" strokeWidth={2} />
                                برتر
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
