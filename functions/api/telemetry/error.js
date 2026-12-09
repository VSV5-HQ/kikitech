import {
  handleCorsOptions,
  jsonResponse,
  methodNotAllowed,
  readJsonBody,
  rejectDisallowedOrigin,
  sanitizeTelemetryPayload,
} from '../_shared.js';

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, context.env, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const corsErr = rejectDisallowedOrigin(request, env);
  if (corsErr) return corsErr;

  try {
    const bodyResult = await readJsonBody(request, 'CF /api/telemetry/error');
    if (!bodyResult.ok) {
      return jsonResponse({ error: bodyResult.error }, bodyResult.status, request, env);
    }

    const clean = sanitizeTelemetryPayload(bodyResult.data);
    if (!clean) {
      return jsonResponse({ error: 'Invalid telemetry payload.' }, 400, request, env);
    }

    console.error('[CLIENT_ERROR_MONITOR]', JSON.stringify({ ...clean, ts: new Date().toISOString() }));
    return jsonResponse({ accepted: true }, 202, request, env);
  } catch (err) {
    console.error('[CF /api/telemetry/error UNEXPECTED_ERROR]', err);
    return jsonResponse({ error: 'Unable to record telemetry event.' }, 500, request, env);
  }
}

export function onRequest(context) {
  return methodNotAllowed(['POST', 'OPTIONS'], context.request, context.env);
}
