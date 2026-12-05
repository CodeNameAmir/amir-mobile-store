import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Share2,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  UserX,
} from 'lucide-react';
import { SkeletonBox } from '../components/Skeleton';
import { EmptyState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import { authApi } from '../lib/authApi';
import type { PublicUserProfile } from '../types/store';
import { normalizeUsername, validateUsername } from '../utils/authLogic';
import { formatPersianDate } from '../utils/storeLogic';

interface PublicProfilePageProps {
  username: string;
}

export const PublicProfilePage: React.FC<PublicProfilePageProps> = ({ username }) => {
  const { user, buildHref, handleLinkClick, showToast, numeralMode } = useStore();
  const normalized = normalizeUsername(username);
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'username' | 'link' | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setProfile(null);

    const validation = validateUsername(normalized);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'فرمت نام کاربری معتبر نیست.');
      setLoading(false);
      return;
    }

    authApi
      .getPublicProfile(validation.normalized)
      .then((res) => {
        if (!active) return;
        setProfile(res.profile);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'پروفایل مورد نظر یافت نشد.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [normalized]);

  const isOwnProfile = Boolean(user?.username && profile && user.username === profile.username);

  const handleCopy = async (type: 'username' | 'link') => {
    if (!profile) return;
    const text =
      type === 'username'
        ? `@${profile.username}`
        : `${window.location.origin}/u/${profile.username}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      showToast(
        type === 'username' ? 'نام کاربری در حافظه کپی شد.' : 'لینک پروفایل عمومی در حافظه کپی شد.',
        'success'
      );
      window.setTimeout(() => setCopiedType(null), 2200);
    } catch {
      showToast(text, 'info');
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 lg:px-8 py-12" aria-busy="true">
        <div className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8 space-y-6">
          <div className="flex items-center gap-5">
            <SkeletonBox className="w-20 h-20 rounded-xl shrink-0" />
            <div className="space-y-3 flex-1">
              <SkeletonBox className="h-6 w-48 rounded-lg" />
              <SkeletonBox className="h-4 w-32 rounded-lg" />
            </div>
          </div>
          <SkeletonBox className="h-24 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!profile || errorMsg) {
    return (
      <div className="max-w-2xl mx-auto px-4 lg:px-8 py-12 sm:py-16">
        <EmptyState
          icon={<UserX className="w-7 h-7" strokeWidth={1.5} />}
          title="پروفایل کاربری یافت نشد"
          description={errorMsg || `کاربری با شناسه @${normalized} در فروشگاه موبایل امیر ثبت نشده است.`}
          actionLabel="مشاهده محصولات فروشگاه"
          actionHref="/catalog"
          secondaryLabel="بازگشت به صفحه اصلی"
          secondaryHref="/"
          testId="public-profile-not-found"
        />
      </div>
    );
  }

  const joinedLabel = formatPersianDate(profile.memberSince, numeralMode);

  return (
    <div className="max-w-3xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <section
        data-testid="public-profile-card"
        className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] overflow-hidden"
      >
        <div className="h-24 sm:h-28 bg-[#13171F] border-b border-[#232936]" />
        <div className="px-6 sm:px-8 pb-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="-mt-14 sm:-mt-16 w-24 h-24 rounded-2xl bg-white dark:bg-[#141A24] p-1.5 border border-[#E4E8EE] dark:border-[#242E3E] shrink-0">
                <div className="w-full h-full rounded-xl bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2A4270] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center overflow-hidden">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserCheck className="w-9 h-9" strokeWidth={1.5} />
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                    {profile.fullName}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#ECFDF3] dark:bg-[#052E1C] text-[#067647] dark:text-[#6CE9A6] border border-[#ABEFC6] dark:border-[#0B5E39] text-[11px] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{profile.role === 'admin' ? 'مدیر فروشگاه امیر' : 'عضو تاییدشده'}</span>
                  </span>
                </div>
                <p
                  dir="ltr"
                  data-testid="public-profile-username"
                  className="text-sm font-mono font-medium text-[#1453D6] dark:text-[#93B4F5] text-right"
                >
                  @{profile.username}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy('username')}
                className="min-h-[40px] px-3.5 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#E4E8EE] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {copiedType === 'username' ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                ) : (
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
                <span>کپی نام کاربری</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('link')}
                className="min-h-[40px] px-3.5 rounded-lg bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {copiedType === 'link' ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                ) : (
                  <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
                <span>اشتراک‌گذاری پروفایل</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E4E8EE] dark:border-[#242E3E]">
            <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] space-y-1">
              <p className="text-[11px] font-medium text-[#4A5464] dark:text-[#B4BECC] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#1453D6] dark:text-[#93B4F5]" strokeWidth={1.5} />
                <span>تاریخ عضویت</span>
              </p>
              <p className="text-sm font-semibold text-[#11161E] dark:text-[#F0F4F8] tabular-nums">
                {joinedLabel || 'عضو فروشگاه'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#10151E] border border-[#E4E8EE] dark:border-[#242E3E] space-y-1">
              <p className="text-[11px] font-medium text-[#4A5464] dark:text-[#B4BECC]">
                حریم خصوصی پروفایل عمومی
              </p>
              <p className="text-xs text-[#11161E] dark:text-[#F0F4F8] leading-6">
                اطلاعات تماس، ایمیل، نشانی‌ها و سوابق سفارش در صفحه عمومی نمایش داده نمی‌شوند.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="min-h-[44px] px-4 rounded-lg bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#E4E8EE] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-xs font-medium inline-flex items-center justify-center gap-1.5 w-full sm:w-auto transition-colors"
            >
              <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
              <span>ورود به کاتالوگ محصولات</span>
            </a>

            {isOwnProfile && (
              <a
                href={buildHref('/account')}
                onClick={(e) => handleLinkClick(e, '/account')}
                className="min-h-[44px] px-4 rounded-lg bg-[#13171F] dark:bg-[#1B2B4A] hover:bg-[#1453D6] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 w-full sm:w-auto transition-colors"
              >
                <span>مدیریت نام کاربری در پنل حساب</span>
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
