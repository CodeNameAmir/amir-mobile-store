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
      className="border-t border-[#E4E8EE] dark:border-[#242E3E] bg-[#F7F8FA] dark:bg-[#10151E]"
    >
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-4">
        <div className="rounded-xl bg-white dark:bg-[#141A24] border border-[#E4E8EE] dark:border-[#242E3E] p-4 flex flex-col gap-3">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#EEF3FC] dark:bg-[#1B2B4A] border border-[#D4E2FC] dark:border-[#2C457A] text-[#1453D6] dark:text-[#93B4F5] flex items-center justify-center shrink-0">
                <GitCommitHorizontal className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h3 className="text-xs font-semibold text-[#11161E] dark:text-[#F0F4F8]">
                  کامیت فعال گیت‌هاب
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-[#F1F3F6] dark:bg-[#1C2432] border border-[#E4E8EE] dark:border-[#242E3E] text-[11px] font-medium text-[#576071] dark:text-[#8E99AA]">
                  نمایش موقت
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#4A5464] dark:text-[#B4BECC]">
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
            <div className="flex flex-col gap-2.5 pt-2 border-t border-[#EAECEF] dark:border-[#242E3E]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                {/* Commit SHA + Copy */}
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[#576071] dark:text-[#8E99AA] text-[11px]">شناسه کامیت:</span>
                  <code
                    dir="ltr"
                    data-testid="temp-commit-short-sha"
                    className="px-2 py-0.5 rounded-md bg-[#F1F3F6] dark:bg-[#1C2432] border border-[#E4E8EE] dark:border-[#242E3E] font-mono text-xs font-medium text-[#11161E] dark:text-[#F0F4F8]"
                  >
                    {vm.shortShaText}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySha}
                    aria-label="کپی شناسه کامل کامیت"
                    title={vm.fullShaText ?? undefined}
                    data-testid="temp-commit-copy-btn"
                    className="h-7 px-2 rounded-md border border-[#E4E8EE] dark:border-[#242E3E] bg-white dark:bg-[#141A24] hover:bg-[#F1F3F6] dark:hover:bg-[#1C2432] text-[#4A5464] dark:text-[#B4BECC] hover:text-[#11161E] dark:hover:text-[#F0F4F8] text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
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
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#4A5464] dark:text-[#B4BECC]">
                  <GitBranch className="w-3.5 h-3.5 text-[#576071] dark:text-[#8E99AA]" strokeWidth={1.5} />
                  <span>شاخه:</span>
                  <code dir="ltr" className="font-mono text-[#11161E] dark:text-[#F0F4F8]">
                    {vm.branchText}
                  </code>
                </div>

                {/* Repository */}
                {vm.repositoryText && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-[#4A5464] dark:text-[#B4BECC]">
                    <span>مخزن:</span>
                    <code dir="ltr" className="font-mono text-[#11161E] dark:text-[#F0F4F8]">
                      {vm.repositoryText}
                    </code>
                  </div>
                )}

                {/* Run number */}
                {vm.runNumberText && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-[#4A5464] dark:text-[#B4BECC] tabular-nums-fa">
                    <span>اجرای بیلد:</span>
                    <span className="font-medium text-[#11161E] dark:text-[#F0F4F8]">{vm.runNumberText}</span>
                  </div>
                )}

                {/* Built time */}
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#4A5464] dark:text-[#B4BECC] tabular-nums-fa">
                  <Clock className="w-3.5 h-3.5 text-[#576071] dark:text-[#8E99AA]" strokeWidth={1.5} />
                  <span>زمان بیلد:</span>
                  <span className="text-[#11161E] dark:text-[#F0F4F8]">{vm.builtAtText}</span>
                </div>

                {/* External GitHub Commit Link */}
                {vm.commitUrl && (
                  <a
                    href={vm.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="temp-commit-github-link"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1453D6] dark:text-[#93B4F5] hover:underline sm:ms-auto"
                  >
                    <span>مشاهده کامیت در گیت‌هاب</span>
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </a>
                )}
              </div>

              {(vm.commitMessageText || vm.commitAuthorText || vm.commitDateText) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#576071] dark:text-[#8E99AA] bg-[#F7F8FA] dark:bg-[#10151E] rounded-lg px-3 py-2 border border-[#EAECEF] dark:border-[#242E3E]">
                  {vm.commitMessageText && (
                    <span className="text-[#11161E] dark:text-[#F0F4F8] font-medium break-words leading-5">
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
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAECEF] dark:border-[#242E3E] text-[11px] text-[#4A5464] dark:text-[#B4BECC]">
              <div className="flex items-center gap-2 min-w-0">
                <Info className="w-4 h-4 text-[#576071] dark:text-[#8E99AA] shrink-0" strokeWidth={1.5} />
                <span>
                  در این پیش‌نمایش شناسه کامیت گیت‌هاب تزریق نشده است؛ پس از بیلد در GitHub Actions، شناسه و لینک کامیت در اینجا نمایش داده می‌شود.
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-[#576071] dark:text-[#8E99AA] tabular-nums-fa shrink-0">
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
