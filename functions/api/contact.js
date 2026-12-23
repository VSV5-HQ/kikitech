import {
  handleCorsOptions,
  isValidConfiguredWebhookUrl,
  jsonResponse,
  methodNotAllowed,
  postToContactWebhook,
  readJsonBody,
  rejectDisallowedOrigin,
  resolveRuntimeEnv,
  validateContactPayload,
} from './_shared.js';

function randomHex(byteLen) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, resolveRuntimeEnv(context), 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request } = context;
  const env = resolveRuntimeEnv(context);
  const corsErr = rejectDisallowedOrigin(request, env);
  if (corsErr) return corsErr;

  try {
    const bodyResult = await readJsonBody(request, 'CF /api/contact');
    if (!bodyResult.ok) {
      return jsonResponse({ error: bodyResult.error }, bodyResult.status, request, env);
    }

    const check = validateContactPayload(bodyResult.data);
    if (!check.ok) {
      return jsonResponse({ error: check.error }, 400, request, env);
    }

    const webhookUrl = isValidConfiguredWebhookUrl(env?.CONTACT_WEBHOOK_URL);
    if (!webhookUrl) {
      console.warn('[CF /api/contact MISSING_WEBHOOK_CONFIG]');
      return jsonResponse(
        {
          ok: false,
          configured: false,
          error:
            'Contact delivery webhook (CONTACT_WEBHOOK_URL) is not configured yet. Please email support directly or configure CONTACT_WEBHOOK_URL.',
        },
        503,
        request,
        env,
      );
    }

    const ticketId = `KIKI-${randomHex(4)}`;
    const payload = {
      ticketId,
      receivedAt: new Date().toISOString(),
      name: check.data.name,
      email: check.data.email,
      subject: check.data.subject,
      messageLength: check.data.message.length,
      message: check.data.message,
    };

    const webhookResult = await postToContactWebhook(webhookUrl, payload, {
      fetchImpl: env.__fetchImpl || fetch,
    });

    if (!webhookResult.ok) {
      console.error('[CF /api/contact WEBHOOK_FAILED]', {
        status: webhookResult.status,
        redirected: webhookResult.redirected,
        error: webhookResult.error,
      });
      return jsonResponse(
        {
          ok: false,
          error: webhookResult.error || 'Failed to deliver your contact message to the support webhook.',
        },
        502,
        request,
        env,
      );
    }

    return jsonResponse(
      {
        ok: true,
        ticketId,
        webhookForwarded: true,
        message: `Thank you, ${check.data.name}! Your inquiry (${ticketId}) has been delivered.`,
      },
      201,
      request,
      env,
    );
  } catch (err) {
    console.error('[CF /api/contact UNEXPECTED_ERROR]', err);
    return jsonResponse({ error: 'Unable to submit your contact inquiry right now.' }, 500, request, env);
  }
}

export function onRequest(context) {
  return methodNotAllowed(['POST', 'OPTIONS'], context.request, resolveRuntimeEnv(context));
}
