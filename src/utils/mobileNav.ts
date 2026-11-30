import { toPersianDigits } from './storeLogic';

export type MobileTabId = 'home' | 'categories' | 'cart' | 'account';

/**
 * Resolves which mobile bottom-navigation tab should appear active for a route.
 */
export function resolveActiveMobileTab(route: { page: string; [key: string]: unknown }): MobileTabId {
  switch (route.page) {
    case 'cart':
    case 'checkout':
    case 'order-confirmed':
      return 'cart';
    case 'account':
    case 'tracking':
    case 'public-profile':
      return 'account';
    case 'catalog':
    case 'compare':
    case 'product':
      return 'categories';
    default:
      return 'home';
  }
}

/**
 * Returns remaining seconds in a repeating 6-hour incredible-offers window
 * so the countdown is always positive and steady across sessions.
 */
export function getDailyOfferRemainingSeconds(nowMs = Date.now()): number {
  const windowSeconds = 6 * 60 * 60; // 6 hours
  const elapsedInWindow = Math.floor(Math.max(0, nowMs) / 1000) % windowSeconds;
  const remaining = windowSeconds - elapsedInWindow;
  return remaining > 0 ? remaining : windowSeconds;
}

/**
 * Formats seconds into two-digit Persian hour/minute/second parts for the
 * Digikala-style incredible-offers timer.
 */
export function formatOfferCountdownParts(totalSeconds: number): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;

  const pad = (n: number) => toPersianDigits(String(n).padStart(2, '0'));
  return {
    hours: pad(hrs),
    minutes: pad(mins),
    seconds: pad(secs),
  };
}
