export interface WebhookForwardResult {
  ok: boolean;
  status: number;
  redirected: boolean;
  finalUrl: string;
  bodyText: string;
  parsedJson: Record<string, unknown> | null;
  error?: string;
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Posts JSON/text payloads to external webhooks (including Google Apps Script Web Apps
 * that respond with 302 redirects and return empty, plain-text, HTML, or JSON bodies).
 */
export async function postToContactWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>,
  options?: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    maxRedirects?: number;
  },
): Promise<WebhookForwardResult> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 10_000;
  const maxRedirects = options?.maxRedirects ?? 5;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let currentUrl = webhookUrl;
  let currentMethod: 'POST' | 'GET' = 'POST';
  let currentBody: string | undefined = JSON.stringify(payload);
  let redirected = false;

  try {
    let response: Response | null = null;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const headers: Record<string, string> =
        currentMethod === 'POST'
          ? { 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*' }
          : { Accept: 'application/json, text/plain, */*' };

      response = await fetchFn(currentUrl, {
        method: currentMethod,
        headers,
        body: currentMethod === 'POST' ? currentBody : undefined,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get('location');
        if (!location) {
          return {
            ok: false,
            status: response.status,
            redirected,
            finalUrl: currentUrl,
            bodyText: '',
            parsedJson: null,
            error: `Webhook returned redirect HTTP ${response.status} without a Location header.`,
          };
        }

        const nextUrl = new URL(location, currentUrl).toString();
        if (nextUrl.includes('accounts.google.com')) {
          return {
            ok: false,
            status: response.status,
            redirected: true,
            finalUrl: nextUrl,
            bodyText: '',
            parsedJson: null,
            error: 'Google Apps Script webhook redirected to sign-in. Deploy the web app with access set to "Anyone".',
          };
        }

        // Google Apps Script executes doPost() on the initial POST and returns 302
        // to script.googleusercontent.com/macros/echo which must be fetched via GET.
        if (response.status === 301 || response.status === 302 || response.status === 303) {
          currentMethod = 'GET';
          currentBody = undefined;
        }
        currentUrl = nextUrl;
        redirected = true;
        continue;
      }

      break;
    }

    if (!response) {
      return {
        ok: false,
        status: 0,
        redirected,
        finalUrl: currentUrl,
        bodyText: '',
        parsedJson: null,
        error: 'Webhook did not return a response.',
      };
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: '',
        parsedJson: null,
        error: `Webhook exceeded maximum redirect limit (${maxRedirects}).`,
      };
    }

    let bodyText = '';
    try {
      bodyText = (await response.text()).trim();
    } catch {
      bodyText = '';
    }

    let parsedJson: Record<string, unknown> | null = null;
    if (bodyText.startsWith('{')) {
      try {
        const parsed = JSON.parse(bodyText);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          parsedJson = parsed as Record<string, unknown>;
        }
      } catch {
        // Non-JSON or malformed JSON response from webhook; keep raw bodyText safely
      }
    }

    const redirectedToGoogleLogin =
      currentUrl.includes('accounts.google.com') ||
      bodyText.toLowerCase().includes('accounts.google.com/servicelogin');

    if (redirectedToGoogleLogin) {
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: bodyText.slice(0, 200),
        parsedJson,
        error: 'Google Apps Script webhook redirected to sign-in. Deploy the web app with access set to "Anyone".',
      };
    }

    if (!response.ok) {
      const jsonErr =
        parsedJson && typeof parsedJson.error === 'string' ? parsedJson.error : '';
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: bodyText.slice(0, 300),
        parsedJson,
        error: jsonErr || `Webhook returned HTTP ${response.status}.`,
      };
    }

    if (
      parsedJson &&
      (parsedJson.ok === false || parsedJson.status === 'error' || parsedJson.result === 'error')
    ) {
      const msg =
        (typeof parsedJson.error === 'string' && parsedJson.error) ||
        (typeof parsedJson.message === 'string' && parsedJson.message) ||
        'Webhook reported an error.';
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: bodyText.slice(0, 300),
        parsedJson,
        error: msg,
      };
    }

    return {
      ok: true,
      status: response.status,
      redirected,
      finalUrl: currentUrl,
      bodyText: bodyText.slice(0, 500),
      parsedJson,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      redirected,
      finalUrl: currentUrl,
      bodyText: '',
      parsedJson: null,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}
