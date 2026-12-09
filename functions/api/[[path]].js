import { handleCorsOptions, jsonResponse } from './_shared.js';

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, context.env, 'GET, POST, OPTIONS');
}

export function onRequest(context) {
  return jsonResponse({ error: 'API endpoint not found.' }, 404, context.request, context.env);
}
