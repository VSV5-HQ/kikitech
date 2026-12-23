import {
  handleCorsOptions,
  jsonResponse,
  methodNotAllowed,
  rejectDisallowedOrigin,
  resolveGeminiApiKey,
  resolveRuntimeEnv,
} from './_shared.js';

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, resolveRuntimeEnv(context), 'GET, OPTIONS');
}

export async function onRequestGet(context) {
  const env = resolveRuntimeEnv(context);
  const corsErr = rejectDisallowedOrigin(context.request, env);
  if (corsErr) return corsErr;

  const aiConfigured = Boolean(await resolveGeminiApiKey(context));

  return jsonResponse(
    {
      ok: true,
      service: 'KiKi Tech Document Platform',
      runtime: 'cloudflare-pages-functions',
      aiConfigured,
      timestamp: new Date().toISOString(),
    },
    200,
    context.request,
    env,
  );
}

export function onRequest(context) {
  return methodNotAllowed(['GET', 'OPTIONS'], context.request, resolveRuntimeEnv(context));
}
