import React, { useRef } from 'react';
import {
  ArrowLeft,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCartItemDisplayTitle, formatDigits, formatToman } from '../utils/storeLogic';
import { useDialogA11y } from '../utils/useDialogA11y';
import { resolveFallbackProductImage } from '../data/catalog';
import { SmartImage } from './SmartImage';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartSummary,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeCartItem,
    storeSettings,
    numeralMode,
    buildHref,
    handleLinkClick,
  } = useStore();

  const drawerRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(cartDrawerOpen, () => setCartDrawerOpen(false), drawerRef);

  if (!cartDrawerOpen) return null;

  const threshold = storeSettings.freeShippingThreshold || 1_000_000;
  const remainingForFree = Math.max(0, threshold - cartSummary.netSubtotal);
  const progressPercent = Math.min(100, Math.round((cartSummary.netSubtotal / threshold) * 100));

  return (
    <div
      className="fixed inset-0 z-50 no-print flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="سبد خرید سریع"
      data-testid="cart-drawer"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] ui-fade"
        aria-hidden="true"
        onClick={() => setCartDrawerOpen(false)}
      />

      <div
        ref={drawerRef}
        tabIndex={-1}
        className="ui-drawer-ltr relative z-10 w-[min(92vw,420px)] h-full bg-white dark:bg-[#0E0E11] border-r border-[#111114]/[0.08] dark:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                سبد خرید شما
              </h2>
              <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] tabular-nums-fa">
                {formatDigits(cartSummary.itemCount, numeralMode)} کالا در سبد
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="بستن سبد خرید"
            data-testid="cart-drawer-close-btn"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {cart.length > 0 && (
          <div className="px-4 sm:px-5 py-3 bg-[#F6F7F9] dark:bg-[#0E0E11] border-b border-[#E4E6EB] dark:border-[#27272A] space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#111114] dark:text-[#F8F9FA]">
                <Truck className="w-4 h-4 text-[var(--accent)] dark:text-[#609BFF] shrink-0" strokeWidth={1.5} />
                {remainingForFree === 0 ? (
                  <span className="text-[#067647] dark:text-[#6CE9A6]">
                    سفارش شما شامل ارسال رایگان شد
                  </span>
                ) : (
                  <span className="tabular-nums-fa">
                    {formatToman(remainingForFree, numeralMode)} تومان تا ارسال رایگان
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium text-[#63666E] dark:text-[#8C919C] tabular-nums-fa">
                {formatDigits(progressPercent, numeralMode)}٪
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#DCE1E8] dark:bg-[#222226] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  remainingForFree === 0
                    ? 'bg-[#067647] dark:bg-[#32D583]'
                    : 'bg-[#111114] dark:bg-[var(--accent-bright)]'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-10">
              <div className="w-16 h-16 rounded-2xl bg-[#EBEDF1] dark:bg-[#18181B] text-[#3F3F46] dark:text-[#B4B8C2] flex items-center justify-center">
                <ShoppingBag className="w-8 h-8" strokeWidth={1.5} />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                  سبد خرید شما خالی است
                </p>
                <p className="text-xs text-[#63666E] dark:text-[#8C919C] max-w-xs leading-6">
                  جدیدترین گوشی‌های پرچمدار و لوازم جانبی اورجینال را در فروشگاه بررسی کنید.
                </p>
              </div>
              <a
                href={buildHref('/catalog')}
                onClick={(e) => handleLinkClick(e, '/catalog', () => setCartDrawerOpen(false))}
                className="min-h-[44px] px-5 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>مشاهده محصولات فروشگاه</span>
                <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
              </a>
            </div>
          ) : (
            <ul className="space-y-3" aria-label="اقلام داخل سبد خرید">
              {cart.map((item) => {
                const maxStock = Math.max(item.qty, item.stockCount || 0);
                const displayTitle = formatCartItemDisplayTitle(item.nameFa, item.storageLabel);
                return (
                  <li
                    key={item.key}
                    className="p-3.5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex gap-3"
                  >
                    <a
                      href={buildHref(`/product/${item.slug}`)}
                      onClick={(e) =>
                        handleLinkClick(e, `/product/${item.slug}`, () => setCartDrawerOpen(false))
                      }
                      className="w-20 h-20 rounded-lg bg-white overflow-hidden border border-[#E4E6EB] dark:border-[#27272A] shrink-0"
                    >
                      <SmartImage
                        src={item.image}
                        fallbackSrc={resolveFallbackProductImage(item.nameFa, item.slug)}
                        alt={displayTitle}
                        optimizeWidth={180}
                        sizes="80px"
                        width={80}
                        height={80}
                        className="w-full h-full object-contain p-1"
                      />
                    </a>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <a
                          href={buildHref(`/product/${item.slug}`)}
                          onClick={(e) =>
                            handleLinkClick(e, `/product/${item.slug}`, () =>
                              setCartDrawerOpen(false)
                            )
                          }
                          className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] line-clamp-2 block leading-5"
                        >
                          {displayTitle}
                        </a>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                              style={{ backgroundColor: item.colorHex }}
                              aria-hidden="true"
                            />
                            {item.colorName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.storageLabel}</span>
                        </div>
                        <p className="text-[10px] text-[var(--accent)] dark:text-[var(--accent)] inline-flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" strokeWidth={1.5} />
                          <span className="truncate">{item.warranty}</span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="inline-flex items-center gap-1 bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              item.qty <= 1 ? removeCartItem(item.key) : updateCartQty(item.key, -1)
                            }
                            aria-label={
                              item.qty <= 1
                                ? `حذف ${item.nameFa} از سبد خرید`
                                : `کاهش تعداد ${item.nameFa}`
                            }
                            className="btn-tap min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-md flex items-center justify-center text-[#111114] dark:text-[#F8F9FA] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28]"
                          >
                            {item.qty <= 1 ? (
                              <Trash2 className="w-3.5 h-3.5 text-[#B42318] dark:text-[#FDA29B]" strokeWidth={1.5} />
                            ) : (
                              <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
                            )}
                          </button>
                          <span className="min-w-[24px] text-center text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
                            {formatDigits(item.qty, numeralMode)}
                          </span>
                          <button
                            type="button"
                            disabled={item.qty >= maxStock}
                            onClick={() => updateCartQty(item.key, 1)}
                            aria-label={`افزایش تعداد ${item.nameFa}`}
                            className="btn-tap min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-md flex items-center justify-center text-[#111114] dark:text-[#F8F9FA] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </div>

                        <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
                          {formatToman(item.unitPrice * item.qty, numeralMode)}{' '}
                          <span className="text-[10px] font-normal text-[#63666E] dark:text-[#8C919C]">
                            تومان
                          </span>
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Actions */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-[#E4E6EB] dark:border-[#27272A] bg-[#F6F7F9] dark:bg-[#0E0E11] space-y-3 shrink-0">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#3F3F46] dark:text-[#B4B8C2]">جمع کل سبد خرید</span>
              <span className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
                {formatToman(cartSummary.netSubtotal, numeralMode)}{' '}
                <span className="text-xs font-normal text-[#63666E] dark:text-[#8C919C]">تومان</span>
              </span>
            </div>
            {cartSummary.totalSavings > 0 && (
              <div className="flex items-center justify-between text-[11px] text-[#067647] dark:text-[#6CE9A6]">
                <span>سود شما از این خرید</span>
                <span className="font-semibold tabular-nums-fa">
                  {formatToman(cartSummary.totalSavings, numeralMode)} تومان
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <a
                href={buildHref('/checkout')}
                onClick={(e) => handleLinkClick(e, '/checkout', () => setCartDrawerOpen(false))}
                data-testid="cart-drawer-checkout-btn"
                className="btn-primary min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <span>تسویه حساب</span>
                <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
              </a>
              <a
                href={buildHref('/cart')}
                onClick={(e) => handleLinkClick(e, '/cart', () => setCartDrawerOpen(false))}
                data-testid="cart-drawer-view-btn"
                className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#111114] border border-[#D8DBE2] dark:border-[#323238] hover:border-[var(--accent)] dark:hover:border-[var(--accent)] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium inline-flex items-center justify-center transition-colors"
              >
                مشاهده سبد کامل
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
