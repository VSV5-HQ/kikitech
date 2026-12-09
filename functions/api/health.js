import { handleCorsOptions, jsonResponse, methodNotAllowed, rejectDisallowedOrigin } from './_shared.js';

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, context.env, 'GET, OPTIONS');
}

export function onRequestGet(context) {
  const corsErr = rejectDisallowedOrigin(context.request, context.env);
  if (corsErr) return corsErr;

  return jsonResponse(
    {
      ok: true,
      service: 'KiKi Tech Document Platform',
      runtime: 'cloudflare-pages-functions',
      timestamp: new Date().toISOString(),
    },
    200,
    context.request,
    context.env,
  );
}

export function onRequest(context) {
  return methodNotAllowed(['GET', 'OPTIONS'], context.request, context.env);
}
