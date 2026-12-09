import {
  callGeminiApi,
  handleCorsOptions,
  jsonResponse,
  methodNotAllowed,
  readJsonBody,
  rejectDisallowedOrigin,
  validateAiWritePayload,
} from '../_shared.js';

export function onRequestOptions(context) {
  return handleCorsOptions(context.request, context.env, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { request, env } = context;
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

    const { action, text, targetLanguage, instructions } = check.data;
    const promptMap = {
      grammar:
        'Correct all spelling, grammar, and punctuation errors while preserving the original meaning and structure. Return only the corrected text.',
      rewrite:
        'Rewrite this text so it is clearer, smoother, and better structured while keeping the core message. Return only the rewritten text.',
      improve:
        'Polish and elevate this writing for professional clarity, flow, and readability. Return only the improved text.',
      translate: `Translate this text accurately and naturally into ${targetLanguage}. Return only the translated text.`,
      summarize: 'Provide a concise, well-organized summary with key takeaways as clear bullet points.',
      explain: 'Explain this passage in simple, easy-to-understand everyday language.',
      generate: `Draft a clean, well-structured professional document based on these instructions: ${instructions || text}. Use clear headings and paragraphs.`,
    };

    const taskInstruction = promptMap[action] || promptMap.improve;
    const geminiRes = await callGeminiApi({
      env,
      contents: `${taskInstruction}\n\n---\n${text}`,
      systemInstruction:
        'You are KiKi AI, an expert academic and business writing editor. Output clean, ready-to-paste text without conversational filler.',
      fetchImpl: env.__fetchImpl || fetch,
    });

    if (!geminiRes.ok) {
      console.error('[CF /api/ai/write ERROR]', { status: geminiRes.status, error: geminiRes.error });
      return jsonResponse({ error: geminiRes.error }, geminiRes.status, request, env);
    }

    return jsonResponse({ result: geminiRes.text }, 200, request, env);
  } catch (err) {
    console.error('[CF /api/ai/write UNEXPECTED_ERROR]', err);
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
