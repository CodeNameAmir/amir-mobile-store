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
        <div className="bento-card p-8 space-y-6">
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
        className="bento-card overflow-hidden"
      >
        <div className="h-24 sm:h-28 bg-[#13171F] border-b border-[#232936]" />
        <div className="px-6 sm:px-8 pb-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="-mt-14 sm:-mt-16 w-24 h-24 rounded-2xl bg-white dark:bg-[#111114] p-1.5 border border-[#E4E6EB] dark:border-[#27272A] shrink-0">
                <div className="w-full h-full rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)] dark:text-[var(--accent)] flex items-center justify-center overflow-hidden">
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
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#111114] dark:text-[#F8F9FA]">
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
                  className="text-sm font-mono font-medium text-[var(--accent)] dark:text-[var(--accent)] text-right"
                >
                  @{profile.username}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy('username')}
                className="min-h-[40px] px-3.5 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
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
                className="min-h-[40px] px-3.5 rounded-full btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E4E6EB] dark:border-[#27272A]">
            <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-1">
              <p className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--accent)] dark:text-[var(--accent)]" strokeWidth={1.5} />
                <span>تاریخ عضویت</span>
              </p>
              <p className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA] tabular-nums">
                {joinedLabel || 'عضو فروشگاه'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] space-y-1">
              <p className="text-[11px] font-medium text-[#3F3F46] dark:text-[#B4B8C2]">
                حریم خصوصی پروفایل عمومی
              </p>
              <p className="text-xs text-[#111114] dark:text-[#F8F9FA] leading-6">
                اطلاعات تماس، ایمیل، نشانی‌ها و سوابق سفارش در صفحه عمومی نمایش داده نمی‌شوند.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={buildHref('/catalog')}
              onClick={(e) => handleLinkClick(e, '/catalog')}
              className="min-h-[44px] px-4 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] text-[#111114] dark:text-[#F8F9FA] text-xs font-medium inline-flex items-center justify-center gap-1.5 w-full sm:w-auto transition-colors"
            >
              <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
              <span>ورود به کاتالوگ محصولات</span>
            </a>

            {isOwnProfile && (
              <a
                href={buildHref('/account')}
                onClick={(e) => handleLinkClick(e, '/account')}
                className="min-h-[44px] px-4 rounded-lg bg-[#13171F] dark:bg-[var(--accent-soft)] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 w-full sm:w-auto transition-colors"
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
