declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let activeAnalyticsId = '';

export function isValidGaMeasurementId(id: string): boolean {
  return /^(G-[A-Z0-9]+|UA-\d+-\d+|AW-[A-Z0-9]+)$/i.test(id.trim());
}

export function initGoogleAnalytics(measurementId?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const cleanId = String(measurementId || '').trim().toUpperCase();
  if (!cleanId || !isValidGaMeasurementId(cleanId) || cleanId === activeAnalyticsId) {
    return;
  }

  activeAnalyticsId = cleanId;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }
  window.gtag('js', new Date());
  window.gtag('config', cleanId, { send_page_view: false });

  const scriptId = `ga4-script-${cleanId}`;
  if (!document.getElementById(scriptId)) {
    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`;
    document.head.appendChild(script);
  }
}

export function trackPageView(path: string, title: string): void {
  if (typeof window === 'undefined' || !activeAnalyticsId || typeof window.gtag !== 'function') {
    return;
  }
  window.gtag('event', 'page_view', {
    page_path: path,
    page_title: title,
    page_location: window.location.href,
  });
}

export function trackEcommerceEvent(
  eventName: 'view_item' | 'add_to_cart' | 'begin_checkout' | 'purchase' | 'search',
  params: Record<string, unknown>
): void {
  if (typeof window === 'undefined' || !activeAnalyticsId || typeof window.gtag !== 'function') {
    return;
  }
  window.gtag('event', eventName, params);
}
