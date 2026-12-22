import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  onClick?: () => void;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({ items, className = '' }) => {
  const { buildHref, handleLinkClick } = useStore();
  if (!items || items.length === 0) return null;

  return (
    <nav
      aria-label="مسیر صفحه"
      className={`inline-flex items-center gap-1.5 text-xs text-[#63666E] dark:text-[#8C919C] overflow-x-auto whitespace-nowrap px-3.5 py-1.5 rounded-full bg-white/80 dark:bg-[#111114]/80 border border-[#111114]/[0.06] dark:border-white/[0.07] max-w-full ${className}`}
    >
      <ol className="flex items-center gap-1.5 min-w-0">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li
              key={`${item.label}-${idx}`}
              className={`flex items-center gap-1.5 ${isLast ? 'min-w-0' : 'shrink-0'}`}
            >
              {idx > 0 && (
                <ChevronLeft
                  className="w-3.5 h-3.5 text-[#8A94A6] dark:text-[#6E788A] shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              )}
              {isLast || (!item.href && !item.onClick) ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={
                    isLast
                      ? 'font-medium text-[#111114] dark:text-[#F8F9FA] truncate max-w-[200px] sm:max-w-[380px]'
                      : 'text-[#63666E] dark:text-[#8C919C] shrink-0'
                  }
                >
                  {item.label}
                </span>
              ) : item.href ? (
                <a
                  href={buildHref(item.href)}
                  onClick={(e) => {
                    if (item.onClick) {
                      if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        item.onClick();
                      }
                      return;
                    }
                    handleLinkClick(e, item.href!);
                  }}
                  className="hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors shrink-0 py-0.5"
                >
                  {item.label}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={item.onClick}
                  className="hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors shrink-0 py-0.5"
                >
                  {item.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
