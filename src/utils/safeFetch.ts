export class ApiResponseError extends Error {
  readonly url: string;
  readonly status: number;
  readonly responseTextPreview?: string;

  constructor(message: string, url: string, status: number, responseTextPreview?: string) {
    super(message);
    this.name = 'ApiResponseError';
    this.url = url;
    this.status = status;
    this.responseTextPreview = responseTextPreview;
  }
}

export interface SafeJsonParseResult<T = unknown> {
  ok: boolean;
  data: T | null;
  rawText: string;
  errorMessage?: string;
}

function looksLikeHtml(text: string, contentType: string): boolean {
  const ct = contentType.toLowerCase();
  const trimmed = text.trimStart().toLowerCase();
  return (
    ct.includes('text/html') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html')
  );
}

function extractErrorMessage(parsed: unknown): string | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.error === 'string' && obj.error.trim()) return obj.error.trim();
  if (typeof obj.message === 'string' && obj.message.trim()) return obj.message.trim();
  return null;
}

function describeHttpFailure(status: number, statusText: string, endpointUrl: string): string {
  const base = `${endpointUrl} returned HTTP ${status}${statusText ? ` (${statusText})` : ''}`;
  switch (status) {
    case 400:
      return `Invalid request sent to ${endpointUrl} (HTTP 400). Please verify your input.`;
    case 401:
      return `Authentication or API authorization failed for ${endpointUrl} (HTTP 401).`;
    case 403:
      return `Access denied by ${endpointUrl} (HTTP 403). Check origin or permission settings.`;
    case 404:
      return `API endpoint ${endpointUrl} was not found (HTTP 404). Verify Cloudflare Pages Functions deployment.`;
    case 405:
      return `Method not allowed on ${endpointUrl} (HTTP 405). Verify the backend API handler is deployed.`;
    case 429:
      return `Rate limit exceeded on ${endpointUrl} (HTTP 429). Please wait a moment and try again.`;
    case 500:
      return `Server error occurred inside ${endpointUrl} (HTTP 500). Please try again shortly.`;
    case 502:
    case 503:
    case 504:
      return `Service temporarily unavailable at ${endpointUrl} (HTTP ${status}). Please try again shortly.`;
    default:
      return `Request to ${base} failed.`;
  }
}

/**
 * Safely parses a Response object by inspecting status, Content-Type, and raw text
 * before calling JSON.parse—preventing "Unexpected end of JSON input" crashes.
 */
export async function parseResponseSafely<T = unknown>(
  response: Response,
  endpointUrl: string,
): Promise<SafeJsonParseResult<T>> {
  const contentType = response.headers.get('content-type') || '';
  let rawText = '';

  try {
    rawText = await response.text();
  } catch (readErr) {
    const msg = `Failed to read response body from ${endpointUrl} (HTTP ${response.status}).`;
    console.error('[API_READ_ERROR]', {
      endpoint: endpointUrl,
      status: response.status,
      error: readErr instanceof Error ? readErr.message : String(readErr),
    });
    return { ok: false, data: null, rawText: '', errorMessage: msg };
  }

  const trimmed = rawText.trim();

  if (!trimmed) {
    const msg = response.ok
      ? `The server returned an empty response from ${endpointUrl}. Please try again.`
      : `${describeHttpFailure(response.status, response.statusText, endpointUrl)} The server returned an empty response.`;
    console.error('[API_EMPTY_RESPONSE]', {
      endpoint: endpointUrl,
      status: response.status,
      statusText: response.statusText,
      contentType,
    });
    return { ok: false, data: null, rawText, errorMessage: msg };
  }

  let parsed: unknown = null;
  let jsonValid = false;
  const shouldAttemptJson =
    contentType.toLowerCase().includes('application/json') ||
    contentType.toLowerCase().includes('+json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (shouldAttemptJson) {
    try {
      parsed = JSON.parse(trimmed);
      jsonValid = true;
    } catch (parseErr) {
      console.error('[API_MALFORMED_JSON]', {
        endpoint: endpointUrl,
        status: response.status,
        contentType,
        error: parseErr instanceof Error ? parseErr.message : String(parseErr),
        bodyPreview: trimmed.slice(0, 200),
      });
    }
  }

  if (!response.ok) {
    const serverMsg = jsonValid ? extractErrorMessage(parsed) : null;
    let fallbackMsg = describeHttpFailure(response.status, response.statusText, endpointUrl);
    if (!jsonValid) {
      if (looksLikeHtml(trimmed, contentType)) {
        fallbackMsg = `The API endpoint ${endpointUrl} returned an HTML error page instead of JSON (HTTP ${response.status}).`;
      } else {
        fallbackMsg = `${fallbackMsg} ${trimmed.slice(0, 140)}`.trim();
      }
    }
    const finalMsg = serverMsg || fallbackMsg;
    console.error('[API_HTTP_ERROR]', {
      endpoint: endpointUrl,
      status: response.status,
      contentType,
      message: finalMsg,
    });
    return {
      ok: false,
      data: (jsonValid ? (parsed as T) : null),
      rawText,
      errorMessage: finalMsg,
    };
  }

  if (!jsonValid) {
    const msg = looksLikeHtml(trimmed, contentType)
      ? `The API endpoint ${endpointUrl} is unavailable on this host or returned HTML instead of JSON.`
      : `Received non-JSON or malformed JSON response from ${endpointUrl}.`;
    console.error('[API_INVALID_JSON_RESPONSE]', {
      endpoint: endpointUrl,
      status: response.status,
      contentType,
      bodyPreview: trimmed.slice(0, 200),
    });
    return { ok: false, data: null, rawText, errorMessage: msg };
  }

  return {
    ok: true,
    data: parsed as T,
    rawText,
  };
}

/**
 * Performs fetch() and parses JSON safely with structured console error logging
 * and clear, user-facing Error messages when requests fail or return non-JSON/empty bodies.
 */
export async function safeFetchJson<T = unknown>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (networkErr) {
    console.error('[API_NETWORK_ERROR]', {
      endpoint: url,
      method: init?.method || 'GET',
      error: networkErr instanceof Error ? networkErr.message : String(networkErr),
    });
    throw new ApiResponseError(
      `Unable to connect to ${url}. Please check your network connection and try again.`,
      url,
      0,
    );
  }

  const parsed = await parseResponseSafely<T>(response, url);
  if (!parsed.ok || parsed.data === null) {
    throw new ApiResponseError(
      parsed.errorMessage || `Request to ${url} failed (HTTP ${response.status}).`,
      url,
      response.status,
      parsed.rawText.slice(0, 200),
    );
  }

  return parsed.data;
}
