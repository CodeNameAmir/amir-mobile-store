import React, { useEffect, useMemo, useState } from 'react';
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
import { Breadcrumb } from '../components/Breadcrumb';
import { ProductCard } from '../components/ProductCard';
import {
  ProductBuyBoxSkeleton,
  ProductDetailSkeleton,
  ReviewCardSkeleton,
} from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { ErrorState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import { hydrateProduct, resolveFallbackProductImage } from '../data/catalog';
import { storeApi } from '../lib/authApi';
import { consumePrefetchedProduct } from '../lib/routePrefetch';
import type { CategoryId, Product, ProductQuestion, ProductReview } from '../types/store';
import { useDialogA11y } from '../utils/useDialogA11y';
import { useTemporarilyAdded } from '../utils/useTemporarilyAdded';
import {
  calculateInstallmentPlan,
  findMatchingCartItem,
  formatDigits,
  formatPersianDate,
  formatStorePrice,
  getStoreCurrencyLabel,
  getVariantPrice,
  NATIONAL_POST_SHIPPING_FEE,
  selectComplementaryProducts,
  TEHRAN_EXPRESS_SHIPPING_FEE,
} from '../utils/storeLogic';
import {
  applyDocumentSeoMeta,
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildRouteSeoMetadata,
  findBrandBySlugOrName,
  getBrandSlug,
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
    brands,
    productsLoading,
    upsertProduct,
    buildHref,
    handleLinkClick,
    navigate,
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
    numeralMode,
    setCartDrawerOpen,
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
    const prefetched = consumePrefetchedProduct(slug);
    (prefetched ?? storeApi.getProductBySlug(slug))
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
  const liveStockChecking = !product && (!isCurrentSlugLookup || liveLookup.loading);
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
  const lightboxRef = React.useRef<HTMLDivElement | null>(null);

  useDialogA11y(lightboxOpen, () => setLightboxOpen(false), lightboxRef);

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
    const fetchTimer = window.setTimeout(() => {
      if (!mounted) return;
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
    }, 80);
    return () => {
      mounted = false;
      window.clearTimeout(fetchTimer);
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
    const effectiveReviewCount =
      reviewsLoading && product.reviewCount > 0 ? product.reviewCount : reviews.length;
    const seoMeta = buildRouteSeoMetadata({
      route: { page: 'product', slug: product.slug },
      categories,
      brands,
      products: [product],
      seoSettings: storeSettings.seoSettings,
      origin: SITE_ORIGIN,
    });
    applyDocumentSeoMeta(seoMeta);

    const colorList = Array.isArray(product.colors) ? product.colors : [];
    const currentColor = colorList.find((c) => c.id === selectedColorId) ?? colorList[0];
    const publishedVariants = (product.variants || []).filter((v) => v.isPublished !== false);
    const variantPool = publishedVariants.length > 0 ? publishedVariants : product.variants || [];
    const colorHexLow = (currentColor?.hex || '').toLowerCase();
    const matchedVariants = variantPool.filter(
      (v) =>
        (!v.storage || !selectedStorage || v.storage === selectedStorage) &&
        (v.colorId === currentColor?.id ||
          v.colorNameFa === (currentColor?.name || '') ||
          (v.colorHex || '').toLowerCase() === colorHexLow)
    );
    const currentVariant =
      matchedVariants.find((v) => v.id === selectedVariantId) ??
      matchedVariants[0] ??
      variantPool.find((v) => v.storage === selectedStorage) ??
      null;
    const offerPriceToman = currentVariant
      ? currentVariant.priceToman
      : getVariantPrice(product, selectedStorage).price;
    const offerInStock =
      product.inStock &&
      (typeof currentVariant?.availableStock === 'number'
        ? currentVariant.availableStock > 0
        : product.stockCount > 0);

    upsertJsonLdScript(
      'product-jsonld',
      buildProductJsonLd(product, {
        siteOrigin: SITE_ORIGIN,
        reviewCount: effectiveReviewCount,
        ratingValue: product.rating,
        reviews,
        priceToman: offerPriceToman,
        inStock: offerInStock,
      })
    );
    upsertJsonLdScript(
      'product-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          {
            name: activeCat?.label || 'کاتالوگ محصولات',
            url: activeCat ? `/category/${encodeURIComponent(activeCat.slug)}` : '/catalog',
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
  }, [
    brands,
    categories,
    product,
    reviews,
    reviewsLoading,
    selectedColorId,
    selectedStorage,
    selectedVariantId,
    storeSettings.seoSettings,
  ]);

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
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12">
        <ErrorState
          title="محصول مورد نظر یافت نشد"
          message="ممکن است نشانی محصول تغییر کرده یا این کالا از فهرست فروشگاه حذف شده باشد."
          onRetry={() => navigate('/catalog')}
          retryLabel="بازگشت به فروشگاه"
          homeHref="/"
        />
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
  const formattedPriceDate = formatPersianDate(product.priceUpdatedAt || product.updatedAt, numeralMode);

  const handleShareProduct = async () => {
    const shareUrl = window.location.href;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: product.nameFa,
          text: `${product.nameFa} با قیمت ${formatStorePrice(effectiveUnitPrice, storeSettings, numeralMode).formatted} در ${storeSettings.identity?.storeName || 'فروشگاه موبایل امیر'}`,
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

  const activeCategoryObj = categories.find(
    (c) => c.id === product.category || c.slug === product.category
  );
  const categoryHref = activeCategoryObj
    ? `/category/${encodeURIComponent(activeCategoryObj.slug)}`
    : '/catalog';
  const matchedBrandObj = findBrandBySlugOrName(brands, product.brand);
  const brandSlug = matchedBrandObj
    ? getBrandSlug(matchedBrandObj)
    : product.brand.trim().toLowerCase().replace(/\s+/g, '-');
  const brandHref = `/brand/${encodeURIComponent(brandSlug)}`;

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 pt-6 pb-28 md:py-8 space-y-10">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: categoryLabel, href: categoryHref },
          { label: product.nameFa },
        ]}
      />

      {/* Main 3-Column Bento PDP Grid */}
      <div className="bento-card p-5 sm:p-8 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9">
        {/* Col 1: Product Multi-Image Gallery Slider */}
        <div className="lg:col-span-4 min-w-0 space-y-3">
          <div className="relative aspect-square rounded-[22px] bg-white border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden p-4 sm:p-6 shadow-xs">
            <button
              type="button"
              key={currentGalleryImg}
              onClick={() => setLightboxOpen(true)}
              aria-label="بزرگ‌نمایی تصویر محصول"
              className="ui-fade w-full h-full block cursor-zoom-in focus:outline-none"
            >
              <SmartImage
                src={currentGalleryImg}
                fallbackSrc={resolveFallbackProductImage(product.brand, product.category)}
                alt={
                  activeImageIndex === 0 && product.imageAlt?.trim()
                    ? product.imageAlt.trim()
                    : `${product.nameFa} - تصویر ${formatDigits(activeImageIndex + 1, numeralMode)}`
                }
                loading="eager"
                fetchPriority="high"
                optimizeWidth={640}
                sizes="(max-width: 1024px) 92vw, 420px"
                width={640}
                height={640}
                data-testid="pdp-main-image"
                containerClassName="w-full h-full bg-white flex items-center justify-center"
                className="w-full h-full object-contain rounded-lg"
              />
            </button>
            {product.discountPercent && product.inStock && (
              <span className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#EA580C] text-white text-xs font-bold shadow-sm tabular-nums-fa">
                {formatDigits(product.discountPercent, numeralMode)}٪ تخفیف ویژه
              </span>
            )}
            <div className="absolute top-3 left-3 z-10 flex flex-row items-center gap-1.5">
              <button
                type="button"
                data-testid="pdp-gallery-wishlist-btn"
                onClick={() => toggleWishlist(product.id)}
                aria-label="افزودن به علاقه‌مندی‌ها"
                className={`btn-tap w-11 h-11 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center ${
                  isWishlisted
                    ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                    : 'bg-white border-[#E4E6EB] text-[#3F3F46] hover:text-[#B42318]'
                }`}
              >
                <span
                  key={isWishlisted ? 'liked' : 'unliked'}
                  className={`inline-flex items-center justify-center ${
                    isWishlisted ? 'heart-pop' : ''
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={1.5} />
                </span>
              </button>
              <button
                type="button"
                data-testid="pdp-compare-toggle"
                onClick={() => toggleCompare(product.id)}
                aria-label="افزودن به مقایسه"
                title="مقایسه محصول"
                className={`btn-tap w-11 h-11 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center ${
                  isCompared
                    ? 'bg-[var(--accent-soft)] border-[#D1D5DB] text-[var(--accent)]'
                    : 'bg-white border-[#E4E6EB] text-[#3F3F46] hover:text-[var(--accent)]'
                }`}
              >
                <Scale className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                data-testid="pdp-share-btn"
                onClick={handleShareProduct}
                aria-label="اشتراک‌گذاری محصول"
                title="اشتراک‌گذاری محصول"
                className="btn-tap w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-white border border-[#E4E6EB] text-[#3F3F46] hover:text-[var(--accent)] flex items-center justify-center"
              >
                <Share2 className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <button
              type="button"
              data-testid="pdp-open-lightbox-btn"
              onClick={() => setLightboxOpen(true)}
              aria-label="بزرگ‌نمایی گالری تصاویر"
              title="بزرگ‌نمایی تصویر"
              className="btn-tap absolute bottom-3 right-3 z-10 w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-white/95 hover:bg-white border border-[#E4E6EB] text-[#3F3F46] hover:text-[var(--accent)] flex items-center justify-center"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  data-testid="pdp-gallery-prev"
                  onClick={() =>
                    setActiveImageIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length)
                  }
                  aria-label="تصویر قبلی"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-white/95 hover:bg-white border border-[#E4E6EB] text-[#111114] flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  data-testid="pdp-gallery-next"
                  onClick={() => setActiveImageIndex((i) => (i + 1) % galleryImages.length)}
                  aria-label="تصویر بعدی"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-white/95 hover:bg-white border border-[#E4E6EB] text-[#111114] flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <span
                  dir="ltr"
                  className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#13171F]/85 text-white text-[11px] font-medium tabular-nums-fa"
                >
                  {formatDigits(activeImageIndex + 1, numeralMode)} / {formatDigits(galleryImages.length, numeralMode)}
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
                  aria-label={`نمایش تصویر ${formatDigits(idx + 1, numeralMode)}`}
                  className={`w-16 h-16 rounded-lg overflow-hidden border shrink-0 bg-white transition-colors ${
                    idx === activeImageIndex
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20'
                      : 'border-[#E4E6EB] dark:border-[#27272A] opacity-75 hover:opacity-100'
                  }`}
                >
                  <SmartImage
                    src={imgSrc}
                    fallbackSrc={resolveFallbackProductImage(product.brand, product.category)}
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
            <div className="p-3 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] font-medium flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#3F3F46] dark:text-[#8C919C] shrink-0" strokeWidth={1.5} />
              <span>کد رجیستری همتا</span>
            </div>
            <div className="p-3 rounded-lg bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] font-medium flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#3F3F46] dark:text-[#8C919C] shrink-0" strokeWidth={1.5} />
              <span>بسته‌بندی پلمپ ضدضربه</span>
            </div>
          </div>
        </div>

        {/* Col 2: Title, Variant Configurator, Quick Specs */}
        <div className="lg:col-span-5 min-w-0 space-y-6">
          <div className="space-y-2 border-b border-[#E4E6EB] dark:border-[#27272A] pb-5">
            <div className="flex items-center justify-between gap-2">
              <a
                href={buildHref(brandHref)}
                onClick={(e) => handleLinkClick(e, brandHref)}
                className="text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
              >
                {product.brand}
              </a>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
                <Star className="w-4 h-4 text-[#EA580C] dark:text-[#FBBF24] fill-[#EA580C] dark:fill-[#FBBF24]" strokeWidth={1.5} />
                <span className="sr-only">امتیاز محصول: </span>
                {(reviewsLoading && product.reviewCount > 0 ? product.reviewCount : reviews.length) > 0 ? (
                  <>
                    {formatDigits(product.rating, numeralMode)} از {formatDigits(5, numeralMode)} (
                    {formatDigits(reviewsLoading && product.reviewCount > 0 ? product.reviewCount : reviews.length, numeralMode)} دیدگاه)
                  </>
                ) : (
                  <span>بدون دیدگاه ثبت‌شده</span>
                )}
              </span>
            </div>

            <h1 className="text-lg sm:text-2xl font-semibold text-[#111114] dark:text-[#F8F9FA] leading-8 sm:leading-9">
              {product.nameFa}
            </h1>
            <p className="text-xs text-[#63666E] dark:text-[#8C919C] font-normal" dir="ltr">
              {product.nameEn}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <p className="text-xs font-medium text-[#067647] dark:text-[#6CE9A6]">
                {formatDigits(product.recommendPercent, numeralMode)}٪ از خریداران این کالا را پیشنهاد کرده‌اند
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="pdp-wishlist-btn"
                  aria-pressed={isWishlisted}
                  onClick={() => toggleWishlist(product.id)}
                  className={`btn-tap min-h-[40px] sm:min-h-[34px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 ${
                    isWishlisted
                      ? 'bg-[#FEF3F2] dark:bg-[#2F1517] border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B]'
                      : 'bg-[#F6F7F9] dark:bg-[#0E0E11] border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] hover:border-[#D1D5DB] dark:hover:border-[#3A4A63]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={1.5} />
                  <span>{isWishlisted ? 'در لیست علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}</span>
                </button>
                <button
                  type="button"
                  data-testid="pdp-price-alert-btn"
                  aria-pressed={isPriceAlerted}
                  onClick={handlePriceAlertClick}
                  className={`min-h-[40px] sm:min-h-[34px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    isPriceAlerted
                      ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)]'
                      : 'bg-white dark:bg-[#111114] border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] hover:border-[#D1D5DB]'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{isPriceAlerted ? 'هشدار کاهش قیمت فعال' : 'اطلاع از کاهش قیمت'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareProduct}
                  className="min-h-[40px] sm:min-h-[34px] px-3 rounded-lg border border-[#E4E6EB] dark:border-[#27272A] bg-white dark:bg-[#111114] text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] hover:border-[#D1D5DB] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>اشتراک‌گذاری</span>
                </button>
              </div>
            </div>
            {!user && guestPriceBoxOpen && !isPriceAlerted && (
              <div className="mt-2 p-3 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="email"
                  dir="ltr"
                  value={guestPriceEmail}
                  onChange={(e) => setGuestPriceEmail(e.target.value)}
                  placeholder="name@example.com"
                  aria-label="ایمیل دریافت هشدار کاهش قیمت"
                  className="flex-1 h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-left text-[#111114] dark:text-[#F8F9FA]"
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
                  className="h-10 px-4 rounded-full btn-primary text-white text-xs font-semibold whitespace-nowrap"
                >
                  ثبت هشدار قیمت
                </button>
              </div>
            )}
          </div>

          {/* Color Picker */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
              رنگ انتخابی <span className="text-[var(--accent)] dark:text-[var(--accent)] font-medium">{activeColor?.name}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((color) => {
                const selected = color.id === activeColor?.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedColorId(color.id);
                      setSelectedVariantId('');
                    }}
                    className={`btn-tap min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] ring-1 ring-[var(--accent)]/20'
                        : 'border-[#E4E6EB] dark:border-[#27272A] bg-white dark:bg-[#111114] text-[#3F3F46] dark:text-[#B4B8C2] hover:border-[#D1D5DB] dark:hover:border-[#3A4A63]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span>{color.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Storage / Variant Selector */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">ظرفیت و نسخه</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {product.storageOptions.map((opt) => {
                const selected = opt.label === selectedStorage;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={selected}
                    data-testid={`variant-storage-${opt.label}`}
                    onClick={() => {
                      setSelectedStorage(opt.label);
                      setSelectedVariantId('');
                    }}
                    className={`btn-tap min-h-[44px] p-3 rounded-lg border text-right ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] ring-1 ring-[var(--accent)]/20'
                        : 'border-[#E4E6EB] dark:border-[#27272A] bg-white dark:bg-[#111114] text-[#111114] dark:text-[#F8F9FA] hover:border-[#D1D5DB] dark:hover:border-[#3A4A63]'
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] mt-0.5">{opt.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sub-variant Picker (when multiple part numbers / SIMs / RAMs / warranties exist for same color+storage) */}
          {matchingVariants.length > 1 && (
            <div className="space-y-2.5" data-testid="pdp-variant-options">
              <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">انتخاب پارت‌نامبر / گارانتی / مشخصات تنوع</p>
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
                      aria-pressed={isSelected}
                      data-testid={`pdp-variant-option-${variant.sku}`}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`min-h-[44px] p-3 rounded-lg border text-right transition-colors space-y-1 ${
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)]'
                          : 'border-[#E4E6EB] dark:border-[#27272A] bg-white dark:bg-[#111114] text-[#111114] dark:text-[#F8F9FA] hover:border-[#D1D5DB] dark:hover:border-[#3A4A63]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span dir="ltr" className="font-mono">
                          {variant.partNumber || variant.sku}
                        </span>
                        <span className="tabular-nums-fa">{formatStorePrice(variant.priceToman, storeSettings, numeralMode).formatted}</span>
                      </div>
                      {metaParts.length > 0 && (
                        <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] line-clamp-1">{metaParts.join(' · ')}</p>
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
              className="rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs"
            >
              <div className="space-y-0.5">
                <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] font-normal">کد تنوع (SKU)</p>
                <p
                  data-testid="pdp-variant-sku"
                  dir="ltr"
                  className="font-mono font-medium text-[#111114] dark:text-[#F8F9FA] text-[11px] text-right truncate"
                >
                  {activeVariant.sku}
                </p>
              </div>
              {activeVariant.partNumber && (
                <div className="space-y-0.5">
                  <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] font-normal">پارت‌نامبر / ریجن</p>
                  <p
                    data-testid="pdp-variant-part"
                    dir="ltr"
                    className="font-mono font-medium text-[var(--accent)] dark:text-[var(--accent)] text-right"
                  >
                    {activeVariant.partNumber}
                  </p>
                </div>
              )}
              {activeVariant.simType && (
                <div className="space-y-0.5 col-span-2 sm:col-span-1">
                  <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] font-normal">پشتیبانی سیم‌کارت</p>
                  <p className="font-medium text-[#111114] dark:text-[#F8F9FA]">{activeVariant.simType}</p>
                </div>
              )}
              {activeVariant.ram && (
                <div className="space-y-0.5">
                  <p className="text-[11px] text-[#63666E] dark:text-[#8C919C] font-normal">حافظه رم نسخه</p>
                  <p className="font-medium text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">{activeVariant.ram}</p>
                </div>
              )}
            </div>
          )}

          {/* 4 Hardware Highlights */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#63666E] dark:text-[#8C919C]">
                <Smartphone className="w-3.5 h-3.5 text-[#3F3F46] dark:text-[#8C919C]" strokeWidth={1.5} />
                <span>نمایشگر</span>
              </div>
              <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">{product.specs.display}</p>
              <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">{product.specs.displayDetails}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#63666E] dark:text-[#8C919C]">
                <Cpu className="w-3.5 h-3.5 text-[#3F3F46] dark:text-[#8C919C]" strokeWidth={1.5} />
                <span>پردازنده</span>
              </div>
              <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">{product.specs.chipset}</p>
              <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">{product.specs.chipsetDetails}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#63666E] dark:text-[#8C919C]">
                <Camera className="w-3.5 h-3.5 text-[#3F3F46] dark:text-[#8C919C]" strokeWidth={1.5} />
                <span>دوربین / قابلیت</span>
              </div>
              <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">{product.specs.camera}</p>
              <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">{product.specs.cameraDetails}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#63666E] dark:text-[#8C919C]">
                <Zap className="w-3.5 h-3.5 text-[#3F3F46] dark:text-[#8C919C]" strokeWidth={1.5} />
                <span>باتری و شارژ</span>
              </div>
              <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">{product.specs.battery}</p>
              <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">{product.specs.batteryDetails}</p>
            </div>
          </div>
        </div>

        {/* Col 3: Sticky Buy Box */}
        <div className="lg:col-span-3 min-w-0">
          <div className="rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] p-4 space-y-3.5 sticky top-24">
            <div className="space-y-2 border-b border-[#E4E6EB] dark:border-[#27272A] pb-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#3F3F46] dark:text-[#B4B8C2]">فروشنده</span>
                <span className="font-semibold text-[#111114] dark:text-[#F8F9FA]">
                  {storeSettings.identity?.storeName || 'فروشگاه موبایل امیر'}
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs text-[#111114] dark:text-[#F8F9FA] bg-white dark:bg-[#111114] p-2.5 rounded-lg border border-[#E4E6EB] dark:border-[#27272A]">
                <ShieldCheck className="w-4 h-4 text-[#3F3F46] dark:text-[#8C919C] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-0.5">
                  <span className="font-medium leading-5 block">{baseWarranty}</span>
                  {activeVariant?.warrantyCoverageFa && (
                    <span className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] leading-4 block">
                      {activeVariant.warrantyCoverageFa}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="min-h-[480px] space-y-3">
            {liveStockChecking ? (
              <ProductBuyBoxSkeleton />
            ) : effectiveInStock || Boolean(matchingCartItem) ? (
              <>
                <div className="space-y-1">
                  {effectiveOriginalPrice > effectiveUnitPrice && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#63666E] dark:text-[#8C919C] line-through tabular-nums-fa">
                        <span className="sr-only">قیمت قبل: </span>
                        {formatStorePrice(effectiveOriginalPrice, storeSettings, numeralMode).formatted}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-[#2C1810] border border-[#F5D6BE] dark:border-[#6B3A14] text-[#EA580C] dark:text-[#FBBF24] font-medium text-[11px] tabular-nums-fa">
                        سود شما: {formatStorePrice(effectiveOriginalPrice - effectiveUnitPrice, storeSettings, numeralMode).value}
                      </span>
                    </div>
                  )}
                  <p
                    data-testid="pdp-price"
                    className="text-2xl font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa pt-1"
                  >
                    <span className="sr-only">قیمت فروش: </span>
                    {formatStorePrice(effectiveUnitPrice, storeSettings, numeralMode).value}{' '}
                    <span className="text-xs font-normal text-[#3F3F46] dark:text-[#B4B8C2]">
                      {getStoreCurrencyLabel(storeSettings)}
                    </span>
                  </p>
                  {effectiveStockCount > 0 ? (
                    <p className="text-[11px] font-medium text-[#067647] dark:text-[#6CE9A6]">
                      موجود در انبار امیر ({formatDigits(effectiveStockCount, numeralMode)} عدد آماده ارسال)
                    </p>
                  ) : (
                    <p className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)]">
                      آخرین موجودی این کالا در سبد خرید شما رزرو شده است
                    </p>
                  )}
                  <p
                    data-testid="pdp-price-updated-at"
                    className="text-[11px] text-[#63666E] dark:text-[#8C919C] inline-flex items-center gap-1 pt-1 tabular-nums-fa"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C]" strokeWidth={1.5} />
                    آخرین به‌روزرسانی قیمت: {formattedPriceDate}
                  </p>
                </div>

                {matchingCartItem ? (
                  <div
                    data-testid="pdp-in-cart-controls"
                    className="space-y-3 rounded-xl bg-white dark:bg-[#111114] border border-[var(--accent)]/30 dark:border-[var(--accent)]/40 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#067647] dark:text-[#6CE9A6]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>در سبد خرید شما</span>
                      </span>
                      <button
                        type="button"
                        data-testid="pdp-cart-remove"
                        onClick={() => removeCartItem(matchingCartItem.key)}
                        className="min-h-[44px] sm:min-h-0 px-2 -my-2 sm:my-0 text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>حذف از سبد</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between bg-[#F6F7F9] dark:bg-[#0E0E11] rounded-lg border border-[#E4E6EB] dark:border-[#27272A] p-1.5">
                      <button
                        type="button"
                        data-testid="pdp-cart-increment"
                        disabled={matchingCartItem.qty >= maxCartStock}
                        onClick={() => updateCartQty(matchingCartItem.key, 1)}
                        aria-label="افزایش تعداد در سبد خرید"
                        className="btn-tap w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center hover:border-[var(--accent)] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] disabled:opacity-45 disabled:pointer-events-none"
                      >
                        <Plus className="w-4 h-4" strokeWidth={1.5} />
                      </button>

                      <div className="text-center px-2">
                        <span
                          data-testid="pdp-cart-qty"
                          className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa inline-flex items-center justify-center"
                        >
                          <span key={matchingCartItem.qty} className="ui-pop inline-block">
                            {formatDigits(matchingCartItem.qty, numeralMode)} عدد
                          </span>
                        </span>
                        {matchingCartItem.qty >= maxCartStock && (
                          <p className="text-[10px] text-[#EA580C] dark:text-[#FBBF24] mt-0.5">حداکثر موجودی</p>
                        )}
                      </div>

                      <button
                        type="button"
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
                        className={`btn-tap w-10 h-10 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center ${
                          matchingCartItem.qty <= 1
                            ? 'bg-[#FEF3F2] dark:bg-[#2F1517] border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] hover:bg-[#FEE4E2]'
                            : 'bg-white dark:bg-[#111114] border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] hover:border-[var(--accent)] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)]'
                        }`}
                      >
                        {matchingCartItem.qty <= 1 ? (
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        ) : (
                          <Minus className="w-4 h-4" strokeWidth={1.5} />
                        )}
                      </button>
                    </div>

                    <a
                      href={buildHref('/cart')}
                      onClick={(e) => handleLinkClick(e, '/cart')}
                      data-testid="pdp-go-to-cart"
                      className="w-full h-11 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                      <span>مشاهده و تکمیل سبد خرید</span>
                      <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                    </a>
                  </div>
                ) : (
                  <>
                    {/* Pre-add Quantity stepper */}
                    <div className="flex items-center justify-between bg-white dark:bg-[#111114] rounded-lg border border-[#E4E6EB] dark:border-[#27272A] p-2">
                      <span className="text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] pr-2">تعداد</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setQty((q) => Math.max(1, q - 1))}
                          aria-label="کاهش تعداد"
                          className="btn-tap w-9 h-9 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center hover:bg-[#E2E5EB] dark:hover:bg-[#222226]"
                        >
                          <Minus className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa overflow-hidden inline-flex items-center justify-center">
                          <span key={qty} className="ui-pop inline-block">
                            {formatDigits(qty, numeralMode)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty((q) => Math.min(effectiveStockCount || 5, q + 1))}
                          aria-label="افزایش تعداد"
                          className="btn-tap w-9 h-9 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center hover:bg-[#E2E5EB] dark:hover:bg-[#222226]"
                        >
                          <Plus className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        data-testid="pdp-add-to-cart"
                        data-added={recentlyAdded ? 'true' : undefined}
                        onClick={() => handleAddToCart(false)}
                        className={`btn-tap w-full h-11 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 ${
                          recentlyAdded
                            ? 'bg-[#067647] hover:bg-[#05603A] text-white'
                            : 'bg-[#111114] hover:bg-[#27272A] text-white'
                        }`}
                      >
                        {recentlyAdded ? (
                          <span key="added" className="ui-pop inline-flex items-center gap-2">
                            <Check className="w-4 h-4" strokeWidth={2} />
                            <span>به سبد اضافه شد</span>
                          </span>
                        ) : (
                          <span key="default" className="inline-flex items-center gap-2">
                            <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                            <span>افزودن به سبد خرید</span>
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddToCart(true)}
                        className="w-full py-1.5 text-xs font-medium text-[#63666E] dark:text-[#8C919C] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] hover:underline underline-offset-4 inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>خرید فوری و مشاهده سبد</span>
                        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  </>
                )}

                {/* Shipping Conditions Card */}
                <div
                  data-testid="pdp-shipping-conditions"
                  className="rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] inline-flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                      <span>شرایط ارسال و تحویل</span>
                    </span>
                    {freeShippingQualifies && (
                      <span className="px-2 py-0.5 rounded-md bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6] text-[10px] font-semibold">
                        ارسال رایگان
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 text-[11px] leading-5 text-[#3F3F46] dark:text-[#B4B8C2]">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>شهر تهران (پیک فوری ۳ ساعته)</span>
                      </span>
                      <span className="font-semibold text-[#111114] dark:text-[#F8F9FA] shrink-0 tabular-nums-fa">
                        {freeShippingQualifies
                          ? 'رایگان'
                          : formatStorePrice(
                              storeSettings.checkout?.shippingMethods?.find((m) => m.code === 'tehran_courier')
                                ?.baseCostToman ?? TEHRAN_EXPRESS_SHIPPING_FEE,
                              storeSettings,
                              numeralMode
                            ).formatted}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-start gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-[#63666E] dark:text-[#8C919C] shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span>سراسر ایران (تیپاکس / پیشتاز ۱-۲ روزه)</span>
                      </span>
                      <span className="font-semibold text-[#111114] dark:text-[#F8F9FA] shrink-0 tabular-nums-fa">
                        {freeShippingQualifies
                          ? 'رایگان'
                          : formatStorePrice(
                              storeSettings.checkout?.shippingMethods?.find((m) => m.code === 'tipax')
                                ?.baseCostToman ?? NATIONAL_POST_SHIPPING_FEE,
                              storeSettings,
                              numeralMode
                            ).formatted}
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-[#63666E] dark:text-[#8C919C] border-t border-[#E4E6EB] dark:border-[#27272A] pt-2 leading-4 tabular-nums-fa">
                    {freeShippingQualifies
                      ? `این کالا شامل ارسال رایگان به سراسر کشور (سفارش‌های بالای ${formatStorePrice(storeSettings.checkout?.freeShippingThreshold ?? storeSettings.freeShippingThreshold, storeSettings, numeralMode).formatted}) است.`
                      : `ارسال رایگان برای مجموع سبد بالای ${formatStorePrice(storeSettings.checkout?.freeShippingThreshold ?? storeSettings.freeShippingThreshold, storeSettings, numeralMode).formatted}.`}
                  </p>
                </div>

                {/* Inline Installment Preview */}
                <a
                  href={buildHref('/installments')}
                  onClick={(e) => handleLinkClick(e, '/installments')}
                  className="w-full p-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] dark:hover:border-[var(--accent)] text-right transition-colors flex items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent)] inline-flex items-center gap-1">
                      <Calculator className="w-3.5 h-3.5" strokeWidth={1.5} />
                      امکان خرید اقساطی ۱۲ ماهه
                    </p>
                    <p className="text-[11px] text-[#111114] dark:text-[#F8F9FA] font-medium tabular-nums-fa">
                      ماهانه حدود {formatStorePrice(installmentPreview.monthlyPayment, storeSettings, numeralMode).formatted}
                    </p>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-[#63666E] dark:text-[#8C919C] shrink-0" strokeWidth={1.5} />
                </a>
              </>
            ) : (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">این کالا فعلاً ناموجود است</p>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
                  {storeSettings.messages?.outOfStockMessage ||
                    'به محض شارژ مجدد انبار، از طریق ایمیل و اعلان حساب کاربری به شما اطلاع‌رسانی می‌کنیم.'}
                </p>
                {!user && !isAlerted && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="stock-alert-email-input"
                      className="text-[11px] font-medium text-[#111114] dark:text-[#F8F9FA] block"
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
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                )}
                <button
                  type="button"
                  data-testid="pdp-stock-alert-btn"
                  onClick={handleStockAlertClick}
                  className={`w-full h-11 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                    isAlerted
                      ? 'bg-[#13171F] dark:bg-[#222226] text-white'
                      : 'bg-[#111114] hover:bg-[#27272A] text-white'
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
      {complementaryItems.length > 0 && (
        <section className="below-fold-auto space-y-4" data-testid="pdp-complementary-products">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA]">
                محصولات مکمل و لوازم جانبی پیشنهادی
              </h2>
              <p className="text-xs text-[#63666E] dark:text-[#8C919C]">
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
                  numeralMode={numeralMode}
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
      )}

      {/* Detailed Bento Tabs */}
      <section className="bento-card overflow-hidden">
        <h2 className="sr-only">مشخصات فنی، بررسی تخصصی و دیدگاه‌های {product.nameFa}</h2>
        <div
          role="tablist"
          aria-label="بخش‌های اطلاعات محصول"
          className="flex items-center gap-2 border-b border-[#E4E6EB] dark:border-[#27272A] px-4 sm:px-5 pt-3 sm:pt-4 overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'specs', label: 'مشخصات فنی تخصصی' },
              { id: 'review', label: 'بررسی تخصصی کارشناسی' },
              { id: 'comments', label: `نظرات خریداران (${formatDigits(reviews.length, numeralMode)})` },
              { id: 'qa', label: `پرسش و پاسخ (${formatDigits(questions.length, numeralMode)})` },
            ] as const
          ).map((tab, idx, arr) => (
            <button
              key={tab.id}
              id={`pdp-tab-btn-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`pdp-tabpanel-${tab.id}`}
              data-testid={`pdp-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const next = arr[(idx + 1) % arr.length];
                  setActiveTab(next.id);
                  document.getElementById(`pdp-tab-btn-${next.id}`)?.focus();
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  const prev = arr[(idx - 1 + arr.length) % arr.length];
                  setActiveTab(prev.id);
                  document.getElementById(`pdp-tab-btn-${prev.id}`)?.focus();
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  setActiveTab(arr[0].id);
                  document.getElementById(`pdp-tab-btn-${arr[0].id}`)?.focus();
                } else if (e.key === 'End') {
                  e.preventDefault();
                  const last = arr[arr.length - 1];
                  setActiveTab(last.id);
                  document.getElementById(`pdp-tab-btn-${last.id}`)?.focus();
                }
              }}
              className={`relative min-h-[44px] px-4 py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'text-[var(--accent)] dark:text-[var(--accent)]'
                  : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
              }`}
            >
              <span>{tab.label}</span>
              {activeTab === tab.id && (
                <span className="absolute bottom-0 right-0 left-0 h-[2px] bg-[#111114] dark:bg-[#6EE7B7]" />
              )}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-8">
          {activeTab === 'specs' && (
            <div
              key="tab-specs"
              id="pdp-tabpanel-specs"
              role="tabpanel"
              aria-labelledby="pdp-tab-btn-specs"
              className="ui-enter space-y-6"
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
                    className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[#3F3F46] dark:text-[#B4B8C2]">{row.k}</span>
                    <span className="font-semibold text-[#111114] dark:text-[#F8F9FA]">{row.v}</span>
                  </div>
                ))}
              </div>

              {product.attributeValues && product.attributeValues.length > 0 && (
                <div
                  className="space-y-3 border-t border-[#E4E6EB] dark:border-[#27272A] pt-5"
                  data-testid="pdp-structured-attributes"
                >
                  <h3 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">جدول ویژگی‌های فنی استاندارد</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {product.attributeValues.map((attr) => (
                      <div
                        key={attr.attributeId || attr.code}
                        className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <span className="font-medium text-[#3F3F46] dark:text-[#B4B8C2]">{attr.nameFa}</span>
                        <span className="font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
                          {attr.displayValue}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {product.customSpecs && product.customSpecs.length > 0 && (
                <div className="space-y-3 border-t border-[#E4E6EB] dark:border-[#27272A] pt-5" data-testid="pdp-custom-specs">
                  <h3 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">مشخصات ویژه و تخصصی محصول</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {product.customSpecs.map((spec, idx) => (
                      <div
                        key={`${spec.label}-${idx}`}
                        className="p-4 rounded-xl bg-[var(--accent-soft)]/60 dark:bg-[var(--accent-soft)]/60 border border-[#D4E2FA] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <span className="font-medium text-[var(--accent)] dark:text-[var(--accent)]">{spec.label}</span>
                        <span className="font-semibold text-[#111114] dark:text-[#F8F9FA]">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'review' && (
            <div
              key="tab-review"
              id="pdp-tabpanel-review"
              role="tabpanel"
              aria-labelledby="pdp-tab-btn-review"
              data-testid="pdp-editorial-review"
              className="ui-enter space-y-4 text-sm text-[#111114] dark:text-[#F8F9FA] leading-8 max-w-3xl"
            >
              <h3 className="text-base font-semibold">تحلیل تیم فنی فروشگاه موبایل امیر</h3>
              {product.editorialReview && product.editorialReview.trim() ? (
                <div className="space-y-3 text-[#3F3F46] dark:text-[#B4B8C2]">
                  {product.editorialReview
                    .trim()
                    .split(/\n+/)
                    .map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                </div>
              ) : (
                <p className="text-[#3F3F46] dark:text-[#B4B8C2]">
                  محصول <span className="font-semibold text-[#111114] dark:text-[#F8F9FA]">{product.nameFa}</span> یکی از ارزشمندترین گزینه‌های رده خود در بازار ایران است. واحد کنترل کیفیت ۱۸ مرحله‌ای امیر پیش از پلمپ و ارسال نهایی، اصالت پارت‌نامبر، سلامت بسته‌بندی و وضعیت استعلام در سامانه همتا را تایید می‌کند.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6] space-y-1">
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
                <div className="p-4 rounded-xl bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] space-y-1">
                  <p className="font-semibold text-xs">اصالت، گارانتی و رجیستری</p>
                  <p className="text-xs leading-6 text-[#3F3F46] dark:text-[#B4B8C2]">
                    ارائه با {baseWarranty}، پلمپ شرکتی و امکان استعلام قانونی شناسه در سامانه همتا هنگام تحویل.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'comments' && (
            <div
              key="tab-comments"
              id="pdp-tabpanel-comments"
              role="tabpanel"
              aria-labelledby="pdp-tab-btn-comments"
              className="ui-enter grid grid-cols-1 lg:grid-cols-12 gap-8"
            >
              <div className="lg:col-span-7 space-y-4">
                {reviewsLoading && reviews.length === 0 ? (
                  <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری دیدگاه‌ها">
                    <ReviewCardSkeleton />
                    <ReviewCardSkeleton />
                  </div>
                ) : reviews.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-center space-y-2">
                    <Star className="w-7 h-7 text-[#63666E] dark:text-[#8C919C] mx-auto" strokeWidth={1.5} />
                    <p className="text-xs sm:text-sm font-medium text-[#111114] dark:text-[#F8F9FA]">
                      هنوز دیدگاهی برای این محصول ثبت نشده است
                    </p>
                    <p className="text-xs text-[#63666E] dark:text-[#8C919C]">
                      اولین خریداری باشید که تجربه استفاده خود را با دیگران به اشتراک می‌گذارد.
                    </p>
                  </div>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">{rev.author}</span>
                          {rev.authorUsername && (
                            <a
                              href={buildHref(`/u/${rev.authorUsername}`)}
                              onClick={(e) => handleLinkClick(e, `/u/${rev.authorUsername}`)}
                              dir="ltr"
                              data-testid="review-author-username"
                              className="px-2 py-0.5 rounded-md bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)] text-[var(--accent)] dark:text-[var(--accent)] font-mono text-[11px] font-medium transition-colors"
                            >
                              @{rev.authorUsername}
                            </a>
                          )}
                          {rev.verified && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF3] dark:bg-[#052E1C] text-[#067647] dark:text-[#6CE9A6] text-[10px] font-medium">
                              <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                              خریدار تاییدشده
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[#63666E] dark:text-[#8C919C]">{rev.dateLabel}</span>
                      </div>
                      <div className="flex items-center gap-0.5" aria-label={`امتیاز ${formatDigits(rev.rating, numeralMode)} از ۵`}>
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FBBF24] fill-[#EA580C] dark:fill-[#FBBF24]" strokeWidth={1.5} />
                        ))}
                      </div>
                      <p className="text-xs text-[#111114] dark:text-[#F8F9FA] leading-6">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSubmitReview}
                className="lg:col-span-5 p-5 rounded-xl bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-4 self-start"
              >
                <h3 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">ثبت دیدگاه جدید</h3>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">نام شما</label>
                  <input
                    type="text"
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="مثال: علی حسینی"
                    className="w-full h-11 px-3 rounded-lg bg-white dark:bg-[#111114] text-xs text-[#111114] dark:text-[#F8F9FA] border border-[#E4E6EB] dark:border-[#27272A] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                {user?.username && (
                  <label className="flex items-center gap-2 text-xs text-[#111114] dark:text-[#F8F9FA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useReviewUsername}
                      onChange={(e) => setUseReviewUsername(e.target.checked)}
                      className="w-4 h-4 accent-[#111114]"
                    />
                    <span>
                      نمایش نام کاربری{' '}
                      <span dir="ltr" className="font-mono font-medium text-[var(--accent)] dark:text-[var(--accent)]">
                        @{user.username}
                      </span>{' '}
                      در کنار دیدگاه
                    </span>
                  </label>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">امتیاز شما</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    data-testid="review-rating-select"
                    className="w-full h-11 px-3 rounded-lg bg-white dark:bg-[#111114] text-xs text-[#111114] dark:text-[#F8F9FA] border border-[#E4E6EB] dark:border-[#27272A] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value={5}>۵ ستاره — عالی</option>
                    <option value={4}>۴ ستاره — خوب</option>
                    <option value={3}>۳ ستاره — متوسط</option>
                    <option value={2}>۲ ستاره — ضعیف</option>
                    <option value={1}>۱ ستاره — بسیار ضعیف</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">متن دیدگاه</label>
                  <textarea
                    rows={3}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="تجربه کاربری یا نظر خود درباره کیفیت و ارسال"
                    className="w-full p-3 rounded-lg bg-white dark:bg-[#111114] text-xs text-[#111114] dark:text-[#F8F9FA] border border-[#E4E6EB] dark:border-[#27272A] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full h-11 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {submittingReview ? 'در حال ثبت دیدگاه...' : 'ارسال دیدگاه'}
                </button>
              </form>
            </div>
          )}
          {activeTab === 'qa' && (
            <div
              key="tab-qa"
              id="pdp-tabpanel-qa"
              role="tabpanel"
              aria-labelledby="pdp-tab-btn-qa"
              className="ui-enter grid grid-cols-1 lg:grid-cols-12 gap-8"
              data-testid="pdp-qa-panel"
            >
              <div className="lg:col-span-7 space-y-4">
                {questionsLoading && questions.length === 0 ? (
                  <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری پرسش‌ها">
                    <ReviewCardSkeleton />
                  </div>
                ) : questions.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-center space-y-2">
                    <MessageSquareMore className="w-7 h-7 text-[#63666E] dark:text-[#8C919C] mx-auto" strokeWidth={1.5} />
                    <p className="text-xs sm:text-sm font-medium text-[#111114] dark:text-[#F8F9FA]">
                      هنوز پرسشی برای این محصول ثبت نشده است.
                    </p>
                    <p className="text-xs text-[#63666E] dark:text-[#8C919C]">
                      سوال فنی یا ابهام خود درباره رجیستری، پارت‌نامبر یا گارانتی را بپرسید تا کارشناسان پاسخ دهند.
                    </p>
                  </div>
                ) : (
                  questions.map((q) => (
                    <div
                      key={q.id}
                      data-testid="pdp-qa-item"
                      className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#63666E] dark:text-[#8C919C]">
                        <span className="font-semibold text-[#111114] dark:text-[#F8F9FA]">{q.authorName}</span>
                        <span className="tabular-nums-fa">{formatPersianDate(q.createdAt, numeralMode)}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-[#111114] dark:text-[#F8F9FA] leading-6">
                        پرسش: {q.question}
                      </p>
                      {q.answer ? (
                        <div className="p-3 rounded-lg bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] space-y-1">
                          <p className="text-[11px] font-semibold text-[#067647] dark:text-[#6CE9A6]">
                            پاسخ کارشناس فروشگاه موبایل امیر
                          </p>
                          <p className="text-xs text-[#111114] dark:text-[#F8F9FA] leading-6">{q.answer}</p>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#63666E] dark:text-[#8C919C]">در انتظار پاسخ کارشناسان فروشگاه</p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSubmitQuestion}
                data-testid="pdp-qa-form"
                className="lg:col-span-5 p-5 rounded-xl bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-4 self-start"
              >
                <h3 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">ثبت پرسش جدید درباره کالا</h3>
                {questionSubmittedNotice && (
                  <p
                    data-testid="pdp-qa-pending-notice"
                    className="p-3 rounded-lg bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6] text-xs font-medium leading-5"
                  >
                    {questionSubmittedNotice}
                  </p>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">نام شما</label>
                  <input
                    type="text"
                    data-testid="pdp-qa-author-input"
                    value={questionAuthor}
                    onChange={(e) => setQuestionAuthor(e.target.value)}
                    placeholder="مثال: سارا کریمی"
                    className="w-full h-11 px-3 rounded-lg bg-white dark:bg-[#111114] text-xs text-[#111114] dark:text-[#F8F9FA] border border-[#E4E6EB] dark:border-[#27272A] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">متن پرسش</label>
                  <textarea
                    rows={3}
                    data-testid="pdp-qa-question-input"
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="سوال خود درباره پارت‌نامبر، گارانتی، رجیستری یا لوازم جعبه را بنویسید..."
                    className="w-full p-3 rounded-lg bg-white dark:bg-[#111114] text-xs text-[#111114] dark:text-[#F8F9FA] border border-[#E4E6EB] dark:border-[#27272A] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="pdp-qa-submit-btn"
                  disabled={submittingQuestion}
                  className="w-full h-11 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {submittingQuestion ? 'در حال ثبت پرسش...' : 'ارسال پرسش'}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* Similar Products */}
      {similarProducts.length > 0 && (
        <section className="space-y-4" data-testid="pdp-similar-products">
          <h2 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA]">محصولات مشابه</h2>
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
          <h2 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA]">محصولات اخیراً مشاهده‌شده</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
            {recentOtherProducts.map((item) => (
              <ProductCard key={item.id} product={item} compact />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Purchase Bar (replaces MobileBottomNav on PDP within 15% cap) */}
      <div
        data-testid="pdp-sticky-mobile-bar"
        className="md:hidden fixed bottom-0 left-0 right-0 w-full max-w-[100vw] z-40 no-print bg-white/95 dark:bg-[#111114]/95 backdrop-blur-md border-t border-[#E4E6EB] dark:border-[#27272A] shadow-[0_-4px_20px_rgba(15,23,42,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.45)] px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between gap-2.5">
          {liveStockChecking ? (
            <>
              <div className="flex-1 h-11 rounded-lg skeleton-shimmer" aria-hidden="true" />
              <div className="w-24 h-11 rounded-lg skeleton-shimmer" aria-hidden="true" />
            </>
          ) : matchingCartItem ? (
            <>
              <div className="flex items-center gap-1.5 bg-[#EBEDF1] dark:bg-[#18181B] border border-[#D8DBE2] dark:border-[#323238] rounded-xl p-1 shrink-0">
                <button
                  type="button"
                  disabled={matchingCartItem.qty >= maxCartStock}
                  onClick={() => updateCartQty(matchingCartItem.key, 1)}
                  aria-label="افزایش تعداد در سبد"
                  className="btn-tap w-9 h-9 rounded-lg bg-white dark:bg-[#111114] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center disabled:opacity-45"
                >
                  <Plus className="w-4 h-4" strokeWidth={1.75} />
                </button>
                <span className="min-w-[28px] text-center text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
                  {formatDigits(matchingCartItem.qty, numeralMode)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    matchingCartItem.qty <= 1
                      ? removeCartItem(matchingCartItem.key)
                      : updateCartQty(matchingCartItem.key, -1)
                  }
                  aria-label={matchingCartItem.qty <= 1 ? 'حذف از سبد' : 'کاهش تعداد در سبد'}
                  className="btn-tap w-9 h-9 rounded-lg bg-white dark:bg-[#111114] text-[#111114] dark:text-[#F8F9FA] flex items-center justify-center"
                >
                  {matchingCartItem.qty <= 1 ? (
                    <Trash2 className="w-4 h-4 text-[#B42318] dark:text-[#FDA29B]" strokeWidth={1.75} />
                  ) : (
                    <Minus className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>

              <button
                type="button"
                data-testid="pdp-sticky-view-cart"
                onClick={() => setCartDrawerOpen(true)}
                className="btn-tap flex-1 min-h-[44px] px-3 rounded-full btn-primary text-white text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>مشاهده سبد</span>
                </span>
                <span className="tabular-nums-fa text-[11px] font-medium">
                  {formatStorePrice(effectiveUnitPrice * matchingCartItem.qty, storeSettings, numeralMode).formatted}
                </span>
              </button>
            </>
          ) : effectiveInStock ? (
            <>
              <button
                type="button"
                data-testid="pdp-sticky-add-to-cart"
                onClick={() => handleAddToCart(false)}
                className={`btn-tap flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                  recentlyAdded
                    ? 'bg-[#067647] text-white'
                    : 'bg-[#111114] hover:bg-[#27272A] text-white'
                }`}
              >
                {recentlyAdded ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span>به سبد اضافه شد</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>افزودن به سبد خرید</span>
                  </>
                )}
              </button>

              <div className="text-left shrink-0">
                {effectiveOriginalPrice > effectiveUnitPrice && (
                  <p className="text-[10px] text-[#63666E] dark:text-[#8C919C] line-through tabular-nums-fa leading-tight">
                    <span className="sr-only">قیمت قبل: </span>
                    {formatStorePrice(effectiveOriginalPrice, storeSettings, numeralMode).value}
                  </p>
                )}
                <p className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa leading-tight">
                  {formatStorePrice(effectiveUnitPrice, storeSettings, numeralMode).value}{' '}
                  <span className="text-[10px] font-normal text-[#3F3F46] dark:text-[#B4B8C2]">
                    {getStoreCurrencyLabel(storeSettings)}
                  </span>
                </p>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                data-testid="pdp-sticky-stock-alert"
                onClick={() => {
                  if (!user && !isAlerted && !guestAlertEmail.trim()) {
                    const inputEl = document.getElementById('stock-alert-email-input');
                    inputEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    window.setTimeout(() => inputEl?.focus(), 300);
                    showToast('لطفاً ایمیل خود را برای اطلاع‌رسانی موجودی وارد کنید.', 'info');
                    return;
                  }
                  void handleStockAlertClick();
                }}
                className={`btn-tap flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 ${
                  isAlerted
                    ? 'bg-[#13171F] dark:bg-[#222226] text-white'
                    : 'bg-[#111114] hover:bg-[#27272A] text-white'
                }`}
              >
                <Bell className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{isAlerted ? 'اطلاع‌رسانی فعال شد' : 'موجود شد خبرم کن'}</span>
              </button>
              <span className="text-xs font-medium text-[#63666E] dark:text-[#8C919C] shrink-0">
                فعلاً ناموجود
              </span>
            </>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`گالری تصاویر ${product.nameFa}`}
          data-testid="pdp-lightbox"
          onClick={() => setLightboxOpen(false)}
          className="ui-fade fixed inset-0 z-50 bg-black/88 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
        >
            <div
              ref={lightboxRef}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl bg-[#13171F] border border-white/10 rounded-2xl p-3.5 sm:p-5 space-y-3.5 focus:outline-none"
            >
              <div className="flex items-center justify-between gap-3 text-white">
                <p className="text-xs sm:text-sm font-semibold line-clamp-1">{product.nameFa}</p>
                <div className="flex items-center gap-3 shrink-0">
                  {galleryImages.length > 1 && (
                    <span dir="ltr" className="text-xs text-white/75 tabular-nums-fa">
                      {formatDigits(activeImageIndex + 1, numeralMode)} / {formatDigits(galleryImages.length, numeralMode)}
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid="pdp-lightbox-close"
                    onClick={() => setLightboxOpen(false)}
                    aria-label="بستن بزرگ‌نمایی تصویر"
                    className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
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
                  fallbackSrc={resolveFallbackProductImage(product.brand, product.category)}
                  alt={`${product.nameFa} - تصویر بزرگ ${formatDigits(activeImageIndex + 1, numeralMode)}`}
                  loading="eager"
                  optimizeWidth={1200}
                  sizes="(max-width: 768px) 94vw, 860px"
                  width={860}
                  height={680}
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
                      className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-white/95 hover:bg-white border border-[#D8DBE2] shadow-sm text-[#111114] flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      data-testid="pdp-lightbox-next"
                      onClick={() => setActiveImageIndex((i) => (i + 1) % galleryImages.length)}
                      aria-label="تصویر بعدی در گالری"
                      className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-white/95 hover:bg-white border border-[#D8DBE2] shadow-sm text-[#111114] flex items-center justify-center transition-colors"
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
                      aria-label={`انتخاب تصویر ${formatDigits(idx + 1, numeralMode)}`}
                      className={`w-14 h-14 rounded-lg overflow-hidden border shrink-0 bg-white transition-opacity ${
                        idx === activeImageIndex
                          ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]'
                          : 'border-white/20 opacity-65 hover:opacity-100'
                      }`}
                    >
                      <SmartImage
                        src={imgSrc}
                        fallbackSrc={resolveFallbackProductImage(product.brand, product.category)}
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
        </div>
      )}
    </div>
  );
};

const ComplementaryAccessoryCard: React.FC<{
  acc: Product;
  categoryLabel: string;
  cartQty: number;
  numeralMode: 'fa' | 'en';
  buildHref: (to: string) => string;
  handleLinkClick: (e: React.MouseEvent<HTMLAnchorElement>, to: string) => void;
  onAdd: () => Promise<boolean> | boolean | void;
  onIncrement: () => void;
  onDecrement?: () => void;
}> = ({
  acc,
  categoryLabel,
  cartQty,
  numeralMode,
  buildHref,
  handleLinkClick,
  onAdd,
  onIncrement,
  onDecrement,
}) => {
  const { storeSettings } = useStore();
  const { recentlyAdded, triggerAdded } = useTemporarilyAdded(1400);
  const maxAccStock = cartQty + Math.max(0, acc.stockCount || 0);

  return (
    <div
      data-testid="pdp-complementary-card"
      className="relative card-lift surface-card rounded-2xl hover:border-[#D1D5DB] dark:hover:border-[#3A4A63] hover:shadow-sm p-4 flex flex-col justify-between gap-3.5 overflow-hidden"
    >
      <div className="flex items-start gap-3">
        <a
          href={buildHref(`/product/${acc.slug}`)}
          onClick={(e) => handleLinkClick(e, `/product/${acc.slug}`)}
          className="w-20 h-20 rounded-lg bg-white border border-[#E4E6EB] dark:border-[#27272A] overflow-hidden shrink-0"
        >
          <SmartImage
            src={acc.image}
            fallbackSrc={resolveFallbackProductImage(acc.brand, acc.category)}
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
          <span className="inline-block text-[10px] font-medium text-[#63666E] dark:text-[#8C919C]">
            {categoryLabel}
          </span>
          <a
            href={buildHref(`/product/${acc.slug}`)}
            onClick={(e) => handleLinkClick(e, `/product/${acc.slug}`)}
            className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] line-clamp-2 text-right block leading-5 min-h-[2.5rem]"
          >
            {acc.nameFa}
          </a>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[#E4E6EB] dark:border-[#27272A] pt-3">
        <div className="min-w-0">
          {acc.originalPrice && acc.originalPrice > acc.price && (
            <p className="text-[10px] text-[#63666E] dark:text-[#8C919C] line-through tabular-nums-fa">
              <span className="sr-only">قیمت قبل: </span>
              {formatStorePrice(acc.originalPrice, storeSettings, numeralMode).value}
            </p>
          )}
          <p className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
            {formatStorePrice(acc.price, storeSettings, numeralMode).value}{' '}
            <span className="text-[10px] font-normal text-[#3F3F46] dark:text-[#B4B8C2]">
              {getStoreCurrencyLabel(storeSettings)}
            </span>
          </p>
        </div>

        {cartQty > 0 && onDecrement ? (
          <div className="inline-flex items-center gap-1.5 bg-[#EBEDF1] dark:bg-[#18181B] border border-[#D8DBE2] dark:border-[#323238] rounded-lg p-1 shrink-0">
            <button
              type="button"
              onClick={onIncrement}
              disabled={cartQty >= maxAccStock}
              aria-label={`افزایش ${acc.nameFa}`}
              className="w-7 h-7 rounded-md bg-white dark:bg-[#111114] text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] flex items-center justify-center disabled:opacity-45"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <span className="min-w-[18px] text-center text-xs font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums-fa">
              {formatDigits(cartQty, numeralMode)}
            </span>
            <button
              type="button"
              onClick={onDecrement}
              aria-label={`کاهش ${acc.nameFa}`}
              className="w-7 h-7 rounded-md bg-white dark:bg-[#111114] text-[#111114] dark:text-[#F8F9FA] hover:text-[#B42318] flex items-center justify-center"
            >
              {cartQty <= 1 ? (
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              ) : (
                <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!acc.inStock}
            onClick={async () => {
              const res = await onAdd();
              if (res !== false) {
                triggerAdded();
              }
            }}
            className={`btn-tap min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1 disabled:opacity-45 disabled:pointer-events-none ${
              recentlyAdded
                ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6]'
                : 'bg-transparent border border-[#E4E6EB] dark:border-[#27272A] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] hover:border-[#D1D5DB] dark:hover:border-[#3A475E] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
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
          </button>
        )}
      </div>
    </div>
  );
};

