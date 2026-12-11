import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  CreditCard,
  Info,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import { EmptyState } from '../components/StateFeedback';
import { SmartImage } from '../components/SmartImage';
import { resolveFallbackProductImage } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { authApi } from '../lib/authApi';
import type { CheckoutFormData, PaymentMethod, Product, ShippingCarrier } from '../types/store';
import {
  calculateCartSummary,
  calculateSnappPayPreview,
  DEFAULT_STORE_SETTINGS_FALLBACK,
  formatCartItemDisplayTitle,
  formatDigits,
  formatStorePrice,
  getPaymentMethodLabel,
  getShippingCarrierLabel,
  getStoreCurrencyLabel,
  isTehranCity,
  resolveDeliverySlot,
  validateCheckoutForm,
} from '../utils/storeLogic';
import { useTemporarilyAdded } from '../utils/useTemporarilyAdded';

interface CrossSellCardProps {
  product: Product;
  onAdd: (product: Product) => Promise<boolean> | boolean | void;
}

const CrossSellCard: React.FC<CrossSellCardProps> = ({ product, onAdd }) => {
  const { numeralMode, storeSettings } = useStore();
  const { recentlyAdded, triggerAdded } = useTemporarilyAdded(1400);

  return (
    <div className="p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex items-center gap-3">
      <div className="w-14 h-14 rounded-lg overflow-hidden bg-white border border-[#E4E8EE] dark:border-[#242E3E] shrink-0">
        <SmartImage
          src={product.image}
          fallbackSrc={resolveFallbackProductImage(product.brand, product.category)}
          alt={product.nameFa}
          optimizeWidth={160}
          sizes="56px"
          width={56}
          height={56}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] line-clamp-1">{product.nameFa}</p>
        <p className="text-xs font-semibold text-[#1453D6] dark:text-[#93B4F5] tabular-nums mt-0.5">
          {formatStorePrice(product.price, storeSettings, numeralMode).formatted}
        </p>
      </div>
      <button
        type="button"
        disabled={!product.inStock}
        data-added={recentlyAdded ? 'true' : undefined}
        onClick={async () => {
          const added = await onAdd(product);
          if (added !== false) {
            triggerAdded();
          }
        }}
        className={`btn-tap min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium shrink-0 min-w-[76px] inline-flex items-center justify-center gap-1 disabled:opacity-45 disabled:pointer-events-none transition-colors ${
          recentlyAdded
            ? 'bg-[#ECFDF3] dark:bg-[#052E1C] border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6]'
            : 'bg-white dark:bg-[#141A24] border-[#E4E8EE] dark:border-[#242E3E] text-[#11161E] dark:text-[#F0F4F8] hover:bg-[#1453D6] hover:text-white hover:border-[#1453D6]'
        }`}
      >
        {recentlyAdded ? (
          <span key="added" className="ui-pop inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" strokeWidth={2} />
            <span>اضافه شد</span>
          </span>
        ) : (
          <span key="add">افزودن</span>
        )}
      </button>
    </div>
  );
};

interface CartCheckoutPageProps {
  mode: 'cart' | 'checkout';
}

export const CartCheckoutPage: React.FC<CartCheckoutPageProps> = ({ mode }) => {
  const {
    cart,
    cartSummary,
    products,
    couponRules,
    storeSettings,
    numeralMode,
    addToCart,
    updateCartQty,
    removeCartItem,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    createDemoOrder,
    navigate,
    buildHref,
    handleLinkClick,
    user,
    setAuthenticatedUser,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState(appliedCoupon || '');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{ valid: boolean; message: string } | null>(
    null
  );
  const [inlineAuthTab, setInlineAuthTab] = useState<'otp' | 'password'>('otp');
  const [inlineIdentifier, setInlineIdentifier] = useState('');
  const [inlinePassword, setInlinePassword] = useState('');
  const [inlineOtpCode, setInlineOtpCode] = useState('');
  const [inlineOtpSent, setInlineOtpSent] = useState<{
    identifier: string;
    maskedEmail?: string;
    previewCode?: string;
  } | null>(null);
  const [inlineAuthBusy, setInlineAuthBusy] = useState(false);
  const [inlineAuthError, setInlineAuthError] = useState<string | null>(null);

  const savedAddresses = user?.addresses ?? [];
  const defaultAddress = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
  const initialCity = defaultAddress?.city || 'تهران';
  const initialTehran = isTehranCity(initialCity);

  const [form, setForm] = useState<CheckoutFormData>({
    fullName: defaultAddress?.receiverName || user?.fullName || '',
    phone: defaultAddress?.phone || user?.phone || '',
    email: user?.email || '',
    city: initialCity,
    address: defaultAddress?.address || '',
    postalCode: defaultAddress?.postalCode || '',
    deliverySlot: initialTehran ? 'express' : 'standard',
    shippingCarrier: initialTehran ? 'tehran_courier' : 'pishtaz',
    paymentMethod: 'online_demo',
  });
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    defaultAddress?.id ?? null
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (appliedCoupon) {
      setCouponInput(appliedCoupon);
    }
  }, [appliedCoupon]);

  useEffect(() => {
    if (!user) return;
    const def = user.addresses?.find((a) => a.isDefault) || user.addresses?.[0];
    setForm((prev) => {
      const nextCity = prev.address.trim() || prev.postalCode.trim() ? prev.city : def?.city || prev.city || 'تهران';
      const cityIsTehran = isTehranCity(nextCity);
      const nextSlot = cityIsTehran ? prev.deliverySlot : 'standard';
      const nextCarrier: ShippingCarrier =
        nextSlot === 'express'
          ? 'tehran_courier'
          : prev.shippingCarrier === 'tipax'
          ? 'tipax'
          : 'pishtaz';
      if (prev.address.trim() || prev.postalCode.trim()) {
        return {
          ...prev,
          email: prev.email || user.email || '',
          deliverySlot: nextSlot,
          shippingCarrier: nextCarrier,
        };
      }
      return {
        ...prev,
        fullName: prev.fullName || def?.receiverName || user.fullName || '',
        phone: prev.phone || def?.phone || user.phone || '',
        email: prev.email || user.email || '',
        city: nextCity,
        address: def?.address || prev.address,
        postalCode: def?.postalCode || prev.postalCode,
        deliverySlot: nextSlot,
        shippingCarrier: nextCarrier,
      };
    });
    if (def && !selectedAddressId) {
      setSelectedAddressId(def.id);
    }
  }, [user, selectedAddressId]);

  const configuredShippingMethods =
    storeSettings.checkout?.shippingMethods && storeSettings.checkout.shippingMethods.length > 0
      ? storeSettings.checkout.shippingMethods
      : DEFAULT_STORE_SETTINGS_FALLBACK.checkout!.shippingMethods;
  const activeShippingMethods = [...configuredShippingMethods]
    .filter((m) => m.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const configuredPaymentMethods =
    storeSettings.checkout?.paymentMethods && storeSettings.checkout.paymentMethods.length > 0
      ? storeSettings.checkout.paymentMethods
      : DEFAULT_STORE_SETTINGS_FALLBACK.checkout!.paymentMethods;
  const activePaymentMethods = configuredPaymentMethods.filter((m) => m.isActive !== false);

  const tehranAllowed = isTehranCity(form.city);
  const eligibleShippingMethods = activeShippingMethods.filter(
    (m) => !m.tehranOnly || tehranAllowed
  );
  const matchedShippingMethod =
    eligibleShippingMethods.find(
      (m) => m.id === form.shippingCarrier || m.code === form.shippingCarrier
    ) ||
    eligibleShippingMethods[0] ||
    activeShippingMethods[0];
  const resolvedCarrier: ShippingCarrier =
    ((matchedShippingMethod?.id || matchedShippingMethod?.code) as ShippingCarrier) ||
    (resolveDeliverySlot(form.city, form.deliverySlot) === 'express' ? 'tehran_courier' : 'pishtaz');
  const resolvedSlot: 'express' | 'standard' =
    matchedShippingMethod?.deliverySlot ||
    (resolvedCarrier === 'tehran_courier' && tehranAllowed ? 'express' : 'standard');

  const freeShippingThreshold =
    storeSettings.checkout?.freeShippingThreshold ?? storeSettings.freeShippingThreshold;
  const minOrderAmount = storeSettings.checkout?.minOrderAmount ?? 0;
  const displaySummary =
    mode === 'checkout'
      ? calculateCartSummary(
          cart,
          appliedCoupon,
          couponRules,
          freeShippingThreshold,
          {
            city: form.city,
            deliverySlot: resolvedSlot,
            shippingCarrier: resolvedCarrier,
            shippingMethods: configuredShippingMethods,
            taxConfig: storeSettings.currencyAndTax?.tax,
            minOrderAmount,
          }
        )
      : cartSummary;

  const isPaymentMethodEligible = (method: (typeof activePaymentMethods)[number]) => {
    const amount = displaySummary.totalPayable;
    if (typeof method.minAmount === 'number' && method.minAmount > 0 && amount < method.minAmount) {
      return false;
    }
    if (typeof method.maxAmount === 'number' && method.maxAmount > 0 && amount > method.maxAmount) {
      return false;
    }
    return true;
  };
  const eligiblePaymentMethods = activePaymentMethods.filter(isPaymentMethodEligible);
  const selectedPaymentObj =
    eligiblePaymentMethods.find((m) => m.id === form.paymentMethod) ||
    eligiblePaymentMethods[0] ||
    activePaymentMethods[0];
  const selectedPaymentMethod: PaymentMethod = selectedPaymentObj?.id || form.paymentMethod || 'online_demo';
  const snappPreview = calculateSnappPayPreview(displaySummary.totalPayable);

  useEffect(() => {
    if (matchedShippingMethod && form.shippingCarrier !== matchedShippingMethod.id) {
      setForm((prev) => ({
        ...prev,
        shippingCarrier: matchedShippingMethod.id,
        deliverySlot: matchedShippingMethod.deliverySlot,
      }));
    }
  }, [matchedShippingMethod, form.shippingCarrier]);

  useEffect(() => {
    if (selectedPaymentObj && form.paymentMethod !== selectedPaymentObj.id) {
      setForm((prev) => ({
        ...prev,
        paymentMethod: selectedPaymentObj.id,
      }));
    }
  }, [selectedPaymentObj, form.paymentMethod]);

  const guestCheckoutBlocked =
    mode === 'checkout' && !user && storeSettings.checkout?.allowGuestCheckout === false;
  const minOrderBlocked =
    displaySummary.minOrderAmount > 0 && !displaySummary.meetsMinOrder;

  const crossSellProducts = products
    .filter(
      (p) =>
        p.inStock &&
        (p.category === 'chargers' || p.category === 'cases') &&
        !cart.some((c) => c.productId === p.id)
    )
    .slice(0, 2);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponBusy(true);
    try {
      const res = await applyCoupon(couponInput);
      setCouponFeedback(res);
    } finally {
      setCouponBusy(false);
    }
  };

  const handleInlineSendOtp = async () => {
    const cleanId = inlineIdentifier.trim();
    if (!cleanId) {
      setInlineAuthError('لطفاً ایمیل یا نام کاربری خود را وارد کنید.');
      return;
    }
    setInlineAuthBusy(true);
    setInlineAuthError(null);
    try {
      const res = await authApi.sendOtp({ identifier: cleanId, purpose: 'login' });
      setInlineOtpSent({
        identifier: cleanId,
        maskedEmail: res.maskedEmail,
        previewCode: res.previewCode,
      });
      if (res.previewCode) {
        setInlineOtpCode(res.previewCode);
      }
      showToast('کد تایید به ایمیل شما ارسال شد.', 'success');
    } catch (err) {
      setInlineAuthError(err instanceof Error ? err.message : 'ارسال کد تایید ناموفق بود.');
    } finally {
      setInlineAuthBusy(false);
    }
  };

  const handleInlineVerifyOtp = async () => {
    if (!inlineOtpSent || !inlineOtpCode.trim()) {
      setInlineAuthError('لطفاً کد تایید ۶ رقمی را وارد کنید.');
      return;
    }
    setInlineAuthBusy(true);
    setInlineAuthError(null);
    try {
      const res = await authApi.verifyOtp({
        identifier: inlineOtpSent.identifier,
        purpose: 'login',
        code: inlineOtpCode.trim(),
      });
      if (res.authenticated && res.user) {
        setAuthenticatedUser(res.user);
        setInlineOtpSent(null);
        setInlineOtpCode('');
        showToast(`خوش آمدید ${res.user.fullName}، اکنون می‌توانید سفارش را ثبت کنید.`, 'success');
      } else {
        setInlineAuthError('تایید کد ناموفق بود.');
      }
    } catch (err) {
      setInlineAuthError(err instanceof Error ? err.message : 'کد تایید معتبر نیست.');
    } finally {
      setInlineAuthBusy(false);
    }
  };

  const handleInlinePasswordLogin = async () => {
    const cleanId = inlineIdentifier.trim();
    if (!cleanId || !inlinePassword) {
      setInlineAuthError('لطفاً ایمیل/نام کاربری و رمز عبور را وارد کنید.');
      return;
    }
    setInlineAuthBusy(true);
    setInlineAuthError(null);
    try {
      const res = await authApi.loginWithPassword({
        identifier: cleanId,
        password: inlinePassword,
      });
      if (res.requires2FA) {
        setInlineAuthTab('otp');
        setInlineOtpSent({
          identifier: res.email || cleanId,
          maskedEmail: res.maskedEmail,
          previewCode: res.previewCode,
        });
        if (res.previewCode) setInlineOtpCode(res.previewCode);
        showToast('کد تایید دومرحله‌ای ارسال شد.', 'info');
      } else if (res.authenticated && res.user) {
        setAuthenticatedUser(res.user);
        showToast(`خوش آمدید ${res.user.fullName}، اکنون می‌توانید سفارش را ثبت کنید.`, 'success');
      }
    } catch (err) {
      setInlineAuthError(err instanceof Error ? err.message : 'ورود با رمز عبور ناموفق بود.');
    } finally {
      setInlineAuthBusy(false);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guestCheckoutBlocked) {
      showToast('برای ثبت سفارش لازم است ابتدا از باکس ورود سریع وارد حساب کاربری شوید.', 'error');
      return;
    }
    if (minOrderBlocked) {
      showToast(
        `حداقل مبلغ مجاز سفارش ${formatStorePrice(displaySummary.minOrderAmount, storeSettings, numeralMode).formatted} است.`,
        'error'
      );
      return;
    }
    if (eligiblePaymentMethods.length === 0) {
      showToast('در حال حاضر روش پرداخت فعالی برای مبلغ سفارش شما وجود ندارد.', 'error');
      return;
    }
    const normalizedForm: CheckoutFormData = {
      ...form,
      deliverySlot: resolvedSlot,
      shippingCarrier: resolvedCarrier,
      paymentMethod: selectedPaymentMethod,
    };
    const validationErrors = validateCheckoutForm(normalizedForm);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    setSubmitting(true);
    try {
      const order = await createDemoOrder(normalizedForm);
      navigate(`/order-confirmed/${order.orderCode}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'ثبت سفارش با خطا مواجه شد. لطفاً مجدداً تلاش کنید.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12 sm:py-16">
        <div className="max-w-lg mx-auto">
          <EmptyState
            testId="empty-cart-state"
            icon={<ShoppingBag className="w-7 h-7" strokeWidth={1.5} />}
            title="سبد خرید شما در حال حاضر خالی است"
            description={
              storeSettings.messages?.emptyCartMessage ||
              'می‌توانید جدیدترین گوشی‌های پرچمدار و لوازم جانبی اورجینال را در فروشگاه مشاهده کنید و به سبد خرید خود بیفزایید.'
            }
            actionLabel="مشاهده فروشگاه و محصولات"
            actionHref="/catalog"
            secondaryLabel="صفحه اصلی"
            secondaryHref="/"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 md:py-8 space-y-6">
      {/* 3-Step Stepper */}
      <nav aria-label="مراحل خرید" className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <a
              href={buildHref('/cart')}
              onClick={(e) => handleLinkClick(e, '/cart')}
              aria-current={mode === 'cart' ? 'step' : undefined}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 tabular-nums transition-colors ${
                mode === 'cart'
                  ? 'bg-[#1453D6] text-white'
                  : 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5]'
              }`}
            >
              <span>{formatDigits(1, numeralMode)}. سبد خرید ({formatDigits(cartSummary.itemCount, numeralMode)})</span>
            </a>
            <span aria-hidden="true" className="text-[#DCE1E8] dark:text-[#334155]">—</span>
            <a
              href={buildHref('/checkout')}
              onClick={(e) => handleLinkClick(e, '/checkout')}
              aria-current={mode === 'checkout' ? 'step' : undefined}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 tabular-nums transition-colors ${
                mode === 'checkout'
                  ? 'bg-[#1453D6] text-white'
                  : 'bg-[#F1F3F6] dark:bg-[#1C2432] text-[#4A5464] dark:text-[#B4BECC]'
              }`}
            >
              <span>{formatDigits(2, numeralMode)}. مشخصات ارسال و تایید نهایی</span>
            </a>
            <span aria-hidden="true" className="text-[#DCE1E8] dark:text-[#334155] hidden sm:inline">—</span>
            <span className="hidden sm:inline-flex min-h-[40px] items-center px-3.5 py-2 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] text-[#4A5464] dark:text-[#B4BECC] text-xs font-medium tabular-nums">
              {formatDigits(3, numeralMode)}. صدور کد رهگیری
            </span>
          </div>

          <a
            href={buildHref('/catalog')}
            onClick={(e) => handleLinkClick(e, '/catalog')}
            className="min-h-[40px] text-xs font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline inline-flex items-center gap-1"
          >
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>ادامه خرید از فروشگاه</span>
          </a>
        </div>
      </nav>

      {mode === 'cart' && Boolean(storeSettings.messages?.cartNotice?.trim()) && (
        <div
          data-testid="cart-custom-notice"
          className="rounded-xl bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] px-4 py-3 text-xs font-medium text-[#1453D6] dark:text-[#93B4F5] flex items-center gap-2"
        >
          <Info className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{storeSettings.messages?.cartNotice}</span>
        </div>
      )}

      {mode === 'checkout' && Boolean(storeSettings.messages?.checkoutNotice?.trim()) && (
        <div
          data-testid="checkout-custom-notice"
          className="rounded-xl bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] px-4 py-3 text-xs font-medium text-[#1453D6] dark:text-[#93B4F5] flex items-center gap-2"
        >
          <Info className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{storeSettings.messages?.checkoutNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Main Column */}
        <div className="lg:col-span-8 min-w-0 space-y-5">
          {mode === 'cart' ? (
            <>
              <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] divide-y divide-[#E4E8EE] dark:divide-[#242E3E] overflow-hidden">
                <div className="p-5 flex items-center justify-between">
                  <h1 className="text-lg font-semibold text-[#11161E] dark:text-[#F0F4F8]">اقلام سبد خرید شما</h1>
                  <span className="text-xs font-medium text-[#4A5464] dark:text-[#B4BECC] tabular-nums">
                    {formatDigits(cartSummary.itemCount, numeralMode)} کالا
                  </span>
                </div>

                {cart.map((item) => {
                  const displayTitle = formatCartItemDisplayTitle(item.nameFa, item.storageLabel);
                  return (
                  <div
                    key={item.key}
                    data-testid={`cart-item-${item.slug}`}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <div className="w-24 h-24 rounded-xl bg-white border border-[#E4E8EE] dark:border-[#242E3E] overflow-hidden shrink-0">
                      <SmartImage
                        src={item.image}
                        fallbackSrc={resolveFallbackProductImage(item.nameFa, item.slug)}
                        alt={displayTitle}
                        optimizeWidth={240}
                        sizes="96px"
                        width={96}
                        height={96}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <a
                        href={buildHref(`/product/${item.slug}`)}
                        onClick={(e) => handleLinkClick(e, `/product/${item.slug}`)}
                        className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] hover:text-[#1453D6] dark:hover:text-[#93B4F5] text-right line-clamp-2 block"
                      >
                        {displayTitle}
                      </a>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4A5464] dark:text-[#B4BECC]">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F3F6] dark:bg-[#1C2432] font-medium">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          {item.colorName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F1F3F6] dark:bg-[#1C2432] font-medium">
                          {item.storageLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#1453D6] dark:text-[#93B4F5] font-medium">
                          <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                          {item.warranty}
                        </span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-1.5 bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] rounded-lg p-1">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.key, -1)}
                          aria-label={`کاهش تعداد ${item.nameFa}`}
                          className="btn-tap w-9 h-9 sm:w-8 sm:h-8 rounded-md bg-white dark:bg-[#141A24] text-[#11161E] dark:text-[#F0F4F8] flex items-center justify-center hover:bg-[#F1F3F6] dark:hover:bg-[#1C2432] transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                        <span
                          data-testid={`cart-qty-${item.slug}`}
                          className="w-7 text-center text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] tabular-nums overflow-hidden inline-flex items-center justify-center"
                        >
                          <span key={item.qty} className="ui-pop inline-block">
                            {formatDigits(item.qty, numeralMode)}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={item.qty >= Math.max(item.qty, item.stockCount || 0)}
                          onClick={() => updateCartQty(item.key, 1)}
                          aria-label={`افزایش تعداد ${item.nameFa}`}
                          className="btn-tap w-9 h-9 sm:w-8 sm:h-8 rounded-md bg-white dark:bg-[#141A24] text-[#11161E] dark:text-[#F0F4F8] flex items-center justify-center hover:bg-[#F1F3F6] dark:hover:bg-[#1C2432] disabled:opacity-45 disabled:pointer-events-none transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>

                      <div className="text-left">
                        <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] tabular-nums">
                          {formatStorePrice(item.unitPrice * item.qty, storeSettings, numeralMode).value}{' '}
                          <span className="text-[11px] font-normal text-[#4A5464] dark:text-[#B4BECC]">
                            {getStoreCurrencyLabel(storeSettings)}
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.key)}
                          className="btn-tap min-h-[32px] inline-flex items-center gap-1 text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B] hover:underline mt-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>

              {crossSellProducts.length > 0 && (
                <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                    تکمیل خرید با لوازم جانبی اورجینال
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {crossSellProducts.map((acc) => (
                      <CrossSellCard
                        key={acc.id}
                        product={acc}
                        onAdd={(prod) => addToCart(prod)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Checkout Form */
            <form
              id="checkout-form"
              onSubmit={handleCheckoutSubmit}
              noValidate
              className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E4E8EE] dark:border-[#242E3E] pb-4">
                <div>
                  <h1 className="text-lg sm:text-xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                    اطلاعات تحویل‌گیرنده و تکمیل سفارش
                  </h1>
                  <p className="text-xs text-[#4A5464] dark:text-[#B4BECC] mt-1">
                    مشخصات ارسال، شماره تماس هماهنگی پیک و نشانی دقیق تحویل خود را بررسی و ثبت نهایی را تایید کنید.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-md bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-[11px] font-medium shrink-0">
                  ثبت امن سفارش
                </span>
              </div>

              {guestCheckoutBlocked && (
                <div
                  data-testid="guest-checkout-blocked-notice"
                  className="p-4 sm:p-5 rounded-xl bg-[#F7F9FD] dark:bg-[#101827] border border-[#D4E2FC] dark:border-[#2A4270] space-y-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-[#11161E] dark:text-[#F0F4F8]">
                      <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.5} />
                      <div className="space-y-0.5">
                        <p className="font-semibold">ورود سریع برای نهایی‌سازی سفارش</p>
                        <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] leading-5">
                          اطلاعات فرم شما حفظ می‌شود؛ بدون خروج از این صفحه وارد حساب کاربری خود شوید.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 bg-white dark:bg-[#141A24] p-1 rounded-lg border border-[#E4E8EE] dark:border-[#242E3E]">
                      <button
                        type="button"
                        onClick={() => {
                          setInlineAuthTab('otp');
                          setInlineAuthError(null);
                        }}
                        className={`min-h-[34px] px-3 rounded-md text-[11px] font-medium transition-colors ${
                          inlineAuthTab === 'otp'
                            ? 'bg-[#1453D6] text-white'
                            : 'text-[#4A5464] dark:text-[#B4BECC]'
                        }`}
                      >
                        کد تایید ایمیل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInlineAuthTab('password');
                          setInlineAuthError(null);
                        }}
                        className={`min-h-[34px] px-3 rounded-md text-[11px] font-medium transition-colors ${
                          inlineAuthTab === 'password'
                            ? 'bg-[#1453D6] text-white'
                            : 'text-[#4A5464] dark:text-[#B4BECC]'
                        }`}
                      >
                        رمز عبور
                      </button>
                    </div>
                  </div>

                  {inlineAuthTab === 'otp' ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <input
                        type="text"
                        dir="ltr"
                        value={inlineIdentifier}
                        onChange={(e) => setInlineIdentifier(e.target.value)}
                        placeholder="ایمیل یا نام کاربری"
                        className="flex-1 min-w-0 h-11 px-3.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] text-left placeholder:text-right placeholder:text-[#576071] focus:outline-none focus:border-[#1453D6]"
                      />
                      {inlineOtpSent ? (
                        <>
                          <input
                            type="text"
                            dir="ltr"
                            value={inlineOtpCode}
                            onChange={(e) => setInlineOtpCode(e.target.value)}
                            placeholder="کد ۶ رقمی"
                            className="w-full sm:w-36 h-11 px-3 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-mono text-center text-[#11161E] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]"
                          />
                          <button
                            type="button"
                            disabled={inlineAuthBusy}
                            onClick={handleInlineVerifyOtp}
                            className="btn-tap min-h-[44px] px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-55 text-white text-xs font-semibold shrink-0 transition-colors"
                          >
                            {inlineAuthBusy ? 'بررسی...' : 'تایید و ورود'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={inlineAuthBusy}
                          onClick={handleInlineSendOtp}
                          className="btn-tap min-h-[44px] px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-55 text-white text-xs font-semibold shrink-0 transition-colors"
                        >
                          {inlineAuthBusy ? 'ارسال...' : 'ارسال کد ورود'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <input
                        type="text"
                        dir="ltr"
                        value={inlineIdentifier}
                        onChange={(e) => setInlineIdentifier(e.target.value)}
                        placeholder="ایمیل یا نام کاربری"
                        className="flex-1 min-w-0 h-11 px-3.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] text-left placeholder:text-right placeholder:text-[#576071] focus:outline-none focus:border-[#1453D6]"
                      />
                      <input
                        type="password"
                        dir="ltr"
                        value={inlinePassword}
                        onChange={(e) => setInlinePassword(e.target.value)}
                        placeholder="رمز عبور"
                        className="flex-1 min-w-0 h-11 px-3.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] text-left placeholder:text-right placeholder:text-[#576071] focus:outline-none focus:border-[#1453D6]"
                      />
                      <button
                        type="button"
                        disabled={inlineAuthBusy}
                        onClick={handleInlinePasswordLogin}
                        className="btn-tap min-h-[44px] px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-55 text-white text-xs font-semibold shrink-0 transition-colors"
                      >
                        {inlineAuthBusy ? 'در حال ورود...' : 'ورود فوری'}
                      </button>
                    </div>
                  )}

                  {inlineOtpSent?.previewCode && (
                    <p className="text-[11px] font-medium text-[#1453D6] dark:text-[#93B4F5] tabular-nums">
                      کد تایید آزمایشی: <span className="font-mono font-semibold">{inlineOtpSent.previewCode}</span>
                    </p>
                  )}

                  {inlineAuthError && (
                    <p role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {inlineAuthError}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <a
                      href={buildHref('/account')}
                      onClick={(e) => handleLinkClick(e, '/account')}
                      className="text-[11px] font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline"
                    >
                      حساب کاربری ندارید؟ ثبت‌نام یا ورود در صفحه حساب
                    </a>
                  </div>
                </div>
              )}

              {savedAddresses.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#4A5464] dark:text-[#B4BECC]" strokeWidth={1.5} />
                      <span>انتخاب از آدرس‌های ذخیره‌شده حساب شما</span>
                    </p>
                    <a
                      href={buildHref('/account')}
                      onClick={(e) => handleLinkClick(e, '/account')}
                      className="min-h-[36px] inline-flex items-center text-[11px] font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline"
                    >
                      مدیریت آدرس‌ها
                    </a>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedAddressId(addr.id);
                            setForm((prev) => {
                              const nextIsTehran = isTehranCity(addr.city);
                              const nextSlot = nextIsTehran ? prev.deliverySlot : 'standard';
                              const nextCarrier: ShippingCarrier =
                                nextSlot === 'express'
                                  ? 'tehran_courier'
                                  : prev.shippingCarrier === 'tipax'
                                  ? 'tipax'
                                  : 'pishtaz';
                              return {
                                ...prev,
                                fullName: addr.receiverName,
                                phone: addr.phone,
                                city: addr.city,
                                address: addr.address,
                                postalCode: addr.postalCode,
                                deliverySlot: nextSlot,
                                shippingCarrier: nextCarrier,
                              };
                            });
                            setErrors({});
                          }}
                          className={`min-h-[44px] p-3.5 rounded-xl border text-right transition-colors ${
                            active
                              ? 'border-[#1453D6] dark:border-[#93B4F5] bg-[#EEF3FC] dark:bg-[#1B2B4A]'
                              : 'border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] hover:border-[#C5CEDB] dark:hover:border-[#3B4A62]'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                            {addr.label} · {addr.city}
                          </p>
                          <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] line-clamp-1 mt-1">
                            {addr.address}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="chk-fullname" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                    نام و نام خانوادگی تحویل‌گیرنده
                  </label>
                  <input
                    id="chk-fullname"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                    aria-invalid={errors.fullName ? true : undefined}
                    aria-describedby={errors.fullName ? 'chk-fullname-err' : undefined}
                    placeholder="مثال: علیرضا محمدی"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#141A24] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
                  />
                  {errors.fullName && (
                    <p id="chk-fullname-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="chk-phone" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                    شماره موبایل (جهت هماهنگی پیک و کد همتا)
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    dir="ltr"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    aria-invalid={errors.phone ? true : undefined}
                    aria-describedby={errors.phone ? 'chk-phone-err' : undefined}
                    placeholder="09123456789"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] text-left placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#141A24] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
                  />
                  {errors.phone && (
                    <p id="chk-phone-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {errors.phone}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="chk-city" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                    استان / شهر
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => {
                      const nextCity = e.target.value;
                      setForm((p) => {
                        const nextIsTehran = isTehranCity(nextCity);
                        const nextSlot = nextIsTehran ? p.deliverySlot : 'standard';
                        const nextCarrier: ShippingCarrier =
                          nextSlot === 'express'
                            ? 'tehran_courier'
                            : p.shippingCarrier === 'tipax'
                            ? 'tipax'
                            : 'pishtaz';
                        return {
                          ...p,
                          city: nextCity,
                          deliverySlot: nextSlot,
                          shippingCarrier: nextCarrier,
                        };
                      });
                    }}
                    aria-invalid={errors.city ? true : undefined}
                    aria-describedby={errors.city ? 'chk-city-err' : undefined}
                    placeholder="تهران"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#141A24] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
                  />
                  {errors.city && (
                    <p id="chk-city-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {errors.city}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="chk-postal" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                    کد پستی ۱۰ رقمی
                  </label>
                  <input
                    id="chk-postal"
                    type="text"
                    dir="ltr"
                    value={form.postalCode}
                    onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                    aria-invalid={errors.postalCode ? true : undefined}
                    aria-describedby={errors.postalCode ? 'chk-postal-err' : undefined}
                    placeholder="1988233145"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] text-left placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#141A24] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
                  />
                  {errors.postalCode && (
                    <p id="chk-postal-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {errors.postalCode}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="chk-email" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                    ایمیل جهت دریافت رسید سفارش و شماره پیگیری (اختیاری)
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    dir="ltr"
                    value={form.email || ''}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby={errors.email ? 'chk-email-err' : undefined}
                    placeholder="customer@example.com"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] text-left placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#141A24] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
                  />
                  {errors.email && (
                    <p id="chk-email-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="chk-address" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  نشانی کامل پستی
                </label>
                <textarea
                  id="chk-address"
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  aria-invalid={errors.address ? true : undefined}
                  aria-describedby={errors.address ? 'chk-address-err' : undefined}
                  placeholder="خیابان، کوچه، پلاک و واحد"
                  className="w-full p-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs sm:text-sm text-[#11161E] dark:text-[#F0F4F8] placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#141A24] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5]"
                />
                {errors.address && (
                  <p id="chk-address-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {errors.address}
                  </p>
                )}
              </div>

              {/* Delivery Slot & Carrier */}
              <div className="space-y-2.5 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">انتخاب شیوه و شرکت ارسال</p>
                  {!tehranAllowed && activeShippingMethods.some((m) => m.tehranOnly) && (
                    <span className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      ارسال پیک فوری فقط برای شهر تهران فعال است
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {activeShippingMethods.map((method) => {
                    const eligible = !method.tehranOnly || tehranAllowed;
                    const selected = resolvedCarrier === method.code;
                    const testId =
                      method.code === 'tehran_courier'
                        ? 'shipping-express-option'
                        : method.code === 'tipax'
                        ? 'shipping-tipax-option'
                        : 'shipping-standard-option';
                    const methodFreeAbove =
                      method.freeAboveToman !== null && method.freeAboveToman !== undefined
                        ? method.freeAboveToman
                        : freeShippingThreshold;
                    const methodCostFormatted = formatStorePrice(
                      method.baseCostToman,
                      storeSettings,
                      numeralMode
                    ).formatted;

                    return (
                      <label
                        key={method.id}
                        data-testid={testId}
                        className={`min-h-[44px] p-4 rounded-xl border flex items-start gap-3 transition-colors ${
                          !eligible
                            ? 'border-[#E4E8EE] dark:border-[#242E3E] bg-[#F1F3F6] dark:bg-[#1C2432] opacity-60 cursor-not-allowed'
                            : selected
                            ? 'border-[#1453D6] dark:border-[#93B4F5] bg-[#EEF3FC] dark:bg-[#1B2B4A] cursor-pointer'
                            : 'border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] cursor-pointer'
                        }`}
                      >
                        <input
                          type="radio"
                          name="shippingCarrier"
                          disabled={!eligible}
                          checked={selected}
                          onChange={() => {
                            if (!eligible) return;
                            setForm((p) => ({
                              ...p,
                              deliverySlot: method.deliverySlot,
                              shippingCarrier: method.id,
                            }));
                          }}
                          className="mt-1 accent-[#1453D6]"
                        />
                        <div>
                          <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                            {method.label}
                          </p>
                          <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] mt-0.5 tabular-nums leading-5">
                            {!eligible
                              ? 'فقط ویژه آدرس‌های شهر تهران — برای سایر شهرها روش‌های سراسری فعال است'
                              : `${method.description}${method.estimatedDays ? ` · ${method.estimatedDays}` : ''} · ${
                                  method.baseCostToman === 0
                                    ? 'رایگان'
                                    : `${methodCostFormatted}${methodFreeAbove > 0 ? ' (رایگان بالای سقف)' : ''}`
                                }`}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Demo-only Payment Options */}
              <div data-testid="checkout-payment-methods" className="space-y-3 pt-2 border-t border-[#E4E8EE] dark:border-[#242E3E]">
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <p className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">انتخاب روش پرداخت</p>
                  <span className="px-2.5 py-1 rounded-md bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] text-[11px] font-medium">
                    درگاه پرداخت امن آزمایشی
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] flex items-start gap-2.5 text-xs text-[#4A5464] dark:text-[#B4BECC]">
                  <Info className="w-4 h-4 text-[#1453D6] dark:text-[#93B4F5] shrink-0 mt-0.5" strokeWidth={1.5} />
                  <p className="leading-5">
                    تمامی روش‌های پرداخت زیر در حالت شبیه‌ساز امن فروشگاه فعال هستند و پس از ثبت سفارش می‌توانید بلافاصله کد رهگیری و وضعیت پردازش را مشاهده کنید؛ هیچ وجهی از حساب بانکی شما کسر نمی‌شود.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {activePaymentMethods.map((pm) => {
                    const eligible = isPaymentMethodEligible(pm);
                    const selected = selectedPaymentMethod === pm.id && eligible;
                    const IconComp =
                      pm.id === 'snappay_demo'
                        ? Wallet
                        : pm.id === 'cod_demo'
                        ? Banknote
                        : CreditCard;

                    return (
                      <label
                        key={pm.id}
                        data-testid={`payment-method-${pm.id}`}
                        className={`min-h-[44px] p-4 rounded-xl border flex items-start gap-3 transition-colors ${
                          !eligible
                            ? 'border-[#E4E8EE] dark:border-[#242E3E] bg-[#F1F3F6] dark:bg-[#1C2432] opacity-60 cursor-not-allowed'
                            : selected
                            ? 'border-[#1453D6] dark:border-[#93B4F5] bg-[#EEF3FC] dark:bg-[#1B2B4A] cursor-pointer'
                            : 'border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] cursor-pointer'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          disabled={!eligible}
                          checked={selected}
                          onChange={() => {
                            if (!eligible) return;
                            setForm((p) => ({ ...p, paymentMethod: pm.id }));
                          }}
                          className="mt-1 accent-[#1453D6]"
                        />
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                            <IconComp className="w-4 h-4 text-[#1453D6] dark:text-[#93B4F5] shrink-0" strokeWidth={1.5} />
                            <span>{pm.label}</span>
                            {pm.badgeText && (
                              <span className="px-1.5 py-0.5 rounded bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-[10px] font-medium">
                                {pm.badgeText}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC] leading-5 tabular-nums">
                            {pm.id === 'snappay_demo' && eligible
                              ? `${formatDigits(4, numeralMode)} قسط ${formatStorePrice(snappPreview.perInstallment, storeSettings, numeralMode).formatted} بدون سود · ${pm.description}`
                              : pm.description}
                          </p>
                          {!eligible && (
                            <p className="text-[10px] font-medium text-[#B42318] dark:text-[#FDA29B] tabular-nums">
                              خارج از بازه مجاز مبلغ ({pm.minAmount ? `حداقل ${formatStorePrice(pm.minAmount, storeSettings, numeralMode).formatted}` : ''}{' '}
                              {pm.maxAmount ? `حداکثر ${formatStorePrice(pm.maxAmount, storeSettings, numeralMode).formatted}` : ''})
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Right / Sticky Order Summary Sidebar */}
        <aside className="lg:col-span-4 min-w-0 space-y-4 sticky top-28">
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              خلاصه صورت‌حساب
            </h2>

            {/* Coupon Box */}
            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label htmlFor="coupon-input" className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#4A5464] dark:text-[#B4BECC]" strokeWidth={1.5} />
                <span>کد تخفیف دارید؟</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="coupon-input"
                  type="text"
                  dir={couponInput.trim() ? 'ltr' : 'rtl'}
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="کد تخفیف خود را وارد کنید"
                  className={`flex-1 h-11 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] placeholder:font-sans placeholder:tracking-normal placeholder:text-right placeholder:text-[#576071] dark:placeholder:text-[#8E99AA] focus:bg-white dark:focus:bg-[#141A24] focus:outline-none focus:border-[#1453D6] dark:focus:border-[#93B4F5] ${
                    couponInput.trim() ? 'font-mono text-left' : 'font-sans text-right'
                  }`}
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={() => {
                      removeCoupon();
                      setCouponInput('');
                      setCouponFeedback(null);
                    }}
                    className="btn-tap h-11 px-3.5 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium shrink-0 transition-colors"
                  >
                    حذف
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={couponBusy}
                    data-testid="apply-coupon-btn"
                    className="btn-tap h-11 px-4 rounded-lg bg-[#13171F] dark:bg-[#1C2432] hover:bg-[#1453D6] dark:hover:bg-[#1453D6] disabled:opacity-60 text-white text-xs font-medium transition-colors shrink-0"
                  >
                    {couponBusy ? 'بررسی...' : 'اعمال'}
                  </button>
                )}
              </div>
              {couponFeedback && (
                <p
                  role={couponFeedback.valid ? 'status' : 'alert'}
                  className={`text-[11px] font-medium ${
                    couponFeedback.valid ? 'text-[#067647] dark:text-[#6CE9A6]' : 'text-[#B42318] dark:text-[#FDA29B]'
                  }`}
                >
                  {couponFeedback.message}
                </p>
              )}
            </form>

            {/* Numbers Breakdown */}
            <div className="space-y-3 text-xs border-t border-[#E4E8EE] dark:border-[#242E3E] pt-4">
              <div className="flex items-center justify-between text-[#4A5464] dark:text-[#B4BECC]">
                <span>قیمت کالاها ({formatDigits(displaySummary.itemCount, numeralMode)} عدد)</span>
                <span className="font-medium text-[#11161E] dark:text-[#F0F4F8] tabular-nums">
                  {formatStorePrice(displaySummary.originalSubtotal, storeSettings, numeralMode).formatted}
                </span>
              </div>

              {displaySummary.productDiscount > 0 && (
                <div className="flex items-center justify-between text-[#067647] dark:text-[#6CE9A6] font-medium">
                  <span>تخفیف شگفت‌انگیز کالاها</span>
                  <span className="tabular-nums">
                    <span dir="ltr" className="inline-block">
                      −{formatStorePrice(displaySummary.productDiscount, storeSettings, numeralMode).value}
                    </span>{' '}
                    {getStoreCurrencyLabel(storeSettings)}
                  </span>
                </div>
              )}

              {displaySummary.couponDiscount > 0 && (
                <div className="flex items-center justify-between text-[#067647] dark:text-[#6CE9A6] font-medium">
                  <span>تخفیف کد ({appliedCoupon})</span>
                  <span data-testid="coupon-discount-amount" className="tabular-nums">
                    <span dir="ltr" className="inline-block">
                      −{formatStorePrice(displaySummary.couponDiscount, storeSettings, numeralMode).value}
                    </span>{' '}
                    {getStoreCurrencyLabel(storeSettings)}
                  </span>
                </div>
              )}

              {storeSettings.currencyAndTax?.tax?.enabled && (
                <div className="flex items-center justify-between text-[#4A5464] dark:text-[#B4BECC]">
                  <span>
                    {storeSettings.currencyAndTax.tax.labelFa || 'مالیات بر ارزش افزوده'} (
                    {formatDigits(storeSettings.currencyAndTax.tax.ratePercent ?? 0, numeralMode)}٪)
                  </span>
                  <span data-testid="checkout-tax-amount" className="font-medium text-[#11161E] dark:text-[#F0F4F8] tabular-nums">
                    {displaySummary.taxIncludedInPrices
                      ? 'مشمول در قیمت'
                      : formatStorePrice(displaySummary.taxAmount, storeSettings, numeralMode).formatted}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-[#4A5464] dark:text-[#B4BECC]">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#576071] dark:text-[#8E99AA]" strokeWidth={1.5} />
                  هزینه بسته‌بندی و ارسال
                </span>
                <span
                  data-testid="checkout-shipping-cost"
                  className="font-medium text-[#1453D6] dark:text-[#93B4F5] tabular-nums"
                >
                  {displaySummary.shippingCost === 0
                    ? 'رایگان'
                    : formatStorePrice(displaySummary.shippingCost, storeSettings, numeralMode).formatted}
                </span>
              </div>
              {mode === 'checkout' && (
                <>
                  <div className="flex items-center justify-between text-[#4A5464] dark:text-[#B4BECC] gap-2">
                    <span className="shrink-0">شیوه ارسال</span>
                    <span className="font-medium text-[#11161E] dark:text-[#F0F4F8] text-left">
                      {matchedShippingMethod?.label || getShippingCarrierLabel(resolvedCarrier, resolvedSlot)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#4A5464] dark:text-[#B4BECC] gap-2">
                    <span className="shrink-0">روش پرداخت</span>
                    <span
                      data-testid="summary-payment-method-label"
                      className="font-medium text-[#11161E] dark:text-[#F0F4F8] text-left"
                    >
                      {selectedPaymentObj?.label || getPaymentMethodLabel(selectedPaymentMethod)}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Final Total */}
            <div className="border-t border-[#E4E8EE] dark:border-[#242E3E] pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">مبلغ قابل پرداخت</span>
                <span
                  data-testid="cart-total-payable"
                  className="text-xl font-semibold text-[#1453D6] dark:text-[#93B4F5] tabular-nums"
                >
                  {formatStorePrice(displaySummary.totalPayable, storeSettings, numeralMode).value}{' '}
                  <span className="text-xs font-normal text-[#4A5464] dark:text-[#B4BECC]">
                    {getStoreCurrencyLabel(storeSettings)}
                  </span>
                </span>
              </div>

              {minOrderBlocked && (
                <div
                  data-testid="min-order-warning"
                  role="alert"
                  className="p-3 rounded-xl bg-[#FDF1E8] dark:bg-[#2C1E10] border border-[#F5D6BE] dark:border-[#6B3A14] text-xs text-[#A84500] dark:text-[#FBBF24] flex items-start gap-2 tabular-nums"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <p className="leading-5">
                    حداقل مبلغ ثبت سفارش{' '}
                    <span className="font-semibold">
                      {formatStorePrice(displaySummary.minOrderAmount, storeSettings, numeralMode).formatted}
                    </span>{' '}
                    است. مبلغ فعلی کالاهای سبد:{' '}
                    {formatStorePrice(displaySummary.netSubtotal, storeSettings, numeralMode).formatted}
                  </p>
                </div>
              )}

              {mode === 'checkout' && selectedPaymentMethod === 'snappay_demo' && (
                <div
                  data-testid="snappay-installment-preview"
                  className="p-3 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-xs text-[#1453D6] dark:text-[#93B4F5] space-y-1 tabular-nums"
                >
                  <p className="font-semibold">پیش‌نمایش پرداخت اقساطی اسنپ‌پی</p>
                  <p className="text-[11px] text-[#4A5464] dark:text-[#B4BECC]">
                    {formatDigits(snappPreview.installmentCount, numeralMode)} قسط ماهانه، هر قسط{' '}
                    <span className="font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                      {formatStorePrice(snappPreview.perInstallment, storeSettings, numeralMode).formatted}
                    </span>{' '}
                    (محاسبه شبیه‌ساز بدون کارمزد)
                  </p>
                </div>
              )}

              {displaySummary.totalSavings > 0 && (
                <div className="p-2.5 rounded-lg bg-[#ECFDF3] dark:bg-[#052E1C] border border-[#ABEFC6] dark:border-[#0B5E39] text-[#067647] dark:text-[#6CE9A6] text-xs font-medium flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                    مجموع سود شما از این خرید
                  </span>
                  <span className="tabular-nums">
                    {formatStorePrice(displaySummary.totalSavings, storeSettings, numeralMode).formatted}
                  </span>
                </div>
              )}

              {mode === 'cart' ? (
                minOrderBlocked ? (
                  <button
                    type="button"
                    disabled
                    data-testid="proceed-to-checkout-btn"
                    className="w-full h-11 rounded-lg bg-[#1453D6] opacity-50 cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <span>تکمیل سبد تا حداقل مبلغ سفارش</span>
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                ) : (
                  <a
                    href={buildHref('/checkout')}
                    onClick={(e) => handleLinkClick(e, '/checkout')}
                    data-testid="proceed-to-checkout-btn"
                    className="btn-tap w-full h-11 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>ادامه و ثبت مشخصات ارسال</span>
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                  </a>
                )
              ) : (
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={
                    submitting ||
                    minOrderBlocked ||
                    guestCheckoutBlocked ||
                    eligiblePaymentMethods.length === 0
                  }
                  data-testid="submit-demo-order-btn"
                  className="btn-tap w-full h-11 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{submitting ? 'در حال ثبت سفارش...' : 'ثبت نهایی سفارش و دریافت کد رهگیری'}</span>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
