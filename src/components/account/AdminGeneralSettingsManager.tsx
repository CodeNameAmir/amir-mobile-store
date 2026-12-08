import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BellRing,
  Building2,
  CalendarOff,
  CheckCircle2,
  Coins,
  CreditCard,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  ShieldAlert,
  Trash2,
  Truck,
  Upload,
  Wrench,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../lib/authApi';
import type {
  CurrencyAndTaxSettings,
  FooterLinkItem,
  HomePageSettings,
  MaintenanceSettings,
  MenuLinkItem,
  PaymentMethodConfig,
  PriceDisplayUnit,
  ResendServiceStatus,
  ShippingMethodConfig,
  StoreBannerItem,
  StoreBannerPlacement,
  StoreContactSettings,
  StoreFooterSettings,
  StoreHolidayItem,
  StoreIdentitySettings,
  StoreMenusSettings,
  StoreMessagesSettings,
  StoreNotificationSettings,
  StoreScheduleSettings,
  StoreSettings,
} from '../../types/store';
import {
  DEFAULT_STORE_SETTINGS_FALLBACK,
  formatDigits,
  formatStorePrice,
  sanitizeAssetUrl,
} from '../../utils/storeLogic';

type SettingsSectionId =
  | 'identity'
  | 'contact'
  | 'currency'
  | 'checkout'
  | 'notifications'
  | 'storefront'
  | 'system';

interface NormalizedGeneralDraft {
  announcementText: string;
  freeShippingThreshold: number;
  supportPhone: string;
  identity: StoreIdentitySettings;
  contact: StoreContactSettings;
  currencyAndTax: CurrencyAndTaxSettings;
  schedule: StoreScheduleSettings;
  checkout: {
    minOrderAmount: number;
    freeShippingThreshold: number;
    allowGuestCheckout: boolean;
    paymentMethods: PaymentMethodConfig[];
    shippingMethods: ShippingMethodConfig[];
  };
  notifications: StoreNotificationSettings;
  homepage: HomePageSettings;
  menus: StoreMenusSettings;
  footer: StoreFooterSettings;
  maintenance: MaintenanceSettings;
  messages: StoreMessagesSettings;
  seoSettings?: StoreSettings['seoSettings'];
  updatedAt?: string;
}

const DEFAULT_NOTIFICATIONS: StoreNotificationSettings = {
  sms: {
    enabled: false,
    provider: 'kavenegar',
    senderNumber: '',
    sendOnOrderPlaced: true,
    sendOnPaymentResult: true,
    sendOnStatusChanged: true,
    sendOnBackInStock: true,
    orderPlacedTemplate: 'سفارش شما با کد {orderCode} در {storeName} ثبت شد.',
    statusChangedTemplate: 'وضعیت سفارش {orderCode} به «{status}» تغییر کرد.',
  },
  email: {
    enabled: true,
    senderName: 'فروشگاه موبایل امیر',
    fromEmail: 'no-reply@codenameamir.ir',
    replyToEmail: 'support@codenameamir.ir',
    sendOnOrderPlaced: true,
    sendOnPaymentResult: true,
    sendOnStatusChanged: true,
    sendOnWelcome: true,
    sendOnTicketCreated: true,
    sendOnTicketStatusChanged: true,
    sendOnTicketReply: true,
    footerSignature: 'با احترام، تیم پشتیبانی فروشگاه موبایل امیر',
  },
};

const SECTION_TABS: Array<{ id: SettingsSectionId; label: string; icon: React.ReactNode }> = [
  { id: 'identity', label: 'هویت و برندینگ', icon: <Building2 className="w-4 h-4" strokeWidth={1.5} /> },
  { id: 'contact', label: 'تماس و ساعات کاری', icon: <Phone className="w-4 h-4" strokeWidth={1.5} /> },
  { id: 'currency', label: 'واحد پول و مالیات', icon: <Coins className="w-4 h-4" strokeWidth={1.5} /> },
  { id: 'checkout', label: 'پرداخت و ارسال', icon: <CreditCard className="w-4 h-4" strokeWidth={1.5} /> },
  { id: 'notifications', label: 'پیامک و ایمیل', icon: <BellRing className="w-4 h-4" strokeWidth={1.5} /> },
  { id: 'storefront', label: 'صفحه اصلی، بنر و فوتر', icon: <LayoutGrid className="w-4 h-4" strokeWidth={1.5} /> },
  { id: 'system', label: 'سئو، تعمیرات و پیام‌ها', icon: <Wrench className="w-4 h-4" strokeWidth={1.5} /> },
];

const BANNER_PLACEMENT_LABELS: Record<StoreBannerPlacement, string> = {
  top_bar: 'نوار بالای صفحه اصلی',
  home_middle: 'بنر میانی صفحه اصلی',
  home_bottom: 'بنر پایینی صفحه اصلی',
  catalog_top: 'بالای صفحه فروشگاه و دسته‌بندی',
};

const EMPTY_BANNER_FORM: {
  id?: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  ctaLabel: string;
  placement: StoreBannerPlacement;
  sortOrder: number;
  isActive: boolean;
  badgeText: string;
} = {
  title: '',
  subtitle: '',
  imageUrl: '',
  linkUrl: '/catalog',
  ctaLabel: 'مشاهده محصولات',
  placement: 'home_middle',
  sortOrder: 1,
  isActive: true,
  badgeText: '',
};

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]';

const TEXTAREA_CLASS =
  'w-full p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8] focus:outline-none focus:border-[#1453D6]';

function mergeSettingsDraft(raw?: StoreSettings | null): NormalizedGeneralDraft {
  const fb = DEFAULT_STORE_SETTINGS_FALLBACK;
  const s = raw || fb;
  const fallbackContact = fb.contact!;
  const incomingContact = s.contact;
  const fallbackTax = fb.currencyAndTax!;
  const incomingTax = s.currencyAndTax;
  const fallbackSchedule = fb.schedule!;
  const incomingSchedule = s.schedule;
  const fallbackCheckout = fb.checkout!;
  const incomingCheckout = s.checkout;
  const fallbackHomepage = fb.homepage!;
  const incomingHomepage = s.homepage;
  const fallbackMenus = fb.menus!;
  const incomingMenus = s.menus;
  const fallbackFooter = fb.footer!;
  const incomingFooter = s.footer;
  const fallbackMaintenance = fb.maintenance!;
  const incomingMaintenance = s.maintenance;
  const fallbackMessages = fb.messages!;
  const incomingMessages = s.messages;

  return {
    announcementText: s.messages?.announcementText ?? s.announcementText ?? fb.announcementText,
    freeShippingThreshold:
      s.checkout?.freeShippingThreshold ?? s.freeShippingThreshold ?? fb.freeShippingThreshold,
    supportPhone: s.contact?.phone ?? s.supportPhone ?? fb.supportPhone,
    identity: {
      ...fb.identity!,
      ...(s.identity || {}),
    },
    contact: {
      ...fallbackContact,
      ...(incomingContact || {}),
      socialLinks: {
        ...fallbackContact.socialLinks,
        ...(incomingContact?.socialLinks || {}),
      },
    },
    currencyAndTax: {
      ...fallbackTax,
      ...(incomingTax || {}),
      tax: {
        ...fallbackTax.tax,
        ...(incomingTax?.tax || {}),
      },
    },
    schedule: {
      ...fallbackSchedule,
      ...(incomingSchedule || {}),
      holidays: Array.isArray(incomingSchedule?.holidays)
        ? incomingSchedule.holidays
        : fallbackSchedule.holidays,
    },
    checkout: {
      ...fallbackCheckout,
      ...(incomingCheckout || {}),
      paymentMethods:
        Array.isArray(incomingCheckout?.paymentMethods) && incomingCheckout.paymentMethods.length > 0
          ? incomingCheckout.paymentMethods
          : fallbackCheckout.paymentMethods,
      shippingMethods:
        Array.isArray(incomingCheckout?.shippingMethods) && incomingCheckout.shippingMethods.length > 0
          ? incomingCheckout.shippingMethods
          : fallbackCheckout.shippingMethods,
    },
    notifications: {
      sms: {
        ...DEFAULT_NOTIFICATIONS.sms,
        ...(s.notifications?.sms || {}),
      },
      email: {
        ...DEFAULT_NOTIFICATIONS.email,
        ...(s.notifications?.email || {}),
      },
    },
    homepage: {
      ...fallbackHomepage,
      ...(incomingHomepage || {}),
    },
    menus: {
      headerLinks:
        Array.isArray(incomingMenus?.headerLinks) && incomingMenus.headerLinks.length > 0
          ? incomingMenus.headerLinks
          : fallbackMenus.headerLinks,
    },
    footer: {
      ...fallbackFooter,
      ...(incomingFooter || {}),
      quickLinks: Array.isArray(incomingFooter?.quickLinks)
        ? incomingFooter.quickLinks
        : fallbackFooter.quickLinks,
      customerServiceLinks: Array.isArray(incomingFooter?.customerServiceLinks)
        ? incomingFooter.customerServiceLinks
        : fallbackFooter.customerServiceLinks,
    },
    maintenance: {
      ...fallbackMaintenance,
      ...(incomingMaintenance || {}),
    },
    messages: {
      ...fallbackMessages,
      ...(incomingMessages || {}),
    },
    seoSettings: s.seoSettings,
    updatedAt: s.updatedAt,
  };
}

function readImageFileAsDataUrl(file: File, maxSize = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 1_200_000) {
      reject(new Error('حجم فایل تصویر باید کمتر از ۱.۲ مگابایت باشد.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خطا در خواندن فایل تصویر.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('فایل نامعتبر است.'));
        return;
      }
      if (file.type === 'image/x-icon' || file.name.toLowerCase().endsWith('.ico')) {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('فرمت تصویر پشتیبانی نمی‌شود.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || maxSize, img.height || maxSize));
        const width = Math.max(1, Math.round((img.width || maxSize) * scale));
        const height = Math.max(1, Math.round((img.height || maxSize) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

const ToggleSwitch: React.FC<{
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ id, label, description, checked, onChange }) => (
  <label
    htmlFor={id}
    className="flex items-start justify-between gap-4 p-3 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] cursor-pointer hover:border-[#C7D2E2] dark:hover:border-[#334155] transition-colors"
  >
    <div className="min-w-0 space-y-0.5">
      <span className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">{label}</span>
      {description && (
        <span className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block leading-5">
          {description}
        </span>
      )}
    </div>
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 w-4 h-4 accent-[#1453D6] rounded shrink-0 cursor-pointer"
    />
  </label>
);

export const AdminGeneralSettingsManager: React.FC<{
  onOpenTab?: (tab: 'home-slider' | 'seo' | 'broadcast') => void;
}> = ({ onOpenTab }) => {
  const { storeSettings, numeralMode, refreshStoreConfig, showToast } = useStore();

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('identity');
  const [draft, setDraft] = useState<NormalizedGeneralDraft>(() =>
    mergeSettingsDraft(storeSettings)
  );
  const [banners, setBanners] = useState<StoreBannerItem[]>(() =>
    Array.isArray(storeSettings.banners) ? storeSettings.banners : []
  );
  const [providerStatus, setProviderStatus] = useState<{
    email: ResendServiceStatus;
    sms: { smsConfigured: boolean; provider: string; sender: string | null };
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Holiday form state
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayTitle, setNewHolidayTitle] = useState('');

  // Banner CRUD state
  const [bannerForm, setBannerForm] = useState(EMPTY_BANNER_FORM);
  const [bannerBusy, setBannerBusy] = useState(false);
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, bannerList] = await Promise.all([
        adminApi.getGeneralSettings(),
        adminApi.getBanners().catch(() => []),
      ]);
      setDraft(mergeSettingsDraft(settingsRes.settings));
      setProviderStatus(settingsRes.providerStatus);
      setBanners(
        bannerList.length > 0
          ? bannerList
          : Array.isArray(settingsRes.settings.banners)
          ? settingsRes.settings.banners
          : []
      );
      setDirty(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'خطا در دریافت تنظیمات عمومی فروشگاه',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateDraft = useCallback(
    (updater: (prev: NormalizedGeneralDraft) => NormalizedGeneralDraft) => {
      setDraft((prev) => updater(prev));
      setDirty(true);
    },
    []
  );

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const payload: Partial<StoreSettings> = {
        announcementText: draft.messages.announcementText,
        freeShippingThreshold: draft.checkout.freeShippingThreshold,
        supportPhone: draft.contact.phone,
        identity: draft.identity,
        contact: draft.contact,
        currencyAndTax: draft.currencyAndTax,
        schedule: draft.schedule,
        checkout: draft.checkout,
        notifications: draft.notifications,
        homepage: draft.homepage,
        menus: draft.menus,
        footer: draft.footer,
        maintenance: draft.maintenance,
        messages: draft.messages,
      };
      const res = await adminApi.saveGeneralSettings(payload);
      setDraft(mergeSettingsDraft(res.settings));
      setProviderStatus(res.providerStatus);
      setDirty(false);
      await refreshStoreConfig();
      showToast('تنظیمات عمومی فروشگاه ذخیره و در کل سایت اعمال شد.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'ذخیره تنظیمات فروشگاه با خطا مواجه شد.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setResetting(true);
    try {
      const res = await adminApi.resetGeneralSettings();
      setDraft(mergeSettingsDraft(res.settings));
      setProviderStatus(res.providerStatus);
      setBanners(Array.isArray(res.settings.banners) ? res.settings.banners : []);
      setDirty(false);
      setResetConfirmOpen(false);
      await refreshStoreConfig();
      showToast('تمامی تنظیمات عمومی به مقادیر پیش‌فرض بازنشانی شد.', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'بازنشانی تنظیمات با خطا مواجه شد.',
        'error'
      );
    } finally {
      setResetting(false);
    }
  };

  // File upload handlers for logo and favicon
  const handleAssetUpload = async (
    file: File | undefined,
    field: 'logoUrl' | 'faviconUrl'
  ) => {
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, field === 'faviconUrl' ? 96 : 320);
      updateDraft((prev) => ({
        ...prev,
        identity: {
          ...prev.identity,
          [field]: dataUrl,
        },
      }));
      showToast(
        field === 'logoUrl' ? 'تصویر لوگو بارگذاری شد (برای اعمال نهایی ذخیره کنید).' : 'آیکون فاوآیکون بارگذاری شد.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در پردازش تصویر', 'error');
    }
  };

  // Holiday helpers
  const handleAddHoliday = () => {
    const dateJalali = newHolidayDate.trim();
    const title = newHolidayTitle.trim();
    if (!dateJalali || !title) {
      showToast('تاریخ شمسی و عنوان روز تعطیل را وارد کنید.', 'error');
      return;
    }
    const item: StoreHolidayItem = {
      id: `hol-${Date.now()}`,
      dateJalali,
      title,
      isActive: true,
    };
    updateDraft((prev) => ({
      ...prev,
      schedule: {
        ...prev.schedule,
        holidays: [...prev.schedule.holidays, item],
      },
    }));
    setNewHolidayDate('');
    setNewHolidayTitle('');
  };

  // Header menu helpers
  const handleAddMenuLink = () => {
    const nextOrder = draft.menus.headerLinks.length + 1;
    const item: MenuLinkItem = {
      id: `nav-${Date.now()}`,
      label: 'لینک جدید',
      href: '/catalog',
      accent: false,
      isActive: true,
      sortOrder: nextOrder,
      openInNewTab: false,
    };
    updateDraft((prev) => ({
      ...prev,
      menus: {
        headerLinks: [...prev.menus.headerLinks, item],
      },
    }));
  };

  const handleMoveMenuLink = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= draft.menus.headerLinks.length) return;
    updateDraft((prev) => {
      const list = [...prev.menus.headerLinks];
      const [moved] = list.splice(idx, 1);
      list.splice(targetIdx, 0, moved);
      return {
        ...prev,
        menus: {
          headerLinks: list.map((m, i) => ({ ...m, sortOrder: i + 1 })),
        },
      };
    });
  };

  // Footer link helpers
  const handleAddFooterLink = (bucket: 'quickLinks' | 'customerServiceLinks') => {
    const item: FooterLinkItem = {
      id: `${bucket === 'quickLinks' ? 'fq' : 'fc'}-${Date.now()}`,
      label: 'لینک جدید',
      href: '/catalog',
      isActive: true,
    };
    updateDraft((prev) => ({
      ...prev,
      footer: {
        ...prev.footer,
        [bucket]: [...prev.footer[bucket], item],
      },
    }));
  };

  // Banner CRUD handlers
  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerForm.title.trim()) {
      showToast('عنوان بنر الزامی است.', 'error');
      return;
    }
    setBannerBusy(true);
    try {
      const payload = {
        title: bannerForm.title.trim(),
        subtitle: bannerForm.subtitle.trim(),
        imageUrl: bannerForm.imageUrl.trim(),
        linkUrl: bannerForm.linkUrl.trim() || '/catalog',
        ctaLabel: bannerForm.ctaLabel.trim() || 'مشاهده',
        placement: bannerForm.placement,
        sortOrder: Number(bannerForm.sortOrder) || 1,
        isActive: bannerForm.isActive,
        badgeText: bannerForm.badgeText.trim(),
      };
      if (bannerForm.id) {
        const res = await adminApi.updateBanner(bannerForm.id, payload);
        setBanners(res.banners);
        showToast('بنر با موفقیت بروزرسانی شد.', 'success');
      } else {
        const res = await adminApi.createBanner(payload);
        setBanners(res.banners);
        showToast('بنر جدید اضافه شد.', 'success');
      }
      setBannerForm(EMPTY_BANNER_FORM);
      await refreshStoreConfig();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره بنر', 'error');
    } finally {
      setBannerBusy(false);
    }
  };

  const handleToggleBannerActive = async (banner: StoreBannerItem) => {
    setBannerBusy(true);
    try {
      const res = await adminApi.updateBanner(banner.id, { isActive: !banner.isActive });
      setBanners(res.banners);
      await refreshStoreConfig();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در تغییر وضعیت بنر', 'error');
    } finally {
      setBannerBusy(false);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    setBannerBusy(true);
    try {
      const res = await adminApi.deleteBanner(id);
      setBanners(res.banners);
      setConfirmDeleteBannerId(null);
      if (bannerForm.id === id) setBannerForm(EMPTY_BANNER_FORM);
      await refreshStoreConfig();
      showToast('بنر حذف شد.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف بنر', 'error');
    } finally {
      setBannerBusy(false);
    }
  };

  const pricePreviewFormatted = useMemo(() => {
    const previewSettings: StoreSettings = {
      ...storeSettings,
      currencyAndTax: draft.currencyAndTax,
    };
    return formatStorePrice(
      32_500_000,
      previewSettings,
      draft.currencyAndTax.defaultNumeralMode
    );
  }, [draft.currencyAndTax, storeSettings]);

  const safeLogoPreview = sanitizeAssetUrl(
    draft.identity.logoUrl,
    '/assets/aistudio/logo_9d83163d.png'
  );
  const safeFaviconPreview = sanitizeAssetUrl(
    draft.identity.faviconUrl,
    '/assets/aistudio/logo_9d83163d.png'
  );

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8 text-center space-y-3">
        <RefreshCw className="w-6 h-6 mx-auto text-[#1453D6] animate-spin" strokeWidth={1.5} />
        <p className="text-xs text-[#64748B] dark:text-[#8E99AA]">
          در حال بارگذاری تنظیمات عمومی فروشگاه...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="admin-general-settings-manager">
      {/* Header Toolbar */}
      <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-[#1453D6]" strokeWidth={1.5} />
            <h2 className="text-base font-semibold text-[#11161E] dark:text-[#F0F4F8]">
              تنظیمات عمومی فروشگاه
            </h2>
            {dirty && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 dark:bg-[#2C1E10] text-amber-700 dark:text-[#FBBF24] border border-amber-200 dark:border-[#6B3A14]">
                تغییرات ذخیره نشده
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#8E99AA] leading-6">
            مدیریت متمرکز هویت برند، اطلاعات تماس، واحد پول و مالیات، روش‌های پرداخت و ارسال، اعلان‌ها، چیدمان صفحه اصلی، بنرها، منوها، فوتر و حالت تعمیرات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!resetConfirmOpen ? (
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="h-9 px-3.5 rounded-lg border border-[#E4E8EE] dark:border-[#242E3E] text-xs font-medium text-[#4A5464] dark:text-[#B4BECC] hover:bg-[#F7F8FA] dark:hover:bg-[#10151E] inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
              بازنشانی به پیش‌فرض
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-red-50 dark:bg-[#2F1517] border border-red-200 dark:border-[#7A271A] rounded-lg px-2.5 py-1">
              <span className="text-[11px] text-[#B42318] dark:text-[#FDA29B]">بازنشانی شود؟</span>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetDefaults}
                className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#B42318] text-white"
              >
                {resetting ? '...' : 'تایید'}
              </button>
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="text-[11px] px-1.5 py-0.5 text-[#4A5464] dark:text-[#B4BECC]"
              >
                انصراف
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleSaveSettings()}
            disabled={saving}
            data-testid="save-general-settings-btn"
            className="h-9 px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B8] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
            {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات فروشگاه'}
          </button>
        </div>
      </div>

      {/* Section Navigation */}
      <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-2">
        <div className="flex flex-wrap gap-1.5">
          {SECTION_TABS.map((tab) => {
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                data-testid={`settings-subtab-${tab.id}`}
                className={`h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] border border-[#D4E2FC] dark:border-[#2A4270]'
                    : 'text-[#4A5464] dark:text-[#B4BECC] hover:bg-[#F7F8FA] dark:hover:bg-[#10151E] border border-transparent'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Identity & Branding */}
      {activeSection === 'identity' && (
        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              نام، لوگو و فاوآیکون فروشگاه
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  نام فروشگاه (فارسی)
                </label>
                <input
                  type="text"
                  value={draft.identity.storeName}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      identity: { ...p.identity, storeName: e.target.value },
                    }))
                  }
                  placeholder="فروشگاه موبایل امیر"
                  data-testid="settings-store-name"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  نام فروشگاه (انگلیسی)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.identity.storeNameEn}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      identity: { ...p.identity, storeNameEn: e.target.value },
                    }))
                  }
                  placeholder="Amir Mobile"
                  className={`${INPUT_CLASS} text-left`}
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  شعار برند (Tagline)
                </label>
                <input
                  type="text"
                  value={draft.identity.tagline}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      identity: { ...p.identity, tagline: e.target.value },
                    }))
                  }
                  placeholder="تخصصی‌ترین مرجع موبایل و لوازم جانبی اورجینال"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              {/* Logo */}
              <div className="p-4 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
                    لوگوی فروشگاه
                  </span>
                  <label className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[11px] font-medium text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1 cursor-pointer hover:border-[#1453D6]">
                    <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                    بارگذاری تصویر
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleAssetUpload(e.target.files?.[0], 'logoUrl')}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={safeLogoPreview}
                      alt="پیش‌نمایش لوگو"
                      className="w-12 h-12 object-contain"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                      مسیر یا URL لوگو
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.identity.logoUrl}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          identity: { ...p.identity, logoUrl: e.target.value },
                        }))
                      }
                      placeholder="/assets/aistudio/logo_9d83163d.png"
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left text-[#11161E] dark:text-[#F0F4F8]"
                    />
                  </div>
                </div>
              </div>

              {/* Favicon */}
              <div className="p-4 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
                    فاوآیکون (Favicon)
                  </span>
                  <label className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[11px] font-medium text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1 cursor-pointer hover:border-[#1453D6]">
                    <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                    بارگذاری آیکون
                    <input
                      type="file"
                      accept="image/png,image/x-icon,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleAssetUpload(e.target.files?.[0], 'faviconUrl')}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] flex items-center justify-center gap-2 shrink-0">
                    <img
                      src={safeFaviconPreview}
                      alt="پیش‌نمایش فاوآیکون ۱۶"
                      className="w-4 h-4 object-contain"
                    />
                    <img
                      src={safeFaviconPreview}
                      alt="پیش‌نمایش فاوآیکون ۳۲"
                      className="w-7 h-7 object-contain"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                      مسیر یا URL فاوآیکون (PNG / ICO)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.identity.faviconUrl}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          identity: { ...p.identity, faviconUrl: e.target.value },
                        }))
                      }
                      placeholder="/assets/aistudio/logo_9d83163d.png"
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left text-[#11161E] dark:text-[#F0F4F8]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* 2. Contact, Social Links, Working Hours & Holidays */}
      {activeSection === 'contact' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              اطلاعات تماس و آدرس فروشگاه
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  شماره تماس اصلی
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.contact.phone}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      supportPhone: e.target.value,
                      contact: { ...p.contact, phone: e.target.value },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  شماره تماس دوم / موبایل پشتیبانی
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.contact.secondaryPhone}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, secondaryPhone: e.target.value },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  ایمیل اصلی فروشگاه
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={draft.contact.email}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, email: e.target.value },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left`}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  ایمیل پشتیبانی
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={draft.contact.supportEmail}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, supportEmail: e.target.value },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left`}
                />
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  آدرس فروشگاه (فیزیکی)
                </label>
                <textarea
                  rows={2}
                  value={draft.contact.addressFa}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, addressFa: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  کد پستی
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.contact.postalCode}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, postalCode: e.target.value },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  لینک نقشه (Google Maps / نشان / بلد)
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={draft.contact.mapUrl}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, mapUrl: e.target.value },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left`}
                />
              </div>
            </div>
          </div>

          {/* Social Links */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              لینک شبکه‌های اجتماعی
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  ['instagram', 'اینستاگرام (Instagram)'],
                  ['telegram', 'تلگرام (Telegram)'],
                  ['whatsapp', 'واتساپ (WhatsApp)'],
                  ['aparat', 'آپارات (Aparat)'],
                  ['youtube', 'یوتیوب (YouTube)'],
                  ['linkedin', 'لینکدین (LinkedIn)'],
                  ['twitter', 'ایکس / توییتر (X / Twitter)'],
                  ['website', 'وب‌سایت اصلی'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1.5">
                  <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                    {label}
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={draft.contact.socialLinks[key] || ''}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        contact: {
                          ...p.contact,
                          socialLinks: {
                            ...p.contact.socialLinks,
                            [key]: e.target.value,
                          },
                        },
                      }))
                    }
                    placeholder="https://..."
                    className={`${INPUT_CLASS} text-left`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Working Hours & Holidays */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3 flex items-center gap-2">
              <CalendarOff className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
              تنظیم ساعت کاری و روزهای تعطیل
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  روزهای کاری
                </label>
                <input
                  type="text"
                  value={draft.schedule.workingDaysFa}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      schedule: { ...p.schedule, workingDaysFa: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  ساعات کاری فروشگاه
                </label>
                <input
                  type="text"
                  value={draft.schedule.workingHoursFa}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      schedule: { ...p.schedule, workingHoursFa: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  ساعات پاسخگویی پشتیبانی
                </label>
                <input
                  type="text"
                  value={draft.schedule.supportHoursFa}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      schedule: { ...p.schedule, supportHoursFa: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  یادداشت روزهای تعطیل (نمایش در صفحه تماس با ما)
                </label>
                <input
                  type="text"
                  value={draft.schedule.holidayNotice}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      schedule: { ...p.schedule, holidayNotice: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#E4E8EE] dark:border-[#242E3E] space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={newHolidayDate}
                  onChange={(e) => setNewHolidayDate(e.target.value)}
                  placeholder="1405/01/01"
                  className="sm:w-40 h-9 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left tabular-nums text-[#11161E] dark:text-[#F0F4F8]"
                />
                <input
                  type="text"
                  value={newHolidayTitle}
                  onChange={(e) => setNewHolidayTitle(e.target.value)}
                  placeholder="عنوان روز تعطیل (مثلاً تعطیلات نوروز یا عید فطر)"
                  className="flex-1 h-9 px-3 rounded-lg bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                />
                <button
                  type="button"
                  onClick={handleAddHoliday}
                  className="h-9 px-3.5 rounded-lg bg-[#1453D6] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                  افزودن تعطیلی
                </button>
              </div>

              {draft.schedule.holidays.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA]">
                  هنوز روز تعطیل خاصی در تقویم فروشگاه ثبت نشده است.
                </p>
              ) : (
                <div className="space-y-2">
                  {draft.schedule.holidays.map((hol) => (
                    <div
                      key={hol.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E]"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={hol.isActive}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              schedule: {
                                ...p.schedule,
                                holidays: p.schedule.holidays.map((item) =>
                                  item.id === hol.id ? { ...item, isActive: e.target.checked } : item
                                ),
                              },
                            }))
                          }
                          className="w-4 h-4 accent-[#1453D6]"
                        />
                        <span
                          dir="ltr"
                          className="text-xs font-mono px-2 py-0.5 rounded bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#11161E] dark:text-[#F0F4F8] tabular-nums"
                        >
                          {hol.dateJalali}
                        </span>
                        <span className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8]">
                          {hol.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            schedule: {
                              ...p.schedule,
                              holidays: p.schedule.holidays.filter((item) => item.id !== hol.id),
                            },
                          }))
                        }
                        className="text-xs text-[#B42318] dark:text-[#FDA29B] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        حذف
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Currency, Price Display & Tax */}
      {activeSection === 'currency' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                واحد پول و فرمت نمایش قیمت
              </h3>
              <div className="text-xs text-[#4A5464] dark:text-[#B4BECC] bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] px-3 py-1.5 rounded-lg tabular-nums">
                پیش‌نمایش قیمت ۳۲,۵۰۰,۰۰۰ تومان: <strong className="text-[#1453D6] dark:text-[#93B4F5]">{pricePreviewFormatted.formatted}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  واحد پول پایه (Currency)
                </label>
                <select
                  value={draft.currencyAndTax.currencyCode}
                  onChange={(e) => {
                    const code = e.target.value === 'IRR' ? 'IRR' : 'IRT';
                    updateDraft((p) => ({
                      ...p,
                      currencyAndTax: {
                        ...p.currencyAndTax,
                        currencyCode: code,
                        currencyLabel: code === 'IRR' ? 'ریال' : 'تومان',
                      },
                    }));
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="IRT">تومان ایران (IRT)</option>
                  <option value="IRR">ریال ایران (IRR)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان واحد پول
                </label>
                <input
                  type="text"
                  value={draft.currencyAndTax.currencyLabel}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      currencyAndTax: { ...p.currencyAndTax, currencyLabel: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  واحد نمایش قیمت در فروشگاه
                </label>
                <select
                  value={draft.currencyAndTax.priceDisplayUnit}
                  onChange={(e) => {
                    const unit = e.target.value as PriceDisplayUnit;
                    const suffixMap: Record<PriceDisplayUnit, string> = {
                      toman: 'تومان',
                      thousand_toman: 'هزار تومان',
                      million_toman: 'میلیون تومان',
                      rial: 'ریال',
                    };
                    updateDraft((p) => ({
                      ...p,
                      currencyAndTax: {
                        ...p.currencyAndTax,
                        priceDisplayUnit: unit,
                        priceDisplaySuffix: suffixMap[unit],
                      },
                    }));
                  }}
                  data-testid="settings-price-display-unit"
                  className={INPUT_CLASS}
                >
                  <option value="toman">تومان کامل (۳۲٬۵۰۰٬۰۰۰ تومان)</option>
                  <option value="thousand_toman">هزار تومان (۳۲٬۵۰۰ هزار تومان)</option>
                  <option value="million_toman">میلیون تومان (۳۲٫۵ میلیون تومان)</option>
                  <option value="rial">ریال (۳۲۵٬۰۰۰٬۰۰۰ ریال)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  پسوند دلخواه کنار قیمت
                </label>
                <input
                  type="text"
                  value={draft.currencyAndTax.priceDisplaySuffix}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      currencyAndTax: { ...p.currencyAndTax, priceDisplaySuffix: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  نوع ارقام پیش‌فرض
                </label>
                <select
                  value={draft.currencyAndTax.defaultNumeralMode}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      currencyAndTax: {
                        ...p.currencyAndTax,
                        defaultNumeralMode: e.target.value === 'en' ? 'en' : 'fa',
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                >
                  <option value="fa">ارقام فارسی (۱۲۳٬۰۰۰)</option>
                  <option value="en">ارقام لاتین (123,000)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tax Settings */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              تنظیم مالیات بر ارزش افزوده
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ToggleSwitch
                id="tax-enabled-toggle"
                label="محاسبه مالیات در سفارش‌ها فعال باشد"
                description="در صورت فعال‌سازی، وضعیت مالیات در محاسبه فاکتور سبد خرید و تسویه حساب لحاظ می‌شود."
                checked={draft.currencyAndTax.tax.enabled}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    currencyAndTax: {
                      ...p.currencyAndTax,
                      tax: { ...p.currencyAndTax.tax, enabled: checked },
                    },
                  }))
                }
              />

              <ToggleSwitch
                id="tax-included-toggle"
                label="مالیات در قیمت کالاها لحاظ شده است"
                description="اگر خاموش باشد، درصد مالیات به صورت جداگانه به جمع فاکتور اضافه می‌شود."
                checked={draft.currencyAndTax.tax.includedInPrices}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    currencyAndTax: {
                      ...p.currencyAndTax,
                      tax: { ...p.currencyAndTax.tax, includedInPrices: checked },
                    },
                  }))
                }
              />

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  درصد مالیات (۰ تا ۵۰٪)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  dir="ltr"
                  value={draft.currencyAndTax.tax.ratePercent}
                  onChange={(e) => {
                    const val = Math.min(50, Math.max(0, Number(e.target.value) || 0));
                    updateDraft((p) => ({
                      ...p,
                      currencyAndTax: {
                        ...p.currencyAndTax,
                        tax: { ...p.currencyAndTax.tax, ratePercent: val },
                      },
                    }));
                  }}
                  data-testid="settings-tax-rate"
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان سطر مالیات در فاکتور
                </label>
                <input
                  type="text"
                  value={draft.currencyAndTax.tax.labelFa}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      currencyAndTax: {
                        ...p.currencyAndTax,
                        tax: { ...p.currencyAndTax.tax, labelFa: e.target.value },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Payment, Shipping, Min Order & Free Shipping */}
      {activeSection === 'checkout' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              قوانین سبد خرید، حداقل سفارش و ارسال رایگان
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  حداقل مبلغ سفارش (تومان)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  dir="ltr"
                  value={draft.checkout.minOrderAmount}
                  onChange={(e) => {
                    const v = Math.max(0, Math.round(Number(e.target.value) || 0));
                    updateDraft((p) => ({
                      ...p,
                      checkout: { ...p.checkout, minOrderAmount: v },
                    }));
                  }}
                  data-testid="settings-min-order-amount"
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
                <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">
                  مقدار ۰ به معنای نبود محدودیت حداقل خرید است.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  مبلغ ارسال رایگان سراسری (تومان)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  dir="ltr"
                  value={draft.checkout.freeShippingThreshold}
                  onChange={(e) => {
                    const v = Math.max(0, Math.round(Number(e.target.value) || 0));
                    updateDraft((p) => ({
                      ...p,
                      freeShippingThreshold: v,
                      checkout: { ...p.checkout, freeShippingThreshold: v },
                    }));
                  }}
                  data-testid="settings-free-shipping-threshold"
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
              </div>

              <div className="flex items-end">
                <div className="w-full">
                  <ToggleSwitch
                    id="allow-guest-checkout"
                    label="خرید مهمان (بدون الزام به ورود)"
                    checked={draft.checkout.allowGuestCheckout}
                    onChange={(checked) =>
                      updateDraft((p) => ({
                        ...p,
                        checkout: { ...p.checkout, allowGuestCheckout: checked },
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
              تنظیم روش‌های پرداخت
            </h3>
            <div className="space-y-3">
              {draft.checkout.paymentMethods.map((pm) => (
                <div
                  key={pm.id}
                  className="p-4 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={pm.isActive}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              paymentMethods: p.checkout.paymentMethods.map((item) =>
                                item.id === pm.id ? { ...item, isActive: e.target.checked } : item
                              ),
                            },
                          }))
                        }
                        className="w-4 h-4 accent-[#1453D6]"
                      />
                      <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                        {pm.label}
                      </span>
                      <span dir="ltr" className="text-[11px] font-mono text-[#64748B] dark:text-[#8E99AA]">
                        ({pm.id})
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        عنوان نمایشی
                      </label>
                      <input
                        type="text"
                        value={pm.label}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              paymentMethods: p.checkout.paymentMethods.map((item) =>
                                item.id === pm.id ? { ...item, label: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        برچسب کوتاه (Badge)
                      </label>
                      <input
                        type="text"
                        value={pm.badgeText || ''}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              paymentMethods: p.checkout.paymentMethods.map((item) =>
                                item.id === pm.id ? { ...item, badgeText: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        حداقل مبلغ مجاز (تومان)
                      </label>
                      <input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={pm.minAmount ?? ''}
                        placeholder="بدون محدودیت"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              paymentMethods: p.checkout.paymentMethods.map((item) =>
                                item.id === pm.id
                                  ? { ...item, minAmount: raw === '' ? null : Math.max(0, Number(raw) || 0) }
                                  : item
                              ),
                            },
                          }));
                        }}
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left tabular-nums text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        حداکثر مبلغ مجاز (تومان)
                      </label>
                      <input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={pm.maxAmount ?? ''}
                        placeholder="بدون محدودیت"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              paymentMethods: p.checkout.paymentMethods.map((item) =>
                                item.id === pm.id
                                  ? { ...item, maxAmount: raw === '' ? null : Math.max(0, Number(raw) || 0) }
                                  : item
                              ),
                            },
                          }));
                        }}
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left tabular-nums text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>
                    <div className="md:col-span-2 lg:col-span-4 space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        توضیحات روش پرداخت
                      </label>
                      <input
                        type="text"
                        value={pm.description}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              paymentMethods: p.checkout.paymentMethods.map((item) =>
                                item.id === pm.id ? { ...item, description: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Shipping Methods */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3 flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
              تنظیم روش‌های ارسال و تعرفه حمل‌ونقل
            </h3>
            <div className="space-y-3">
              {draft.checkout.shippingMethods.map((sm) => (
                <div
                  key={sm.id}
                  className="p-4 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={sm.isActive}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id ? { ...item, isActive: e.target.checked } : item
                              ),
                            },
                          }))
                        }
                        className="w-4 h-4 accent-[#1453D6]"
                      />
                      <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                        {sm.label}
                      </span>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-xs text-[#4A5464] dark:text-[#B4BECC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sm.tehranOnly}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id ? { ...item, tehranOnly: e.target.checked } : item
                              ),
                            },
                          }))
                        }
                        className="w-4 h-4 accent-[#1453D6]"
                      />
                      فقط ویژه شهر تهران
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        عنوان روش ارسال
                      </label>
                      <input
                        type="text"
                        value={sm.label}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id ? { ...item, label: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        هزینه پایه (تومان)
                      </label>
                      <input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={sm.baseCostToman}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id
                                  ? { ...item, baseCostToman: Math.max(0, Number(e.target.value) || 0) }
                                  : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left tabular-nums text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        ارسال رایگان بالای (تومان)
                      </label>
                      <input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={sm.freeAboveToman ?? ''}
                        placeholder="آستانه عمومی"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id
                                  ? {
                                      ...item,
                                      freeAboveToman: raw === '' ? null : Math.max(0, Number(raw) || 0),
                                    }
                                  : item
                              ),
                            },
                          }));
                        }}
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left tabular-nums text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        مدت زمان تحویل
                      </label>
                      <input
                        type="text"
                        value={sm.estimatedDays}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id ? { ...item, estimatedDays: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div className="md:col-span-2 lg:col-span-3 space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        توضیحات نمایشی در تسویه حساب
                      </label>
                      <input
                        type="text"
                        value={sm.description}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id ? { ...item, description: e.target.value } : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                        نوع بازه تحویل
                      </label>
                      <select
                        value={sm.deliverySlot}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            checkout: {
                              ...p.checkout,
                              shippingMethods: p.checkout.shippingMethods.map((item) =>
                                item.id === sm.id
                                  ? {
                                      ...item,
                                      deliverySlot: e.target.value === 'express' ? 'express' : 'standard',
                                    }
                                  : item
                              ),
                            },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                      >
                        <option value="express">فوری (Express)</option>
                        <option value="standard">استاندارد (Standard)</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. SMS & Email Notifications */}
      {activeSection === 'notifications' && (
        <div className="space-y-5">
          {/* Read-only provider health */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
                  وضعیت درگاه پیامک (سرور)
                </span>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                    providerStatus?.sms?.smsConfigured
                      ? 'bg-emerald-50 dark:bg-[#052E1C] text-emerald-700 dark:text-[#6CE9A6] border-emerald-200 dark:border-[#0B5E39]'
                      : 'bg-[#F7F8FA] dark:bg-[#10151E] text-[#64748B] dark:text-[#8E99AA] border-[#E4E8EE] dark:border-[#242E3E]'
                  }`}
                >
                  {providerStatus?.sms?.smsConfigured ? 'متصل به وب‌هوک/درگاه' : 'حالت پیش‌نمایش داخلی'}
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">
                کلیدهای API پیامک به صورت امن فقط در متغیرهای محیطی سرور نگهداری می‌شوند.
              </p>
            </div>

            <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8] inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
                  وضعیت سرویس ایمیل (Resend)
                </span>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                    providerStatus?.email?.resendConfigured
                      ? 'bg-emerald-50 dark:bg-[#052E1C] text-emerald-700 dark:text-[#6CE9A6] border-emerald-200 dark:border-[#0B5E39]'
                      : 'bg-[#F7F8FA] dark:bg-[#10151E] text-[#64748B] dark:text-[#8E99AA] border-[#E4E8EE] dark:border-[#242E3E]'
                  }`}
                >
                  {providerStatus?.email?.resendConfigured ? 'متصل به Resend API' : 'حالت پیش‌نمایش بدون کلید'}
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">
                {providerStatus?.email?.fromAddress
                  ? `آدرس فرستنده سرور: ${providerStatus.email.fromAddress}`
                  : 'فرستنده ایمیل تراکنشی سرور بدون افشای کلید API.'}
              </p>
            </div>
          </div>

          {/* SMS Config */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              تنظیمات پیامک اطلاع‌رسانی
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <ToggleSwitch
                id="sms-enabled"
                label="ارسال پیامک فعال باشد"
                checked={draft.notifications.sms.enabled}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      sms: { ...p.notifications.sms, enabled: checked },
                    },
                  }))
                }
              />

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  سرویس‌دهنده پیامک
                </label>
                <select
                  value={draft.notifications.sms.provider}
                  onChange={(e) => {
                    const provider = e.target.value as StoreNotificationSettings['sms']['provider'];
                    updateDraft((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        sms: { ...p.notifications.sms, provider },
                      },
                    }));
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="kavenegar">کاوه‌نگار (Kavenegar)</option>
                  <option value="smsir">پیامک دات آی‌آر (SMS.ir)</option>
                  <option value="webhook">وب‌هوک اختصاصی (SMS_WEBHOOK_URL)</option>
                  <option value="disabled">غیرفعال</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  شماره خط ارسال‌کننده
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.notifications.sms.senderNumber}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        sms: { ...p.notifications.sms, senderNumber: e.target.value },
                      },
                    }))
                  }
                  placeholder="10008663"
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ToggleSwitch
                id="sms-order-placed"
                label="ارسال پیامک هنگام ثبت سفارش جدید"
                checked={draft.notifications.sms.sendOnOrderPlaced}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      sms: { ...p.notifications.sms, sendOnOrderPlaced: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="sms-payment-result"
                label="ارسال پیامک نتیجه پرداخت"
                checked={draft.notifications.sms.sendOnPaymentResult}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      sms: { ...p.notifications.sms, sendOnPaymentResult: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="sms-status-changed"
                label="ارسال پیامک تغییر وضعیت سفارش"
                checked={draft.notifications.sms.sendOnStatusChanged}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      sms: { ...p.notifications.sms, sendOnStatusChanged: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="sms-back-in-stock"
                label="ارسال پیامک اطلاع‌رسانی موجود شدن کالا"
                checked={draft.notifications.sms.sendOnBackInStock}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      sms: { ...p.notifications.sms, sendOnBackInStock: checked },
                    },
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  قالب متن پیامک ثبت سفارش (متغیرها: {'{orderCode}'}, {'{storeName}'})
                </label>
                <textarea
                  rows={2}
                  value={draft.notifications.sms.orderPlacedTemplate}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        sms: { ...p.notifications.sms, orderPlacedTemplate: e.target.value },
                      },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  قالب متن تغییر وضعیت (متغیرها: {'{orderCode}'}, {'{status}'})
                </label>
                <textarea
                  rows={2}
                  value={draft.notifications.sms.statusChangedTemplate}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        sms: { ...p.notifications.sms, statusChangedTemplate: e.target.value },
                      },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Email Config */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              تنظیمات ایمیل تراکنشی
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ToggleSwitch
                id="email-enabled"
                label="ارسال ایمیل‌های تراکنشی فعال باشد"
                checked={draft.notifications.email.enabled}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, enabled: checked },
                    },
                  }))
                }
              />

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  نام فرستنده (Sender Name)
                </label>
                <input
                  type="text"
                  value={draft.notifications.email.senderName}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        email: { ...p.notifications.email, senderName: e.target.value },
                      },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  آدرس ایمیل فرستنده (From)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={draft.notifications.email.fromEmail}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        email: { ...p.notifications.email, fromEmail: e.target.value },
                      },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  ایمیل دریافت پاسخ (Reply-To)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={draft.notifications.email.replyToEmail}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        email: { ...p.notifications.email, replyToEmail: e.target.value },
                      },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ToggleSwitch
                id="email-order-placed"
                label="ارسال ایمیل فاکتور هنگام ثبت سفارش"
                checked={draft.notifications.email.sendOnOrderPlaced}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, sendOnOrderPlaced: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="email-payment-result"
                label="ارسال ایمیل نتیجه پرداخت"
                checked={draft.notifications.email.sendOnPaymentResult}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, sendOnPaymentResult: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="email-status-changed"
                label="ارسال ایمیل تغییر وضعیت سفارش"
                checked={draft.notifications.email.sendOnStatusChanged}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, sendOnStatusChanged: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="email-welcome"
                label="ارسال ایمیل خوش‌آمدگویی پس از ثبت‌نام"
                checked={draft.notifications.email.sendOnWelcome}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, sendOnWelcome: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="email-ticket-created"
                label="ارسال ایمیل تایید هنگام ثبت تیکت پشتیبانی"
                checked={draft.notifications.email.sendOnTicketCreated !== false}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, sendOnTicketCreated: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="email-ticket-status-changed"
                label="ارسال ایمیل اطلاع‌رسانی تغییر وضعیت تیکت"
                checked={draft.notifications.email.sendOnTicketStatusChanged !== false}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, sendOnTicketStatusChanged: checked },
                    },
                  }))
                }
              />
              <ToggleSwitch
                id="email-ticket-reply"
                label="ارسال ایمیل هنگام ثبت پاسخ کارشناس روی تیکت"
                checked={draft.notifications.email.sendOnTicketReply !== false}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, sendOnTicketReply: checked },
                    },
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                امضای انتهای ایمیل‌ها
              </label>
              <input
                type="text"
                value={draft.notifications.email.footerSignature}
                onChange={(e) =>
                  updateDraft((p) => ({
                    ...p,
                    notifications: {
                      ...p.notifications,
                      email: { ...p.notifications.email, footerSignature: e.target.value },
                    },
                  }))
                }
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {/* 6. Homepage, Banners, Menus & Footer */}
      {activeSection === 'storefront' && (
        <div className="space-y-5">
          {/* Homepage layout & section titles */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                تنظیمات بخش‌های صفحه اصلی
              </h3>
              {onOpenTab && (
                <button
                  type="button"
                  onClick={() => onOpenTab('home-slider')}
                  className="h-8 px-3 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  مدیریت اسلایدهای هیرو
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(
                [
                  ['showHeroSlider', 'نمایش اسلایدر اصلی (Hero)'],
                  ['showCategoryStrip', 'نمایش نوار دسته‌بندی‌ها'],
                  ['showFeaturedDeals', 'نمایش بخش پیشنهادات طلایی'],
                  ['showSpecialDiscountBanner', 'نمایش بنر جشنواره تخفیف ویژه'],
                  ['showPopularProducts', 'نمایش بخش محبوب‌ترین کالاها'],
                  ['showBrandsSection', 'نمایش نوار برندهای رسمی'],
                  ['showAnkerBanner', 'نمایش بنر اختصاصی لوازم جانبی'],
                  ['showInstallmentsBanner', 'نمایش بنر راهنمای خرید اقساطی'],
                  ['showWhyUsSection', 'نمایش بخش مزیت‌های فروشگاه'],
                  ['showRecentlyViewed', 'نمایش کالاهای بازدید شده اخیر'],
                  ['showBlogSection', 'نمایش بخش مجله و وبلاگ'],
                  ['showTestimonials', 'نمایش نظرات خریداران'],
                ] as const
              ).map(([field, label]) => (
                <ToggleSwitch
                  key={field}
                  id={`home-${field}`}
                  label={label}
                  checked={Boolean(draft.homepage[field])}
                  onChange={(checked) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: { ...p.homepage, [field]: checked },
                    }))
                  }
                />
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  سرعت تعویض خودکار اسلایدر (ثانیه)
                </label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  dir="ltr"
                  value={draft.homepage.heroAutoplaySeconds}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: {
                        ...p.homepage,
                        heroAutoplaySeconds: Math.min(20, Math.max(2, Number(e.target.value) || 5)),
                      },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left tabular-nums`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان پیشنهادات طلایی
                </label>
                <input
                  type="text"
                  value={draft.homepage.featuredDealsTitle}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: { ...p.homepage, featuredDealsTitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  زیرعنوان پیشنهادات طلایی
                </label>
                <input
                  type="text"
                  value={draft.homepage.featuredDealsSubtitle}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: { ...p.homepage, featuredDealsSubtitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  برچسب بنر جشنواره ویژه
                </label>
                <input
                  type="text"
                  value={draft.homepage.specialDiscountBannerBadge}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: { ...p.homepage, specialDiscountBannerBadge: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان بنر جشنواره ویژه
                </label>
                <input
                  type="text"
                  value={draft.homepage.specialDiscountBannerTitle}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: { ...p.homepage, specialDiscountBannerTitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان کالاهای محبوب
                </label>
                <input
                  type="text"
                  value={draft.homepage.popularProductsTitle}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: { ...p.homepage, popularProductsTitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  متن توضیح بنر جشنواره ویژه
                </label>
                <input
                  type="text"
                  value={draft.homepage.specialDiscountBannerBody}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      homepage: { ...p.homepage, specialDiscountBannerBody: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان بخش برندها / مجله
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={draft.homepage.brandsTitle}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        homepage: { ...p.homepage, brandsTitle: e.target.value },
                      }))
                    }
                    placeholder="برندها"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={draft.homepage.blogTitle}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        homepage: { ...p.homepage, blogTitle: e.target.value },
                      }))
                    }
                    placeholder="مجله"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Promotional Banners CRUD */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                  مدیریت بنرهای تبلیغاتی فروشگاه
                </h3>
                <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">
                  تغییرات بنرها مستقیماً از طریق API ذخیره و بلافاصله روی سایت نمایش داده می‌شوند.
                </p>
              </div>
              {bannerForm.id && (
                <button
                  type="button"
                  onClick={() => setBannerForm(EMPTY_BANNER_FORM)}
                  className="text-xs text-[#1453D6] hover:underline"
                >
                  انصراف از ویرایش
                </button>
              )}
            </div>

            <form
              onSubmit={handleSaveBanner}
              className="p-4 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              <div className="space-y-1">
                <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                  عنوان بنر *
                </label>
                <input
                  type="text"
                  value={bannerForm.title}
                  onChange={(e) => setBannerForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="جشنواره تابستانی آیفون و سامسونگ"
                  data-testid="banner-title-input"
                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                  زیرعنوان / توضیح کوتاه
                </label>
                <input
                  type="text"
                  value={bannerForm.subtitle}
                  onChange={(e) => setBannerForm((f) => ({ ...f, subtitle: e.target.value }))}
                  placeholder="تخفیف ویژه تا ۱۰٪ همراه با ارسال فوری"
                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                  جایگاه نمایش
                </label>
                <select
                  value={bannerForm.placement}
                  onChange={(e) =>
                    setBannerForm((f) => ({
                      ...f,
                      placement: e.target.value as StoreBannerPlacement,
                    }))
                  }
                  data-testid="banner-placement-select"
                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                >
                  {(Object.keys(BANNER_PLACEMENT_LABELS) as StoreBannerPlacement[]).map((pl) => (
                    <option key={pl} value={pl}>
                      {BANNER_PLACEMENT_LABELS[pl]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                  لینک مقصد
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={bannerForm.linkUrl}
                  onChange={(e) => setBannerForm((f) => ({ ...f, linkUrl: e.target.value }))}
                  placeholder="/catalog?category=offers"
                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left text-[#11161E] dark:text-[#F0F4F8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                  آدرس تصویر (اختیاری)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={bannerForm.imageUrl}
                  onChange={(e) => setBannerForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  placeholder="/assets/..."
                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left text-[#11161E] dark:text-[#F0F4F8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                    متن دکمه
                  </label>
                  <input
                    type="text"
                    value={bannerForm.ctaLabel}
                    onChange={(e) => setBannerForm((f) => ({ ...f, ctaLabel: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#64748B] dark:text-[#8E99AA] block">
                    برچسب (Badge)
                  </label>
                  <input
                    type="text"
                    value={bannerForm.badgeText}
                    onChange={(e) => setBannerForm((f) => ({ ...f, badgeText: e.target.value }))}
                    placeholder="پیشنهاد ویژه"
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                  />
                </div>
              </div>

              <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#11161E] dark:text-[#F0F4F8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bannerForm.isActive}
                      onChange={(e) =>
                        setBannerForm((f) => ({ ...f, isActive: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#1453D6]"
                    />
                    بنر فعال باشد
                  </label>
                  <div className="inline-flex items-center gap-2 text-xs text-[#64748B] dark:text-[#8E99AA]">
                    <span>ترتیب:</span>
                    <input
                      type="number"
                      min={1}
                      dir="ltr"
                      value={bannerForm.sortOrder}
                      onChange={(e) =>
                        setBannerForm((f) => ({
                          ...f,
                          sortOrder: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-16 h-8 px-2 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left tabular-nums text-[#11161E] dark:text-[#F0F4F8]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={bannerBusy}
                  data-testid="save-banner-btn"
                  className="h-9 px-4 rounded-lg bg-[#1453D6] hover:bg-[#0F44B8] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {bannerBusy
                    ? 'در حال ثبت...'
                    : bannerForm.id
                    ? 'بروزرسانی بنر'
                    : 'ایجاد بنر جدید'}
                </button>
              </div>
            </form>

            {banners.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-[#8E99AA]">
                هنوز بنر تبلیغاتی اختصاصی ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {banners.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                          {b.title}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-[#4A5464] dark:text-[#B4BECC]">
                          {BANNER_PLACEMENT_LABELS[b.placement]}
                        </span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded ${
                            b.isActive
                              ? 'bg-emerald-50 dark:bg-[#052E1C] text-emerald-700 dark:text-[#6CE9A6]'
                              : 'bg-slate-200 dark:bg-[#242E3E] text-[#4A5464] dark:text-[#8E99AA]'
                          }`}
                        >
                          {b.isActive ? 'فعال' : 'غیرفعال'}
                        </span>
                      </div>
                      {b.subtitle && (
                        <p className="text-[11px] text-[#64748B] dark:text-[#8E99AA]">
                          {b.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleBannerActive(b)}
                        disabled={bannerBusy}
                        className="h-8 px-2.5 rounded-lg border border-[#E4E8EE] dark:border-[#242E3E] bg-white dark:bg-[#141A24] text-[11px] text-[#4A5464] dark:text-[#B4BECC]"
                      >
                        {b.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBannerForm({
                            id: b.id,
                            title: b.title,
                            subtitle: b.subtitle,
                            imageUrl: b.imageUrl,
                            linkUrl: b.linkUrl,
                            ctaLabel: b.ctaLabel,
                            placement: b.placement,
                            sortOrder: b.sortOrder,
                            isActive: b.isActive,
                            badgeText: b.badgeText || '',
                          })
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#E4E8EE] dark:border-[#242E3E] bg-white dark:bg-[#141A24] text-[11px] text-[#1453D6] dark:text-[#93B4F5]"
                      >
                        ویرایش
                      </button>
                      {confirmDeleteBannerId === b.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteBanner(b.id)}
                            className="h-8 px-2.5 rounded-lg bg-[#B42318] text-white text-[11px]"
                          >
                            تایید حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBannerId(null)}
                            className="h-8 px-2 text-[11px] text-[#64748B]"
                          >
                            لغو
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBannerId(b.id)}
                          className="h-8 px-2.5 rounded-lg border border-[#FECDCA] dark:border-[#7A271A] text-[11px] text-[#B42318] dark:text-[#FDA29B]"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Header Menus */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#1453D6]" strokeWidth={1.5} />
                مدیریت منوهای ناوبری بالا (Header)
              </h3>
              <button
                type="button"
                onClick={handleAddMenuLink}
                className="h-8 px-3 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-xs font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                افزودن آیتم منو
              </button>
            </div>

            <div className="space-y-2.5">
              {draft.menus.headerLinks.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="md:col-span-3">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          menus: {
                            headerLinks: p.menus.headerLinks.map((m) =>
                              m.id === item.id ? { ...m, label: e.target.value } : m
                            ),
                          },
                        }))
                      }
                      placeholder="عنوان منو"
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <input
                      type="text"
                      dir="ltr"
                      value={item.href}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          menus: {
                            headerLinks: p.menus.headerLinks.map((m) =>
                              m.id === item.id ? { ...m, href: e.target.value } : m
                            ),
                          },
                        }))
                      }
                      placeholder="/catalog"
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left text-[#11161E] dark:text-[#F0F4F8]"
                    />
                  </div>
                  <div className="md:col-span-3 flex flex-wrap items-center gap-3 text-[11px] text-[#4A5464] dark:text-[#B4BECC]">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isActive}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            menus: {
                              headerLinks: p.menus.headerLinks.map((m) =>
                                m.id === item.id ? { ...m, isActive: e.target.checked } : m
                              ),
                            },
                          }))
                        }
                        className="w-3.5 h-3.5 accent-[#1453D6]"
                      />
                      فعال
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(item.accent)}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            menus: {
                              headerLinks: p.menus.headerLinks.map((m) =>
                                m.id === item.id ? { ...m, accent: e.target.checked } : m
                              ),
                            },
                          }))
                        }
                        className="w-3.5 h-3.5 accent-[#1453D6]"
                      />
                      تاکید
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(item.openInNewTab)}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            menus: {
                              headerLinks: p.menus.headerLinks.map((m) =>
                                m.id === item.id ? { ...m, openInNewTab: e.target.checked } : m
                              ),
                            },
                          }))
                        }
                        className="w-3.5 h-3.5 accent-[#1453D6]"
                      />
                      تب جدید
                    </label>
                  </div>
                  <div className="md:col-span-2 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveMenuLink(idx, -1)}
                      aria-label="انتقال به بالا"
                      className="w-8 h-8 rounded-lg border border-[#E4E8EE] dark:border-[#242E3E] bg-white dark:bg-[#141A24] flex items-center justify-center disabled:opacity-40"
                    >
                      <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.menus.headerLinks.length - 1}
                      onClick={() => handleMoveMenuLink(idx, 1)}
                      aria-label="انتقال به پایین"
                      className="w-8 h-8 rounded-lg border border-[#E4E8EE] dark:border-[#242E3E] bg-white dark:bg-[#141A24] flex items-center justify-center disabled:opacity-40"
                    >
                      <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          menus: {
                            headerLinks: p.menus.headerLinks.filter((m) => m.id !== item.id),
                          },
                        }))
                      }
                      aria-label="حذف آیتم"
                      className="w-8 h-8 rounded-lg border border-[#FECDCA] dark:border-[#7A271A] text-[#B42318] dark:text-[#FDA29B] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Management */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-5">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              مدیریت محتوا و لینک‌های فوتر
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان ستون درباره ما در فوتر
                </label>
                <input
                  type="text"
                  value={draft.footer.aboutTitle}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, aboutTitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  متن کپی‌رایت فوتر
                </label>
                <input
                  type="text"
                  value={draft.footer.copyrightText}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, copyrightText: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  توضیحات درباره فروشگاه در فوتر
                </label>
                <textarea
                  rows={2}
                  value={draft.footer.aboutText}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, aboutText: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  شعار خط پایینی فوتر
                </label>
                <input
                  type="text"
                  value={draft.footer.rightTagline}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, rightTagline: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToggleSwitch
                  id="footer-trust-pillars"
                  label="نمایش ستون‌های اعتماد"
                  checked={draft.footer.showTrustPillars}
                  onChange={(checked) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, showTrustPillars: checked },
                    }))
                  }
                />
                <ToggleSwitch
                  id="footer-newsletter"
                  label="نمایش فرم خبرنامه"
                  checked={draft.footer.showNewsletter}
                  onChange={(checked) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, showNewsletter: checked },
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  عنوان خبرنامه فوتر
                </label>
                <input
                  type="text"
                  value={draft.footer.newsletterTitle}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, newsletterTitle: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  توضیحات خبرنامه فوتر
                </label>
                <input
                  type="text"
                  value={draft.footer.newsletterDescription}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      footer: { ...p.footer, newsletterDescription: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
              {(
                [
                  ['quickLinks', 'ستون لینک‌های سریع'],
                  ['customerServiceLinks', 'ستون خدمات مشتریان'],
                ] as const
              ).map(([bucket, title]) => (
                <div
                  key={bucket}
                  className="p-4 rounded-xl border border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                      {title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddFooterLink(bucket)}
                      className="text-xs text-[#1453D6] inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                      افزودن
                    </button>
                  </div>
                  <div className="space-y-2">
                    {draft.footer[bucket].map((lnk) => (
                      <div key={lnk.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={lnk.isActive}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              footer: {
                                ...p.footer,
                                [bucket]: p.footer[bucket].map((item) =>
                                  item.id === lnk.id ? { ...item, isActive: e.target.checked } : item
                                ),
                              },
                            }))
                          }
                          className="w-3.5 h-3.5 accent-[#1453D6]"
                        />
                        <input
                          type="text"
                          value={lnk.label}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              footer: {
                                ...p.footer,
                                [bucket]: p.footer[bucket].map((item) =>
                                  item.id === lnk.id ? { ...item, label: e.target.value } : item
                                ),
                              },
                            }))
                          }
                          className="flex-1 h-8 px-2 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-[#11161E] dark:text-[#F0F4F8]"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={lnk.href}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              footer: {
                                ...p.footer,
                                [bucket]: p.footer[bucket].map((item) =>
                                  item.id === lnk.id ? { ...item, href: e.target.value } : item
                                ),
                              },
                            }))
                          }
                          className="w-32 h-8 px-2 rounded-lg bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] text-xs text-left text-[#11161E] dark:text-[#F0F4F8]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              footer: {
                                ...p.footer,
                                [bucket]: p.footer[bucket].filter((item) => item.id !== lnk.id),
                              },
                            }))
                          }
                          aria-label="حذف لینک فوتر"
                          className="text-[#B42318] dark:text-[#FDA29B] p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. General SEO summary, Maintenance Mode & Public Store Messages */}
      {activeSection === 'system' && (
        <div className="space-y-5">
          {/* General SEO bridge */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                  تنظیمات SEO عمومی فروشگاه
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#8E99AA] mt-0.5">
                  عنوان سئو فعلی: {storeSettings.seoSettings?.siteTitle || 'پیش‌فرض فروشگاه'}
                </p>
              </div>
              {onOpenTab && (
                <button
                  type="button"
                  onClick={() => onOpenTab('seo')}
                  className="h-9 px-4 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] text-[#1453D6] dark:text-[#93B4F5] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  باز کردن تنظیمات کامل سئو
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>
          </div>

          {/* Maintenance Mode */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#B42318]" strokeWidth={1.5} />
              حالت تعمیر و نگهداری سایت (Maintenance Mode)
            </h3>

            {draft.maintenance.enabled && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-[#2C1E10] border border-amber-200 dark:border-[#6B3A14] flex items-center gap-2 text-xs text-amber-800 dark:text-[#FBBF24]">
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>
                  هشدار: حالت تعمیر و نگهداری فعال است؛ پس از ذخیره، ویترین عمومی برای مشتریان قفل می‌شود.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ToggleSwitch
                id="maintenance-enabled"
                label="فعال‌سازی حالت تعمیر و نگهداری"
                description="در این حالت صفحه اصلی و ثبت سفارش عمومی متوقف شده و پیام تعمیرات نمایش داده می‌شود."
                checked={draft.maintenance.enabled}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    maintenance: { ...p.maintenance, enabled: checked },
                  }))
                }
              />

              <ToggleSwitch
                id="maintenance-admin-bypass"
                label="اجازه دسترسی مدیران (Admin Bypass)"
                description="مدیران لاگین‌شده همچنان می‌توانند فروشگاه و پنل تنظیمات را مشاهده کنند."
                checked={draft.maintenance.allowAdminBypass}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    maintenance: { ...p.maintenance, allowAdminBypass: checked },
                  }))
                }
              />

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  تیتر صفحه تعمیرات
                </label>
                <input
                  type="text"
                  value={draft.maintenance.title}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      maintenance: { ...p.maintenance, title: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  برچسب زمان بازگشت تقریبی
                </label>
                <input
                  type="text"
                  value={draft.maintenance.expectedReturnLabel}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      maintenance: { ...p.maintenance, expectedReturnLabel: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  پیام توضیحی صفحه تعمیر و نگهداری
                </label>
                <textarea
                  rows={2}
                  value={draft.maintenance.message}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      maintenance: { ...p.maintenance, message: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Public Store Messages */}
          <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] border-b border-[#E4E8EE] dark:border-[#242E3E] pb-3">
              تنظیم پیام‌های عمومی فروشگاه
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ToggleSwitch
                id="messages-announcement-active"
                label="نمایش نوار اطلاع‌رسانی بالای هدر"
                checked={draft.messages.announcementActive}
                onChange={(checked) =>
                  updateDraft((p) => ({
                    ...p,
                    messages: { ...p.messages, announcementActive: checked },
                  }))
                }
              />

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  لینک کلیک روی نوار اطلاع‌رسانی
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.messages.announcementLink}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, announcementLink: e.target.value },
                    }))
                  }
                  className={`${INPUT_CLASS} text-left`}
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  متن نوار اطلاع‌رسانی بالای سایت
                </label>
                <input
                  type="text"
                  value={draft.messages.announcementText}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      announcementText: e.target.value,
                      messages: { ...p.messages, announcementText: e.target.value },
                    }))
                  }
                  data-testid="settings-announcement-text"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  نشان امنیت / اصالت هدر (Top Security Badge)
                </label>
                <input
                  type="text"
                  value={draft.messages.topSecurityBadgeText}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, topSecurityBadgeText: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  بنر اطلاع‌رسانی تعطیلات در صفحه اصلی (در صورت پربودن نمایش داده می‌شود)
                </label>
                <input
                  type="text"
                  value={draft.messages.holidayBannerMessage}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, holidayBannerMessage: e.target.value },
                    }))
                  }
                  placeholder="مثلاً: ارسال سفارش‌ها در تعطیلات عید از ۵ فروردین انجام می‌شود."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  اعلان ویژه سبد خرید
                </label>
                <textarea
                  rows={2}
                  value={draft.messages.cartNotice}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, cartNotice: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  اعلان صفحه تسویه حساب
                </label>
                <textarea
                  rows={2}
                  value={draft.messages.checkoutNotice}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, checkoutNotice: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  پیام سبد خرید خالی
                </label>
                <textarea
                  rows={2}
                  value={draft.messages.emptyCartMessage}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, emptyCartMessage: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  پیام تایید ثبت موفق سفارش
                </label>
                <textarea
                  rows={2}
                  value={draft.messages.orderSuccessMessage}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, orderSuccessMessage: e.target.value },
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-[#11161E] dark:text-[#F0F4F8] block">
                  پیام راهنمای کالای ناموجود در صفحه محصول
                </label>
                <input
                  type="text"
                  value={draft.messages.outOfStockMessage}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      messages: { ...p.messages, outOfStockMessage: e.target.value },
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sticky Save Bar */}
      <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#8E99AA]">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#6CE9A6]" strokeWidth={1.5} />
          <span>
            {draft.updatedAt
              ? `آخرین بروزرسانی: ${formatDigits(new Date(draft.updatedAt).toLocaleString('fa-IR'), numeralMode)}`
              : 'همه تغییرات پس از ذخیره بلافاصله در ویترین و تسویه حساب اعمال می‌شوند.'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleSaveSettings()}
          disabled={saving}
          className="h-9 px-5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B8] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
        >
          <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
          {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات فروشگاه'}
        </button>
      </div>
    </div>
  );
};
