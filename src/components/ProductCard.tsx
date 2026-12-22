import React from 'react';
import { Bell, Check, Heart, Plus, Scale, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';
import { formatDigits, formatStorePrice } from '../utils/storeLogic';
import { useTemporarilyAdded } from '../utils/useTemporarilyAdded';
import { resolveFallbackProductImage } from '../data/catalog';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
  variant?: 'card' | 'list-mobile';
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  compact = false,
  variant = 'card',
  className = '',
}) => {
  const {
    buildHref,
    handleLinkClick,
    cart,
    addToCart,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    stockAlerts,
    toggleStockAlert,
    numeralMode,
    storeSettings,
  } = useStore();

  const { recentlyAdded, triggerAdded } = useTemporarilyAdded(1900);

  const isWishlisted = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const isAlerted = stockAlerts.includes(product.id);
  const inCartQty = cart
    .filter((item) => item.productId === product.id)
    .reduce((sum, item) => sum + item.qty, 0);

  const productPath = `/product/${product.slug}`;
  const productHref = buildHref(productPath);

  const badge = !product.inStock
    ? inCartQty > 0
      ? {
          label: 'در سبد شما',
          fullLabel: 'رزرو در سبد شما',
          style: 'bg-[#ECFDF3] dark:bg-[#052E1C] text-[#067647] dark:text-[#6CE9A6] border border-[#ABEFC6] dark:border-[#0B5E39]',
        }
      : { label: 'ناموجود', style: 'bg-[#13171F] dark:bg-[#222226] text-white border border-[#13171F] dark:border-[#344256]' }
    : product.discountPercent && product.discountPercent > 0
    ? {
        label: `${formatDigits(product.discountPercent, numeralMode)}٪`,
        fullLabel: `${formatDigits(product.discountPercent, numeralMode)}٪ تخفیف`,
        style: 'bg-[#C81E1E] text-white border border-[#C81E1E]',
      }
    : null;

  const isListMobile = variant === 'list-mobile';
  const isDigikalaStatic = product.image.includes('dkstatics-public.digikala.com');

  const handleCardBuy = async () => {
    const added = await addToCart(product);
    if (added) {
      triggerAdded();
    }
  };

  return (
    <article
      data-testid={`product-card-${product.slug}`}
      className={`relative group card-lift bento-card hover:border-[var(--accent)]/35 dark:hover:border-[var(--accent)]/45 flex ${
        isListMobile ? 'flex-row sm:flex-col' : 'flex-col'
      } overflow-hidden ${className}`}
    >
      {/* Studio neutral image stage (matte inset frame with dark:mix-blend-multiply) */}
      <div
        className={`relative overflow-hidden ${
          isDigikalaStatic ? 'bg-white dark:bg-[#111114]' : 'bg-[#F0F2F6] dark:bg-[#0E0E11]'
        } ${
          isListMobile
            ? 'w-[120px] sm:w-full shrink-0 p-2 sm:p-3 aspect-square sm:aspect-[4/3] border-l sm:border-l-0 border-[#111114]/[0.06] dark:border-white/[0.04]'
            : compact
            ? 'p-2 sm:p-3 aspect-square sm:aspect-[4/3]'
            : 'p-2.5 sm:p-3.5 aspect-square sm:aspect-[4/3]'
        }`}
      >
        <a
          href={productHref}
          onClick={(e) => handleLinkClick(e, productPath)}
          className={`w-full h-full block rounded-2xl overflow-hidden focus:outline-none ${
            isDigikalaStatic
              ? 'bg-[#F6F7F9] dark:bg-[#E2E4E9] p-1.5 sm:p-2 transition-colors'
              : ''
          }`}
          aria-label={`مشاهده ${product.nameFa}`}
        >
          <SmartImage
            src={product.image}
            fallbackSrc={resolveFallbackProductImage(product.brand, product.category)}
            alt={product.nameFa}
            optimizeWidth={isListMobile ? 320 : 360}
            sizes={
              isListMobile
                ? '(max-width: 640px) 120px, (max-width: 1024px) 44vw, 320px'
                : '(max-width: 640px) 44vw, (max-width: 1024px) 32vw, 360px'
            }
            width={360}
            height={270}
            containerClassName={isDigikalaStatic ? 'w-full h-full bg-transparent' : undefined}
            className={`w-full h-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] ${
              isDigikalaStatic ? 'object-contain p-1 mix-blend-multiply' : 'object-cover'
            }`}
          />
        </a>

        {badge && (
          <span
            className={`absolute top-2.5 right-2.5 sm:top-3 sm:right-3 max-w-[calc(100%-20px)] truncate px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold shadow-xs tabular-nums-fa ${badge.style}`}
          >
            <span className="sm:hidden">{badge.label}</span>
            <span className="hidden sm:inline">{'fullLabel' in badge && badge.fullLabel ? badge.fullLabel : badge.label}</span>
          </span>
        )}

        <div
          className={`absolute ${
            isListMobile ? 'bottom-2 left-2 sm:bottom-auto sm:top-3 sm:left-3 flex-row sm:flex-col' : 'top-2 left-2 sm:top-3 sm:left-3 flex-col'
          } flex gap-1.5`}
        >
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-pressed={isWishlisted}
            aria-label={isWishlisted ? 'حذف از علاقه‌مندی' : 'افزودن به علاقه‌مندی'}
            className={`btn-tap w-11 h-11 sm:w-8 sm:h-8 rounded-full border backdrop-blur-md shadow-xs flex items-center justify-center ${
              isWishlisted
                ? 'bg-[#FEF3F2]/95 dark:bg-[#2F1517]/95 border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B]'
                : 'bg-white/90 dark:bg-[#111114]/90 border-[#111114]/[0.08] dark:border-white/[0.12] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#B42318] dark:hover:text-[#FDA29B]'
            }`}
          >
            <span
              key={isWishlisted ? 'liked' : 'unliked'}
              className={`inline-flex items-center justify-center ${isWishlisted ? 'heart-pop' : ''}`}
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={1.5} />
            </span>
          </button>

          <button
            type="button"
            data-testid={`compare-toggle-${product.slug}`}
            onClick={() => toggleCompare(product.id)}
            aria-pressed={isCompared}
            aria-label={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
            title={isCompared ? 'در لیست مقایسه' : 'مقایسه محصول'}
            className={`btn-tap w-11 h-11 sm:w-8 sm:h-8 rounded-full border backdrop-blur-md shadow-xs flex items-center justify-center ${
              isCompared
                ? 'bg-[var(--accent-soft)]/95 dark:bg-[var(--accent-soft)]/95 border-[#D1D5DB] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)]'
                : 'bg-white/90 dark:bg-[#111114]/90 border-[#111114]/[0.08] dark:border-white/[0.12] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)]'
            }`}
          >
            <Scale className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        className={`flex-1 min-w-0 flex flex-col ${
          isListMobile
            ? 'p-3 sm:p-5 gap-1.5 sm:gap-2.5'
            : compact
            ? 'p-2.5 sm:p-4 gap-1.5 sm:gap-2.5'
            : 'p-3 sm:p-5 gap-1.5 sm:gap-2.5'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[#63666E] dark:text-[#8C919C]">
          <span className="font-medium text-[#3F3F46] dark:text-[#B4B8C2] truncate">{product.brand}</span>
          <span className="inline-flex items-center gap-0.5 sm:gap-1 font-medium text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums-fa shrink-0">
            <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#EA580C] dark:text-[#FBBF24] fill-[#EA580C] dark:fill-[#FBBF24]" strokeWidth={1.5} aria-hidden="true" />
            <span className="sr-only">امتیاز</span>
            {formatDigits(product.rating, numeralMode)}
            <span className="hidden sm:inline">({formatDigits(product.reviewCount, numeralMode)})</span>
          </span>
        </div>

        <a
          href={productHref}
          onClick={(e) => handleLinkClick(e, productPath)}
          className={`text-right font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors line-clamp-2 ${
            isListMobile
              ? 'text-[13px] sm:text-sm leading-5 sm:leading-6 min-h-[40px] sm:min-h-[48px]'
              : 'text-xs sm:text-sm leading-5 sm:leading-6 min-h-[40px] sm:min-h-[48px]'
          }`}
        >
          {product.nameFa}
        </a>

        <div
          className={`flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#63666E] dark:text-[#8C919C] ${
            !isListMobile && compact ? 'hidden sm:flex' : ''
          }`}
        >
          <span className="line-clamp-1">
            {product.specs.storageDefault} · {product.specs.ram} رم · {product.colorLabel}
          </span>
          {product.inStock && product.stockCount <= 3 && (
            <span className="text-[#EA580C] dark:text-[#FBBF24] font-medium shrink-0 tabular-nums-fa">
              تنها {formatDigits(product.stockCount, numeralMode)} عدد
            </span>
          )}
        </div>

        {/* Price + Action */}
        <div
          className={`mt-auto pt-2 sm:pt-3 border-t border-[#E4E6EB] dark:border-[#27272A] flex ${
            isListMobile
              ? 'flex-row items-end justify-between gap-2'
              : 'flex-col sm:flex-row sm:items-end justify-between gap-2'
          }`}
        >
          <div className="min-w-0">
            {product.originalPrice && product.originalPrice > product.price && product.inStock && (
              <p className="text-[10px] sm:text-[11px] text-[#63666E] dark:text-[#8C919C] line-through tabular-nums-fa">
                <span className="sr-only">قیمت قبل: </span>
                {formatStorePrice(product.originalPrice, storeSettings, numeralMode).value}{' '}
                <span className="hidden sm:inline">
                  {formatStorePrice(product.originalPrice, storeSettings, numeralMode).unit}
                </span>
              </p>
            )}
            <p className="text-[13px] sm:text-base font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa whitespace-nowrap">
              {product.inStock || inCartQty > 0 ? (
                <>
                  {formatStorePrice(product.price, storeSettings, numeralMode).value}{' '}
                  <span className="text-[10px] sm:text-[11px] font-normal text-[#3F3F46] dark:text-[#B4B8C2]">
                    {formatStorePrice(product.price, storeSettings, numeralMode).unit}
                  </span>
                </>
              ) : (
                <span className="text-[11px] sm:text-xs font-medium text-[#63666E] dark:text-[#8C919C]">اتمام موجودی</span>
              )}
            </p>
          </div>

          {product.inStock ? (
            <button
              type="button"
              onClick={handleCardBuy}
              data-added={recentlyAdded ? 'true' : undefined}
              className={`btn-tap ${
                isListMobile ? '' : 'w-full sm:w-auto'
              } min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 sm:min-w-[88px] ${
                recentlyAdded
                  ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6]'
                  : 'bg-[#111114] dark:bg-[var(--accent-bright)] hover:bg-[#27272A] dark:hover:bg-[#6EE7B7] text-white dark:text-[#111114] border border-transparent shadow-xs'
              }`}
              aria-label={`افزودن ${product.nameFa} به سبد خرید`}
            >
              {recentlyAdded ? (
                <span key="added" className="ui-pop inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>اضافه شد</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>افزودن به سبد</span>
                </span>
              )}
            </button>
          ) : inCartQty > 0 ? (
            <a
              href={buildHref('/cart')}
              onClick={(e) => handleLinkClick(e, '/cart')}
              className={`${
                isListMobile ? '' : 'w-full sm:w-auto'
              } min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded-lg bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6] hover:bg-[#D1FADF] dark:hover:bg-[#09422A] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 tabular-nums-fa`}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2} />
              <span>در سبد ({formatDigits(inCartQty, numeralMode)})</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => toggleStockAlert(product.id)}
              aria-pressed={isAlerted}
              className={`btn-tap ${
                isListMobile ? '' : 'w-full sm:w-auto'
              } min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0 ${
                isAlerted
                  ? 'bg-[#13171F] dark:bg-[#222226] text-white'
                  : 'bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#3F3F46] dark:text-[#B4B8C2]'
              }`}
            >
              <Bell className="w-4 h-4" strokeWidth={1.5} />
              <span>{isAlerted ? 'اطلاع می‌دهیم' : 'خبرم کن'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
