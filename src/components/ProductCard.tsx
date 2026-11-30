import React from 'react';
import { motion } from 'motion/react';
import { Bell, Check, Heart, Plus, Scale, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';
import { UI_EASE } from '../utils/motionHelpers';
import { formatToman, toPersianDigits } from '../utils/storeLogic';
import { useTemporarilyAdded } from '../utils/useTemporarilyAdded';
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
          style: 'bg-[#ECFDF3] text-[#067647] border border-[#ABEFC6]',
        }
      : { label: 'ناموجود', style: 'bg-[#13171F] text-white border border-[#13171F]' }
    : product.discountPercent && product.discountPercent > 0
    ? {
        label: `${toPersianDigits(product.discountPercent)}٪`,
        fullLabel: `${toPersianDigits(product.discountPercent)}٪ تخفیف`,
        style: 'bg-[#D92D20] text-white border border-[#D92D20]',
      }
    : product.badgeText
    ? {
        label: product.badgeText,
        fullLabel: product.badgeText,
        style: 'bg-[#EEF3FC] text-[#1453D6] border border-[#D4E2FA]',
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
      className={`group card-lift bg-white rounded-xl border border-[#E4E8EE] hover:border-[#C5CEDB] hover:shadow-md flex ${
        isListMobile ? 'flex-row sm:flex-col' : 'flex-col'
      } overflow-hidden ${className}`}
    >
      {/* Studio neutral image stage */}
      <div
        className={`relative overflow-hidden ${
          isDigikalaStatic ? 'bg-white' : 'bg-[#F3F5F8]'
        } ${
          isListMobile
            ? 'w-[120px] sm:w-full shrink-0 p-2.5 sm:p-4 aspect-square sm:aspect-[4/3] border-l sm:border-l-0 sm:border-b border-[#E4E8EE]/70'
            : compact
            ? 'p-2.5 sm:p-4 aspect-square sm:aspect-[4/3]'
            : 'p-3 sm:p-4 aspect-square sm:aspect-[4/3]'
        }`}
      >
        <a
          href={productHref}
          onClick={(e) => handleLinkClick(e, productPath)}
          className="w-full h-full block rounded-lg overflow-hidden focus:outline-none"
          aria-label={`مشاهده ${product.nameFa}`}
        >
          <SmartImage
            src={product.image}
            alt={product.nameFa}
            optimizeWidth={480}
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 45vw, 320px"
            width={360}
            height={270}
            className={`w-full h-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] ${
              isDigikalaStatic ? 'object-contain p-1' : 'object-cover'
            }`}
          />
        </a>

        {badge && (
          <span
            className={`absolute top-2 right-2 sm:top-3 sm:right-3 max-w-[calc(100%-16px)] truncate px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold tabular-nums-fa ${badge.style}`}
          >
            <span className="sm:hidden">{badge.label}</span>
            <span className="hidden sm:inline">{'fullLabel' in badge && badge.fullLabel ? badge.fullLabel : badge.label}</span>
          </span>
        )}

        <div
          className={`absolute ${
            isListMobile ? 'bottom-2 left-2 sm:bottom-auto sm:top-3 sm:left-3 flex-row sm:flex-col' : 'top-2 left-2 sm:top-3 sm:left-3 flex-col'
          } flex gap-1 sm:gap-1.5`}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWishlisted ? 'حذف از علاقه‌مندی' : 'افزودن به علاقه‌مندی'}
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center transition-colors ${
              isWishlisted
                ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                : 'bg-white/95 border-[#E4E8EE] text-[#4A5464] hover:text-[#B42318]'
            }`}
          >
            <motion.span
              key={isWishlisted ? 'liked' : 'unliked'}
              initial={isWishlisted ? { scale: 0.55 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 480, damping: 18 }}
              className="inline-flex items-center justify-center"
            >
              <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={1.5} />
            </motion.span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            data-testid={`compare-toggle-${product.slug}`}
            onClick={() => toggleCompare(product.id)}
            aria-label={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
            title={isCompared ? 'در لیست مقایسه' : 'مقایسه محصول'}
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center transition-colors ${
              isCompared
                ? 'bg-[#1453D6] border-[#1453D6] text-white'
                : 'bg-white/95 border-[#E4E8EE] text-[#4A5464] hover:text-[#1453D6]'
            }`}
          >
            <Scale className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
          </motion.button>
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
        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[#576071]">
          <span className="font-medium text-[#4A5464] truncate">{product.brand}</span>
          <span className="inline-flex items-center gap-0.5 sm:gap-1 font-medium text-[#4A5464] tabular-nums-fa shrink-0">
            <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#A84500] fill-[#A84500]" strokeWidth={1.5} />
            {toPersianDigits(product.rating)}
            <span className="hidden sm:inline">({toPersianDigits(product.reviewCount)})</span>
          </span>
        </div>

        <a
          href={productHref}
          onClick={(e) => handleLinkClick(e, productPath)}
          className={`text-right font-semibold text-[#11161E] hover:text-[#1453D6] transition-colors line-clamp-2 ${
            isListMobile
              ? 'text-[13px] sm:text-sm leading-5 sm:leading-6 min-h-[40px] sm:min-h-[48px]'
              : 'text-xs sm:text-sm leading-5 sm:leading-6 min-h-[40px] sm:min-h-[48px]'
          }`}
        >
          {product.nameFa}
        </a>

        <div
          className={`flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#576071] ${
            !isListMobile && compact ? 'hidden sm:flex' : ''
          }`}
        >
          <span className="line-clamp-1">
            {product.specs.storageDefault} · {product.specs.ram} رم · {product.colorLabel}
          </span>
          {product.inStock && product.stockCount <= 3 && (
            <span className="text-[#A84500] font-medium shrink-0 tabular-nums-fa">
              تنها {toPersianDigits(product.stockCount)} عدد
            </span>
          )}
        </div>

        {/* Price + Action */}
        <div
          className={`mt-auto pt-2 sm:pt-3 border-t border-[#E4E8EE] flex ${
            isListMobile
              ? 'flex-row items-end justify-between gap-2'
              : 'flex-col sm:flex-row sm:items-end justify-between gap-2'
          }`}
        >
          <div className="min-w-0">
            {product.originalPrice && product.originalPrice > product.price && product.inStock && (
              <p className="text-[10px] sm:text-[11px] text-[#576071] line-through tabular-nums-fa">
                {formatToman(product.originalPrice)} <span className="hidden sm:inline">تومان</span>
              </p>
            )}
            <p className="text-[13px] sm:text-base font-semibold text-[#11161E] tabular-nums-fa whitespace-nowrap">
              {product.inStock || inCartQty > 0 ? (
                <>
                  {formatToman(product.price)}{' '}
                  <span className="text-[10px] sm:text-[11px] font-normal text-[#4A5464]">تومان</span>
                </>
              ) : (
                <span className="text-[11px] sm:text-xs font-medium text-[#576071]">اتمام موجودی</span>
              )}
            </p>
          </div>

          {product.inStock ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={handleCardBuy}
              data-added={recentlyAdded ? 'true' : undefined}
              className={`${
                isListMobile ? '' : 'w-full sm:w-auto'
              } h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors shrink-0 sm:min-w-[78px] ${
                recentlyAdded
                  ? 'bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647]'
                  : 'bg-[#F1F3F6] hover:bg-[#1453D6] text-[#11161E] hover:text-white'
              }`}
              aria-label={`افزودن ${product.nameFa} به سبد خرید`}
            >
              {recentlyAdded ? (
                <motion.span
                  key="added"
                  initial={{ opacity: 0, scale: 0.82 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.18, ease: UI_EASE }}
                  className="inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>اضافه شد</span>
                </motion.span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 hidden sm:inline-block" strokeWidth={1.5} />
                  <Plus className="w-3.5 h-3.5 sm:hidden" strokeWidth={2} />
                  <span className={isListMobile ? '' : 'hidden sm:inline'}>خرید</span>
                  {!isListMobile && <span className="sm:hidden">افزودن به سبد</span>}
                </span>
              )}
            </motion.button>
          ) : inCartQty > 0 ? (
            <a
              href={buildHref('/cart')}
              onClick={(e) => handleLinkClick(e, '/cart')}
              className={`${
                isListMobile ? '' : 'w-full sm:w-auto'
              } h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647] hover:bg-[#D1FADF] text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors shrink-0 tabular-nums-fa`}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2} />
              <span>در سبد ({toPersianDigits(inCartQty)})</span>
            </a>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => toggleStockAlert(product.id)}
              className={`${
                isListMobile ? '' : 'w-full sm:w-auto'
              } h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors shrink-0 ${
                isAlerted
                  ? 'bg-[#13171F] text-white'
                  : 'bg-[#F1F3F6] hover:bg-[#EAECEF] text-[#4A5464]'
              }`}
            >
              <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
              <span>{isAlerted ? 'اطلاع می‌دهیم' : 'خبرم کن'}</span>
            </motion.button>
          )}
        </div>
      </div>
    </article>
  );
};
