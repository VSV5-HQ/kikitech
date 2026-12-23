import {
  callGeminiApi,
  handleCorsOptions,
  jsonResponse,
  methodNotAllowed,
  readJsonBody,
  rejectDisallowedOrigin,
  resolveGeminiApiKey,
  resolveRuntimeEnv,
  validateAiWritePayload,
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
    const bodyResult = await readJsonBody(request, 'CF /api/ai/write');
    if (!bodyResult.ok) {
      return jsonResponse({ error: bodyResult.error }, bodyResult.status, request, env);
    }

    const check = validateAiWritePayload(bodyResult.data);
    if (!check.ok) {
      return jsonResponse({ error: check.error }, 400, request, env);
    }

    const geminiApiKey = await resolveGeminiApiKey(context);
    if (!geminiApiKey) {
      console.warn('[CF /api/ai/write MISSING_KEY]', {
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

    const { action, text, targetLanguage, instructions, summaryMode } = check.data;
    const summaryPrompts = {
      short: 'Write a crisp 2-3 sentence executive summary capturing only the core message.',
      detailed: 'Write a thorough, well-structured detailed summary with section headings covering all major ideas, evidence, and context.',
      key_points: 'Extract the most important key points as a clean, easy-to-scan bulleted list.',
      conclusions: 'Identify the main conclusions, decisions, implications, and recommended next steps clearly.',
    };
    const promptMap = {
      grammar:
        'Correct all spelling, grammar, and punctuation errors while preserving the original meaning and structure. Return only the corrected text.',
      rewrite:
        'Rewrite this text so it is clearer, smoother, and better structured while keeping the core message. Return only the rewritten text.',
      improve:
        'Polish and elevate this writing for professional clarity, flow, and readability. Return only the improved text.',
      translate: `Translate this text accurately and naturally into ${targetLanguage}. Return only the translated text.`,
      summarize: summaryPrompts[summaryMode] || summaryPrompts.key_points,
      explain: 'Explain this passage in simple, easy-to-understand everyday language.',
      generate: `Draft a clean, well-structured professional document based on these instructions: ${instructions || text}. Use clear headings and paragraphs.`,
      qa: `Answer the following question accurately using only the provided document text. If the answer is not in the document, say so clearly.\n\nQuestion: ${instructions}`,
    };

    const taskInstruction = promptMap[action] || promptMap.improve;
    const geminiRes = await callGeminiApi({
      context,
      env: { ...env, GEMINI_API_KEY: geminiApiKey },
      contents: `${taskInstruction}\n\n---\n${text}`,
      systemInstruction:
        'You are KiKi AI, an expert academic and business writing editor. Output clean, ready-to-paste text without conversational filler.',
      fetchImpl: env.__fetchImpl || fetch,
    });

    if (!geminiRes.ok) {
      console.error('[CF /api/ai/write ERROR]', { status: geminiRes.status, error: geminiRes.error });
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

    return jsonResponse({ result: geminiRes.text }, 200, request, env);
  } catch (err) {
    console.error('[CF /api/ai/write UNEXPECTED_ERROR]', err instanceof Error ? err.message : String(err));
    return jsonResponse(
      { error: 'An unexpected error occurred while processing the AI writing request.' },
      500,
      request,
      env,
    );
  }
}

export function onRequest(context) {
  return methodNotAllowed(['POST', 'OPTIONS'], context.request, context.env);
}
