import React, { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Scale, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDigits } from '../utils/storeLogic';
import { resolveFallbackProductImage } from '../data/catalog';
import { SmartImage } from './SmartImage';

const HIDDEN_COMPARE_TRAY_PAGES = new Set([
  'compare',
  'cart',
  'checkout',
  'account',
  'order-confirmed',
  'tracking',
]);

export const CompareTray: React.FC = () => {
  const { products, compareIds, toggleCompare, clearCompare, buildHref, handleLinkClick, route, numeralMode } = useStore();
  const [collapsed, setCollapsed] = useState(false);

  const selected = products.filter((p) => compareIds.includes(p.id));
  const showTray =
    compareIds.length > 0 &&
    !HIDDEN_COMPARE_TRAY_PAGES.has(route.page) &&
    selected.length > 0;

  if (!showTray) return null;

  if (collapsed) {
    return (
      <div
        data-testid="compare-tray"
        role="region"
        aria-label="سینی مقایسه محصولات"
        className="ui-tray-enter fixed bottom-[76px] md:bottom-4 right-3 md:right-5 z-40 no-print"
      >
        <div className="bg-[#0B0F17]/95 dark:bg-[#141B27]/95 backdrop-blur-md text-white rounded-2xl border border-white/15 p-1.5 shadow-xl flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="باز کردن نوار مقایسه"
            className="btn-tap min-h-[40px] px-2.5 rounded-lg hover:bg-white/10 inline-flex items-center gap-1.5 text-xs font-medium"
          >
            <ChevronUp className="w-4 h-4" strokeWidth={1.6} />
            <span>لیست مقایسه ({formatDigits(selected.length, numeralMode)})</span>
          </button>
          <a
            href={buildHref('/compare')}
            onClick={(e) => handleLinkClick(e, '/compare')}
            data-testid="open-compare-page-btn"
            className="min-h-[40px] px-3 rounded-lg bg-white hover:bg-[#EBEDF1] text-[#111114] text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <span>مقایسه</span>
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="compare-tray"
      role="region"
      aria-label="سینی مقایسه محصولات"
      className="ui-tray-enter fixed bottom-[76px] md:bottom-4 right-3 left-3 md:left-auto md:right-6 md:max-w-xl z-40 no-print"
    >
      <div className="bg-[#0B0F17]/95 dark:bg-[#141B27]/95 backdrop-blur-md text-white rounded-2xl border border-white/15 px-3 py-2.5 sm:p-3 shadow-2xl flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="کوچک‌کردن سینی مقایسه"
            title="کوچک‌کردن سینی مقایسه"
            className="btn-tap w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <ChevronDown className="w-4 h-4" strokeWidth={1.6} />
          </button>
          <div className="hidden sm:flex w-9 h-9 rounded-lg bg-[#111114] text-white items-center justify-center shrink-0">
            <Scale className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
            {selected.map((p) => (
              <div
                key={p.id}
                className="ui-pop flex items-center gap-1.5 bg-white/10 rounded-lg pl-1 pr-1 py-1 shrink-0"
              >
                <div className="w-7 h-7 rounded-md overflow-hidden bg-white shrink-0">
                  <SmartImage
                    src={p.image}
                    fallbackSrc={resolveFallbackProductImage(p.brand, p.category)}
                    alt={p.nameFa}
                    optimizeWidth={160}
                    sizes="28px"
                    width={28}
                    height={28}
                    containerClassName="w-full h-full bg-white"
                    className="w-full h-full object-contain p-0.5"
                  />
                </div>
                <span className="hidden sm:inline text-[11px] font-medium max-w-[95px] truncate">{p.nameFa}</span>
                <button
                  type="button"
                  onClick={() => toggleCompare(p.id)}
                  aria-label={`حذف ${p.nameFa} از مقایسه`}
                  className="w-6 h-6 rounded inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={clearCompare}
            aria-label="پاک کردن لیست مقایسه"
            className="btn-tap h-10 w-10 sm:h-9 sm:w-9 rounded-lg bg-white/10 hover:bg-white/20 text-white/85 inline-flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <a
            href={buildHref('/compare')}
            onClick={(e) => handleLinkClick(e, '/compare')}
            data-testid="open-compare-page-btn"
            className="h-10 sm:h-9 px-3 sm:px-4 rounded-lg bg-white hover:bg-[#EBEDF1] text-[#111114] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>مقایسه ({formatDigits(selected.length, numeralMode)} از {formatDigits(3, numeralMode)})</span>
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          </a>
        </div>
      </div>
    </div>
  );
};
