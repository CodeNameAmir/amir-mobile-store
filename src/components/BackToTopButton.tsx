import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export const BackToTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      data-testid="back-to-top-btn"
      aria-label="بازگشت به بالای صفحه"
      title="بازگشت به بالای صفحه"
      className="ui-tray-enter btn-tap fixed bottom-[78px] md:bottom-5 left-3.5 md:left-5 z-40 h-11 md:h-10 min-w-[44px] px-3 md:px-3.5 rounded-full md:rounded-lg bg-[#13171F]/90 dark:bg-[#1C2432]/95 hover:bg-[#1453D6] dark:hover:bg-[#1453D6] hover:-translate-y-0.5 text-white border border-white/10 dark:border-[#2E3A4E] text-xs font-medium shadow-md inline-flex items-center justify-center gap-2 no-print"
    >
      <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
      <span className="hidden sm:inline">بازگشت به بالا</span>
    </button>
  );
};
