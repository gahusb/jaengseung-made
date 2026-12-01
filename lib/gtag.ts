export const GA_ID = 'G-WG77RNHXRK';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare global { interface Window { gtag?: (...args: any[]) => void } }

export function trackEvent(
  eventName: string,
  params?: Record<string, string | number>,
) {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

/** CTA 클릭 추적 */
export function trackCTAClick(label: string, page?: string) {
  trackEvent('cta_click', {
    event_category: 'engagement',
    event_label: label,
    page_location: page || (typeof window !== 'undefined' ? window.location.pathname : ''),
  });
}
