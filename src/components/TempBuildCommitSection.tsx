/**
 * TEMPORARY COMPONENT: Displays the active GitHub commit / build metadata.
 * Safe to remove in the future by deleting this file and removing <TempBuildCommitSection /> from Footer.tsx.
 */
import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  Info,
} from 'lucide-react';
import { getBuildCommitViewModel, getCurrentBuildInfo } from '../utils/buildInfo';

export const TempBuildCommitSection: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const vm = useMemo(() => {
    const info = getCurrentBuildInfo();
    return getBuildCommitViewModel(info);
  }, []);

  const handleCopySha = async () => {
    if (!vm.fullShaText) return;
    try {
      await navigator.clipboard.writeText(vm.fullShaText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  return (
    <section
      aria-label="اطلاعات کامیت گیت‌هاب"
      data-testid="temp-github-commit-section"
      className="border-t border-[#E2E5EB] dark:border-[#1E2638] bg-[#F4F5F7] dark:bg-[#0D111A]"
    >
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-4">
        <div className="rounded-xl bg-white dark:bg-[#0F131C] border border-[#E2E5EB] dark:border-[#1E2638] p-4 flex flex-col gap-3">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] dark:bg-[#1E1B4B] border border-[#D4E2FC] dark:border-[#2C457A] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
                <GitCommitHorizontal className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h3 className="text-xs font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
                  کامیت فعال گیت‌هاب
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-[#EBEDF1] dark:bg-[#151B28] border border-[#E2E5EB] dark:border-[#1E2638] text-[11px] font-medium text-[#5C6678] dark:text-[#828FA6]">
                  نمایش موقت
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#3E4756] dark:text-[#A8B2C5]">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  vm.isLiveCommit ? 'bg-[#067647] dark:bg-[#6CE9A6]' : 'bg-[#8A94A6]'
                }`}
                aria-hidden="true"
              />
              <span>{vm.sourceLabel}</span>
            </div>
          </div>

          {/* Commit Details or Fallback Notice */}
          {vm.isLiveCommit ? (
            <div className="flex flex-col gap-2.5 pt-2 border-t border-[#E2E5EB] dark:border-[#1E2638]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                {/* Commit SHA + Copy */}
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[#5C6678] dark:text-[#828FA6] text-[11px]">شناسه کامیت:</span>
                  <code
                    dir="ltr"
                    data-testid="temp-commit-short-sha"
                    className="px-2 py-0.5 rounded-md bg-[#EBEDF1] dark:bg-[#151B28] border border-[#E2E5EB] dark:border-[#1E2638] font-mono text-xs font-medium text-[#0A0D14] dark:text-[#F4F6FB]"
                  >
                    {vm.shortShaText}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySha}
                    aria-label="کپی شناسه کامل کامیت"
                    title={vm.fullShaText ?? undefined}
                    data-testid="temp-commit-copy-btn"
                    className="h-7 px-2 rounded-md border border-[#E2E5EB] dark:border-[#1E2638] bg-white dark:bg-[#0F131C] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] text-[#3E4756] dark:text-[#A8B2C5] hover:text-[#0A0D14] dark:hover:text-[#F4F6FB] text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#067647] dark:text-[#6CE9A6]" strokeWidth={1.5} />
                        <span className="text-[#067647] dark:text-[#6CE9A6]">کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>کپی</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Branch */}
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#3E4756] dark:text-[#A8B2C5]">
                  <GitBranch className="w-3.5 h-3.5 text-[#5C6678] dark:text-[#828FA6]" strokeWidth={1.5} />
                  <span>شاخه:</span>
                  <code dir="ltr" className="font-mono text-[#0A0D14] dark:text-[#F4F6FB]">
                    {vm.branchText}
                  </code>
                </div>

                {/* Repository */}
                {vm.repositoryText && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-[#3E4756] dark:text-[#A8B2C5]">
                    <span>مخزن:</span>
                    <code dir="ltr" className="font-mono text-[#0A0D14] dark:text-[#F4F6FB]">
                      {vm.repositoryText}
                    </code>
                  </div>
                )}

                {/* Run number */}
                {vm.runNumberText && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-[#3E4756] dark:text-[#A8B2C5] tabular-nums-fa">
                    <span>اجرای بیلد:</span>
                    <span className="font-medium text-[#0A0D14] dark:text-[#F4F6FB]">{vm.runNumberText}</span>
                  </div>
                )}

                {/* Built time */}
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#3E4756] dark:text-[#A8B2C5] tabular-nums-fa">
                  <Clock className="w-3.5 h-3.5 text-[#5C6678] dark:text-[#828FA6]" strokeWidth={1.5} />
                  <span>زمان بیلد:</span>
                  <span className="text-[#0A0D14] dark:text-[#F4F6FB]">{vm.builtAtText}</span>
                </div>

                {/* External GitHub Commit Link */}
                {vm.commitUrl && (
                  <a
                    href={vm.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="temp-commit-github-link"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline sm:ms-auto"
                  >
                    <span>مشاهده کامیت در گیت‌هاب</span>
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </a>
                )}
              </div>

              {(vm.commitMessageText || vm.commitAuthorText || vm.commitDateText) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5C6678] dark:text-[#828FA6] bg-[#F4F5F7] dark:bg-[#0D111A] rounded-lg px-3 py-2 border border-[#E2E5EB] dark:border-[#1E2638]">
                  {vm.commitMessageText && (
                    <span className="text-[#0A0D14] dark:text-[#F4F6FB] font-medium break-words leading-5">
                      پیام کامیت: {vm.commitMessageText}
                    </span>
                  )}
                  {vm.commitAuthorText && <span>نویسنده: {vm.commitAuthorText}</span>}
                  {vm.commitDateText && (
                    <span className="tabular-nums-fa">تاریخ کامیت: {vm.commitDateText}</span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E5EB] dark:border-[#1E2638] text-[11px] text-[#3E4756] dark:text-[#A8B2C5]">
              <div className="flex items-center gap-2 min-w-0">
                <Info className="w-4 h-4 text-[#5C6678] dark:text-[#828FA6] shrink-0" strokeWidth={1.5} />
                <span>
                  در این پیش‌نمایش شناسه کامیت گیت‌هاب تزریق نشده است؛ پس از بیلد در GitHub Actions، شناسه و لینک کامیت در اینجا نمایش داده می‌شود.
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-[#5C6678] dark:text-[#828FA6] tabular-nums-fa shrink-0">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>زمان بیلد: {vm.builtAtText}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
