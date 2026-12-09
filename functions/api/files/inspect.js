import {
  handleCorsOptions,
  jsonResponse,
  methodNotAllowed,
  rejectDisallowedOrigin,
  validateUploadedFile,
} from '../_shared.js';

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, context.env, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const corsErr = rejectDisallowedOrigin(request, env);
  if (corsErr) return corsErr;

  try {
    let formData;
    try {
      formData = await request.formData();
    } catch {
      return jsonResponse({ error: 'Invalid multipart/form-data upload payload.' }, 400, request, env);
    }

    const entry = formData.get('file');
    if (!entry || typeof entry === 'string' || typeof entry.arrayBuffer !== 'function') {
      return jsonResponse({ error: 'No file received.' }, 400, request, env);
    }

    const bytes = new Uint8Array(await entry.arrayBuffer());
    try {
      const validation = validateUploadedFile(entry.name || 'document', bytes);
      if (!validation.valid) {
        return jsonResponse({ error: validation.error }, validation.status, request, env);
      }

      const digestBuffer = await crypto.subtle.digest('SHA-256', bytes);
      const sha256 = Array.from(new Uint8Array(digestBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

      const previewText = validation.isText
        ? new TextDecoder('utf-8', { fatal: false }).decode(bytes).slice(0, 4000)
        : '';

      return jsonResponse(
        {
          fileName: validation.safeFileName,
          mimeType: entry.type || 'application/octet-stream',
          sizeBytes: bytes.length,
          sha256,
          previewText,
          processedInCloud: true,
          note: 'Inspected strictly in ephemeral function memory and immediately discarded.',
        },
        200,
        request,
        env,
      );
    } finally {
      bytes.fill(0);
    }
  } catch (err) {
    console.error('[CF /api/files/inspect ERROR]', err);
    return jsonResponse({ error: 'Unable to inspect the uploaded file.' }, 500, request, env);
  }
}

export function onRequest(context) {
  return methodNotAllowed(['POST', 'OPTIONS'], context.request, context.env);
}
