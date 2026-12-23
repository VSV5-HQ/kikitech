import {
  KIKI_SYSTEM_INSTRUCTION,
  callGeminiApi,
  handleCorsOptions,
  jsonResponse,
  methodNotAllowed,
  parseGeminiJsonResponse,
  readJsonBody,
  rejectDisallowedOrigin,
  resolveGeminiApiKey,
  resolveRuntimeEnv,
  validateAiChatPayload,
} from '../_shared.js';

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, resolveRuntimeEnv(context), 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request } = context;
  const env = resolveRuntimeEnv(context);
  const corsErr = rejectDisallowedOrigin(request, env);
  if (corsErr) return corsErr;

  try {
    const bodyResult = await readJsonBody(request, 'CF /api/ai/chat');
    if (!bodyResult.ok) {
      return jsonResponse({ error: bodyResult.error }, bodyResult.status, request, env);
    }

    const check = validateAiChatPayload(bodyResult.data);
    if (!check.ok) {
      return jsonResponse({ error: check.error }, 400, request, env);
    }

    const geminiApiKey = await resolveGeminiApiKey(context);
    if (!geminiApiKey) {
      console.warn('[CF /api/ai/chat MISSING_KEY]', {
        hasEnv: Boolean(context?.env),
        hasKeyBinding: Boolean(context?.env?.GEMINI_API_KEY),
      });
      return jsonResponse(
        {
          code: 'GEMINI_API_KEY_MISSING',
          error:
            'GEMINI_API_KEY is not configured in Cloudflare Pages environment variables. Add GEMINI_API_KEY under Cloudflare Pages → Settings → Environment variables (Production and Preview) and redeploy.',
        },
        503,
        request,
        env,
      );
    }

    const { messages, documentContext, activeTool, aiTone } = check.data;
    const recentMessages = messages.slice(-12).map((m) => {
      const speaker = m.role === 'user' ? 'User' : 'KiKi AI';
      return `${speaker}: ${m.text}`;
    });

    const contextBlock = [
      `Preferred tone: ${aiTone}`,
      activeTool ? `User currently has tool/workspace open: ${activeTool}` : '',
      documentContext ? `Uploaded/active document excerpt:\n"""\n${documentContext}\n"""` : '',
      `Conversation:\n${recentMessages.join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const geminiRes = await callGeminiApi({
      context,
      env: { ...env, GEMINI_API_KEY: geminiApiKey },
      contents: contextBlock,
      systemInstruction: KIKI_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          reply: {
            type: 'STRING',
            description: 'Helpful, warm, clear answer from KiKi AI.',
          },
          recommendedToolId: {
            type: 'STRING',
            description: 'Exact toolId from the allowlist if a tool fits the user intent, or empty string if none.',
          },
          recommendedToolName: {
            type: 'STRING',
            description: 'Human-readable name for the recommended tool button, e.g. Merge PDF.',
          },
          stepByStep: {
            type: 'ARRAY',
            items: { type: 'STRING' },
            description: 'Optional 5 concise step-by-step instructions when guiding a user through a tool.',
          },
          suggestedFollowUps: {
            type: 'ARRAY',
            items: { type: 'STRING' },
            description: 'Up to 3 short suggested next questions.',
          },
        },
        required: ['reply', 'recommendedToolId', 'recommendedToolName', 'stepByStep', 'suggestedFollowUps'],
      },
      fetchImpl: env.__fetchImpl || fetch,
    });

    if (!geminiRes.ok) {
      console.error('[CF /api/ai/chat ERROR]', { status: geminiRes.status, error: geminiRes.error });
      return jsonResponse(
        {
          error: geminiRes.error,
          ...(geminiRes.code ? { code: geminiRes.code } : {}),
        },
        geminiRes.status,
        request,
        env,
      );
    }

    const parsed = parseGeminiJsonResponse(geminiRes.text);
    return jsonResponse(parsed, 200, request, env);
  } catch (err) {
    console.error('[CF /api/ai/chat UNEXPECTED_ERROR]', err instanceof Error ? err.message : String(err));
    return jsonResponse(
      { error: 'An unexpected error occurred while processing the KiKi AI chat request.' },
      500,
      request,
      env,
    );
  }
}

export function onRequest(context) {
  return methodNotAllowed(['POST', 'OPTIONS'], context.request, context.env);
}
