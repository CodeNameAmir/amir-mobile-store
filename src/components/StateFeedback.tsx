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
      className="bento-card p-8 sm:p-12 text-center space-y-5"
    >
      <div className="w-16 h-16 rounded-3xl bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center mx-auto">
        {icon}
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base sm:text-xl font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] max-w-md mx-auto leading-6">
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
                className="btn-primary min-h-[44px] px-6 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                {actionLabel}
              </button>
            ) : actionHref ? (
              <a
                href={buildHref(actionHref)}
                onClick={(e) => handleLinkClick(e, actionHref)}
                className="btn-primary min-h-[44px] px-6 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                {actionLabel}
              </a>
            ) : null)}
          {secondaryLabel && secondaryHref && (
            <a
              href={buildHref(secondaryHref)}
              onClick={(e) => handleLinkClick(e, secondaryHref)}
              className="min-h-[44px] px-6 rounded-full bg-[#EBEDF1] dark:bg-[#151B28] hover:bg-[#E2E5EB] dark:hover:bg-[#1E2638] text-[#0A0D14] dark:text-[#F4F6FB] text-xs sm:text-sm font-semibold inline-flex items-center transition-colors"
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
      className="bento-card border-[#FECDCA] dark:border-[#7A271A] p-8 sm:p-12 text-center space-y-5"
    >
      <div className="w-14 h-14 rounded-2xl bg-[#FEF3F2] dark:bg-[#3A1717] text-[#B42318] dark:text-[#FDA29B] flex items-center justify-center mx-auto">
        <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-base sm:text-xl font-extrabold text-[#0A0D14] dark:text-[#F4F6FB]">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#3E4756] dark:text-[#A8B2C5] max-w-md mx-auto leading-6">
          {message}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="btn-primary min-h-[44px] px-6 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
            <span>{retryLabel}</span>
          </button>
        )}
        <a
          href={buildHref(homeHref)}
          onClick={(e) => handleLinkClick(e, homeHref)}
          className="min-h-[44px] px-6 rounded-full bg-[#EBEDF1] dark:bg-[#151B28] hover:bg-[#E2E5EB] dark:hover:bg-[#1E2638] text-[#0A0D14] dark:text-[#F4F6FB] text-xs sm:text-sm font-semibold inline-flex items-center transition-colors"
        >
          بازگشت به صفحه اصلی
        </a>
      </div>
    </div>
  );
};
