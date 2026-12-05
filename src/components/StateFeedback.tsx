import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  secondaryHref?: string;
  testId?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  secondaryLabel,
  secondaryHref,
  testId,
}) => {
  const { buildHref, handleLinkClick } = useStore();

  return (
    <div
      data-testid={testId}
      className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#E4E8EE] dark:border-[#242E3E] p-8 sm:p-10 text-center space-y-4"
    >
      <div className="w-14 h-14 rounded-2xl bg-[#F1F3F6] dark:bg-[#1C2432] text-[#4A5464] dark:text-[#B4BECC] flex items-center justify-center mx-auto">
        {icon}
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base sm:text-lg font-semibold text-[#11161E] dark:text-[#F0F4F8]">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] max-w-md mx-auto leading-6">
          {description}
        </p>
      </div>
      {(actionLabel || secondaryLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {actionLabel &&
            (onAction ? (
              <button
                type="button"
                onClick={onAction}
                className="min-h-[44px] px-5 rounded-xl bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                {actionLabel}
              </button>
            ) : actionHref ? (
              <a
                href={buildHref(actionHref)}
                onClick={(e) => handleLinkClick(e, actionHref)}
                className="min-h-[44px] px-5 rounded-xl bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                {actionLabel}
              </a>
            ) : null)}
          {secondaryLabel && secondaryHref && (
            <a
              href={buildHref(secondaryHref)}
              onClick={(e) => handleLinkClick(e, secondaryHref)}
              className="min-h-[44px] px-5 rounded-xl bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#EAECEF] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
            >
              {secondaryLabel}
            </a>
          )}
        </div>
      )}
    </div>
  );
};

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  homeHref?: string;
  testId?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'خطا در دریافت اطلاعات',
  message,
  onRetry,
  retryLabel = 'تلاش مجدد',
  homeHref = '/',
  testId,
}) => {
  const { buildHref, handleLinkClick } = useStore();

  return (
    <div
      role="alert"
      data-testid={testId}
      className="bg-white dark:bg-[#141A24] rounded-2xl border border-[#FECDCA] dark:border-[#7A271A] p-8 sm:p-10 text-center space-y-4"
    >
      <div className="w-12 h-12 rounded-xl bg-[#FEF3F2] dark:bg-[#3A1717] text-[#B42318] dark:text-[#FDA29B] flex items-center justify-center mx-auto">
        <AlertTriangle className="w-6 h-6" strokeWidth={1.5} />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base sm:text-lg font-semibold text-[#11161E] dark:text-[#F0F4F8]">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#4A5464] dark:text-[#B4BECC] max-w-md mx-auto leading-6">
          {message}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] px-5 rounded-xl bg-[#1453D6] hover:bg-[#0F44B5] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
            <span>{retryLabel}</span>
          </button>
        )}
        <a
          href={buildHref(homeHref)}
          onClick={(e) => handleLinkClick(e, homeHref)}
          className="min-h-[44px] px-5 rounded-xl bg-[#F1F3F6] dark:bg-[#1C2432] hover:bg-[#EAECEF] dark:hover:bg-[#253042] text-[#11161E] dark:text-[#F0F4F8] text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
        >
          بازگشت به صفحه اصلی
        </a>
      </div>
    </div>
  );
};
