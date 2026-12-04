import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Mail,
  MessageSquareText,
  MonitorSmartphone,
  Settings2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  NotificationCategory,
  NotificationChannel,
  NotificationPreferences,
} from '../../types/store';
import { formatPersianDate, toPersianDigits } from '../../utils/storeLogic';
import {
  getNotificationPermission,
  isWebPushSupported,
  registerBrowserPushSubscription,
  unregisterBrowserPushSubscription,
  type BrowserPushPermission,
} from '../../utils/webPush';
import { OrderRowSkeleton } from '../Skeleton';

interface NotificationCenterPanelProps {
  initialSubTab?: 'inbox' | 'preferences';
}

type CategoryDisplayKey = NotificationCategory | 'system';
type InboxFilter = 'all' | 'unread' | NotificationCategory;

const FILTER_TABS: Array<{ id: InboxFilter; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'unread', label: 'خوانده‌نشده' },
  { id: 'ordersAndPayments', label: 'سفارش و پرداخت' },
  { id: 'priceAndStock', label: 'قیمت و موجودی' },
  { id: 'specialDiscounts', label: 'تخفیف‌های ویژه' },
  { id: 'reviewsAndQuestions', label: 'نظرات و پرسش‌ها' },
  { id: 'broadcasts', label: 'پیام‌های فروشگاه' },
];

const CATEGORY_LABELS: Record<CategoryDisplayKey, string> = {
  ordersAndPayments: 'سفارش و پرداخت',
  priceAndStock: 'قیمت و موجودی',
  specialDiscounts: 'تخفیف ویژه',
  reviewsAndQuestions: 'نظر و پرسش',
  broadcasts: 'اطلاعیه فروشگاه',
  system: 'سیستم',
};

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  in_site: 'درون‌سایتی',
  email: 'ایمیل',
  sms: 'پیامک',
  push: 'Push',
};

function inferNotificationCategory(
  type: string,
  explicit?: NotificationCategory | string
): CategoryDisplayKey {
  if (
    explicit === 'ordersAndPayments' ||
    explicit === 'priceAndStock' ||
    explicit === 'specialDiscounts' ||
    explicit === 'reviewsAndQuestions' ||
    explicit === 'broadcasts'
  ) {
    return explicit;
  }
  if (type.startsWith('order_') || type.startsWith('payment_')) return 'ordersAndPayments';
  if (type === 'price_drop' || type === 'back_in_stock' || type === 'stock_alert') {
    return 'priceAndStock';
  }
  if (type === 'special_discount') return 'specialDiscounts';
  if (type.startsWith('review_') || type.startsWith('question_')) return 'reviewsAndQuestions';
  if (type === 'broadcast' || type === 'group_broadcast') return 'broadcasts';
  return 'system';
}

export const NotificationCenterPanel: React.FC<NotificationCenterPanelProps> = ({
  initialSubTab = 'inbox',
}) => {
  const {
    notifications,
    unreadNotificationCount,
    notificationsLoading,
    notificationPreferences,
    notificationPrefsLoading,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearNotifications,
    updateNotificationPreferences,
    navigate,
    showToast,
  } = useStore();

  const [subTab, setSubTab] = useState<'inbox' | 'preferences'>(initialSubTab);
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const [prefsDraft, setPrefsDraft] = useState<NotificationPreferences>(notificationPreferences);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [pushSupported] = useState<boolean>(() => isWebPushSupported());
  const [pushPermission, setPushPermission] = useState<BrowserPushPermission>(() =>
    getNotificationPermission()
  );
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setPrefsDraft(notificationPreferences);
  }, [notificationPreferences]);

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (filter === 'unread') return !item.isRead;
      if (filter === 'all') return true;
      return inferNotificationCategory(item.type, item.category) === filter;
    });
  }, [filter, notifications]);

  const readCount = useMemo(
    () => notifications.filter((item) => item.isRead).length,
    [notifications]
  );

  const handleEnableBrowserPush = async () => {
    if (!pushSupported) {
      showToast('مرورگر شما از اعلان Push پشتیبانی نمی‌کند.', 'error');
      return;
    }
    setPushBusy(true);
    try {
      const result = await registerBrowserPushSubscription();
      setPushPermission(result.permission);
      if (result.registered) {
        const nextPrefs: NotificationPreferences = {
          ...prefsDraft,
          channels: { ...prefsDraft.channels, push: true },
        };
        setPrefsDraft(nextPrefs);
        await updateNotificationPreferences(nextPrefs);
        showToast('اعلان‌های مرورگر (Push) برای این دستگاه فعال شد.', 'success');
      } else if (result.permission === 'denied') {
        showToast('دسترسی اعلان مرورگر مسدود است؛ لطفاً از تنظیمات مرورگر اجازه دهید.', 'error');
      } else {
        showToast('اجازه نمایش اعلان مرورگر تایید نشد.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در فعال‌سازی اعلان مرورگر.', 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const handleToggleChannel = (key: keyof NotificationPreferences['channels']) => {
    setPrefsDraft((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [key]: !prev.channels[key],
      },
    }));
  };

  const handleToggleCategory = (key: keyof NotificationPreferences['categories']) => {
    setPrefsDraft((prev) => ({
      ...prev,
      categories: {
        ...prev.categories,
        [key]: !prev.categories[key],
      },
    }));
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await updateNotificationPreferences(prefsDraft);
      if (!prefsDraft.channels.push) {
        await unregisterBrowserPushSubscription();
      } else if (pushSupported && getNotificationPermission() === 'granted') {
        await registerBrowserPushSubscription().catch(() => undefined);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره ترجیحات اعلان.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <section
      data-testid="account-notifications-panel"
      className="bg-white rounded-2xl border border-[#E4E8EE] p-6 sm:p-8 space-y-6"
    >
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E4E8EE] pb-5">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#11161E] flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#1453D6]" strokeWidth={1.5} />
            <span>مرکز اعلان‌ها و تنظیمات اطلاع‌رسانی</span>
          </h1>
          <p className="text-xs text-[#4A5464] mt-1 leading-6">
            اطلاعیه‌های سفارش و پرداخت، کاهش قیمت، موجودی کالا، پاسخ پرسش‌ها و پیام‌های فروشگاه به‌صورت یکپارچه.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-[#F1F3F6] border border-[#E4E8EE] self-start sm:self-auto shrink-0">
          <button
            type="button"
            data-testid="notifications-subtab-inbox"
            onClick={() => setSubTab('inbox')}
            className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              subTab === 'inbox'
                ? 'bg-white text-[#11161E] shadow-xs font-semibold'
                : 'text-[#4A5464] hover:text-[#11161E]'
            }`}
          >
            صندوق اعلان‌ها
            {unreadNotificationCount > 0 && (
              <span className="mr-1.5 text-[#1453D6] tabular-nums-fa">
                ({toPersianDigits(unreadNotificationCount)})
              </span>
            )}
          </button>
          <button
            type="button"
            data-testid="notifications-subtab-preferences"
            onClick={() => setSubTab('preferences')}
            className={`px-3.5 py-2 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              subTab === 'preferences'
                ? 'bg-white text-[#11161E] shadow-xs font-semibold'
                : 'text-[#4A5464] hover:text-[#11161E]'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>تنظیمات دریافت</span>
          </button>
        </div>
      </div>

      {subTab === 'inbox' ? (
        <div className="space-y-5">
          {/* Filters + Bulk Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="فیلتر دسته‌بندی اعلان‌ها"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            >
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`notif-filter-${tab.id}`}
                    onClick={() => setFilter(tab.id)}
                    className={`h-8 px-3 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#1453D6] border-[#1453D6] text-white'
                        : 'bg-[#F7F8FA] border-[#E4E8EE] text-[#4A5464] hover:text-[#11161E]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  data-testid="account-mark-all-read-btn"
                  onClick={() => void markAllNotificationsRead()}
                  className="h-8 px-3 rounded-lg bg-[#EEF3FC] hover:bg-[#DCE7FA] text-[#1453D6] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>خواندن همه</span>
                </button>
              )}
              {readCount > 0 && (
                <button
                  type="button"
                  data-testid="account-clear-read-notifs-btn"
                  onClick={() => void clearNotifications(true)}
                  className="h-8 px-3 rounded-lg bg-[#F7F8FA] hover:bg-[#F1F3F6] border border-[#E4E8EE] text-[#4A5464] text-xs font-medium whitespace-nowrap transition-colors"
                >
                  پاک کردن خوانده‌شده‌ها
                </button>
              )}
              {notifications.length > 0 &&
                (!confirmClearAll ? (
                  <button
                    type="button"
                    data-testid="account-clear-all-notifs-btn"
                    onClick={() => setConfirmClearAll(true)}
                    className="h-8 px-3 rounded-lg bg-white hover:bg-[#FEF3F2] border border-[#E4E8EE] text-[#B42318] text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    حذف همه
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 p-1 rounded-lg bg-[#FEF3F2] border border-[#FECDCA]">
                    <button
                      type="button"
                      data-testid="confirm-clear-all-notifs-btn"
                      onClick={() => {
                        setConfirmClearAll(false);
                        void clearNotifications(false);
                      }}
                      className="h-6 px-2.5 rounded bg-[#B42318] text-white text-[11px] font-semibold whitespace-nowrap"
                    >
                      تایید حذف همه
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="h-6 px-2 rounded bg-white text-[#4A5464] text-[11px] whitespace-nowrap"
                    >
                      انصراف
                    </button>
                  </div>
                ))}
              <button
                type="button"
                onClick={() => void refreshNotifications()}
                className="h-8 px-3 rounded-lg bg-white hover:bg-[#F7F8FA] border border-[#E4E8EE] text-[#4A5464] text-xs font-medium whitespace-nowrap transition-colors"
              >
                بروزرسانی
              </button>
            </div>
          </div>

          {/* Notification Items List */}
          {notificationsLoading && notifications.length === 0 ? (
            <div className="space-y-3" aria-busy="true">
              <OrderRowSkeleton />
              <OrderRowSkeleton />
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] text-center space-y-2.5">
              <BellOff className="w-6 h-6 text-[#576071] mx-auto" strokeWidth={1.5} />
              <p className="text-sm font-medium text-[#11161E]">
                {notifications.length === 0
                  ? 'هنوز اعلانی برای حساب کاربری شما ثبت نشده است.'
                  : 'اعلانی با این فیلتر یافت نشد.'}
              </p>
              <p className="text-xs text-[#576071]">
                رویدادهای سفارش، کاهش قیمت، موجودی کالا و پاسخ کارشناسان بلافاصله در این بخش نمایش داده می‌شوند.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotifications.map((notif) => {
                const safeInternalLink =
                  typeof notif.link === 'string' && notif.link.startsWith('/') ? notif.link : null;
                const cat = inferNotificationCategory(notif.type, notif.category);
                const channelNames =
                  Array.isArray(notif.channels) && notif.channels.length > 0
                    ? notif.channels.map((ch) => CHANNEL_LABELS[ch] || ch).join(' · ')
                    : 'درون‌سایتی';

                return (
                  <div
                    key={notif.id}
                    data-testid={`notification-item-${notif.id}`}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      notif.isRead
                        ? 'bg-[#F7F8FA] border-[#E4E8EE]'
                        : 'bg-[#EEF3FC]/65 border-[#D4E2FC]'
                    }`}
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {!notif.isRead && (
                          <span
                            aria-label="خوانده‌نشده"
                            className="w-2 h-2 rounded-full bg-[#1453D6] shrink-0"
                          />
                        )}
                        <h2 className="text-xs sm:text-sm font-semibold text-[#11161E]">
                          {notif.title}
                        </h2>
                      </div>
                      <p className="text-xs text-[#4A5464] leading-6">{notif.message}</p>
                      <p className="text-[11px] text-[#576071] tabular-nums-fa">
                        {CATEGORY_LABELS[cat]} · {formatPersianDate(notif.createdAt)} · کانال:{' '}
                        {channelNames}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {safeInternalLink && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!notif.isRead) void markNotificationRead(notif.id);
                            navigate(safeInternalLink);
                          }}
                          className="h-8 px-3 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-medium whitespace-nowrap transition-colors"
                        >
                          مشاهده
                        </button>
                      )}
                      {!notif.isRead && (
                        <button
                          type="button"
                          data-testid={`mark-read-${notif.id}`}
                          onClick={() => void markNotificationRead(notif.id)}
                          className="h-8 px-3 rounded-lg bg-white border border-[#E4E8EE] hover:border-[#1453D6] text-xs font-medium text-[#11161E] whitespace-nowrap transition-colors"
                        >
                          خوانده شد
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`حذف اعلان ${notif.title}`}
                        data-testid={`delete-notif-${notif.id}`}
                        onClick={() => void deleteNotification(notif.id)}
                        className="w-8 h-8 rounded-lg bg-white border border-[#E4E8EE] text-[#B42318] hover:bg-[#FEF3F2] inline-flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Preferences Sub-tab */
        <form
          onSubmit={handleSavePrefs}
          data-testid="notification-preferences-panel"
          className="space-y-6"
        >
          {/* Browser Web Push Status Card */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-white border border-[#E4E8EE] text-[#1453D6] flex items-center justify-center shrink-0">
                <MonitorSmartphone className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#11161E]">
                  وضعیت اعلان مرورگر (Web Push)
                </p>
                <p className="text-xs text-[#4A5464] leading-5">
                  {!pushSupported
                    ? 'مرورگر فعلی از نمایش اعلان‌های دسکتاپ (Web Push) پشتیبانی نمی‌کند؛ می‌توانید از اعلان درون‌سایتی، ایمیل و پیامک استفاده کنید.'
                    : pushPermission === 'granted'
                    ? 'اجازه نمایش اعلان در این مرورگر فعال است و اعلان‌های فوری به محض دریافت نمایش داده می‌شوند.'
                    : pushPermission === 'denied'
                    ? 'اجازه نمایش اعلان در تنظیمات مرورگر مسدود شده است. برای دریافت اعلان‌های Push آن را در تنظیمات سایت آزاد کنید.'
                    : 'مرورگر شما از Web Push پشتیبانی می‌کند. با فعال‌سازی، وضعیت سفارش‌ها و تخفیف‌ها به‌صورت آنی روی دستگاه نمایش داده می‌شود.'}
                </p>
              </div>
            </div>

            {pushSupported && (
              <button
                type="button"
                disabled={pushBusy || pushPermission === 'denied'}
                data-testid="enable-browser-push-btn"
                onClick={handleEnableBrowserPush}
                className={`h-9 px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  pushPermission === 'granted'
                    ? 'bg-[#ECFDF3] border border-[#ABEFC6] text-[#067647]'
                    : 'bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-50 text-white'
                }`}
              >
                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>
                  {pushBusy
                    ? 'در حال ثبت...'
                    : pushPermission === 'granted'
                    ? 'اعلان مرورگر فعال است'
                    : 'فعال‌سازی اعلان مرورگر'}
                </span>
              </button>
            )}
          </div>

          {notificationPrefsLoading ? (
            <div className="space-y-3" aria-busy="true">
              <OrderRowSkeleton />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Channels */}
              <div className="p-5 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#11161E]">کانال‌های ارسال اعلان</h2>
                  <p className="text-[11px] text-[#576071] mt-0.5">
                    تعیین کنید اعلان‌ها از چه طریقی برایتان ارسال شوند.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      key: 'inSite' as const,
                      title: 'اعلان درون‌سایتی',
                      desc: 'نمایش در زنگوله بالای صفحه و مرکز اعلان‌های حساب',
                      icon: Bell,
                    },
                    {
                      key: 'email' as const,
                      title: 'ایمیل (Resend)',
                      desc: 'ارسال فاکتور و جزئیات سفارش به نشانی ایمیل تاییدشده',
                      icon: Mail,
                    },
                    {
                      key: 'sms' as const,
                      title: 'پیامک (SMS)',
                      desc: 'ارسال اطلاع‌رسانی سریع به شماره موبایل ثبت‌شده',
                      icon: Smartphone,
                    },
                    {
                      key: 'push' as const,
                      title: 'اعلان مرورگر (Push)',
                      desc: 'نمایش اعلان دسکتاپ/موبایل در صورت پشتیبانی مرورگر',
                      icon: MonitorSmartphone,
                    },
                  ].map((item) => {
                    const IconComp = item.icon;
                    const checked = prefsDraft.channels[item.key];
                    return (
                      <label
                        key={item.key}
                        className="p-3 rounded-lg bg-white border border-[#E4E8EE] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-start gap-2.5">
                          <IconComp className="w-4 h-4 text-[#4A5464] mt-0.5 shrink-0" strokeWidth={1.5} />
                          <div>
                            <p className="text-xs font-semibold text-[#11161E]">{item.title}</p>
                            <p className="text-[11px] text-[#576071] mt-0.5">{item.desc}</p>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          data-testid={`pref-channel-${item.key}`}
                          checked={checked}
                          onChange={() => handleToggleChannel(item.key)}
                          className="w-4 h-4 accent-[#1453D6] shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Event Categories */}
              <div className="p-5 rounded-xl bg-[#F7F8FA] border border-[#E4E8EE] space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#11161E]">موضوعات و رویدادها</h2>
                  <p className="text-[11px] text-[#576071] mt-0.5">
                    انتخاب کنید در مورد کدام موضوعات پیام دریافت کنید.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      key: 'ordersAndPayments' as const,
                      title: 'سفارش‌ها و پرداخت‌ها',
                      desc: 'ثبت سفارش، پرداخت موفق/ناموفق، ارسال و تحویل کالا',
                    },
                    {
                      key: 'priceAndStock' as const,
                      title: 'کاهش قیمت و شارژ موجودی',
                      desc: 'اطلاع‌رسانی کالاهای موجودشده و کاهش قیمت محصولات نشان‌شده',
                    },
                    {
                      key: 'specialDiscounts' as const,
                      title: 'تخفیف‌های ویژه و کدهای هدیه',
                      desc: 'کمپین‌های شگفت‌انگیز و کدهای تخفیف اختصاصی',
                    },
                    {
                      key: 'reviewsAndQuestions' as const,
                      title: 'دیدگاه‌ها و پاسخ پرسش‌ها',
                      desc: 'تایید دیدگاه و ثبت پاسخ کارشناس به پرسش شما',
                    },
                    {
                      key: 'broadcasts' as const,
                      title: 'پیام‌ها و اطلاعیه‌های گروهی',
                      desc: 'اطلاعیه‌های مهم و پیام‌های عمومی فروشگاه موبایل امیر',
                    },
                  ].map((item) => {
                    const checked = prefsDraft.categories[item.key];
                    return (
                      <label
                        key={item.key}
                        className="p-3 rounded-lg bg-white border border-[#E4E8EE] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-start gap-2.5">
                          <MessageSquareText
                            className="w-4 h-4 text-[#4A5464] mt-0.5 shrink-0"
                            strokeWidth={1.5}
                          />
                          <div>
                            <p className="text-xs font-semibold text-[#11161E]">{item.title}</p>
                            <p className="text-[11px] text-[#576071] mt-0.5">{item.desc}</p>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          data-testid={`pref-category-${item.key}`}
                          checked={checked}
                          onChange={() => handleToggleCategory(item.key)}
                          className="w-4 h-4 accent-[#1453D6] shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E8EE]">
            <button
              type="submit"
              disabled={savingPrefs}
              data-testid="save-notification-preferences-btn"
              className="h-10 px-6 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
            >
              {savingPrefs ? 'در حال ذخیره...' : 'ذخیره تنظیمات اعلان'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
