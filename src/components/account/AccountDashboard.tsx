import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  AtSign,
  Bell,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Package,
  Palette,
  Pencil,
  Plus,
  Settings2,
  Shield,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  UserCheck,
} from 'lucide-react';
import { AdminBroadcastPanel } from './AdminBroadcastPanel';
import { AdminGeneralSettingsManager } from './AdminGeneralSettingsManager';
import { AdminHomeSliderManager } from './AdminHomeSliderManager';
import { AdminSeoManager } from './AdminSeoManager';
import { NotificationCenterPanel } from './NotificationCenterPanel';
import { useStore } from '../../context/StoreContext';
import { ACCENT_OPTIONS } from '../../utils/uiPreferences';
import { authApi } from '../../lib/authApi';
import type { DemoUser, OrderRecord, SupportTicket, UserAddress } from '../../types/store';
import {
  generateUsernameSuggestions,
  getPasswordStrength,
  isValidEmail,
  isValidOtpCode,
  normalizeEmail,
  normalizeOtpCode,
  normalizeUsername,
  validateAddressForm,
  validateProfileForm,
  validateUsername,
} from '../../utils/authLogic';
import {
  formatDigits,
  formatPersianDate,
  formatToman,
  getPaymentStatusLabel,
} from '../../utils/storeLogic';
import { ProductCard } from '../ProductCard';
import { OrderRowSkeleton, SkeletonBox } from '../Skeleton';
import { EmptyState, ErrorState } from '../StateFeedback';

type DashboardTab =
  | 'overview'
  | 'profile'
  | 'addresses'
  | 'orders'
  | 'wishlist'
  | 'notifications'
  | 'tickets'
  | 'security'
  | 'general-settings'
  | 'home-slider'
  | 'broadcast'
  | 'seo';

const STATUS_LABELS: Record<OrderRecord['status'], string> = {
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت موفق',
  preparing: 'در حال آماده‌سازی',
  shipped: 'تحویل به پیک / پست',
  delivered: 'تحویل‌شده',
  cancelled: 'لغو شده',
  expired: 'منقضی‌شده',
};

const EMPTY_ADDRESS_FORM = {
  label: '',
  receiverName: '',
  phone: '',
  city: 'تهران',
  address: '',
  postalCode: '',
  isDefault: false,
};

async function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن تصویر با خطا مواجه شد.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('فایل تصویر نامعتبر است.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('فرمت تصویر قابل پردازش نیست.'));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const AccountDashboard: React.FC<{ user: DemoUser }> = ({ user }) => {
  const {
    route,
    orders,
    ordersLoading,
    wishlist,
    stockAlerts,
    toggleStockAlert,
    priceAlerts,
    togglePriceAlert,
    unreadNotificationCount,
    refreshNotifications,
    products,
    numeralMode,
    accentColor,
    setAccentColor,
    buildHref,
    handleLinkClick,
    navigate,
    logoutDemoUser,
    updateUserProfile,
    updateUserUsername,
    deleteUserAccount,
    addUserAddress,
    updateUserAddress,
    setDefaultUserAddress,
    deleteUserAddress,
    setAuthenticatedUser,
    cancelCustomerOrder,
    reorderFromOrder,
    showToast,
  } = useStore();

  const initialTabFromRoute = (
    route.page === 'account' &&
    route.tab &&
    [
      'overview',
      'profile',
      'addresses',
      'orders',
      'wishlist',
      'notifications',
      'tickets',
      'security',
      'general-settings',
      'home-slider',
      'broadcast',
      'seo',
    ].includes(route.tab)
      ? route.tab
      : 'overview'
  ) as DashboardTab;

  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTabFromRoute);
  const workspaceRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (route.page !== 'account' || !route.tab) return;
    const allowed: DashboardTab[] = [
      'overview',
      'profile',
      'addresses',
      'orders',
      'wishlist',
      'notifications',
      'tickets',
      'security',
      ...(user.role === 'admin'
        ? (['general-settings', 'home-slider', 'broadcast', 'seo'] as DashboardTab[])
        : []),
    ];
    if (allowed.includes(route.tab as DashboardTab)) {
      setActiveTab(route.tab as DashboardTab);
    }
  }, [route, user.role]);

  const handleTabChange = (tab: DashboardTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && workspaceRef.current) {
      workspaceRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Profile form state
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone || '');
  const [nationalId, setNationalId] = useState(user.nationalId || '');
  const [birthDate, setBirthDate] = useState(user.birthDate || '');
  const [newsletterOptIn, setNewsletterOptIn] = useState(user.newsletterOptIn ?? true);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  // Username management state
  const [usernameInput, setUsernameInput] = useState(user.username || '');
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameCheck, setUsernameCheck] = useState<{
    checking: boolean;
    checkedNormalized: string;
    valid?: boolean;
    available?: boolean;
    isCurrent?: boolean;
    error?: string;
    suggestions?: string[];
  }>({ checking: false, checkedNormalized: '' });

  // Email change flow
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailChangePending, setEmailChangePending] = useState<{
    email: string;
    provider: 'resend' | 'sandbox-preview';
    previewCode?: string;
  } | null>(null);
  const [emailChangeOtp, setEmailChangeOtp] = useState('');
  const [emailChangeBusy, setEmailChangeBusy] = useState(false);
  const [emailChangeErr, setEmailChangeErr] = useState<string | null>(null);

  // Address Book state
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS_FORM);
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});
  const [savingAddress, setSavingAddress] = useState(false);

  // Orders filter & actions
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderRecord['status']>('all');
  const [confirmCancelCode, setConfirmCancelCode] = useState<string | null>(null);
  const [cancellingOrderCode, setCancellingOrderCode] = useState<string | null>(null);
  const [reorderingCode, setReorderingCode] = useState<string | null>(null);

  // Security / Password change & 2FA & Account Deletion
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [twoFactorPw, setTwoFactorPw] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [twoFactorErr, setTwoFactorErr] = useState<string | null>(null);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Support ticket history state
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [ticketsReloadNonce, setTicketsReloadNonce] = useState(0);

  useEffect(() => {
    if (activeTab === 'notifications') {
      void refreshNotifications();
    }
  }, [activeTab, refreshNotifications]);

  useEffect(() => {
    if (activeTab !== 'tickets') return;
    let active = true;
    setTicketsLoading(true);
    setTicketsError(null);
    authApi
      .getMySupportTickets()
      .then((res) => {
        if (!active) return;
        setMyTickets(Array.isArray(res.tickets) ? res.tickets : []);
        setTicketsLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setTicketsError(err instanceof Error ? err.message : 'خطا در دریافت تیکت‌های پشتیبانی.');
        setTicketsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, ticketsReloadNonce, user.id]);

  useEffect(() => {
    setFullName(user.fullName);
    setPhone(user.phone || '');
    setNationalId(user.nationalId || '');
    setBirthDate(user.birthDate || '');
    setNewsletterOptIn(user.newsletterOptIn ?? true);
    setAvatarUrl(user.avatarUrl || '');
    setUsernameInput(user.username || '');
  }, [
    user.id,
    user.username,
    user.fullName,
    user.phone,
    user.nationalId,
    user.birthDate,
    user.newsletterOptIn,
    user.avatarUrl,
  ]);

  useEffect(() => {
    if (activeTab !== 'profile') return;
    const normalized = normalizeUsername(usernameInput);
    if (!normalized) {
      setUsernameCheck({ checking: false, checkedNormalized: '' });
      return;
    }
    if (user.username && normalized === user.username) {
      setUsernameCheck({
        checking: false,
        checkedNormalized: normalized,
        valid: true,
        available: true,
        isCurrent: true,
      });
      return;
    }
    const clientCheck = validateUsername(normalized);
    if (!clientCheck.valid) {
      setUsernameCheck({
        checking: false,
        checkedNormalized: normalized,
        valid: false,
        available: false,
        error: clientCheck.error,
        suggestions: generateUsernameSuggestions(user.email || user.fullName),
      });
      return;
    }

    let active = true;
    setUsernameCheck((prev) => ({ ...prev, checking: true, checkedNormalized: normalized }));
    const timer = window.setTimeout(() => {
      authApi
        .checkUsernameAvailability(normalized, user.email || user.fullName)
        .then((res) => {
          if (!active) return;
          setUsernameCheck({
            checking: false,
            checkedNormalized: res.normalized,
            valid: res.valid,
            available: res.available,
            isCurrent: res.isCurrent,
            error: res.error,
            suggestions: res.suggestions,
          });
        })
        .catch(() => {
          if (!active) return;
          setUsernameCheck({ checking: false, checkedNormalized: normalized });
        });
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeTab, user.email, user.fullName, user.username, usernameInput]);

  const defaultUsernameSuggestions = useMemo(
    () =>
      usernameCheck.suggestions && usernameCheck.suggestions.length > 0
        ? usernameCheck.suggestions
        : generateUsernameSuggestions(user.email || user.fullName),
    [user.email, user.fullName, usernameCheck.suggestions]
  );

  const addresses = user.addresses ?? [];
  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist]
  );
  const alertProducts = useMemo(
    () => products.filter((p) => stockAlerts.includes(p.id)),
    [products, stockAlerts]
  );
  const priceAlertProducts = useMemo(
    () => products.filter((p) => priceAlerts.includes(p.id)),
    [products, priceAlerts]
  );
  const filteredOrders = useMemo(
    () =>
      orderStatusFilter === 'all'
        ? orders
        : orders.filter((o) => o.status === orderStatusFilter),
    [orderStatusFilter, orders]
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedMimeTypes.has(file.type.toLowerCase())) {
      showToast('تنها فرمت‌های تصویر JPEG، PNG و WebP مجاز هستند.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('حجم فایل انتخابی نباید بیشتر از ۵ مگابایت باشد.', 'error');
      return;
    }
    setAvatarBusy(true);
    try {
      const compressed = await resizeAvatarToDataUrl(file);
      const validDataPrefix =
        compressed.startsWith('data:image/jpeg;base64,') ||
        compressed.startsWith('data:image/png;base64,') ||
        compressed.startsWith('data:image/webp;base64,');
      if (!validDataPrefix) {
        showToast('فرمت خروجی تصویر معتبر نیست.', 'error');
        return;
      }
      if (compressed.length > 450_000) {
        showToast('حجم تصویر پس از فشرده‌سازی همچنان بالاست؛ لطفاً تصویر کوچک‌تری انتخاب کنید.', 'error');
        return;
      }
      setAvatarUrl(compressed);
      const updated = await updateUserProfile({
        fullName: fullName.trim() || user.fullName,
        phone: phone.trim() || user.phone || '',
        nationalId: nationalId.trim(),
        birthDate: birthDate.trim(),
        newsletterOptIn,
        avatarUrl: compressed,
      });
      setAvatarUrl(updated.avatarUrl || compressed);
    } catch (err) {
      setAvatarUrl(user.avatarUrl || '');
      showToast(err instanceof Error ? err.message : 'خطا در بارگذاری تصویر پروفایل.', 'error');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    try {
      setAvatarUrl('');
      await updateUserProfile({
        fullName: fullName.trim() || user.fullName,
        phone: phone.trim() || user.phone || '',
        nationalId: nationalId.trim(),
        birthDate: birthDate.trim(),
        newsletterOptIn,
        avatarUrl: '',
      });
    } catch (err) {
      setAvatarUrl(user.avatarUrl || '');
      showToast(err instanceof Error ? err.message : 'خطا در حذف تصویر پروفایل.', 'error');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateProfileForm({ fullName, phone, nationalId });
    setProfileErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingProfile(true);
    try {
      await updateUserProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        nationalId: nationalId.trim(),
        birthDate: birthDate.trim(),
        newsletterOptIn,
        avatarUrl,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره پروفایل.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setUsernameError(null);
    const check = validateUsername(usernameInput);
    if (!check.valid) {
      setUsernameError(check.error || 'نام کاربری معتبر نیست.');
      return;
    }
    if (check.normalized === user.username) {
      showToast('این نام کاربری هم‌اکنون روی حساب شما ثبت شده است.', 'info');
      return;
    }
    setSavingUsername(true);
    try {
      const updated = await updateUserUsername(check.normalized);
      setUsernameInput(updated.username || check.normalized);
    } catch (err) {
      setUsernameError(err instanceof Error ? err.message : 'خطا در ذخیره نام کاربری.');
    } finally {
      setSavingUsername(false);
    }
  };

  const handleCopyText = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(message, 'success');
    } catch {
      showToast(text, 'info');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (user.hasPassword && !deletePassword) {
      setDeleteError('برای تایید حذف حساب کاربری، رمز عبور فعلی را وارد کنید.');
      return;
    }
    setDeleteBusy(true);
    try {
      await deleteUserAccount(user.hasPassword ? deletePassword : undefined);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'خطا در حذف حساب کاربری.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSendEmailChangeOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailChangeErr(null);
    const email = normalizeEmail(newEmailInput);
    if (!isValidEmail(email)) {
      setEmailChangeErr('آدرس ایمیل جدید معتبر نیست.');
      return;
    }
    setEmailChangeBusy(true);
    try {
      const res = await authApi.sendOtp({ email, purpose: 'change-email' });
      setEmailChangePending({
        email,
        provider: res.provider,
        previewCode: res.previewCode,
      });
      setEmailChangeOtp('');
      showToast('کد تایید به ایمیل جدید ارسال شد.', 'success');
    } catch (err) {
      setEmailChangeErr(err instanceof Error ? err.message : 'خطا در ارسال کد تغییر ایمیل.');
    } finally {
      setEmailChangeBusy(false);
    }
  };

  const handleVerifyEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailChangePending) return;
    setEmailChangeErr(null);
    const code = normalizeOtpCode(emailChangeOtp);
    if (!isValidOtpCode(code)) {
      setEmailChangeErr('کد تایید باید ۶ رقم باشد.');
      return;
    }
    setEmailChangeBusy(true);
    try {
      const res = await authApi.verifyOtp({
        email: emailChangePending.email,
        purpose: 'change-email',
        code,
      });
      if (res.user) {
        setAuthenticatedUser(res.user);
        setEmailChangePending(null);
        setNewEmailInput('');
        showToast('ایمیل حساب کاربری با موفقیت تغییر یافت.', 'success');
      }
    } catch (err) {
      setEmailChangeErr(err instanceof Error ? err.message : 'کد تایید نامعتبر است.');
    } finally {
      setEmailChangeBusy(false);
    }
  };

  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setAddressForm({
      ...EMPTY_ADDRESS_FORM,
      receiverName: user.fullName,
      phone: user.phone || '',
      isDefault: addresses.length === 0,
    });
    setAddressErrors({});
    setAddressFormOpen(true);
  };

  const openEditAddressForm = (addr: UserAddress) => {
    setEditingAddressId(addr.id);
    setAddressForm({
      label: addr.label,
      receiverName: addr.receiverName,
      phone: addr.phone,
      city: addr.city,
      address: addr.address,
      postalCode: addr.postalCode,
      isDefault: addr.isDefault,
    });
    setAddressErrors({});
    setAddressFormOpen(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateAddressForm(addressForm);
    setAddressErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingAddress(true);
    try {
      if (editingAddressId) {
        await updateUserAddress(editingAddressId, addressForm);
      } else {
        await addUserAddress(addressForm);
      }
      setAddressFormOpen(false);
      setEditingAddressId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره آدرس.', 'error');
    } finally {
      setSavingAddress(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    const strength = getPasswordStrength(newPassword);
    if (!strength.valid) {
      setPasswordError('رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('تکرار رمز عبور جدید با رمز عبور یکسان نیست.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await authApi.changePassword({
        currentPassword: user.hasPassword ? currentPassword : undefined,
        newPassword,
      });
      setAuthenticatedUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('رمز عبور حساب کاربری با موفقیت به‌روزرسانی شد.', 'success');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'خطا در تغییر رمز عبور.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleToggleTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFactorErr(null);
    const nextEnabled = !user.twoFactorEnabled;

    if (nextEnabled && !user.hasPassword) {
      setTwoFactorErr('ابتدا از بخش تغییر رمز عبور، یک رمز عبور برای حساب خود تنظیم کنید.');
      return;
    }
    if (user.hasPassword && !twoFactorPw) {
      setTwoFactorErr('برای تایید تغییر وضعیت تایید دومرحله‌ای، رمز عبور فعلی خود را وارد کنید.');
      return;
    }

    setTwoFactorBusy(true);
    try {
      const res = await authApi.toggleTwoFactor({
        enabled: nextEnabled,
        currentPassword: twoFactorPw,
      });
      setAuthenticatedUser(res.user);
      setTwoFactorPw('');
      showToast(
        nextEnabled
          ? 'تایید دومرحله‌ای (2FA) با موفقیت فعال شد.'
          : 'تایید دومرحله‌ای (2FA) غیرفعال شد.',
        'success'
      );
    } catch (err) {
      setTwoFactorErr(err instanceof Error ? err.message : 'خطا در تغییر تنظیمات تایید دومرحله‌ای.');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const navItems: Array<{ id: DashboardTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'نمای کلی حساب', icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} /> },
    { id: 'profile', label: 'اطلاعات فردی و ایمیل', icon: <UserCheck className="w-4 h-4" strokeWidth={1.5} /> },
    { id: 'addresses', label: 'دفترچه آدرس‌ها', icon: <MapPin className="w-4 h-4" strokeWidth={1.5} /> },
    { id: 'orders', label: 'سفارش‌های من', icon: <Package className="w-4 h-4" strokeWidth={1.5} /> },
    { id: 'wishlist', label: 'علاقه‌مندی‌ها و اعلان موجودی', icon: <Heart className="w-4 h-4" strokeWidth={1.5} /> },
    {
      id: 'notifications',
      label:
        unreadNotificationCount > 0
          ? `اعلان‌ها و پیام‌ها (${formatDigits(unreadNotificationCount, numeralMode)})`
          : 'اعلان‌ها و پیام‌ها',
      icon: <Bell className="w-4 h-4" strokeWidth={1.5} />,
    },
    { id: 'tickets', label: 'تیکت‌های پشتیبانی', icon: <MessageSquare className="w-4 h-4" strokeWidth={1.5} /> },
    { id: 'security', label: 'امنیت و رمز عبور', icon: <Shield className="w-4 h-4" strokeWidth={1.5} /> },
    ...(user.role === 'admin'
      ? [
          {
            id: 'general-settings' as DashboardTab,
            label: 'تنظیمات عمومی فروشگاه',
            icon: <Settings2 className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            id: 'broadcast' as DashboardTab,
            label: 'ارسال پیام و تخفیف گروهی',
            icon: <Megaphone className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            id: 'home-slider' as DashboardTab,
            label: 'مدیریت اسلایدر اصلی',
            icon: <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />,
          },
          {
            id: 'seo' as DashboardTab,
            label: 'سئو و بهینه‌سازی گوگل',
            icon: <Globe className="w-4 h-4" strokeWidth={1.5} />,
          },
        ]
      : []),
  ];

  const pwStrength = getPasswordStrength(newPassword);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Sidebar Navigation */}
      <aside className="lg:col-span-3 bento-card p-5 space-y-5 lg:sticky lg:top-28">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E4E6EB] dark:border-[#27272A]">
          <div className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center shrink-0 overflow-hidden">
            {avatarUrl || user.avatarUrl ? (
              <img
                src={avatarUrl || user.avatarUrl}
                alt={user.fullName}
                data-testid="sidebar-user-avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <UserCheck className="w-5 h-5" strokeWidth={1.5} />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] truncate">{user.fullName}</p>
            {user.username ? (
              <a
                href={buildHref(`/u/${user.username}`)}
                onClick={(e) => handleLinkClick(e, `/u/${user.username}`)}
                dir="ltr"
                data-testid="sidebar-username-link"
                className="text-xs font-mono font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline truncate block text-right"
              >
                @{user.username}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => handleTabChange('profile')}
                className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline block"
              >
                + تنظیم نام کاربری
              </button>
            )}
            <p dir="ltr" className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] truncate text-right">
              {user.email}
            </p>
            <p className="text-[11px] font-medium text-[#067647] dark:text-[#6CE9A6] mt-0.5">
              {user.role === 'admin' ? 'مدیر فروشگاه · تاییدشده' : 'ایمیل تاییدشده'}
            </p>
          </div>
        </div>

        <nav aria-label="بخش‌های حساب کاربری" className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleTabChange(item.id)}
                data-testid={`dashboard-tab-${item.id}`}
                className={`min-h-[40px] flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-right ${
                  active
                    ? 'bg-[#111114] text-white font-semibold'
                    : 'bg-[#F6F7F9] dark:bg-[#0E0E11] lg:bg-transparent lg:dark:bg-transparent text-[#3F3F46] dark:text-[#B4B8C2] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 border-t border-[#E4E6EB] dark:border-[#27272A] space-y-2">
          {user.role === 'admin' && (
            <a
              href="https://admin-panel-ams.codenameamir.ir/#/"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="sidebar-admin-panel-link"
              className="w-full h-10 px-3.5 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Settings2 className="w-4 h-4" strokeWidth={1.5} />
              <span>ورود به پنل مدیریت</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => logoutDemoUser(false)}
            data-testid="account-logout-btn"
            className="w-full h-10 px-3.5 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] hover:bg-[#FEE4E2] dark:hover:bg-[#3B1B1D] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
            <span>خروج از حساب کاربری</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div ref={workspaceRef} className="lg:col-span-9 space-y-6 scroll-mt-24">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <section className="bento-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
                      سلام {user.fullName}
                    </h1>
                    {user.username && (
                      <a
                        href={buildHref(`/u/${user.username}`)}
                        onClick={(e) => handleLinkClick(e, `/u/${user.username}`)}
                        dir="ltr"
                        data-testid="overview-username-badge"
                        className="px-2.5 py-0.5 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#243963] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] font-mono text-xs font-medium transition-colors"
                      >
                        @{user.username}
                      </a>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-[#3F3F46] dark:text-[#B4B8C2] mt-1 tabular-nums">
                    نشانی ایمیل <span dir="ltr" className="font-medium text-[#111114] dark:text-[#F8F9FA]">{user.email}</span>
                    {user.phone ? ` · موبایل ${formatDigits(user.phone, numeralMode)}` : ' · شماره موبایل ثبت نشده'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {user.username && (
                    <a
                      href={buildHref(`/u/${user.username}`)}
                      onClick={(e) => handleLinkClick(e, `/u/${user.username}`)}
                      className="h-10 px-4 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                      <span>پروفایل عمومی</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleTabChange('profile')}
                    className="h-10 px-4 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    ویرایش اطلاعات
                  </button>
                  <a
                    href={buildHref('/catalog')}
                    onClick={(e) => handleLinkClick(e, '/catalog')}
                    className="h-10 px-4 rounded-full btn-primary text-white text-xs font-semibold whitespace-nowrap inline-flex items-center transition-colors"
                  >
                    مشاهده فروشگاه
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E4E6EB] dark:border-[#27272A]">
                <button
                  type="button"
                  onClick={() => handleTabChange('orders')}
                  className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[#D8DBE2] dark:hover:border-[#3A475E] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] text-right transition-colors"
                >
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">سفارش‌های ثبت‌شده</p>
                  {ordersLoading ? (
                    <SkeletonBox className="h-8 w-12 mt-1.5 rounded-lg" />
                  ) : (
                    <p className="text-2xl font-semibold text-[#111114] dark:text-[#F8F9FA] mt-1 tabular-nums">
                      {formatDigits(orders.length, numeralMode)}
                    </p>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('addresses')}
                  className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[#D8DBE2] dark:hover:border-[#3A475E] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] text-right transition-colors"
                >
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">آدرس‌های ذخیره‌شده</p>
                  <p className="text-2xl font-semibold text-[#111114] dark:text-[#F8F9FA] mt-1 tabular-nums">
                    {formatDigits(addresses.length, numeralMode)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('wishlist')}
                  className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[#D8DBE2] dark:hover:border-[#3A475E] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] text-right transition-colors"
                >
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">علاقه‌مندی‌ها</p>
                  <p className="text-2xl font-semibold text-[#111114] dark:text-[#F8F9FA] mt-1 tabular-nums">
                    {formatDigits(wishlistProducts.length, numeralMode)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('wishlist')}
                  className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] hover:border-[#D8DBE2] dark:hover:border-[#3A475E] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] text-right transition-colors"
                >
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">اعلان موجودی</p>
                  <p className="text-2xl font-semibold text-[#111114] dark:text-[#F8F9FA] mt-1 tabular-nums">
                    {formatDigits(alertProducts.length, numeralMode)}
                  </p>
                </button>
              </div>
            </section>

            {/* Recent Order Snapshot */}
            <section className="bento-card p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">آخرین سفارش‌ها</h2>
                {!ordersLoading && orders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleTabChange('orders')}
                    className="min-h-[36px] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                  >
                    مشاهده همه
                  </button>
                )}
              </div>
              {ordersLoading ? (
                <div
                  role="status"
                  aria-busy="true"
                  aria-label="در حال دریافت سفارش‌های شما"
                  data-testid="overview-orders-skeleton"
                  className="space-y-3"
                >
                  <OrderRowSkeleton />
                  <OrderRowSkeleton />
                </div>
              ) : orders.length === 0 ? (
                <EmptyState
                  icon={<Package className="w-6 h-6" strokeWidth={1.5} />}
                  title="هنوز سفارشی ثبت نشده است"
                  description="هنوز سفارشی در حساب کاربری شما ثبت نشده است."
                  actionLabel="مشاهده فروشگاه و خرید"
                  actionHref="/catalog"
                />
              ) : (
                orders.slice(0, 2).map((ord) => (
                  <div
                    key={ord.orderCode}
                    className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">
                        <strong dir="ltr" className="text-sm text-[var(--accent)] dark:text-[var(--accent)] font-mono font-semibold">
                          {ord.orderCode}
                        </strong>{' '}
                        · {STATUS_LABELS[ord.status]} · {getPaymentStatusLabel(ord.paymentStatus)} ·{' '}
                        {formatPersianDate(ord.createdAt, numeralMode)}
                      </p>
                      <p className="text-xs text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                        {ord.customerName} · {formatDigits(ord.items.length, numeralMode)} کالا ·{' '}
                        <strong className="font-semibold">{formatToman(ord.totalAmount, numeralMode)} تومان</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={buildHref(`/tracking/${ord.orderCode}`)}
                        onClick={(e) => handleLinkClick(e, `/tracking/${ord.orderCode}`)}
                        className="min-h-[40px] px-3.5 py-2 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center transition-colors"
                      >
                        رهگیری مرسوله
                      </a>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveProfile}
              noValidate
              className="bento-card p-6 sm:p-8 space-y-5"
            >
              <div>
                <h1 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA]">اطلاعات فردی و تماس</h1>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1">
                  این مشخصات برای صدور فاکتور رسمی و رجیستری قانونی همتا استفاده می‌شوند.
                </p>
              </div>

              {/* Profile Photo Upload */}
              <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] overflow-hidden flex items-center justify-center shrink-0">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={user.fullName}
                        data-testid="profile-avatar-preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserCheck className="w-6 h-6 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">تصویر پروفایل کاربری</p>
                    <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">
                      فرمت‌های JPG، PNG و WebP (حداکثر ۵ مگابایت) پشتیبانی می‌شوند و تصویر به‌صورت خودکار بهینه می‌گردد.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="h-10 px-4 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                    <Camera className="w-4 h-4" strokeWidth={1.5} />
                    <span>{avatarBusy ? 'در حال بارگذاری...' : 'انتخاب / تغییر تصویر'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={avatarBusy}
                      onChange={handleAvatarUpload}
                      data-testid="avatar-upload-input"
                      className="hidden"
                    />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      disabled={avatarBusy}
                      onClick={handleRemoveAvatar}
                      data-testid="remove-avatar-btn"
                      className="h-10 px-3.5 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] hover:bg-[#FEE4E2] dark:hover:bg-[#3B1B1D] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium transition-colors"
                    >
                      حذف تصویر
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="prof-fullname" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    نام و نام خانوادگی
                  </label>
                  <input
                    id="prof-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    aria-invalid={Boolean(profileErrors.fullName)}
                    aria-describedby={profileErrors.fullName ? 'prof-fullname-err' : undefined}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {profileErrors.fullName && (
                    <p id="prof-fullname-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {profileErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-phone" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    شماره موبایل
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09123456789"
                    aria-invalid={Boolean(profileErrors.phone)}
                    aria-describedby={profileErrors.phone ? 'prof-phone-err' : undefined}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {profileErrors.phone && (
                    <p id="prof-phone-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {profileErrors.phone}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-national-id" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    کد ملی (اختیاری - جهت صدور فاکتور رسمی)
                  </label>
                  <input
                    id="prof-national-id"
                    type="text"
                    dir="ltr"
                    maxLength={10}
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="0499370899"
                    aria-invalid={Boolean(profileErrors.nationalId)}
                    aria-describedby={profileErrors.nationalId ? 'prof-national-err' : undefined}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {profileErrors.nationalId && (
                    <p id="prof-national-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {profileErrors.nationalId}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-birthdate" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    تاریخ تولد (اختیاری)
                  </label>
                  <input
                    id="prof-birthdate"
                    type="text"
                    dir="ltr"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    placeholder="1376/04/18"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#111114] dark:text-[#F8F9FA] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newsletterOptIn}
                  onChange={(e) => setNewsletterOptIn(e.target.checked)}
                  className="w-4 h-4 accent-[#111114]"
                />
                <span>اطلاع‌رسانی جشنواره‌ها و پیشنهادات ویژه از طریق ایمیل</span>
              </label>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  data-testid="save-profile-btn"
                  className="h-11 px-6 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  {savingProfile ? 'در حال ذخیره...' : 'ذخیره تغییرات پروفایل'}
                </button>
              </div>
            </form>

            {/* Username & Public Profile Card */}
            <section className="bento-card p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                    <AtSign className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                    <span>نام کاربری و پروفایل عمومی</span>
                  </h2>
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1 leading-6">
                    با ثبت نام کاربری اختصاصی، می‌توانید با{' '}
                    <span dir="ltr" className="font-mono font-medium text-[#111114] dark:text-[#F8F9FA]">
                      @username
                    </span>{' '}
                    وارد حساب شوید و لینک پروفایل عمومی خود را به اشتراک بگذارید.
                  </p>
                </div>

                {user.username && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          `@${user.username}`,
                          'نام کاربری در حافظه کپی شد.'
                        )
                      }
                      className="min-h-[38px] px-3 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#243963] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span dir="ltr" className="font-mono">
                        @{user.username}
                      </span>
                    </button>
                    <a
                      href={buildHref(`/u/${user.username}`)}
                      onClick={(e) => handleLinkClick(e, `/u/${user.username}`)}
                      data-testid="view-public-profile-link"
                      className="min-h-[38px] px-3 rounded-lg bg-[#13171F] dark:bg-[#F4F6FB] hover:bg-[#27272A] dark:hover:bg-white text-white dark:text-[#111114] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>مشاهده صفحه عمومی</span>
                    </a>
                  </div>
                )}
              </div>

              {usernameError && (
                <p
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium"
                >
                  {usernameError}
                </p>
              )}

              <form onSubmit={handleSaveUsername} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="prof-username" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA]">
                    نام کاربری (۳ تا ۲۴ کاراکتر انگلیسی، عدد، نقطه و خط زیر)
                  </label>
                  {normalizeUsername(usernameInput) && (
                    <span
                      data-testid="profile-username-availability"
                      className={`text-[11px] font-medium ${
                        usernameCheck.checking
                          ? 'text-[#3F3F46] dark:text-[#B4B8C2]'
                          : usernameCheck.isCurrent
                          ? 'text-[var(--accent)] dark:text-[var(--accent)]'
                          : usernameCheck.available
                          ? 'text-[#067647] dark:text-[#6CE9A6]'
                          : 'text-[#B42318] dark:text-[#FDA29B]'
                      }`}
                    >
                      {usernameCheck.checking
                        ? 'در حال بررسی...'
                        : usernameCheck.isCurrent
                        ? 'نام کاربری فعلی شما'
                        : usernameCheck.available
                        ? 'قابل انتخاب است ✓'
                        : usernameCheck.error || 'قبلاً انتخاب شده'}
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <input
                      id="prof-username"
                      type="text"
                      dir="ltr"
                      value={usernameInput}
                      onChange={(e) => {
                        setUsernameInput(e.target.value);
                        setUsernameError(null);
                      }}
                      placeholder="amir_mobile"
                      data-testid="profile-username-input"
                      aria-invalid={Boolean(usernameError)}
                      className="w-full h-11 pr-3.5 pl-9 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] font-mono text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <AtSign className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
                  </div>
                  <button
                    type="submit"
                    disabled={savingUsername}
                    data-testid="save-username-btn"
                    className="h-11 px-5 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                  >
                    <span>
                      {savingUsername
                        ? 'در حال ثبت...'
                        : user.username
                        ? 'تغییر نام کاربری'
                        : 'ثبت نام کاربری'}
                    </span>
                  </button>
                </div>

                {defaultUsernameSuggestions.length > 0 && !usernameCheck.available && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">پیشنهادها:</span>
                    {defaultUsernameSuggestions.slice(0, 4).map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        dir="ltr"
                        onClick={() => {
                          setUsernameInput(sug);
                          setUsernameError(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#243963] text-[var(--accent)] dark:text-[var(--accent)] font-mono text-[11px] font-medium transition-colors"
                      >
                        @{sug}
                      </button>
                    ))}
                  </div>
                )}

                {user.username && (
                  <div className="p-3 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#3F3F46] dark:text-[#B4B8C2]">
                      نشانی صفحه عمومی شما:{' '}
                      <span dir="ltr" className="font-mono font-medium text-[var(--accent)] dark:text-[var(--accent)]">
                        /u/{user.username}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          `${window.location.origin}/u/${user.username}`,
                          'لینک صفحه عمومی کپی شد.'
                        )
                      }
                      className="min-h-[32px] text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" strokeWidth={1.5} />
                      <span>کپی لینک عمومی</span>
                    </button>
                  </div>
                )}
              </form>
            </section>

            {/* Change Email with Resend Verification */}
            <section className="bento-card p-6 sm:p-8 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA]">تغییر آدرس ایمیل حساب</h2>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1">
                  ایمیل فعلی: <span dir="ltr" className="font-medium text-[#111114] dark:text-[#F8F9FA]">{user.email}</span> · برای تغییر ایمیل، کد تایید ۶ رقمی از طریق Resend به نشانی جدید ارسال می‌شود.
                </p>
              </div>

              {emailChangeErr && (
                <p
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium"
                >
                  {emailChangeErr}
                </p>
              )}

              {!emailChangePending ? (
                <form onSubmit={handleSendEmailChangeOtp} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="email"
                    dir="ltr"
                    aria-label="آدرس ایمیل جدید"
                    value={newEmailInput}
                    onChange={(e) => setNewEmailInput(e.target.value)}
                    placeholder="new-email@example.com"
                    className="flex-1 h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    disabled={emailChangeBusy}
                    className="h-11 px-5 rounded-lg bg-[#13171F] dark:bg-[#F4F6FB] hover:bg-[#27272A] dark:hover:bg-white text-white dark:text-[#111114] text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                  >
                    <Mail className="w-4 h-4" strokeWidth={1.5} />
                    <span>{emailChangeBusy ? 'در حال ارسال...' : 'ارسال کد تایید به ایمیل جدید'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyEmailChange} className="space-y-3">
                  {emailChangePending.provider === 'sandbox-preview' && emailChangePending.previewCode && (
                    <p className="text-xs text-[var(--accent)] dark:text-[var(--accent)] font-medium">
                      کد پیش‌نمایش تغییر ایمیل:{' '}
                      <span dir="ltr" className="font-mono font-semibold">
                        {emailChangePending.previewCode}
                      </span>
                    </p>
                  )}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={6}
                      aria-label="کد تایید تغییر ایمیل"
                      value={emailChangeOtp}
                      onChange={(e) => setEmailChangeOtp(e.target.value)}
                      placeholder="کد ۶ رقمی"
                      className="flex-1 h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-center font-mono text-sm text-[#111114] dark:text-[#F8F9FA]"
                    />
                    <button
                      type="submit"
                      disabled={emailChangeBusy}
                      className="h-11 px-5 rounded-full btn-primary text-white text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      تایید و ثبت ایمیل جدید
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailChangePending(null)}
                      className="h-11 px-4 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] text-[#3F3F46] dark:text-[#B4B8C2] text-xs font-medium whitespace-nowrap transition-colors"
                    >
                      انصراف
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Appearance & Accent Color Settings */}
            <section
              data-testid="account-accent-settings"
              className="bento-card p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-semibold text-[#111114] dark:text-[#F8F9FA] inline-flex items-center gap-2">
                    <Palette className="w-5 h-5 text-[var(--accent)]" strokeWidth={1.75} />
                    <span>رنگ تاکید و ظاهر فروشگاه</span>
                  </h2>
                  <p className="text-xs text-[#63666E] dark:text-[#8C919C] leading-6">
                    رنگ دلخواه خود را انتخاب کنید تا بلافاصله روی تمام لینک‌ها، آیکون‌ها و المان‌های فروشگاه اعمال شود.
                  </p>
                </div>
              </div>

              <div
                role="group"
                aria-label="انتخاب رنگ تاکید سایت"
                className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
              >
                {ACCENT_OPTIONS.map((opt) => {
                  const isActive = accentColor === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`accent-swatch-${opt.id}`}
                      aria-pressed={isActive}
                      onClick={() => {
                        setAccentColor(opt.id);
                        showToast(`رنگ تاکید به «${opt.labelFa}» تغییر کرد.`);
                      }}
                      className={`group flex flex-col items-center gap-2.5 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] shadow-sm'
                          : 'bg-[#F6F7F9] dark:bg-[#18181B] border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)]/60'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: opt.swatchHex }}
                        className={`w-9 h-9 rounded-full flex items-center justify-center shadow-xs transition-transform ${
                          isActive ? 'scale-105 ring-2 ring-offset-2 ring-offset-[var(--accent-soft)] ring-[var(--accent)]' : 'group-hover:scale-105'
                        }`}
                      >
                        {isActive && <Check className="w-4 h-4 text-white" strokeWidth={2.5} />}
                      </span>
                      <span className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
                        {opt.labelFa}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'addresses' && (
          <section className="bento-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA]">دفترچه آدرس‌های ارسال</h1>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1">
                  آدرس پیش‌فرض شما به‌صورت خودکار در فرم تسویه حساب انتخاب می‌شود.
                </p>
              </div>
              {!addressFormOpen && (
                <button
                  type="button"
                  onClick={openNewAddressForm}
                  data-testid="open-new-address-btn"
                  className="h-10 px-4 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-4 h-4" strokeWidth={1.5} />
                  <span>افزودن آدرس جدید</span>
                </button>
              )}
            </div>

            {addressFormOpen && (
              <form
                onSubmit={handleSaveAddress}
                noValidate
                className="p-5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                    {editingAddressId ? 'ویرایش آدرس' : 'ثبت آدرس جدید'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAddressFormOpen(false)}
                    className="min-h-[36px] px-2 text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]"
                  >
                    بستن
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label htmlFor="addr-label" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                      عنوان آدرس (مثال: منزل، محل کار)
                    </label>
                    <input
                      id="addr-label"
                      type="text"
                      value={addressForm.label}
                      onChange={(e) => setAddressForm((p) => ({ ...p, label: e.target.value }))}
                      placeholder="منزل"
                      aria-invalid={Boolean(addressErrors.label)}
                      aria-describedby={addressErrors.label ? 'addr-label-err' : undefined}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                    />
                    {addressErrors.label && (
                      <p id="addr-label-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                        {addressErrors.label}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="addr-receiver" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                      نام و نام خانوادگی تحویل‌گیرنده
                    </label>
                    <input
                      id="addr-receiver"
                      type="text"
                      value={addressForm.receiverName}
                      onChange={(e) => setAddressForm((p) => ({ ...p, receiverName: e.target.value }))}
                      aria-invalid={Boolean(addressErrors.receiverName)}
                      aria-describedby={addressErrors.receiverName ? 'addr-receiver-err' : undefined}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                    />
                    {addressErrors.receiverName && (
                      <p id="addr-receiver-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                        {addressErrors.receiverName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="addr-phone" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                      شماره موبایل تحویل‌گیرنده
                    </label>
                    <input
                      id="addr-phone"
                      type="tel"
                      dir="ltr"
                      value={addressForm.phone}
                      onChange={(e) => setAddressForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="09123456789"
                      aria-invalid={Boolean(addressErrors.phone)}
                      aria-describedby={addressErrors.phone ? 'addr-phone-err' : undefined}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                    />
                    {addressErrors.phone && (
                      <p id="addr-phone-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                        {addressErrors.phone}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="addr-city" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                      استان / شهر
                    </label>
                    <input
                      id="addr-city"
                      type="text"
                      value={addressForm.city}
                      onChange={(e) => setAddressForm((p) => ({ ...p, city: e.target.value }))}
                      aria-invalid={Boolean(addressErrors.city)}
                      aria-describedby={addressErrors.city ? 'addr-city-err' : undefined}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                    />
                    {addressErrors.city && (
                      <p id="addr-city-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                        {addressErrors.city}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="addr-postal" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                      کد پستی ۱۰ رقمی
                    </label>
                    <input
                      id="addr-postal"
                      type="text"
                      dir="ltr"
                      maxLength={10}
                      value={addressForm.postalCode}
                      onChange={(e) => setAddressForm((p) => ({ ...p, postalCode: e.target.value }))}
                      placeholder="1988233145"
                      aria-invalid={Boolean(addressErrors.postalCode)}
                      aria-describedby={addressErrors.postalCode ? 'addr-postal-err' : undefined}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                    />
                    {addressErrors.postalCode && (
                      <p id="addr-postal-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                        {addressErrors.postalCode}
                      </p>
                    )}
                  </div>

                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-[#111114] dark:text-[#F8F9FA] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addressForm.isDefault}
                        onChange={(e) => setAddressForm((p) => ({ ...p, isDefault: e.target.checked }))}
                        className="w-4 h-4 accent-[#111114]"
                      />
                      <span>تنظیم به عنوان آدرس پیش‌فرض</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="addr-full" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    نشانی کامل پستی
                  </label>
                  <textarea
                    id="addr-full"
                    rows={2}
                    value={addressForm.address}
                    onChange={(e) => setAddressForm((p) => ({ ...p, address: e.target.value }))}
                    placeholder="خیابان، کوچه، پلاک، طبقه و واحد"
                    aria-invalid={Boolean(addressErrors.address)}
                    aria-describedby={addressErrors.address ? 'addr-full-err' : undefined}
                    className="w-full p-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#737E8F] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {addressErrors.address && (
                    <p id="addr-full-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {addressErrors.address}
                    </p>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddressFormOpen(false)}
                    className="h-10 px-4 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2]"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={savingAddress}
                    data-testid="save-address-btn"
                    className="h-10 px-5 rounded-full btn-primary text-white text-xs font-semibold transition-colors"
                  >
                    {savingAddress ? 'در حال ذخیره...' : 'ذخیره آدرس'}
                  </button>
                </div>
              </form>
            )}

            {addresses.length === 0 ? (
              <EmptyState
                icon={<MapPin className="w-6 h-6" strokeWidth={1.5} />}
                title="هنوز آدرسی ثبت نشده است"
                description="هنوز آدرسی در دفترچه حساب خود ثبت نکرده‌اید."
                actionLabel={!addressFormOpen ? 'ثبت اولین آدرس' : undefined}
                onAction={!addressFormOpen ? openNewAddressForm : undefined}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`p-5 rounded-xl border space-y-3 ${
                      addr.isDefault
                        ? 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border-[var(--accent)] dark:border-[#5C93FF]'
                        : 'bg-[#F6F7F9] dark:bg-[#0E0E11] border-[#E4E6EB] dark:border-[#27272A]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">
                        {addr.label}
                        {addr.isDefault && (
                          <span className="mr-2 text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)]">
                            · پیش‌فرض
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditAddressForm(addr)}
                          aria-label={`ویرایش آدرس ${addr.label}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteUserAddress(addr.id)}
                          aria-label={`حذف آدرس ${addr.label}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#B42318] dark:text-[#FDA29B] hover:bg-[#FEF3F2] dark:hover:bg-[#2F1517] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[#111114] dark:text-[#F8F9FA] leading-6">
                      {addr.city}، {addr.address}
                    </p>
                    <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">
                      تحویل‌گیرنده: {addr.receiverName} · {formatDigits(addr.phone, numeralMode)} · کد پستی:{' '}
                      {formatDigits(addr.postalCode, numeralMode)}
                    </p>

                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefaultUserAddress(addr.id)}
                        className="min-h-[32px] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                      >
                        تنظیم به عنوان پیش‌فرض
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'orders' && (
          <section className="bento-card p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                {ordersLoading
                  ? 'سفارش‌های ثبت‌شده'
                  : `سفارش‌های ثبت‌شده (${formatDigits(filteredOrders.length, numeralMode)})`}
              </h1>
              <div className="flex items-center gap-1 p-1 bg-[#EBEDF1] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] rounded-lg overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'همه' },
                    { id: 'pending_payment', label: 'در انتظار پرداخت' },
                    { id: 'paid', label: 'پرداخت موفق' },
                    { id: 'preparing', label: 'در حال آماده‌سازی' },
                    { id: 'shipped', label: 'ارسال‌شده' },
                    { id: 'delivered', label: 'تحویل‌شده' },
                    { id: 'cancelled', label: 'لغو شده' },
                    { id: 'expired', label: 'منقضی‌شده' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={orderStatusFilter === f.id}
                    onClick={() => setOrderStatusFilter(f.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      orderStatusFilter === f.id
                        ? 'bg-white dark:bg-[#111114] text-[var(--accent)] dark:text-[var(--accent)] font-semibold border border-[#E4E6EB] dark:border-[#27272A]'
                        : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {ordersLoading ? (
              <div
                role="status"
                aria-busy="true"
                aria-label="در حال دریافت سفارش‌های شما"
                data-testid="orders-skeleton"
                className="space-y-3"
              >
                <OrderRowSkeleton />
                <OrderRowSkeleton />
                <OrderRowSkeleton />
              </div>
            ) : orders.length === 0 ? (
              <EmptyState
                icon={<Package className="w-6 h-6" strokeWidth={1.5} />}
                title="سفارشی ثبت نشده است"
                description="هنوز سفارشی در حساب کاربری شما ثبت نشده است."
                actionLabel="شروع خرید از فروشگاه"
                actionHref="/catalog"
              />
            ) : filteredOrders.length === 0 ? (
              <EmptyState
                icon={<Package className="w-6 h-6" strokeWidth={1.5} />}
                title="سفارشی با این وضعیت یافت نشد"
                description="برای مشاهده تمام سفارش‌های خود، فیلتر وضعیت را روی همه قرار دهید."
                actionLabel="نمایش همه سفارش‌ها"
                onAction={() => setOrderStatusFilter('all')}
              />
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((ord) => (
                  <div
                    key={ord.orderCode}
                    className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">
                        <span dir="ltr" className="text-sm font-mono font-semibold text-[var(--accent)] dark:text-[var(--accent)]">
                          {ord.orderCode}
                        </span>{' '}
                        · {STATUS_LABELS[ord.status]} · {getPaymentStatusLabel(ord.paymentStatus)} ·{' '}
                        {formatPersianDate(ord.createdAt, numeralMode)}
                      </p>
                      <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] tabular-nums">
                        تحویل‌گیرنده: {ord.customerName} · {formatDigits(ord.items.length, numeralMode)} کالا ·{' '}
                        <strong className="text-[#111114] dark:text-[#F8F9FA] font-semibold">
                          {formatToman(ord.totalAmount, numeralMode)} تومان
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={reorderingCode === ord.orderCode}
                        onClick={async () => {
                          setReorderingCode(ord.orderCode);
                          try {
                            await reorderFromOrder(ord);
                          } finally {
                            setReorderingCode(null);
                          }
                        }}
                        data-testid={`reorder-btn-${ord.orderCode}`}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:bg-[#27272A] hover:text-white disabled:opacity-60 inline-flex items-center transition-colors"
                      >
                        {reorderingCode === ord.orderCode ? 'در حال بررسی...' : 'تکرار خرید'}
                      </button>

                      {(ord.status === 'pending_payment' ||
                        ord.status === 'paid' ||
                        ord.status === 'preparing') &&
                        (confirmCancelCode === ord.orderCode ? (
                          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A]">
                            <button
                              type="button"
                              disabled={cancellingOrderCode === ord.orderCode}
                              data-testid={`confirm-cancel-${ord.orderCode}`}
                              onClick={async () => {
                                setCancellingOrderCode(ord.orderCode);
                                try {
                                  await cancelCustomerOrder(ord.orderCode);
                                  setConfirmCancelCode(null);
                                } catch (err) {
                                  showToast(
                                    err instanceof Error
                                      ? err.message
                                      : 'لغو سفارش امکان‌پذیر نیست.',
                                    'error'
                                  );
                                } finally {
                                  setCancellingOrderCode(null);
                                }
                              }}
                              className="min-h-[34px] px-2.5 py-1 rounded bg-[#B42318] text-white text-[11px] font-semibold disabled:opacity-60"
                            >
                              {cancellingOrderCode === ord.orderCode ? '...' : 'تایید لغو'}
                            </button>
                            <button
                              type="button"
                              disabled={cancellingOrderCode === ord.orderCode}
                              onClick={() => setConfirmCancelCode(null)}
                              className="min-h-[34px] px-2 py-1 rounded bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#3F3F46] dark:text-[#B4B8C2] text-[11px]"
                            >
                              انصراف
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelCode(ord.orderCode)}
                            data-testid={`cancel-order-${ord.orderCode}`}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-xs font-medium text-[#B42318] dark:text-[#FDA29B] hover:bg-[#FEE4E2] dark:hover:bg-[#3B1B1D] inline-flex items-center transition-colors"
                          >
                            لغو سفارش
                          </button>
                        ))}

                      <a
                        href={buildHref(`/order-confirmed/${ord.orderCode}`)}
                        onClick={(e) => handleLinkClick(e, `/order-confirmed/${ord.orderCode}`)}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#111114] dark:text-[#F8F9FA] hover:border-[var(--accent)] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] inline-flex items-center transition-colors"
                      >
                        مشاهده فاکتور
                      </a>
                      <a
                        href={buildHref(`/tracking/${ord.orderCode}`)}
                        onClick={(e) => handleLinkClick(e, `/tracking/${ord.orderCode}`)}
                        className="min-h-[40px] px-3.5 py-2 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center transition-colors"
                      >
                        رهگیری مرسوله
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'wishlist' && (
          <div className="space-y-6">
            <section className="bento-card p-6 sm:p-8 space-y-4">
              <div>
                <h1 className="text-lg font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                  لیست علاقه‌مندی‌ها ({formatDigits(wishlistProducts.length, numeralMode)})
                </h1>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1">
                  محصولات منتخب شما در حساب کاربری و پایگاه داده ذخیره می‌شوند و در همه دستگاه‌ها در دسترس هستند.
                </p>
              </div>
              {wishlistProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {wishlistProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<Heart className="w-6 h-6" strokeWidth={1.5} />}
                  title="لیست علاقه‌مندی‌ها خالی است"
                  description="هنوز محصولی به لیست علاقه‌مندی‌های خود اضافه نکرده‌اید."
                  actionLabel="گشت‌وگذار در فروشگاه"
                  actionHref="/catalog"
                />
              )}
            </section>

            <section className="bento-card p-6 sm:p-8 space-y-4">
              <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2 tabular-nums">
                <Bell className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                <span>اعلان‌های موجودی کالا ({formatDigits(alertProducts.length, numeralMode)})</span>
              </h2>
              {alertProducts.length === 0 ? (
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
                  برای هیچ کالای ناموجودی درخواست اطلاع‌رسانی ثبت نکرده‌اید.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {alertProducts.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-3"
                    >
                      <a
                        href={buildHref(`/product/${p.slug}`)}
                        onClick={(e) => handleLinkClick(e, `/product/${p.slug}`)}
                        className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] text-right transition-colors"
                      >
                        {p.nameFa}
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleStockAlert(p.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#B42318] dark:text-[#FDA29B] hover:bg-[#FEF3F2] dark:hover:bg-[#2F1517] shrink-0 transition-colors"
                      >
                        لغو اعلان
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="bento-card p-6 sm:p-8 space-y-4">
              <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2 tabular-nums">
                <TrendingDown className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                <span>اعلان‌های کاهش قیمت کالا ({formatDigits(priceAlertProducts.length, numeralMode)})</span>
              </h2>
              {priceAlertProducts.length === 0 ? (
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
                  برای هیچ کالایی هشدار کاهش قیمت فعال نکرده‌اید.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {priceAlertProducts.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between gap-3"
                    >
                      <a
                        href={buildHref(`/product/${p.slug}`)}
                        onClick={(e) => handleLinkClick(e, `/product/${p.slug}`)}
                        className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] text-right tabular-nums transition-colors"
                      >
                        {p.nameFa} — {formatToman(p.price, numeralMode)} تومان
                      </a>
                      <button
                        type="button"
                        onClick={() => togglePriceAlert(p.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#B42318] dark:text-[#FDA29B] hover:bg-[#FEF3F2] dark:hover:bg-[#2F1517] shrink-0 transition-colors"
                      >
                        لغو هشدار قیمت
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'notifications' && (
          <NotificationCenterPanel
            initialSubTab={
              route.page === 'account' && route.sub === 'preferences' ? 'preferences' : 'inbox'
            }
          />
        )}

        {activeTab === 'tickets' && (
          <section
            data-testid="account-tickets-panel"
            className="bento-card p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                  <span>تاریخچه تیکت‌های پشتیبانی</span>
                </h1>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1">
                  تمام درخواست‌های ثبت‌شده با حساب کاربری یا شماره موبایل شما همراه با پاسخ کارشناسان نمایش داده می‌شوند.
                </p>
              </div>
              <a
                href={buildHref('/contact')}
                onClick={(e) => handleLinkClick(e, '/contact')}
                className="h-10 px-4 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} />
                <span>ثبت تیکت جدید</span>
              </a>
            </div>

            {ticketsError ? (
              <ErrorState
                message={ticketsError}
                onRetry={() => setTicketsReloadNonce((n) => n + 1)}
              />
            ) : ticketsLoading ? (
              <div role="status" className="space-y-3" aria-busy="true" aria-label="در حال دریافت تیکت‌ها">
                <OrderRowSkeleton />
                <OrderRowSkeleton />
              </div>
            ) : myTickets.length === 0 ? (
              <EmptyState
                icon={<MessageSquare className="w-6 h-6" strokeWidth={1.5} />}
                title="تیکتی ثبت نشده است"
                description="هنوز تیکت پشتیبانی برای حساب شما ثبت نشده است."
                actionLabel="ارسال اولین پیام پشتیبانی"
                actionHref="/contact"
              />
            ) : (
              <div className="space-y-4">
                {myTickets.map((ticket) => {
                  const statusInfo =
                    ticket.status === 'resolved'
                      ? {
                          label: 'پاسخ‌داده‌شده / بسته',
                          cls: 'bg-[#ECFDF3] dark:bg-[#052E1C] text-[#067647] dark:text-[#6CE9A6] border-[#ABEFC6] dark:border-[#0B5E39]',
                        }
                      : ticket.status === 'in_progress'
                      ? {
                          label: 'در حال بررسی کارشناس',
                          cls: 'bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)]',
                        }
                      : {
                          label: 'باز · در صف پاسخ‌گویی',
                          cls: 'bg-[#FFF7ED] dark:bg-[#2C1810] text-[#EA580C] dark:text-[#FBBF24] border-[#F5D6BE] dark:border-[#6B3A14]',
                        };

                  return (
                    <div
                      key={ticket.ticketCode}
                      data-testid={`ticket-card-${ticket.ticketCode}`}
                      className="p-5 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span dir="ltr" className="font-mono font-semibold text-[var(--accent)] dark:text-[var(--accent)]">
                            {ticket.ticketCode}
                          </span>
                          <span className="text-[#3F3F46] dark:text-[#B4B8C2]">· {ticket.department}</span>
                          {ticket.orderCode && (
                            <span dir="ltr" className="font-mono text-[11px] px-2 py-0.5 rounded bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA]">
                              سفارش {ticket.orderCode}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-md border text-[11px] font-medium ${statusInfo.cls}`}
                          >
                            {statusInfo.label}
                          </span>
                          <span className="text-[11px] text-[#63666E] dark:text-[#8C919C] tabular-nums">
                            {formatPersianDate(ticket.createdAt, numeralMode)}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-[#111114] dark:text-[#F8F9FA] leading-6 whitespace-pre-line">
                        {ticket.message}
                      </p>

                      {ticket.adminReply && (
                        <div className="p-3.5 rounded-lg bg-[#ECFDF3]/70 dark:bg-[#052E1C]/60 border border-[#ABEFC6] dark:border-[#0B5E39] space-y-1">
                          <p className="text-[11px] font-semibold text-[#067647] dark:text-[#6CE9A6]">
                            پاسخ پشتیبانی فروشگاه امیر:
                          </p>
                          <p className="text-xs text-[#111114] dark:text-[#F8F9FA] leading-6 whitespace-pre-line">
                            {ticket.adminReply}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'security' && (
          <div className="space-y-6">
            <form
              onSubmit={handlePasswordChange}
              noValidate
              className="bento-card p-6 sm:p-8 space-y-4"
            >
              <div>
                <h1 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                  <span>{user.hasPassword ? 'تغییر رمز عبور' : 'تنظیم رمز عبور برای حساب'}</span>
                </h1>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1">
                  {user.hasPassword
                    ? 'پس از تغییر رمز عبور، ایمیل اطلاع‌رسانی امنیتی از طریق Resend برایتان ارسال می‌شود.'
                    : 'شما با کد تایید ایمیل وارد شده‌اید؛ در صورت تمایل می‌توانید یک رمز عبور نیز برای ورود سریع‌تر تنظیم کنید.'}
                </p>
              </div>

              {passwordError && (
                <p
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium"
                >
                  {passwordError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {user.hasPassword && (
                  <div className="space-y-1.5">
                    <label htmlFor="sec-cur-pw" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                      رمز عبور فعلی
                    </label>
                    <input
                      id="sec-cur-pw"
                      type="password"
                      dir="ltr"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-left text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="sec-new-pw" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    رمز عبور جدید
                  </label>
                  <input
                    id="sec-new-pw"
                    type="password"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-left text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {newPassword && (
                    <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">
                      قدرت: <strong className="font-semibold text-[#111114] dark:text-[#F8F9FA]">{pwStrength.labelFa}</strong>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sec-confirm-pw" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    تکرار رمز عبور جدید
                  </label>
                  <input
                    id="sec-confirm-pw"
                    type="password"
                    dir="ltr"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-left text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="h-11 px-6 rounded-full btn-primary text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  {savingPassword ? 'در حال ثبت...' : 'ذخیره رمز عبور'}
                </button>
              </div>
            </form>

            {/* Two-Factor Authentication (2FA) */}
            <form
              onSubmit={handleToggleTwoFactor}
              noValidate
              className="bento-card p-6 sm:p-8 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                    <Shield className="w-5 h-5 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                    <span>تایید دومرحله‌ای (2FA) با ایمیل</span>
                  </h2>
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1 leading-6">
                    با فعال‌سازی این گزینه، هنگام ورود به حساب ابتدا رمز عبور شما بررسی می‌شود و سپس کد تایید ۶ رقمی به ایمیلتان ارسال خواهد شد.
                  </p>
                </div>
                <span
                  data-testid="two-factor-status-badge"
                  className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    user.twoFactorEnabled
                      ? 'bg-[#ECFDF3] dark:bg-[#052E1C] text-[#067647] dark:text-[#6CE9A6] border border-[#ABEFC6] dark:border-[#0B5E39]'
                      : 'bg-[#F6F7F9] dark:bg-[#0E0E11] text-[#3F3F46] dark:text-[#B4B8C2] border border-[#E4E6EB] dark:border-[#27272A]'
                  }`}
                >
                  {user.twoFactorEnabled ? 'فعال' : 'غیرفعال'}
                </span>
              </div>

              {twoFactorErr && (
                <p
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] text-xs font-medium"
                >
                  {twoFactorErr}
                </p>
              )}

              {!user.hasPassword ? (
                <p className="p-3.5 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-xs text-[#111114] dark:text-[#F8F9FA] leading-6">
                  برای فعال‌سازی تایید دومرحله‌ای، ابتدا باید از فرم «تنظیم رمز عبور برای حساب» در بالا یک رمز عبور ثبت کنید.
                </p>
              ) : (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                  <div className="flex-1 space-y-1.5">
                    <label htmlFor="two-factor-pw" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                      رمز عبور فعلی برای تایید
                    </label>
                    <input
                      id="two-factor-pw"
                      type="password"
                      dir="ltr"
                      value={twoFactorPw}
                      onChange={(e) => setTwoFactorPw(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs text-left text-[#111114] dark:text-[#F8F9FA] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={twoFactorBusy}
                    data-testid="toggle-two-factor-btn"
                    className={`h-11 px-5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                      user.twoFactorEnabled
                        ? 'bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] hover:bg-[#FEE4E2] dark:hover:bg-[#3B1B1D] text-[#B42318] dark:text-[#FDA29B]'
                        : 'bg-[#111114] hover:bg-[#27272A] text-white'
                    }`}
                  >
                    {twoFactorBusy
                      ? 'در حال اعمال...'
                      : user.twoFactorEnabled
                      ? 'غیرفعال‌سازی تایید دومرحله‌ای'
                      : 'فعال‌سازی تایید دومرحله‌ای'}
                  </button>
                </div>
              )}
            </form>

            <section className="bento-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#067647] dark:text-[#6CE9A6]" strokeWidth={1.5} />
                  <span>مدیریت نشست‌های فعال</span>
                </h2>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
                  اگر در دستگاه دیگری وارد حساب خود شده‌اید، می‌توانید همه نشست‌های فعال را یکجا ببندید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => logoutDemoUser(true)}
                data-testid="logout-all-devices-btn"
                className="h-11 px-5 rounded-lg bg-[#FFF7ED] dark:bg-[#2C1810] hover:bg-[#FCE6D6] dark:hover:bg-[#3B2815] text-[#EA580C] dark:text-[#FBBF24] border border-[#F5D6BE] dark:border-[#6B3A14] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                خروج از همه دستگاه‌ها
              </button>
            </section>

            {/* Delete Account Section */}
            <section className="bg-white dark:bg-[#111114] rounded-2xl border border-[#FECDCA] dark:border-[#7A271A] p-6 sm:p-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#B42318] dark:text-[#FDA29B] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B42318] dark:text-[#FDA29B]" strokeWidth={1.5} />
                    <span>حذف دائمی حساب کاربری</span>
                  </h2>
                  <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
                    با حذف حساب کاربری، اطلاعات پروفایل، آدرس‌ها، لیست علاقه‌مندی و همه نشست‌های فعال شما به‌طور دائمی پاک می‌شوند.
                  </p>
                </div>
                {!deleteConfirmOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmOpen(true);
                      setDeleteError(null);
                    }}
                    data-testid="open-delete-account-btn"
                    className="h-11 px-5 rounded-lg bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] hover:bg-[#FEE4E2] dark:hover:bg-[#3B1B1D] text-[#B42318] dark:text-[#FDA29B] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    حذف حساب کاربری
                  </button>
                )}
              </div>

              {deleteConfirmOpen && (
                <form
                  onSubmit={handleDeleteAccount}
                  data-testid="delete-account-confirm-box"
                  className="p-4 rounded-xl bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] space-y-3"
                >
                  <p className="text-xs font-medium text-[#B42318] dark:text-[#FDA29B]">
                    آیا از حذف دائمی حساب خود مطمئن هستید؟ این عملیات قابل بازگشت نیست.
                  </p>
                  {deleteError && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-[#B42318] dark:text-[#FDA29B] bg-white dark:bg-[#111114] p-2.5 rounded-lg border border-[#FECDCA] dark:border-[#7A271A]"
                    >
                      {deleteError}
                    </p>
                  )}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    {user.hasPassword && (
                      <div className="flex-1 space-y-1">
                        <label htmlFor="delete-account-pw" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                          رمز عبور فعلی برای تایید حذف
                        </label>
                        <input
                          id="delete-account-pw"
                          type="password"
                          dir="ltr"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="••••••••"
                          data-testid="delete-account-password"
                          className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#111114] border border-[#FECDCA] dark:border-[#7A271A] text-xs text-left text-[#111114] dark:text-[#F8F9FA]"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={deleteBusy}
                      data-testid="confirm-delete-account-btn"
                      className="h-10 px-5 rounded-lg bg-[#B42318] hover:bg-[#912018] text-white text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      {deleteBusy ? 'در حال حذف...' : 'تایید و حذف دائمی حساب'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmOpen(false);
                        setDeletePassword('');
                        setDeleteError(null);
                      }}
                      className="h-10 px-4 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] text-xs font-medium text-[#3F3F46] dark:text-[#B4B8C2] whitespace-nowrap"
                    >
                      انصراف
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}

        {activeTab === 'general-settings' && user.role === 'admin' && (
          <AdminGeneralSettingsManager onOpenTab={(tab) => handleTabChange(tab)} />
        )}
        {activeTab === 'broadcast' && user.role === 'admin' && <AdminBroadcastPanel />}
        {activeTab === 'home-slider' && user.role === 'admin' && <AdminHomeSliderManager />}
        {activeTab === 'seo' && user.role === 'admin' && <AdminSeoManager />}
      </div>
    </div>
  );
};
