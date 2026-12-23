import { jsonResponse, rejectDisallowedOrigin } from './_shared.js';

/**
 * Cloudflare Pages Functions API middleware.
 * Preserves `context.env` across all `/api/*` handlers without mutating or leaking secrets,
 * enforces origin policy, and guarantees valid JSON errors on unexpected runtime failures.
 */
export async function onRequest(context) {
  const { request, env } = context;

  const corsErr = rejectDisallowedOrigin(request, env);
  if (corsErr) return corsErr;

  if (!context.data || typeof context.data !== 'object') {
    context.data = {};
  }
  // Forward the Cloudflare Pages runtime environment reference safely to downstream handlers
  context.data.env = env;

  try {
    return await context.next();
  } catch (err) {
    console.error('[CF /api/_middleware ERROR]', {
      method: request?.method,
      path: (() => {
        try {
          return new URL(request.url).pathname;
        } catch {
          return '/api';
        }
      })(),
      error: err instanceof Error ? err.message : String(err),
    });
    return jsonResponse(
      { error: 'An unexpected server error occurred inside the API runtime.' },
      500,
      request,
      env,
    );
  }
}
