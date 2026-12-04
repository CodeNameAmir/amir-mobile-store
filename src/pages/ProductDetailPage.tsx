import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  Calculator,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Heart,
  MapPin,
  Maximize2,
  MessageSquareMore,
  Minus,
  Plus,
  Scale,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
  Trash2,
  TrendingDown,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import {
  ProductBuyBoxSkeleton,
  ProductDetailSkeleton,
  ReviewCardSkeleton,
  SkeletonBox,
} from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { hydrateProduct } from '../data/catalog';
import { storeApi } from '../lib/authApi';
import type { CategoryId, Product, ProductQuestion, ProductReview } from '../types/store';
import { UI_EASE } from '../utils/motionHelpers';
import { useTemporarilyAdded } from '../utils/useTemporarilyAdded';
import {
  calculateInstallmentPlan,
  findMatchingCartItem,
  formatPersianDate,
  formatToman,
  getVariantPrice,
  NATIONAL_POST_SHIPPING_FEE,
  selectComplementaryProducts,
  TEHRAN_EXPRESS_SHIPPING_FEE,
  toPersianDigits,
} from '../utils/storeLogic';
import {
  applyDocumentSeoMeta,
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildRouteSeoMetadata,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';

interface ProductDetailPageProps {
  slug: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug }) => {
  const {
    products,
    categories,
    productsLoading,
    upsertProduct,
    buildHref,
    handleLinkClick,
    navigate,
    navigateToCatalog,
    cart,
    addToCart,
    updateCartQty,
    removeCartItem,
    storeSettings,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    recentlyViewedIds,
    markProductViewed,
    stockAlerts,
    toggleStockAlert,
    priceAlerts,
    togglePriceAlert,
    user,
    showToast,
  } = useStore();

  const [liveLookup, setLiveLookup] = useState<{
    slug: string;
    product: Product | null;
    loading: boolean;
  }>({ slug: '', product: null, loading: true });

  const productFromList = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug) || null,
    [products, slug]
  );

  // Always verify live stock, price, and specs from the database when entering a product page
  // and silently refresh variant availability whenever cart or live catalog changes.
  useEffect(() => {
    let active = true;
    setLiveLookup((prev) =>
      prev.slug === slug && prev.product
        ? { ...prev, loading: false }
        : { slug, product: null, loading: true }
    );
    storeApi
      .getProductBySlug(slug)
      .then((res) => {
        if (!active) return;
        const hydrated = hydrateProduct(res.product);
        setLiveLookup({ slug, product: hydrated, loading: false });
        upsertProduct(hydrated);
      })
      .catch(() => {
        if (!active) return;
        setLiveLookup((prev) =>
          prev.slug === slug && prev.product
            ? { ...prev, loading: false }
            : { slug, product: null, loading: false }
        );
      });
    return () => {
      active = false;
    };
  }, [slug, upsertProduct, cart.length, cart.reduce((s, i) => s + i.qty, 0)]);

  const isCurrentSlugLookup = liveLookup.slug === slug;
  const liveStockChecking = !isCurrentSlugLookup || liveLookup.loading;
  const liveProduct = isCurrentSlugLookup ? liveLookup.product : null;
  const baseProduct = liveProduct || (!productsLoading ? productFromList : null);
  const product = useMemo(() => {
    if (!baseProduct) return null;
    if (
      productFromList &&
      productFromList.id === baseProduct.id &&
      (productFromList.stockCount !== baseProduct.stockCount ||
        productFromList.inStock !== baseProduct.inStock)
    ) {
      return {
        ...baseProduct,
        stockCount: productFromList.stockCount,
        inStock: productFromList.inStock,
        reservedInCartCount: productFromList.reservedInCartCount,
      };
    }
    return baseProduct;
  }, [baseProduct, productFromList]);
  const productId = product?.id ?? null;

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedColorId, setSelectedColorId] = useState('');
  const [selectedStorage, setSelectedStorage] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'specs' | 'review' | 'comments' | 'qa'>('specs');
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState(user?.fullName || '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [useReviewUsername, setUseReviewUsername] = useState(true);
  const [questions, setQuestions] = useState<ProductQuestion[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [submittingQuestion, setSubmittingQuestion] = useState(false);
  const [questionAuthor, setQuestionAuthor] = useState(user?.fullName || '');
  const [questionText, setQuestionText] = useState('');
  const [questionSubmittedNotice, setQuestionSubmittedNotice] = useState<string | null>(null);
  const [guestAlertEmail, setGuestAlertEmail] = useState('');
  const [guestPriceBoxOpen, setGuestPriceBoxOpen] = useState(false);
  const [guestPriceEmail, setGuestPriceEmail] = useState('');
  const { recentlyAdded, triggerAdded } = useTemporarilyAdded(2000);

  useEffect(() => {
    if (user?.fullName && !reviewAuthor.trim()) {
      setReviewAuthor(user.fullName);
    }
    if (user?.fullName && !questionAuthor.trim()) {
      setQuestionAuthor(user.fullName);
    }
  }, [user?.fullName]);

  useEffect(() => {
    if (!productId || !product) return;
    let mounted = true;
    setActiveImageIndex(0);
    setLightboxOpen(false);
    setSelectedColorId(product.colors?.[0]?.id || 'default');
    setSelectedStorage(product.storageOptions?.[0]?.label || product.specs?.storageDefault || '');
    setSelectedVariantId('');
    setQuestionSubmittedNotice(null);
    setQty(1);
    markProductViewed(productId);
    setReviews([]);
    setReviewsLoading(true);
    setQuestions([]);
    setQuestionsLoading(true);
    storeApi
      .getProductReviews(productId)
      .then((fetched) => {
        if (!mounted) return;
        setReviews(fetched);
        setReviewsLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setReviewsLoading(false);
      });
    storeApi
      .getProductQuestions(productId)
      .then((fetched) => {
        if (!mounted) return;
        setQuestions(fetched);
        setQuestionsLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setQuestionsLoading(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, markProductViewed]);

  useEffect(() => {
    if (!product || !product.inStock) return;
    setQty((prev) => Math.max(1, Math.min(prev, product.stockCount || 1)));
  }, [product?.inStock, product?.stockCount]);

  useEffect(() => {
    if (!product) {
      removeJsonLdScript('product-jsonld');
      removeJsonLdScript('product-breadcrumb-jsonld');
      return;
    }

    const activeCat = categories.find(
      (c) => c.slug === product.category || c.id === product.category
    );
    const liveReviewCount = reviews.length > 0 ? Math.max(reviews.length, product.reviewCount) : product.reviewCount;
    const seoMeta = buildRouteSeoMetadata({
      route: { page: 'product', slug: product.slug },
      categories,
      products: [product],
      origin: SITE_ORIGIN,
    });
    applyDocumentSeoMeta(seoMeta);

    upsertJsonLdScript(
      'product-jsonld',
      buildProductJsonLd(product, {
        siteOrigin: SITE_ORIGIN,
        reviewCount: liveReviewCount,
        ratingValue: product.rating,
      })
    );
    upsertJsonLdScript(
      'product-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          {
            name: activeCat?.label || 'کاتالوگ محصولات',
            url: activeCat ? `/catalog?cat=${encodeURIComponent(activeCat.slug)}` : '/catalog',
          },
          { name: product.nameFa, url: `/product/${encodeURIComponent(product.slug)}` },
        ],
        SITE_ORIGIN
      )
    );

    return () => {
      removeJsonLdScript('product-jsonld');
      removeJsonLdScript('product-breadcrumb-jsonld');
    };
  }, [categories, product, reviews.length]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list = [product.image, ...(Array.isArray(product.images) ? product.images : [])]
      .filter((u): u is string => typeof u === 'string')
      .map((u) => u.trim())
      .filter(Boolean);
    return [...new Set(list)];
  }, [product]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (galleryImages.length > 1 && e.key === 'ArrowLeft') {
        setActiveImageIndex((i) => (i + 1) % galleryImages.length);
      } else if (galleryImages.length > 1 && e.key === 'ArrowRight') {
        setActiveImageIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, galleryImages.length]);

  const complementaryItems = useMemo(() => {
    if (!product) return [];
    return selectComplementaryProducts(product, products, 4);
  }, [products, product]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.category === product.category)
      .sort((a, b) => Number(b.inStock) - Number(a.inStock))
      .slice(0, 4);
  }, [products, product]);

  const recentOtherProducts = useMemo(() => {
    if (!product) return [];
    return recentlyViewedIds
      .filter((id) => id !== product.id)
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 4);
  }, [recentlyViewedIds, products, product]);

  if (!product && (productsLoading || liveStockChecking)) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-16 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[#11161E]">محصول مورد نظر یافت نشد</h1>
        <p className="text-sm text-[#4A5464]">
          ممکن است نشانی محصول تغییر کرده یا از فهرست حذف شده باشد.
        </p>
        <a
          href={buildHref('/catalog')}
          onClick={(e) => handleLinkClick(e, '/catalog')}
          className="h-10 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-sm font-semibold inline-flex items-center transition-colors"
        >
          بازگشت به فروشگاه
        </a>
      </div>
    );
  }

  const productColors = Array.isArray(product.colors) ? product.colors : [];
  const activeColor = productColors.find((c) => c.id === selectedColorId) ?? productColors[0];

  const matchingVariants = (() => {
    if (!product.variants || product.variants.length === 0) return [];
    const published = product.variants.filter((v) => v.isPublished !== false);
    const pool = published.length > 0 ? published : product.variants;
    const colorHexLow = (activeColor?.hex || '').toLowerCase();
    const colorName = activeColor?.name || '';
    const exact = pool.filter(
      (v) =>
        (!v.storage || !selectedStorage || v.storage === selectedStorage) &&
        (v.colorId === activeColor?.id ||
          v.colorNameFa === colorName ||
          (v.colorHex || '').toLowerCase() === colorHexLow)
    );
    if (exact.length > 0) return exact;
    return pool.filter((v) => v.storage === selectedStorage);
  })();

  const activeVariant =
    matchingVariants.find((v) => v.id === selectedVariantId) ?? matchingVariants[0] ?? null;

  const fallbackPricing = getVariantPrice(product, selectedStorage);
  const variantPrice = activeVariant ? activeVariant.priceToman : fallbackPricing.price;
  const variantOriginal = activeVariant
    ? activeVariant.originalPriceToman ?? activeVariant.priceToman
    : fallbackPricing.originalPrice;
  const effectiveStockCount =
    typeof activeVariant?.availableStock === 'number'
      ? activeVariant.availableStock
      : product.stockCount;
  const effectiveInStock = product.inStock && effectiveStockCount > 0;
  const baseWarranty = activeVariant?.warrantyName || product.warranty;

  const effectiveUnitPrice = variantPrice;
  const effectiveOriginalPrice = variantOriginal;
  const effectiveWarranty = baseWarranty;

  const matchingCartItem = findMatchingCartItem(cart, {
    productId: product.id,
    variantId: activeVariant?.id,
    colorName: activeColor?.name ?? product.colorLabel,
    storageLabel: selectedStorage,
    warranty: effectiveWarranty,
  });
  const maxCartStock = matchingCartItem
    ? Math.max(matchingCartItem.qty, matchingCartItem.stockCount ?? 0, matchingCartItem.qty + Math.max(0, effectiveStockCount))
    : Math.max(1, effectiveStockCount || product.stockCount || 1);
  const freeShippingQualifies = effectiveUnitPrice >= storeSettings.freeShippingThreshold;

  const installmentPreview = calculateInstallmentPlan(effectiveUnitPrice, 30, 12);

  const categoryLabel =
    categories.find((c) => c.id === product.category || c.slug === product.category)?.label ??
    'محصولات';
  const isWishlisted = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const isAlerted = stockAlerts.includes(product.id);
  const isPriceAlerted = priceAlerts.includes(product.id);
  const currentGalleryImg = galleryImages[activeImageIndex % Math.max(1, galleryImages.length)] || product.image;
  const formattedPriceDate = formatPersianDate(product.priceUpdatedAt || product.updatedAt);

  const handleShareProduct = async () => {
    const shareUrl = window.location.href;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: product.nameFa,
          text: `${product.nameFa} با قیمت ${formatToman(effectiveUnitPrice)} تومان در فروشگاه موبایل امیر`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('لینک مستقیم محصول در حافظه کپی شد و آماده اشتراک‌گذاری است.', 'success');
    } catch {
      showToast(`لینک محصول: ${shareUrl}`, 'info');
    }
  };

  const handleAddToCart = async (goToCart = false) => {
    const added = await addToCart(product, {
      variantId: activeVariant?.id,
      sku: activeVariant?.sku,
      partNumber: activeVariant?.partNumber || undefined,
      simType: activeVariant?.simType || undefined,
      colorName: activeColor?.name ?? product.colorLabel,
      colorHex: activeColor?.hex ?? '#1e293b',
      storageLabel: selectedStorage,
      warranty: effectiveWarranty,
      unitPrice: effectiveUnitPrice,
      originalUnitPrice: effectiveOriginalPrice,
      stockCount: effectiveStockCount,
      qty,
    });
    if (!added) return;
    if (!goToCart) {
      triggerAdded();
    } else {
      navigate('/cart');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewAuthor.trim().length < 2 || reviewText.trim().length < 8) {
      showToast('لطفاً نام و متن دیدگاه (حداقل ۸ کاراکتر) را وارد کنید.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      const savedReview = await storeApi.submitProductReview(product.id, {
        author: reviewAuthor.trim(),
        rating: reviewRating,
        comment: reviewText.trim(),
        useUsername: Boolean(user?.username && useReviewUsername),
      });
      if (savedReview.isApproved) {
        setReviews((prev) => [savedReview, ...prev]);
        showToast('دیدگاه شما ثبت و منتشر شد؛ اعلان تایید در حساب کاربریتان ثبت گردید.', 'success');
      } else {
        showToast('دیدگاه شما ثبت شد و پس از تایید، از طریق مرکز اعلان و ایمیل اطلاع‌رسانی می‌شود.', 'success');
      }
      setReviewAuthor(user?.fullName || '');
      setReviewText('');
      setReviewRating(5);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ثبت دیدگاه.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (questionAuthor.trim().length < 2 || questionText.trim().length < 8) {
      showToast('لطفاً نام و متن پرسش (حداقل ۸ کاراکتر) را وارد کنید.', 'error');
      return;
    }
    setSubmittingQuestion(true);
    try {
      const created = await storeApi.submitProductQuestion(product.id, {
        authorName: questionAuthor.trim(),
        question: questionText.trim(),
      });
      if (!created.pendingApproval && created.isApproved) {
        setQuestions((prev) => [created, ...prev]);
        setQuestionSubmittedNotice(null);
        showToast('پرسش شما ثبت شد؛ پاسخ کارشناس از طریق اعلان و پیامک اطلاع‌رسانی می‌شود.', 'success');
      } else {
        setQuestionSubmittedNotice(
          'پرسش شما با موفقیت ثبت شد و به محض پاسخ کارشناس از طریق مرکز اعلان‌ها، ایمیل و پیامک مطلع خواهید شد.'
        );
        showToast('پرسش شما ثبت شد و پس از پاسخ کارشناس به شما اطلاع‌رسانی می‌شود.', 'success');
      }
      setQuestionText('');
      setQuestionAuthor(user?.fullName || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ثبت پرسش.', 'error');
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const handleStockAlertClick = async () => {
    if (!user && !isAlerted) {
      const trimmedEmail = guestAlertEmail.trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        showToast('لطفاً ایمیل معتبر خود را برای اطلاع‌رسانی موجودی وارد کنید.', 'error');
        return;
      }
      await toggleStockAlert(product.id, {
        email: trimmedEmail,
        variantId: activeVariant?.id ?? null,
      });
      return;
    }
    await toggleStockAlert(product.id, {
      email: !user && guestAlertEmail.trim() ? guestAlertEmail.trim() : undefined,
      variantId: activeVariant?.id ?? null,
    });
  };

  const handlePriceAlertClick = async () => {
    if (user) {
      await togglePriceAlert(product.id);
      return;
    }
    if (isPriceAlerted) {
      await togglePriceAlert(product.id, {
        email: guestPriceEmail.trim() || undefined,
      });
      setGuestPriceBoxOpen(false);
      return;
    }
    setGuestPriceBoxOpen((prev) => !prev);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 md:py-8 space-y-10">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-2 text-xs text-[#576071]">
        <a
          href={buildHref('/')}
          onClick={(e) => handleLinkClick(e, '/')}
          className="hover:text-[#11161E]"
        >
          فروشگاه موبایل امیر
        </a>
        <span>/</span>
        <a
          href={buildHref(`/catalog?cat=${encodeURIComponent(product.category)}`)}
          onClick={(e) => {
            if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
              e.preventDefault();
              navigateToCatalog({ category: product.category as CategoryId });
            }
          }}
          className="hover:text-[#11161E]"
        >
          {categoryLabel}
        </a>
        <span>/</span>
        <span className="font-medium text-[#11161E] line-clamp-1">{product.nameFa}</span>
      </nav>

      {/* Main 3-Column PDP Grid */}
      <div className="bg-white rounded-2xl border border-[#E4E8EE] p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Col 1: Product Multi-Image Gallery Slider */}
        <div className="lg:col-span-4 min-w-0 space-y-3">
          <div className="relative aspect-square rounded-xl bg-white border border-[#E4E8EE] overflow-hidden p-4 sm:p-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.button
                type="button"
                key={currentGalleryImg}
                initial={{ opacity: 0.35, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.35, scale: 0.985 }}
                transition={{ duration: 0.2, ease: UI_EASE }}
                onClick={() => setLightboxOpen(true)}
                aria-label="بزرگ‌نمایی تصویر محصول"
                className="w-full h-full block cursor-zoom-in focus:outline-none"
              >
                <SmartImage
                  src={currentGalleryImg}
                  alt={`${product.nameFa} - تصویر ${toPersianDigits(activeImageIndex + 1)}`}
                  loading="eager"
                  fetchPriority="high"
                  optimizeWidth={800}
                  sizes="(max-width: 1024px) 92vw, 420px"
                  width={640}
                  height={640}
                  data-testid="pdp-main-image"
                  containerClassName="w-full h-full bg-white flex items-center justify-center"
                  className="w-full h-full object-contain rounded-lg"
                />
              </motion.button>
            </AnimatePresence>
            {product.discountPercent && product.inStock && (
              <span className="absolute top-4 right-4 px-2.5 py-1 rounded-md bg-[#FDF1E8] border border-[#F5D6BE] text-[#A84500] text-xs font-medium tabular-nums-fa">
                {toPersianDigits(product.discountPercent)}٪ تخفیف ویژه
              </span>
            )}
            <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                data-testid="pdp-gallery-wishlist-btn"
                onClick={() => toggleWishlist(product.id)}
                aria-label="افزودن به علاقه‌مندی‌ها"
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                  isWishlisted
                    ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                    : 'bg-white border-[#E4E8EE] text-[#4A5464] hover:text-[#B42318]'
                }`}
              >
                <motion.span
                  key={isWishlisted ? 'liked' : 'unliked'}
                  initial={isWishlisted ? { scale: 0.55 } : false}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 480, damping: 18 }}
                  className="inline-flex items-center justify-center"
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={1.5} />
                </motion.span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                data-testid="pdp-compare-toggle"
                onClick={() => toggleCompare(product.id)}
                aria-label="افزودن به مقایسه"
                title="مقایسه محصول"
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                  isCompared
                    ? 'bg-[#1453D6] border-[#1453D6] text-white'
                    : 'bg-white border-[#E4E8EE] text-[#4A5464] hover:text-[#1453D6]'
                }`}
              >
                <Scale className="w-4 h-4" strokeWidth={1.5} />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                data-testid="pdp-share-btn"
                onClick={handleShareProduct}
                aria-label="اشتراک‌گذاری محصول"
                title="اشتراک‌گذاری محصول"
                className="w-9 h-9 rounded-lg bg-white border border-[#E4E8EE] text-[#4A5464] hover:text-[#1453D6] flex items-center justify-center transition-colors"
              >
                <Share2 className="w-4 h-4" strokeWidth={1.5} />
              </motion.button>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              data-testid="pdp-open-lightbox-btn"
              onClick={() => setLightboxOpen(true)}
              aria-label="بزرگ‌نمایی گالری تصاویر"
              title="بزرگ‌نمایی تصویر"
              className="absolute bottom-3 right-3 z-10 w-9 h-9 rounded-lg bg-white/95 hover:bg-white border border-[#E4E8EE] text-[#4A5464] hover:text-[#1453D6] flex items-center justify-center transition-colors"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.5} />
            </motion.button>

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  data-testid="pdp-gallery-prev"
                  onClick={() =>
                    setActiveImageIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length)
                  }
                  aria-label="تصویر قبلی"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/95 hover:bg-white border border-[#E4E8EE] text-[#11161E] flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  data-testid="pdp-gallery-next"
                  onClick={() => setActiveImageIndex((i) => (i + 1) % galleryImages.length)}
                  aria-label="تصویر بعدی"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/95 hover:bg-white border border-[#E4E8EE] text-[#11161E] flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <span
                  dir="ltr"
                  className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#13171F]/85 text-white text-[11px] font-medium tabular-nums-fa"
                >
                  {toPersianDigits(activeImageIndex + 1)} / {toPersianDigits(galleryImages.length)}
                </span>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1" data-testid="pdp-gallery-thumbs">
              {galleryImages.map((imgSrc, idx) => (
                <button
                  key={`${imgSrc}-${idx}`}
                  type="button"
                  data-testid={`pdp-thumb-${idx}`}
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`نمایش تصویر ${toPersianDigits(idx + 1)}`}
                  className={`w-16 h-16 rounded-lg overflow-hidden border shrink-0 bg-white transition-colors ${
                    idx === activeImageIndex
                      ? 'border-[#1453D6] ring-2 ring-[#1453D6]/20'
                      : 'border-[#E4E8EE] opacity-75 hover:opacity-100'
                  }`}
                >
                  <SmartImage
                    src={imgSrc}
                    alt={`${product.nameFa} ${idx + 1}`}
                    optimizeWidth={160}
                    sizes="64px"
                    width={64}
                    height={64}
                    containerClassName="w-full h-full bg-white flex items-center justify-center"
                    className="w-full h-full object-contain p-1"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#F1F3F6] border border-[#E4E8EE] text-[#11161E] font-medium flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#4A5464] shrink-0" strokeWidth={1.5} />
              <span>کد رجیستری همتا</span>
            </div>
            <div className="p-3 rounded-lg bg-[#F1F3F6] border border-[#E4E8EE] text-[#11161E] font-medium flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#4A5464] shrink-0" strokeWidth={1.5} />
              <span>بسته‌بندی پلمپ ضدضربه</span>
            </div>
          </div>
        </div>

        {/* Col 2: Title, Variant Configurator, Quick Specs */}
        <div className="lg:col-span-5 min-w-0 space-y-6">
          <div className="space-y-2 border-b border-[#E4E8EE] pb-5">
            <div className="flex items-center justify-between gap-2">
              <a
                href={buildHref(`/catalog?brand=${encodeURIComponent(product.brand)}`)}
                onClick={(e) => {
                  if (e.button === 0 && !e.metaKey && !e.ctrlKey) {
                    e.preventDefault();
                    navigateToCatalog({ brand: product.brand });
                  }
                }}
                className="text-xs font-medium text-[#1453D6] hover:underline"
              >
                {product.brand}
              </a>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#11161E] tabular-nums-fa">
                <Star className="w-4 h-4 text-[#A84500] fill-[#A84500]" strokeWidth={1.5} />
                {toPersianDigits(product.rating)} از ۵ ({toPersianDigits(reviews.length)} دیدگاه)
              </span>
            </div>

            <h1 className="text-lg sm:text-2xl font-semibold text-[#11161E] leading-9">
              {product.nameFa}
            </h1>
            <p className="text-xs text-[#576071] font-normal" dir="ltr">
              {product.nameEn}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <p className="text-xs font-medium text-[#067647]">
                {toPersianDigits(product.recommendPercent)}٪ از خریداران این کالا را پیشنهاد کرده‌اند
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  data-testid="pdp-wishlist-btn"
                  aria-pressed={isWishlisted}
                  onClick={() => toggleWishlist(product.id)}
                  className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    isWishlisted
                      ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                      : 'bg-[#F7F8FA] border-[#E4E8EE] text-[#11161E] hover:border-[#C5CEDB]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={1.5} />
                  <span>{isWishlisted ? 'در لیست علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}</span>
                </motion.button>
                <button
                  type="button"
                  data-testid="pdp-price-alert-btn"
                  aria-pressed={isPriceAlerted}
                  onClick={handlePriceAlertClick}
                  className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    isPriceAlerted
                      ? 'bg-[#EEF3FC] border-[#D4E2FC] text-[#1453D6]'
                      : 'bg-white border-[#E4E8EE] text-[#4A5464] hover:text-[#1453D6] hover:border-[#C5CEDB]'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{isPriceAlerted ? 'هشدار کاهش قیمت فعال' : 'اطلاع از کاهش قیمت'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareProduct}
                  className="h-8 px-3 rounded-lg border border-[#E4E8EE] bg-white text-xs font-medium text-[#4A5464] hover:text-[#1453D6] hover:border-[#C5CEDB] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>اشتراک‌گذاری</span>
                </button>
              </div>
            </div>
            {!user && guestPriceBoxOpen && !isPriceAlerted && (
              <div className="mt-2 p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E8EE] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="email"
                  dir="ltr"
                  value={guestPriceEmail}
                  onChange={(e) => setGuestPriceEmail(e.target.value)}
                  placeholder="name@example.com"
                  aria-label="ایمیل دریافت هشدار کاهش قیمت"
                  className="flex-1 h-9 px-3 rounded-lg bg-white border border-[#E4E8EE] text-xs text-left text-[#11161E]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const email = guestPriceEmail.trim();
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                      showToast('لطفاً نشانی ایمیل معتبر وارد کنید.', 'error');
                      return;
                    }
                    await togglePriceAlert(product.id, { email });
                    setGuestPriceBoxOpen(false);
                  }}
                  className="h-9 px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold whitespace-nowrap"
                >
                  ثبت هشدار قیمت
                </button>
              </div>
            )}
          </div>

          {/* Color Picker */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#11161E]">
              رنگ انتخابی <span className="text-[#1453D6] font-medium">{activeColor?.name}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((color) => {
                const selected = color.id === activeColor?.id;
                return (
                  <motion.button
                    key={color.id}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      setSelectedColorId(color.id);
                      setSelectedVariantId('');
                    }}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                      selected
                        ? 'border-[#1453D6] bg-[#EEF3FC] text-[#1453D6] ring-1 ring-[#1453D6]/20'
                        : 'border-[#E4E8EE] bg-white text-[#4A5464] hover:border-[#C5CEDB]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span>{color.name}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Storage / Variant Selector */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#11161E]">ظرفیت و نسخه</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {product.storageOptions.map((opt) => {
                const selected = opt.label === selectedStorage;
                return (
                  <motion.button
                    key={opt.label}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    data-testid={`variant-storage-${opt.label}`}
                    onClick={() => {
                      setSelectedStorage(opt.label);
                      setSelectedVariantId('');
                    }}
                    className={`p-3 rounded-lg border text-right transition-colors ${
                      selected
                        ? 'border-[#1453D6] bg-[#EEF3FC] text-[#1453D6] ring-1 ring-[#1453D6]/20'
                        : 'border-[#E4E8EE] bg-white text-[#11161E] hover:border-[#C5CEDB]'
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="text-[11px] text-[#4A5464] mt-0.5">{opt.subtitle}</p>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Sub-variant Picker (when multiple part numbers / SIMs / RAMs / warranties exist for same color+storage) */}
          {matchingVariants.length > 1 && (
            <div className="space-y-2.5" data-testid="pdp-variant-options">
              <p className="text-xs font-semibold text-[#11161E]">انتخاب پارت‌نامبر / گارانتی / مشخصات تنوع</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchingVariants.map((variant) => {
                  const isSelected = activeVariant?.id === variant.id;
                  const metaParts = [
                    variant.partNumber,
                    variant.simType,
                    variant.ram ? `رم ${variant.ram}` : null,
                    variant.warrantyName,
                  ].filter(Boolean);
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      data-testid={`pdp-variant-option-${variant.sku}`}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`p-3 rounded-lg border text-right transition-colors space-y-1 ${
                        isSelected
                          ? 'border-[#1453D6] bg-[#EEF3FC] text-[#1453D6]'
                          : 'border-[#E4E8EE] bg-white text-[#11161E] hover:border-[#C5CEDB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span dir="ltr" className="font-mono">
                          {variant.partNumber || variant.sku}
                        </span>
                        <span className="tabular-nums-fa">{formatToman(variant.priceToman)} تومان</span>
                      </div>
                      {metaParts.length > 0 && (
                        <p className="text-[11px] text-[#4A5464] line-clamp-1">{metaParts.join(' · ')}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Variant (SKU / Part Number / SIM / RAM) Metadata */}
          {activeVariant && (
            <div
              data-testid="pdp-variant-meta"
              className="rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs"
            >
              <div className="space-y-0.5">
                <p className="text-[11px] text-[#576071] font-normal">کد تنوع (SKU)</p>
                <p
                  data-testid="pdp-variant-sku"
                  dir="ltr"
                  className="font-mono font-medium text-[#11161E] text-[11px] text-right truncate"
                >
                  {activeVariant.sku}
                </p>
              </div>
              {activeVariant.partNumber && (
                <div className="space-y-0.5">
                  <p className="text-[11px] text-[#576071] font-normal">پارت‌نامبر / ریجن</p>
                  <p
                    data-testid="pdp-variant-part"
                    dir="ltr"
                    className="font-mono font-medium text-[#1453D6] text-right"
                  >
                    {activeVariant.partNumber}
                  </p>
                </div>
              )}
              {activeVariant.simType && (
                <div className="space-y-0.5 col-span-2 sm:col-span-1">
                  <p className="text-[11px] text-[#576071] font-normal">پشتیبانی سیم‌کارت</p>
                  <p className="font-medium text-[#11161E]">{activeVariant.simType}</p>
                </div>
              )}
              {activeVariant.ram && (
                <div className="space-y-0.5">
                  <p className="text-[11px] text-[#576071] font-normal">حافظه رم نسخه</p>
                  <p className="font-medium text-[#11161E] tabular-nums-fa">{activeVariant.ram}</p>
                </div>
              )}
            </div>
          )}

          {/* 4 Hardware Highlights */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#576071]">
                <Smartphone className="w-3.5 h-3.5 text-[#4A5464]" strokeWidth={1.5} />
                <span>نمایشگر</span>
              </div>
              <p className="text-xs font-semibold text-[#11161E]">{product.specs.display}</p>
              <p className="text-[11px] text-[#4A5464]">{product.specs.displayDetails}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#576071]">
                <Cpu className="w-3.5 h-3.5 text-[#4A5464]" strokeWidth={1.5} />
                <span>پردازنده</span>
              </div>
              <p className="text-xs font-semibold text-[#11161E]">{product.specs.chipset}</p>
              <p className="text-[11px] text-[#4A5464]">{product.specs.chipsetDetails}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#576071]">
                <Camera className="w-3.5 h-3.5 text-[#4A5464]" strokeWidth={1.5} />
                <span>دوربین / قابلیت</span>
              </div>
              <p className="text-xs font-semibold text-[#11161E]">{product.specs.camera}</p>
              <p className="text-[11px] text-[#4A5464]">{product.specs.cameraDetails}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#576071]">
                <Zap className="w-3.5 h-3.5 text-[#4A5464]" strokeWidth={1.5} />
                <span>باتری و شارژ</span>
              </div>
              <p className="text-xs font-semibold text-[#11161E]">{product.specs.battery}</p>
              <p className="text-[11px] text-[#4A5464]">{product.specs.batteryDetails}</p>
            </div>
          </div>
        </div>

        {/* Col 3: Sticky Buy Box */}
        <div className="lg:col-span-3 min-w-0">
          <div className="rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] p-4 space-y-3.5 sticky top-24">
            <div className="space-y-2 border-b border-[#E4E8EE] pb-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#4A5464]">فروشنده</span>
                <span className="font-semibold text-[#11161E]">فروشگاه موبایل امیر</span>
              </div>
              <div className="flex items-start gap-2 text-xs text-[#11161E] bg-white p-2.5 rounded-lg border border-[#E4E8EE]">
                <ShieldCheck className="w-4 h-4 text-[#4A5464] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-0.5">
                  <span className="font-medium leading-5 block">{baseWarranty}</span>
                  {activeVariant?.warrantyCoverageFa && (
                    <span className="text-[11px] text-[#4A5464] leading-4 block">
                      {activeVariant.warrantyCoverageFa}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="min-h-[340px] space-y-3">
            {liveStockChecking ? (
              <ProductBuyBoxSkeleton />
            ) : effectiveInStock || Boolean(matchingCartItem) ? (
              <>
                <div className="space-y-1">
                  {effectiveOriginalPrice > effectiveUnitPrice && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#576071] line-through tabular-nums-fa">
                        {formatToman(effectiveOriginalPrice)} تومان
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#FDF1E8] border border-[#F5D6BE] text-[#A84500] font-medium text-[11px] tabular-nums-fa">
                        سود شما: {formatToman(effectiveOriginalPrice - effectiveUnitPrice)}
                      </span>
                    </div>
                  )}
                  <p
                    data-testid="pdp-price"
                    className="text-2xl font-semibold text-[#11161E] tabular-nums-fa pt-1"
                  >
                    {formatToman(effectiveUnitPrice)}{' '}
                    <span className="text-xs font-normal text-[#4A5464]">تومان</span>
                  </p>
                  {effectiveStockCount > 0 ? (
                    <p className="text-[11px] font-medium text-[#067647]">
                      موجود در انبار امیر ({toPersianDigits(effectiveStockCount)} عدد آماده ارسال)
                    </p>
                  ) : (
                    <p className="text-[11px] font-medium text-[#1453D6]">
                      آخرین موجودی این کالا در سبد خرید شما رزرو شده است
                    </p>
                  )}
                  <p
                    data-testid="pdp-price-updated-at"
                    className="text-[11px] text-[#576071] inline-flex items-center gap-1 pt-1 tabular-nums-fa"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-[#576071]" strokeWidth={1.5} />
                    آخرین به‌روزرسانی قیمت: {formattedPriceDate}
                  </p>
                </div>

                {matchingCartItem ? (
                  <div
                    data-testid="pdp-in-cart-controls"
                    className="space-y-3 rounded-xl bg-white border border-[#1453D6]/30 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#067647]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>در سبد خرید شما</span>
                      </span>
                      <button
                        type="button"
                        data-testid="pdp-cart-remove"
                        onClick={() => removeCartItem(matchingCartItem.key)}
                        className="text-[11px] font-medium text-[#B42318] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>حذف از سبد</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between bg-[#F7F8FA] rounded-lg border border-[#E4E8EE] p-1.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        data-testid="pdp-cart-increment"
                        disabled={matchingCartItem.qty >= maxCartStock}
                        onClick={() => updateCartQty(matchingCartItem.key, 1)}
                        aria-label="افزایش تعداد در سبد خرید"
                        className="w-9 h-9 rounded-lg bg-white border border-[#E4E8EE] text-[#11161E] flex items-center justify-center hover:border-[#1453D6] hover:text-[#1453D6] disabled:opacity-45 disabled:pointer-events-none transition-colors"
                      >
                        <Plus className="w-4 h-4" strokeWidth={1.5} />
                      </motion.button>

                      <div className="text-center px-2">
                        <span
                          data-testid="pdp-cart-qty"
                          className="text-sm font-semibold text-[#11161E] tabular-nums-fa inline-flex items-center justify-center"
                        >
                          <AnimatePresence mode="popLayout" initial={false}>
                            <motion.span
                              key={matchingCartItem.qty}
                              initial={{ y: -6, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: 6, opacity: 0 }}
                              transition={{ duration: 0.14, ease: UI_EASE }}
                            >
                              {toPersianDigits(matchingCartItem.qty)} عدد
                            </motion.span>
                          </AnimatePresence>
                        </span>
                        {matchingCartItem.qty >= maxCartStock && (
                          <p className="text-[10px] text-[#A84500] mt-0.5">حداکثر موجودی</p>
                        )}
                      </div>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        data-testid="pdp-cart-decrement"
                        onClick={() =>
                          matchingCartItem.qty <= 1
                            ? removeCartItem(matchingCartItem.key)
                            : updateCartQty(matchingCartItem.key, -1)
                        }
                        aria-label={
                          matchingCartItem.qty <= 1
                            ? 'حذف از سبد خرید'
                            : 'کاهش تعداد در سبد خرید'
                        }
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                          matchingCartItem.qty <= 1
                            ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318] hover:bg-[#FEE4E2]'
                            : 'bg-white border-[#E4E8EE] text-[#11161E] hover:border-[#1453D6] hover:text-[#1453D6]'
                        }`}
                      >
                        {matchingCartItem.qty <= 1 ? (
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        ) : (
                          <Minus className="w-4 h-4" strokeWidth={1.5} />
                        )}
                      </motion.button>
                    </div>

                    <a
                      href={buildHref('/cart')}
                      onClick={(e) => handleLinkClick(e, '/cart')}
                      data-testid="pdp-go-to-cart"
                      className="w-full h-10 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                      <span>مشاهده و تکمیل سبد خرید</span>
                      <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                    </a>
                  </div>
                ) : (
                  <>
                    {/* Pre-add Quantity stepper */}
                    <div className="flex items-center justify-between bg-white rounded-lg border border-[#E4E8EE] p-2">
                      <span className="text-xs font-medium text-[#4A5464] pr-2">تعداد</span>
                      <div className="flex items-center gap-2">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => setQty((q) => Math.max(1, q - 1))}
                          aria-label="کاهش تعداد"
                          className="w-8 h-8 rounded-lg bg-[#F1F3F6] text-[#11161E] flex items-center justify-center hover:bg-[#EAECEF]"
                        >
                          <Minus className="w-4 h-4" strokeWidth={1.5} />
                        </motion.button>
                        <span className="w-6 text-center text-sm font-semibold tabular-nums-fa overflow-hidden inline-flex items-center justify-center">
                          <AnimatePresence mode="popLayout" initial={false}>
                            <motion.span
                              key={qty}
                              initial={{ y: -8, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: 8, opacity: 0 }}
                              transition={{ duration: 0.14, ease: UI_EASE }}
                            >
                              {toPersianDigits(qty)}
                            </motion.span>
                          </AnimatePresence>
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => setQty((q) => Math.min(effectiveStockCount || 5, q + 1))}
                          aria-label="افزایش تعداد"
                          className="w-8 h-8 rounded-lg bg-[#F1F3F6] text-[#11161E] flex items-center justify-center hover:bg-[#EAECEF]"
                        >
                          <Plus className="w-4 h-4" strokeWidth={1.5} />
                        </motion.button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        data-testid="pdp-add-to-cart"
                        data-added={recentlyAdded ? 'true' : undefined}
                        onClick={() => handleAddToCart(false)}
                        className={`w-full h-11 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                          recentlyAdded
                            ? 'bg-[#067647] hover:bg-[#05603A] text-white'
                            : 'bg-[#1453D6] hover:bg-[#0F44B5] text-white'
                        }`}
                      >
                        {recentlyAdded ? (
                          <motion.span
                            key="added"
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.18, ease: UI_EASE }}
                            className="inline-flex items-center gap-2"
                          >
                            <Check className="w-4 h-4" strokeWidth={2} />
                            <span>به سبد اضافه شد</span>
                          </motion.span>
                        ) : (
                          <motion.span
                            key="default"
                            initial={{ opacity: 0.2, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.16, ease: UI_EASE }}
                            className="inline-flex items-center gap-2"
                          >
                            <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                            <span>افزودن به سبد خرید</span>
                          </motion.span>
                        )}
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleAddToCart(true)}
                        className="w-full h-10 rounded-lg bg-white hover:bg-[#EEF3FC] border border-[#DCE1E8] text-[#1453D6] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>خرید فوری و مشاهده سبد</span>
                        <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                      </motion.button>
                    </div>
                  </>
                )}

                {/* Shipping Conditions Card */}
                <div
                  data-testid="pdp-shipping-conditions"
                  className="rounded-lg bg-white border border-[#E4E8EE] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#11161E] inline-flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
                      <span>شرایط ارسال و تحویل</span>
                    </span>
                    {freeShippingQualifies && (
                      <span className="px-2 py-0.5 rounded-md bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647] text-[10px] font-semibold">
                        ارسال رایگان
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 text-[11px] leading-5 text-[#4A5464]">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#576071] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>شهر تهران (پیک فوری ۳ ساعته)</span>
                      </span>
                      <span className="font-semibold text-[#11161E] shrink-0 tabular-nums-fa">
                        {freeShippingQualifies
                          ? 'رایگان'
                          : `${formatToman(TEHRAN_EXPRESS_SHIPPING_FEE)} تومان`}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-start gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-[#576071] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>سراسر ایران (تیپاکس / پیشتاز ۱-۲ روزه)</span>
                      </span>
                      <span className="font-semibold text-[#11161E] shrink-0 tabular-nums-fa">
                        {freeShippingQualifies
                          ? 'رایگان'
                          : `${formatToman(NATIONAL_POST_SHIPPING_FEE)} تومان`}
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-[#576071] border-t border-[#E4E8EE] pt-2 leading-4 tabular-nums-fa">
                    {freeShippingQualifies
                      ? `این کالا شامل ارسال رایگان به سراسر کشور (سفارش‌های بالای ${formatToman(storeSettings.freeShippingThreshold)} تومان) است.`
                      : `ارسال رایگان برای مجموع سبد بالای ${formatToman(storeSettings.freeShippingThreshold)} تومان.`}
                  </p>
                </div>

                {/* Inline Installment Preview */}
                <a
                  href={buildHref('/installments')}
                  onClick={(e) => handleLinkClick(e, '/installments')}
                  className="w-full p-3 rounded-lg bg-white border border-[#E4E8EE] hover:border-[#1453D6] text-right transition-colors flex items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-semibold text-[#1453D6] inline-flex items-center gap-1">
                      <Calculator className="w-3.5 h-3.5" strokeWidth={1.5} />
                      امکان خرید اقساطی ۱۲ ماهه
                    </p>
                    <p className="text-[11px] text-[#11161E] font-medium tabular-nums-fa">
                      ماهانه حدود {formatToman(installmentPreview.monthlyPayment)} تومان
                    </p>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-[#576071] shrink-0" strokeWidth={1.5} />
                </a>
              </>
            ) : (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-[#11161E]">این کالا فعلاً ناموجود است</p>
                <p className="text-xs text-[#4A5464] leading-6">
                  به محض شارژ مجدد انبار، از طریق ایمیل و اعلان حساب کاربری به شما اطلاع‌رسانی می‌کنیم.
                </p>
                {!user && !isAlerted && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="stock-alert-email-input"
                      className="text-[11px] font-medium text-[#11161E] block"
                    >
                      ایمیل برای دریافت هشدار موجودی
                    </label>
                    <input
                      id="stock-alert-email-input"
                      data-testid="stock-alert-email-input"
                      type="email"
                      dir="ltr"
                      value={guestAlertEmail}
                      onChange={(e) => setGuestAlertEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full h-10 px-3 rounded-lg bg-white border border-[#E4E8EE] text-xs text-[#11161E] focus:outline-none focus:border-[#1453D6]"
                    />
                  </div>
                )}
                <button
                  type="button"
                  data-testid="pdp-stock-alert-btn"
                  onClick={handleStockAlertClick}
                  className={`w-full h-11 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                    isAlerted
                      ? 'bg-[#13171F] text-white'
                      : 'bg-[#1453D6] hover:bg-[#0F44B5] text-white'
                  }`}
                >
                  <Bell className="w-4 h-4" strokeWidth={1.5} />
                  <span>{isAlerted ? 'اطلاع‌رسانی فعال شد' : 'موجود شد خبرم کن'}</span>
                </button>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>

      {/* Complementary Products */}
      {productsLoading && complementaryItems.length === 0 ? (
        <section className="space-y-4" aria-hidden="true">
          <SkeletonBox className="h-6 w-64 rounded-md" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-[#E4E8EE] p-4 flex items-center gap-4"
              >
                <SkeletonBox className="w-20 h-20 rounded-lg shrink-0" />
                <div className="flex-1 space-y-2">
                  <SkeletonBox className="h-3.5 w-5/6 rounded-md" />
                  <SkeletonBox className="h-3.5 w-24 rounded-md" />
                </div>
                <SkeletonBox className="h-8 w-14 rounded-lg shrink-0" />
              </div>
            ))}
          </div>
        </section>
      ) : (
        complementaryItems.length > 0 && (
          <section className="space-y-4" data-testid="pdp-complementary-products">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-semibold text-[#11161E]">
                  محصولات مکمل و لوازم جانبی پیشنهادی
                </h2>
                <p className="text-xs text-[#576071]">
                  اقلام سازگار و کاربردی برای تکمیل استفاده از {product.nameFa}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {complementaryItems.map((acc) => {
                const catName =
                  categories.find((c) => c.id === acc.category || c.slug === acc.category)?.label ??
                  'محصول مکمل';
                const accCartItem = findMatchingCartItem(cart, {
                  productId: acc.id,
                  colorName: acc.colors[0]?.name ?? acc.colorLabel,
                  storageLabel: acc.storageOptions[0]?.label ?? acc.specs.storageDefault,
                  warranty: acc.warranty,
                });
                return (
                  <ComplementaryAccessoryCard
                    key={acc.id}
                    acc={acc}
                    categoryLabel={catName}
                    cartQty={accCartItem?.qty ?? 0}
                    buildHref={buildHref}
                    handleLinkClick={handleLinkClick}
                    onAdd={() => addToCart(acc)}
                    onIncrement={
                      accCartItem ? () => updateCartQty(accCartItem.key, 1) : () => addToCart(acc)
                    }
                    onDecrement={
                      accCartItem
                        ? () =>
                            accCartItem.qty <= 1
                              ? removeCartItem(accCartItem.key)
                              : updateCartQty(accCartItem.key, -1)
                        : undefined
                    }
                  />
                );
              })}
            </div>
          </section>
        )
      )}

      {/* Detailed Tabs */}
      <section className="bg-white rounded-2xl border border-[#E4E8EE] overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#E4E8EE] px-5 pt-4 overflow-x-auto">
          {(
            [
              { id: 'specs', label: 'مشخصات فنی تخصصی' },
              { id: 'review', label: 'بررسی تخصصی کارشناسی' },
              { id: 'comments', label: `نظرات خریداران (${toPersianDigits(reviews.length)})` },
              { id: 'qa', label: `پرسش و پاسخ (${toPersianDigits(questions.length)})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`pdp-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`relative px-4 py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'text-[#1453D6]'
                  : 'text-[#4A5464] hover:text-[#11161E]'
              }`}
            >
              <span>{tab.label}</span>
              {activeTab === tab.id && (
                <motion.span
                  layoutId="pdp-active-tab-line"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute bottom-0 right-0 left-0 h-[2px] bg-[#1453D6]"
                />
              )}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'specs' && (
              <motion.div
                key="tab-specs"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: UI_EASE }}
                className="space-y-6"
              >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
                {[
                  { k: 'نمایشگر و پنل', v: `${product.specs.display} — ${product.specs.displayDetails}` },
                  { k: 'تراشه و پردازنده', v: `${product.specs.chipset} — ${product.specs.chipsetDetails}` },
                  { k: 'سیستم دوربین', v: `${product.specs.camera} — ${product.specs.cameraDetails}` },
                  { k: 'باتری و توان شارژ', v: `${product.specs.battery} — ${product.specs.batteryDetails}` },
                  { k: 'حافظه رم و داخلی', v: `${product.specs.ram} رم / ${selectedStorage}` },
                  { k: 'سیستم‌عامل و ضمانت', v: `${product.specs.os} · ${product.warranty}` },
                ].map((row) => (
                  <div
                    key={row.k}
                    className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[#4A5464]">{row.k}</span>
                    <span className="font-semibold text-[#11161E]">{row.v}</span>
                  </div>
                ))}
              </div>

              {product.attributeValues && product.attributeValues.length > 0 && (
                <div
                  className="space-y-3 border-t border-[#E4E8EE] pt-5"
                  data-testid="pdp-structured-attributes"
                >
                  <h3 className="text-sm font-semibold text-[#11161E]">جدول ویژگی‌های فنی استاندارد</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {product.attributeValues.map((attr) => (
                      <div
                        key={attr.attributeId || attr.code}
                        className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <span className="font-medium text-[#4A5464]">{attr.nameFa}</span>
                        <span className="font-semibold text-[#11161E] tabular-nums-fa">
                          {attr.displayValue}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {product.customSpecs && product.customSpecs.length > 0 && (
                <div className="space-y-3 border-t border-[#E4E8EE] pt-5" data-testid="pdp-custom-specs">
                  <h3 className="text-sm font-semibold text-[#11161E]">مشخصات ویژه و تخصصی محصول</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {product.customSpecs.map((spec, idx) => (
                      <div
                        key={`${spec.label}-${idx}`}
                        className="p-4 rounded-xl bg-[#EEF3FC]/60 border border-[#D4E2FA] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <span className="font-medium text-[#1453D6]">{spec.label}</span>
                        <span className="font-semibold text-[#11161E]">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'review' && (
            <motion.div
              key="tab-review"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: UI_EASE }}
              data-testid="pdp-editorial-review"
              className="space-y-4 text-sm text-[#11161E] leading-8 max-w-3xl"
            >
              <h3 className="text-base font-semibold">تحلیل تیم فنی فروشگاه موبایل امیر</h3>
              {product.editorialReview && product.editorialReview.trim() ? (
                <div className="space-y-3 text-[#4A5464]">
                  {product.editorialReview
                    .trim()
                    .split(/\n+/)
                    .map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                </div>
              ) : (
                <p className="text-[#4A5464]">
                  محصول <span className="font-semibold text-[#11161E]">{product.nameFa}</span> یکی از ارزشمندترین گزینه‌های رده خود در بازار ایران است. واحد کنترل کیفیت ۱۸ مرحله‌ای امیر پیش از پلمپ و ارسال نهایی، اصالت پارت‌نامبر، سلامت بسته‌بندی و وضعیت استعلام در سامانه همتا را تایید می‌کند.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647] space-y-1">
                  <p className="font-semibold text-xs">خلاصه مشخصات سخت‌افزاری {product.brand}</p>
                  <p className="text-xs leading-6">
                    {[
                      product.specs.display,
                      product.specs.chipset,
                      product.specs.camera,
                      product.specs.battery,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#F1F3F6] border border-[#E4E8EE] text-[#11161E] space-y-1">
                  <p className="font-semibold text-xs">اصالت، گارانتی و رجیستری</p>
                  <p className="text-xs leading-6 text-[#4A5464]">
                    ارائه با {baseWarranty}، پلمپ شرکتی و امکان استعلام قانونی شناسه در سامانه همتا هنگام تحویل.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'comments' && (
            <motion.div
              key="tab-comments"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: UI_EASE }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8"
            >
              <div className="lg:col-span-7 space-y-4">
                {reviewsLoading && reviews.length === 0 ? (
                  <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری دیدگاه‌ها">
                    <ReviewCardSkeleton />
                    <ReviewCardSkeleton />
                  </div>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#11161E]">{rev.author}</span>
                          {rev.authorUsername && (
                            <a
                              href={buildHref(`/u/${rev.authorUsername}`)}
                              onClick={(e) => handleLinkClick(e, `/u/${rev.authorUsername}`)}
                              dir="ltr"
                              data-testid="review-author-username"
                              className="px-2 py-0.5 rounded-md bg-white border border-[#E4E8EE] hover:border-[#1453D6] text-[#1453D6] font-mono text-[11px] font-medium transition-colors"
                            >
                              @{rev.authorUsername}
                            </a>
                          )}
                          {rev.verified && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF3] text-[#067647] text-[10px] font-medium">
                              <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                              خریدار تاییدشده
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[#576071]">{rev.dateLabel}</span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 text-[#A84500] fill-[#A84500]" strokeWidth={1.5} />
                        ))}
                      </div>
                      <p className="text-xs text-[#11161E] leading-6">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSubmitReview}
                className="lg:col-span-5 p-5 rounded-xl bg-[#F1F3F6] border border-[#E4E8EE] space-y-4 self-start"
              >
                <h3 className="text-sm font-semibold text-[#11161E]">ثبت دیدگاه جدید</h3>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#11161E] block">نام شما</label>
                  <input
                    type="text"
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="مثال: علی حسینی"
                    className="w-full h-10 px-3 rounded-lg bg-white text-xs text-[#11161E] border border-[#E4E8EE] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
                {user?.username && (
                  <label className="flex items-center gap-2 text-xs text-[#11161E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useReviewUsername}
                      onChange={(e) => setUseReviewUsername(e.target.checked)}
                      className="w-4 h-4 accent-[#1453D6]"
                    />
                    <span>
                      نمایش نام کاربری{' '}
                      <span dir="ltr" className="font-mono font-medium text-[#1453D6]">
                        @{user.username}
                      </span>{' '}
                      در کنار دیدگاه
                    </span>
                  </label>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#11161E] block">امتیاز شما</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    data-testid="review-rating-select"
                    className="w-full h-10 px-3 rounded-lg bg-white text-xs text-[#11161E] border border-[#E4E8EE] focus:outline-none focus:border-[#1453D6]"
                  >
                    <option value={5}>۵ ستاره — عالی</option>
                    <option value={4}>۴ ستاره — خوب</option>
                    <option value={3}>۳ ستاره — متوسط</option>
                    <option value={2}>۲ ستاره — ضعیف</option>
                    <option value={1}>۱ ستاره — بسیار ضعیف</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#11161E] block">متن دیدگاه</label>
                  <textarea
                    rows={3}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="تجربه کاربری یا نظر خود درباره کیفیت و ارسال"
                    className="w-full p-3 rounded-lg bg-white text-xs text-[#11161E] border border-[#E4E8EE] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full h-10 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {submittingReview ? 'در حال ثبت دیدگاه...' : 'ارسال دیدگاه'}
                </button>
              </form>
            </motion.div>
          )}
          {activeTab === 'qa' && (
            <motion.div
              key="tab-qa"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: UI_EASE }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8"
              data-testid="pdp-qa-panel"
            >
              <div className="lg:col-span-7 space-y-4">
                {questionsLoading && questions.length === 0 ? (
                  <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری پرسش‌ها">
                    <ReviewCardSkeleton />
                  </div>
                ) : questions.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] text-center space-y-2">
                    <MessageSquareMore className="w-7 h-7 text-[#576071] mx-auto" strokeWidth={1.5} />
                    <p className="text-xs sm:text-sm font-medium text-[#11161E]">
                      هنوز پرسشی برای این محصول ثبت نشده است.
                    </p>
                    <p className="text-xs text-[#576071]">
                      سوال فنی یا ابهام خود درباره رجیستری، پارت‌نامبر یا گارانتی را بپرسید تا کارشناسان پاسخ دهند.
                    </p>
                  </div>
                ) : (
                  questions.map((q) => (
                    <div
                      key={q.id}
                      data-testid="pdp-qa-item"
                      className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#576071]">
                        <span className="font-semibold text-[#11161E]">{q.authorName}</span>
                        <span className="tabular-nums-fa">{formatPersianDate(q.createdAt)}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-[#11161E] leading-6">
                        پرسش: {q.question}
                      </p>
                      {q.answer ? (
                        <div className="p-3 rounded-lg bg-[#ECFDF3] border border-[#ABEFC6] space-y-1">
                          <p className="text-[11px] font-semibold text-[#067647]">
                            پاسخ کارشناس فروشگاه موبایل امیر
                          </p>
                          <p className="text-xs text-[#11161E] leading-6">{q.answer}</p>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#576071]">در انتظار پاسخ کارشناسان فروشگاه</p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSubmitQuestion}
                data-testid="pdp-qa-form"
                className="lg:col-span-5 p-5 rounded-xl bg-[#F1F3F6] border border-[#E4E8EE] space-y-4 self-start"
              >
                <h3 className="text-sm font-semibold text-[#11161E]">ثبت پرسش جدید درباره کالا</h3>
                {questionSubmittedNotice && (
                  <p
                    data-testid="pdp-qa-pending-notice"
                    className="p-3 rounded-lg bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647] text-xs font-medium leading-5"
                  >
                    {questionSubmittedNotice}
                  </p>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#11161E] block">نام شما</label>
                  <input
                    type="text"
                    data-testid="pdp-qa-author-input"
                    value={questionAuthor}
                    onChange={(e) => setQuestionAuthor(e.target.value)}
                    placeholder="مثال: سارا کریمی"
                    className="w-full h-10 px-3 rounded-lg bg-white text-xs text-[#11161E] border border-[#E4E8EE] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#11161E] block">متن پرسش</label>
                  <textarea
                    rows={3}
                    data-testid="pdp-qa-question-input"
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="سوال خود درباره پارت‌نامبر، گارانتی، رجیستری یا لوازم جعبه را بنویسید..."
                    className="w-full p-3 rounded-lg bg-white text-xs text-[#11161E] border border-[#E4E8EE] focus:outline-none focus:border-[#1453D6]"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="pdp-qa-submit-btn"
                  disabled={submittingQuestion}
                  className="w-full h-10 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {submittingQuestion ? 'در حال ثبت پرسش...' : 'ارسال پرسش'}
                </button>
              </form>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </section>

      {/* Similar Products */}
      {similarProducts.length > 0 && (
        <section className="space-y-4" data-testid="pdp-similar-products">
          <h2 className="text-lg sm:text-xl font-semibold text-[#11161E]">محصولات مشابه</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
            {similarProducts.map((item) => (
              <ProductCard key={item.id} product={item} compact />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed Products */}
      {recentOtherProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg sm:text-xl font-semibold text-[#11161E]">محصولات اخیراً مشاهده‌شده</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
            {recentOtherProducts.map((item) => (
              <ProductCard key={item.id} product={item} compact />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: UI_EASE }}
            role="dialog"
            aria-modal="true"
            aria-label={`گالری تصاویر ${product.nameFa}`}
            data-testid="pdp-lightbox"
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-50 bg-black/88 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl bg-[#13171F] border border-white/10 rounded-2xl p-3.5 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-3 text-white">
                <p className="text-xs sm:text-sm font-semibold line-clamp-1">{product.nameFa}</p>
                <div className="flex items-center gap-3 shrink-0">
                  {galleryImages.length > 1 && (
                    <span dir="ltr" className="text-xs text-white/75 tabular-nums-fa">
                      {toPersianDigits(activeImageIndex + 1)} / {toPersianDigits(galleryImages.length)}
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid="pdp-lightbox-close"
                    onClick={() => setLightboxOpen(false)}
                    aria-label="بستن بزرگ‌نمایی تصویر"
                    className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              <div
                data-testid="pdp-lightbox-stage"
                className="relative w-full h-[54vh] sm:h-[66vh] min-h-[300px] max-h-[680px] bg-white rounded-xl overflow-hidden flex items-center justify-center"
              >
                <SmartImage
                  src={currentGalleryImg}
                  alt={`${product.nameFa} - تصویر بزرگ ${toPersianDigits(activeImageIndex + 1)}`}
                  loading="eager"
                  optimizeWidth={1200}
                  sizes="(max-width: 768px) 94vw, 860px"
                  containerClassName="w-full h-full bg-white flex items-center justify-center"
                  className="w-full h-full object-contain p-1 sm:p-2 select-none"
                />
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      data-testid="pdp-lightbox-prev"
                      onClick={() =>
                        setActiveImageIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length)
                      }
                      aria-label="تصویر قبلی در گالری"
                      className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-white/95 hover:bg-white border border-[#DCE1E8] shadow-sm text-[#11161E] flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      data-testid="pdp-lightbox-next"
                      onClick={() => setActiveImageIndex((i) => (i + 1) % galleryImages.length)}
                      aria-label="تصویر بعدی در گالری"
                      className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-white/95 hover:bg-white border border-[#DCE1E8] shadow-sm text-[#11161E] flex items-center justify-center transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
                    </button>
                  </>
                )}
              </div>

              {galleryImages.length > 1 && (
                <div
                  data-testid="pdp-lightbox-thumbs"
                  className="flex items-center gap-2 overflow-x-auto pb-0.5"
                >
                  {galleryImages.map((imgSrc, idx) => (
                    <button
                      key={`lightbox-thumb-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`انتخاب تصویر ${toPersianDigits(idx + 1)}`}
                      className={`w-14 h-14 rounded-lg overflow-hidden border shrink-0 bg-white transition-all ${
                        idx === activeImageIndex
                          ? 'border-[#1453D6] ring-2 ring-[#1453D6]'
                          : 'border-white/20 opacity-65 hover:opacity-100'
                      }`}
                    >
                      <SmartImage
                        src={imgSrc}
                        alt={`${product.nameFa} - بندانگشتی ${idx + 1}`}
                        optimizeWidth={160}
                        sizes="56px"
                        width={56}
                        height={56}
                        containerClassName="w-full h-full bg-white flex items-center justify-center"
                        className="w-full h-full object-contain p-1"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ComplementaryAccessoryCard: React.FC<{
  acc: Product;
  categoryLabel: string;
  cartQty: number;
  buildHref: (to: string) => string;
  handleLinkClick: (e: React.MouseEvent<HTMLAnchorElement>, to: string) => void;
  onAdd: () => Promise<boolean> | boolean | void;
  onIncrement: () => void;
  onDecrement?: () => void;
}> = ({
  acc,
  categoryLabel,
  cartQty,
  buildHref,
  handleLinkClick,
  onAdd,
  onIncrement,
  onDecrement,
}) => {
  const { recentlyAdded, triggerAdded } = useTemporarilyAdded(1400);
  const maxAccStock = cartQty + Math.max(0, acc.stockCount || 0);

  return (
    <div
      data-testid="pdp-complementary-card"
      className="card-lift bg-white rounded-xl border border-[#E4E8EE] hover:border-[#C5CEDB] hover:shadow-sm p-4 flex flex-col justify-between gap-3.5"
    >
      <div className="flex items-start gap-3">
        <a
          href={buildHref(`/product/${acc.slug}`)}
          onClick={(e) => handleLinkClick(e, `/product/${acc.slug}`)}
          className="w-20 h-20 rounded-lg bg-white border border-[#E4E8EE] overflow-hidden shrink-0"
        >
          <SmartImage
            src={acc.image}
            alt={acc.nameFa}
            optimizeWidth={180}
            sizes="80px"
            width={80}
            height={80}
            containerClassName="w-full h-full bg-white flex items-center justify-center"
            className="w-full h-full object-contain p-1.5"
          />
        </a>
        <div className="flex-1 min-w-0 space-y-1">
          <span className="inline-block text-[10px] font-medium text-[#576071]">
            {categoryLabel}
          </span>
          <a
            href={buildHref(`/product/${acc.slug}`)}
            onClick={(e) => handleLinkClick(e, `/product/${acc.slug}`)}
            className="text-xs font-semibold text-[#11161E] hover:text-[#1453D6] line-clamp-2 text-right block leading-5"
          >
            {acc.nameFa}
          </a>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[#E4E8EE] pt-3">
        <div className="min-w-0">
          {acc.originalPrice && acc.originalPrice > acc.price && (
            <p className="text-[10px] text-[#576071] line-through tabular-nums-fa">
              {formatToman(acc.originalPrice)}
            </p>
          )}
          <p className="text-xs font-semibold text-[#11161E] tabular-nums-fa">
            {formatToman(acc.price)} <span className="text-[10px] font-normal text-[#4A5464]">تومان</span>
          </p>
        </div>

        {cartQty > 0 && onDecrement ? (
          <div className="inline-flex items-center gap-1.5 bg-[#F1F3F6] border border-[#DCE1E8] rounded-lg p-1 shrink-0">
            <button
              type="button"
              onClick={onIncrement}
              disabled={cartQty >= maxAccStock}
              aria-label={`افزایش ${acc.nameFa}`}
              className="w-6 h-6 rounded-md bg-white text-[#11161E] hover:text-[#1453D6] flex items-center justify-center disabled:opacity-45"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <span className="min-w-[18px] text-center text-xs font-semibold text-[#11161E] tabular-nums-fa">
              {toPersianDigits(cartQty)}
            </span>
            <button
              type="button"
              onClick={onDecrement}
              aria-label={`کاهش ${acc.nameFa}`}
              className="w-6 h-6 rounded-md bg-white text-[#11161E] hover:text-[#B42318] flex items-center justify-center"
            >
              {cartQty <= 1 ? (
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              ) : (
                <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
            </button>
          </div>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            disabled={!acc.inStock}
            onClick={async () => {
              const res = await onAdd();
              if (res !== false) {
                triggerAdded();
              }
            }}
            className={`h-8 px-3 rounded-lg text-xs font-medium shrink-0 transition-colors inline-flex items-center gap-1 disabled:opacity-45 disabled:pointer-events-none ${
              recentlyAdded
                ? 'bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647]'
                : 'bg-[#EEF3FC] hover:bg-[#1453D6] text-[#1453D6] hover:text-white'
            }`}
          >
            {recentlyAdded ? (
              <>
                <Check className="w-3.5 h-3.5" strokeWidth={2} />
                <span>اضافه شد</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>{acc.inStock ? 'افزودن' : 'ناموجود'}</span>
              </>
            )}
          </motion.button>
        )}
      </div>
    </div>
  );
};

