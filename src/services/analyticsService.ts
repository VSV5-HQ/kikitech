import firebaseConfig from '../../firebase-applet-config.json';

export type CookieConsentStatus = 'accepted' | 'essential' | null;

const CONSENT_STORAGE_KEY = 'kiki_cookie_consent';
const MAX_ERROR_REPORTS_PER_SESSION = 8;

let analyticsInitialized = false;
let errorMonitorInstalled = false;
let errorReportCount = 0;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function getMeasurementId(): string {
  const envId = (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();
  if (envId) return envId;
  return (firebaseConfig.measurementId || '').trim();
}

export function getCookieConsent(): CookieConsentStatus {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'essential') return val;
  } catch {
    // ignore storage restriction
  }
  return null;
}

export function setCookieConsent(status: 'accepted' | 'essential'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, status);
  } catch {
    // ignore
  }
  if (status === 'accepted') {
    initConsentAnalytics();
  }
}

export function clearCookieConsent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function initConsentAnalytics(): void {
  if (typeof window === 'undefined' || analyticsInitialized) return;
  if (getCookieConsent() !== 'accepted') return;

  const measurementId = getMeasurementId();
  if (!measurementId) return;

  analyticsInitialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    anonymize_ip: true,
    send_page_view: true,
  });

  if (!document.getElementById('kiki-ga4-script')) {
    const script = document.createElement('script');
    script.id = 'kiki-ga4-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }
}

export function trackActivityEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window === 'undefined') return;
  if (getCookieConsent() !== 'accepted') return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params || {});
  }
}

export function trackPageView(pagePath: string, pageTitle: string): void {
  if (typeof window === 'undefined') return;
  if (getCookieConsent() !== 'accepted') return;
  const measurementId = getMeasurementId();
  if (measurementId && typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', {
      page_path: pagePath,
      page_title: pageTitle,
    });
  }
}

export function reportClientError(
  type: string,
  err: unknown,
  route?: string,
): void {
  if (typeof window === 'undefined') return;
  if (errorReportCount >= MAX_ERROR_REPORTS_PER_SESSION) return;
  errorReportCount += 1;

  const message =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unknown client error';
  const stack = err instanceof Error && err.stack ? err.stack : '';

  try {
    void fetch('/api/telemetry/error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        type,
        message: message.slice(0, 500),
        route: (route || window.location.pathname).slice(0, 200),
        stack: stack.slice(0, 1000),
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          console.warn('[TELEMETRY_API_ERROR]', {
            endpoint: '/api/telemetry/error',
            status: res.status,
            bodyPreview: text.slice(0, 120),
          });
        }
      })
      .catch((fetchErr) => {
        console.warn('[TELEMETRY_NETWORK_ERROR]', {
          endpoint: '/api/telemetry/error',
          error: fetchErr instanceof Error ? fetchErr.message : String(fetchErr),
        });
      });
  } catch (err) {
    console.warn('[TELEMETRY_SETUP_ERROR]', err);
  }
}

export function installGlobalErrorMonitor(): () => void {
  if (typeof window === 'undefined' || errorMonitorInstalled) {
    return () => {};
  }
  errorMonitorInstalled = true;

  const onError = (ev: ErrorEvent) => {
    reportClientError('window_error', ev.error || ev.message || 'Script error');
  };

  const onRejection = (ev: PromiseRejectionEvent) => {
    reportClientError('unhandled_rejection', ev.reason || 'Unhandled promise rejection');
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    errorMonitorInstalled = false;
  };
}
