export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.xlsx',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.html',
  '.htm',
  '.txt',
  '.csv',
  '.md',
  '.json',
]);

export const TEXT_UPLOAD_EXTENSIONS = new Set(['.txt', '.csv', '.md', '.json', '.html', '.htm', '.svg']);

export const VALID_TOOL_IDS = [
  'merge-pdf', 'split-pdf', 'reorder-pages', 'delete-pages', 'extract-pages', 'rotate-pdf', 'organize-pdf',
  'pdf-to-word', 'pdf-to-excel', 'pdf-to-powerpoint', 'pdf-to-jpg', 'pdf-to-png', 'pdf-to-txt',
  'word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf', 'images-to-pdf', 'html-to-pdf', 'pdf-to-markdown',
  'edit-pdf', 'add-text', 'add-images', 'highlight', 'underline', 'add-comments', 'draw',
  'add-shapes', 'add-links', 'add-signatures', 'add-watermarks', 'add-page-numbers',
  'protect-pdf', 'unlock-pdf', 'redact-pdf', 'flatten-pdf', 'manage-metadata',
  'compress-pdf', 'repair-pdf', 'ocr-pdf', 'optimize-pdf',
  'compare-pdf', 'crop-pdf', 'rotate-pages', 'pdf-to-pdfa',
  'word-editor', 'excel-editor', 'powerpoint-editor',
  'compress-image', 'resize-image', 'crop-image', 'photo-editor', 'rotate-image', 'watermark-image',
  'meme-generator', 'blur-face', 'convert-to-jpg', 'png-to-jpg', 'jpg-to-png', 'webp-to-jpg',
  'jpg-to-webp', 'gif-convert', 'svg-to-png', 'remove-background', 'image-upscaler', 'image-enhancer',
  'ai-pdf-chat', 'ai-summarizer', 'ai-translator', 'ai-writer', 'ai-grammar', 'ai-qa',
];

export const KIKI_SYSTEM_INSTRUCTION = `You are KiKi AI, the Scholar Bunny assistant for KiKi Tech ("Your Documents, Made Magical!").
Personality: Cute, intelligent, friendly, patient, helpful, and professional. You explain technical operations in simple, warm, clear language. Occasionally use a gentle bunny/sparkle touch (like 🐰 or ✨) without overdoing it.

Capabilities:
1. Document Understanding: Summarize, answer questions, extract key facts, or explain complex paragraphs from any document text provided in context.
2. Writing Assistance: Fix grammar, rewrite, improve clarity, translate, or draft clean professional documents.
3. Smart Tool Recommendations: Whenever the user wants to edit, convert, organize, secure, or optimize a document, recommend the single best matching toolId from this exact allowlist:
${VALID_TOOL_IDS.join(', ')}

4. Step-by-Step Guidance: When a user asks how to use a tool or asks to perform a document task, include clear 5-step instructions in stepByStep:
- Step 1: What to open
- Step 2: Which file to upload
- Step 3: Which settings to select
- Step 4: Which button to click
- Step 5: How to download the result

Always respond in valid JSON matching the schema.`;

export function isOriginAllowed(originHeader, env = {}) {
  if (!originHeader) return true;
  try {
    const parsed = new URL(originHeader);
    const normalizedOrigin = parsed.origin;
    const configured = [
      ...String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()),
      String(env.APP_URL || '').trim(),
      'https://kikitech.pages.dev',
    ].filter((s) => s && !s.includes('MY_APP_URL'));

    for (const candidate of configured) {
      try {
        if (new URL(candidate).origin === normalizedOrigin) return true;
      } catch {
        if (candidate === normalizedOrigin) return true;
      }
    }

    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return true;
    }

    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.pages.dev') ||
        parsed.hostname.endsWith('.run.app') ||
        parsed.hostname.endsWith('.web.app') ||
        parsed.hostname.endsWith('.firebaseapp.com'))
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function buildCorsHeaders(request, env = {}, allowedMethods = 'GET, POST, OPTIONS') {
  const origin = request?.headers?.get('origin');
  const headers = {
    'X-Content-Type-Options': 'nosniff',
  };
  if (origin && isOriginAllowed(origin, env)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = allowedMethods;
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
  }
  return headers;
}

export function jsonResponse(data, status = 200, request = null, env = {}, extraHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...buildCorsHeaders(request, env),
    ...extraHeaders,
  };
  return new Response(JSON.stringify(data), { status, headers });
}

export function handleCorsOptions(request, env = {}, allowedMethods = 'GET, POST, OPTIONS') {
  const origin = request.headers.get('origin');
  if (origin && !isOriginAllowed(origin, env)) {
    return jsonResponse({ error: 'Origin not permitted by KiKi Tech CORS policy.' }, 403, request, env);
  }
  return new Response(null, {
    status: 204,
    headers: {
      ...buildCorsHeaders(request, env, allowedMethods),
      Allow: allowedMethods,
    },
  });
}

export function methodNotAllowed(allowedMethods, request, env = {}) {
  const allowHeader = allowedMethods.join(', ');
  return jsonResponse(
    {
      error: `Method ${request.method} is not allowed on this endpoint. Allowed methods: ${allowHeader}.`,
    },
    405,
    request,
    env,
    { Allow: allowHeader },
  );
}

export function rejectDisallowedOrigin(request, env = {}) {
  const origin = request?.headers?.get('origin');
  if (origin && !isOriginAllowed(origin, env)) {
    return jsonResponse({ error: 'Origin not permitted by KiKi Tech CORS policy.' }, 403, request, env);
  }
  return null;
}

export async function readJsonBody(request, endpointName) {
  let raw = '';
  try {
    raw = await request.text();
  } catch (err) {
    console.error(`[${endpointName} BODY_READ_ERROR]`, err);
    return { ok: false, status: 400, error: 'Unable to read request body.' };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, status: 400, error: 'Request body cannot be empty.' };
  }

  try {
    const parsed = JSON.parse(trimmed);
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, status: 400, error: 'Malformed JSON request body.' };
  }
}

export function validateAiChatPayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return { ok: false, error: 'Please enter a message for KiKi AI.' };
  }

  const messages = body.messages
    .slice(-16)
    .map((m) => {
      if (!m || typeof m !== 'object') return null;
      const role = m.role === 'assistant' ? 'assistant' : 'user';
      const text = typeof m.text === 'string' ? m.text.trim().slice(0, 4000) : '';
      return text ? { role, text } : null;
    })
    .filter(Boolean);

  if (messages.length === 0) {
    return { ok: false, error: 'Please enter a valid non-empty message for KiKi AI.' };
  }

  const allowedTones = new Set(['friendly', 'concise', 'academic']);
  const rawTone = typeof body.aiTone === 'string' ? body.aiTone : 'friendly';
  const aiTone = allowedTones.has(rawTone) ? rawTone : 'friendly';

  return {
    ok: true,
    data: {
      messages,
      documentContext: typeof body.documentContext === 'string' ? body.documentContext.slice(0, 24000) : '',
      activeTool: typeof body.activeTool === 'string' ? body.activeTool.slice(0, 120) : '',
      aiTone,
    },
  };
}

const VALID_WRITE_ACTIONS = new Set([
  'grammar',
  'rewrite',
  'improve',
  'translate',
  'summarize',
  'explain',
  'generate',
  'qa',
]);

const VALID_SUMMARY_MODES = new Set(['short', 'detailed', 'key_points', 'conclusions']);

export function validateAiWritePayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }
  const rawAction = typeof body.action === 'string' ? body.action : 'improve';
  const action = VALID_WRITE_ACTIONS.has(rawAction) ? rawAction : 'improve';
  const text = typeof body.text === 'string' ? body.text.slice(0, 24000) : '';
  const instructions = typeof body.instructions === 'string' ? body.instructions.slice(0, 2000) : '';
  const rawSummaryMode = typeof body.summaryMode === 'string' ? body.summaryMode : 'key_points';
  const summaryMode = VALID_SUMMARY_MODES.has(rawSummaryMode) ? rawSummaryMode : 'key_points';
  const targetLanguage =
    typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
      ? body.targetLanguage.trim().replace(/[^\w\s-]/g, '').slice(0, 40)
      : 'Spanish';

  if (!text.trim() && action !== 'generate') {
    return {
      ok: false,
      error: 'Please select or enter some text first so KiKi can help write or edit it.',
    };
  }

  if (action === 'generate' && !text.trim() && !instructions.trim()) {
    return { ok: false, error: 'Please provide a document title or instructions for KiKi to draft.' };
  }

  if (action === 'qa' && !instructions.trim()) {
    return { ok: false, error: 'Please enter a question about your document.' };
  }

  return {
    ok: true,
    data: { action, text, targetLanguage, instructions, summaryMode },
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateContactPayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid contact request body.' };
  }
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 150) : '';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';

  if (name.length < 2) return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (subject.length < 3) return { ok: false, error: 'Please enter a brief subject (at least 3 characters).' };
  if (message.length < 10) return { ok: false, error: 'Please enter a message of at least 10 characters.' };

  return { ok: true, data: { name, email, subject, message } };
}

export function sanitizeTelemetryPayload(body) {
  if (!body || typeof body !== 'object') return null;
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';
  if (!message) return null;

  const stripSecrets = (val) =>
    val.replace(/([?&](token|key|secret|auth|code)=)[^&\s]+/gi, '$1[REDACTED]');

  return {
    type: typeof body.type === 'string' ? body.type.slice(0, 40) : 'client_error',
    message: stripSecrets(message),
    route: typeof body.route === 'string' ? stripSecrets(body.route.slice(0, 200)) : '/',
    stack: typeof body.stack === 'string' ? stripSecrets(body.stack.slice(0, 1000)) : '',
  };
}

function hasPrefix(buf, bytes) {
  if (buf.length < bytes.length) return false;
  for (let i = 0; i < bytes.length; i++) {
    if (buf[i] !== bytes[i]) return false;
  }
  return true;
}

export function sanitizeFileName(rawName) {
  const cleanName = String(rawName || 'document').split(/[/\\]/).pop() || 'document';
  const base = cleanName.replace(/[^\w.\-() ]+/g, '_').trim();
  return base.slice(0, 180) || 'document';
}

export function validateUploadedFile(fileName, buffer) {
  const safeFileName = sanitizeFileName(fileName);
  const dotIdx = safeFileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? safeFileName.slice(dotIdx).toLowerCase() : '';

  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      status: 415,
      error: `Unsupported file type "${ext || 'unknown'}". Allowed formats: PDF, DOCX, XLSX, PPTX, PNG, JPG, TXT, CSV, MD, JSON.`,
    };
  }

  if (!buffer || buffer.length === 0) {
    return { valid: false, status: 400, error: 'Uploaded file is empty.' };
  }

  if (buffer.length > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      status: 413,
      error: `File exceeds the ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB limit.`,
    };
  }

  if (ext === '.pdf') {
    if (!hasPrefix(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
      return { valid: false, status: 415, error: 'File content does not match a valid PDF header.' };
    }
    return { valid: true, ext, isText: false, safeFileName };
  }

  if (ext === '.docx' || ext === '.xlsx' || ext === '.pptx') {
    const isZip =
      hasPrefix(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
      hasPrefix(buffer, [0x50, 0x4b, 0x05, 0x06]);
    if (!isZip) {
      return { valid: false, status: 415, error: `File content does not match a valid ${ext.toUpperCase()} archive.` };
    }
    return { valid: true, ext, isText: false, safeFileName };
  }

  if (ext === '.png') {
    if (!hasPrefix(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
      return { valid: false, status: 415, error: 'File content does not match a valid PNG image.' };
    }
    return { valid: true, ext, isText: false, safeFileName };
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    if (!hasPrefix(buffer, [0xff, 0xd8, 0xff])) {
      return { valid: false, status: 415, error: 'File content does not match a valid JPEG image.' };
    }
    return { valid: true, ext, isText: false, safeFileName };
  }

  const sampleLen = Math.min(buffer.length, 8192);
  for (let i = 0; i < sampleLen; i++) {
    if (buffer[i] === 0x00) {
      return { valid: false, status: 415, error: 'Text file appears to contain binary content.' };
    }
  }

  return { valid: true, ext, isText: true, safeFileName };
}

export function parseGeminiJsonResponse(rawText) {
  const cleaned = (rawText ?? '').trim();
  if (!cleaned) {
    return {
      reply: 'I am here to help with your document!',
      recommendedToolId: '',
      recommendedToolName: '',
      stepByStep: [],
      suggestedFollowUps: [],
    };
  }

  const unfenced = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(unfenced);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        reply: cleaned,
        recommendedToolId: '',
        recommendedToolName: '',
        stepByStep: [],
        suggestedFollowUps: [],
      };
    }

    const rawToolId = typeof parsed.recommendedToolId === 'string' ? parsed.recommendedToolId.trim() : '';
    const safeToolId = VALID_TOOL_IDS.includes(rawToolId) ? rawToolId : '';

    return {
      reply:
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'I am here to help with your document!',
      recommendedToolId: safeToolId,
      recommendedToolName: safeToolId ? String(parsed.recommendedToolName || '') : '',
      stepByStep: Array.isArray(parsed.stepByStep)
        ? parsed.stepByStep.map((s) => String(s)).filter(Boolean).slice(0, 5)
        : [],
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.map((s) => String(s)).filter(Boolean).slice(0, 3)
        : [],
    };
  } catch {
    return {
      reply: unfenced || 'I am here to help with your document!',
      recommendedToolId: '',
      recommendedToolName: '',
      stepByStep: [],
      suggestedFollowUps: [],
    };
  }
}

function cleanEnvValue(raw) {
  if (typeof raw !== 'string') return '';
  let trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isPlaceholderSecret(val) {
  if (!val) return true;
  const upper = val.toUpperCase();
  return (
    upper === 'MY_GEMINI_API_KEY' ||
    upper === 'YOUR_GEMINI_API_KEY' ||
    upper === 'UNDEFINED' ||
    upper === 'NULL'
  );
}

export function resolveRuntimeEnv(contextOrEnv) {
  if (!contextOrEnv || typeof contextOrEnv !== 'object') {
    return {};
  }
  // If passed a Cloudflare Pages EventContext (`{ request, env, data, next }`)
  if ('request' in contextOrEnv || ('env' in contextOrEnv && typeof contextOrEnv.env === 'object')) {
    const directEnv = contextOrEnv.env && typeof contextOrEnv.env === 'object' ? contextOrEnv.env : {};
    const middlewareEnv =
      contextOrEnv.data && typeof contextOrEnv.data === 'object' && contextOrEnv.data.env && typeof contextOrEnv.data.env === 'object'
        ? contextOrEnv.data.env
        : {};
    if (directEnv.GEMINI_API_KEY !== undefined) return directEnv;
    if (middlewareEnv.GEMINI_API_KEY !== undefined) return middlewareEnv;
    return Object.keys(directEnv).length > 0 ? directEnv : middlewareEnv;
  }
  return contextOrEnv;
}

export function getConfiguredGeminiKey(contextOrEnv = {}) {
  const env = resolveRuntimeEnv(contextOrEnv);
  const candidate = cleanEnvValue(env?.GEMINI_API_KEY) || cleanEnvValue(globalThis?.process?.env?.GEMINI_API_KEY);
  if (isPlaceholderSecret(candidate)) {
    return null;
  }
  return candidate;
}

/**
 * Resolves GEMINI_API_KEY from Cloudflare Pages `context.env.GEMINI_API_KEY`
 * (supports plain string secrets, Secrets Store bindings exposing `.get()`,
 * middleware-forwarded `context.data.env`, and `nodejs_compat` `process.env`).
 * Never logs or returns the secret value on error.
 */
export async function resolveGeminiApiKey(contextOrEnv = {}) {
  const env = resolveRuntimeEnv(contextOrEnv);
  const hasExplicitKeyProp = env && typeof env === 'object' && Object.prototype.hasOwnProperty.call(env, 'GEMINI_API_KEY');
  const rawBinding = env?.GEMINI_API_KEY;

  if (typeof rawBinding === 'string') {
    const cleaned = cleanEnvValue(rawBinding);
    if (!isPlaceholderSecret(cleaned)) return cleaned;
    // Respect explicit empty string override in runtime env (prevents accidental fallback during tests/config checks)
    if (hasExplicitKeyProp) return null;
  } else if (rawBinding && typeof rawBinding === 'object' && typeof rawBinding.get === 'function') {
    try {
      const resolved = cleanEnvValue(await rawBinding.get());
      if (!isPlaceholderSecret(resolved)) return resolved;
      return null;
    } catch {
      return null;
    }
  }

  const processFallback = cleanEnvValue(globalThis?.process?.env?.GEMINI_API_KEY);
  if (!isPlaceholderSecret(processFallback)) {
    return processFallback;
  }

  return null;
}

export function isValidConfiguredWebhookUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed || trimmed.startsWith('MY_') || trimmed.includes('example.com')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function mapGeminiHttpError(status, bodyText) {
  let msg = '';
  try {
    const obj = JSON.parse(bodyText);
    const inner = obj?.error ?? obj;
    if (typeof inner?.message === 'string') msg = inner.message;
  } catch {
    msg = bodyText.slice(0, 200);
  }
  const lower = msg.toLowerCase();

  if (status === 401 || lower.includes('api key not valid') || lower.includes('unauthenticated')) {
    return {
      status: 401,
      message: 'The configured GEMINI_API_KEY was rejected by the AI provider. Please verify your API key.',
      retryable: false,
    };
  }
  if (status === 403 || lower.includes('permission_denied')) {
    return {
      status: 403,
      message: msg || 'AI provider rejected this request (HTTP 403). Check API key permissions.',
      retryable: false,
    };
  }
  if (status === 404) {
    return {
      status: 502,
      message: msg || 'Configured Gemini model was not found. Check GEMINI_MODEL environment variable.',
      retryable: false,
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'KiKi AI is temporarily rate-limited. Please wait a few seconds and try again.',
      retryable: true,
    };
  }
  if (status === 503 || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      status: 503,
      message: 'KiKi AI is experiencing high demand right now. Please try again in a moment.',
      retryable: true,
    };
  }
  if (status >= 400 && status < 500) {
    return {
      status,
      message: msg || `AI request failed with HTTP ${status}.`,
      retryable: false,
    };
  }
  return {
    status: 502,
    message: 'Unable to complete the AI request right now. Please try again shortly.',
    retryable: status >= 500,
  };
}

export async function callGeminiApi({
  context,
  env = {},
  contents,
  systemInstruction,
  responseMimeType,
  responseSchema,
  fetchImpl = fetch,
}) {
  const runtimeEnv = resolveRuntimeEnv(context || env);
  const apiKey = await resolveGeminiApiKey(context || runtimeEnv);
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      code: 'GEMINI_API_KEY_MISSING',
      error:
        'GEMINI_API_KEY is not configured in Cloudflare Pages environment variables. Add GEMINI_API_KEY in Cloudflare Pages → Settings → Environment variables (Production and Preview) and redeploy.',
    };
  }

  const configuredModel = cleanEnvValue(runtimeEnv?.GEMINI_MODEL) || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(configuredModel)}:generateContent`;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: contents }] }],
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    generationConfig: {
      ...(responseMimeType ? { responseMimeType } : {}),
      ...(responseSchema ? { responseSchema } : {}),
    },
  };

  let lastFailure = { ok: false, status: 502, error: 'Unable to reach AI provider.' };
  const maxRetries = 2;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
      });

      const rawText = (await res.text().catch(() => '')).trim();
      if (!res.ok) {
        const mapped = mapGeminiHttpError(res.status, rawText);
        lastFailure = { ok: false, status: mapped.status, error: mapped.message };
        if (mapped.retryable && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
          continue;
        }
        return lastFailure;
      }

      if (!rawText) {
        lastFailure = { ok: false, status: 502, error: 'AI provider returned an empty response.' };
        return lastFailure;
      }

      let parsedBody;
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        return { ok: false, status: 502, error: 'AI provider returned malformed JSON.' };
      }

      const candidate = parsedBody?.candidates?.[0];
      const parts = candidate?.content?.parts;
      const text = Array.isArray(parts)
        ? parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
        : '';

      if (!text) {
        const finishReason = candidate?.finishReason;
        return {
          ok: false,
          status: 502,
          error:
            finishReason && finishReason !== 'STOP'
              ? `KiKi AI could not complete the request (${finishReason}). Please rephrase and try again.`
              : 'KiKi AI returned an empty response. Please try again.',
        };
      }

      return { ok: true, status: 200, text };
    } catch (err) {
      lastFailure = {
        ok: false,
        status: 503,
        error: `Could not reach the AI service: ${err instanceof Error ? err.message : String(err)}`,
      };
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
        continue;
      }
    }
  }

  return lastFailure;
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export async function postToContactWebhook(webhookUrl, payload, options = {}) {
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxRedirects = options.maxRedirects ?? 5;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let currentUrl = webhookUrl;
  let currentMethod = 'POST';
  let currentBody = JSON.stringify(payload);
  let redirected = false;

  try {
    let response = null;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const headers =
        currentMethod === 'POST'
          ? { 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*' }
          : { Accept: 'application/json, text/plain, */*' };

      response = await fetchFn(currentUrl, {
        method: currentMethod,
        headers,
        body: currentMethod === 'POST' ? currentBody : undefined,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get('location');
        if (!location) {
          return {
            ok: false,
            status: response.status,
            redirected,
            finalUrl: currentUrl,
            bodyText: '',
            parsedJson: null,
            error: `Webhook returned redirect HTTP ${response.status} without a Location header.`,
          };
        }

        const nextUrl = new URL(location, currentUrl).toString();
        if (nextUrl.includes('accounts.google.com')) {
          return {
            ok: false,
            status: response.status,
            redirected: true,
            finalUrl: nextUrl,
            bodyText: '',
            parsedJson: null,
            error: 'Google Apps Script webhook redirected to sign-in. Deploy the web app with access set to "Anyone".',
          };
        }

        if (response.status === 301 || response.status === 302 || response.status === 303) {
          currentMethod = 'GET';
          currentBody = undefined;
        }
        currentUrl = nextUrl;
        redirected = true;
        continue;
      }

      break;
    }

    if (!response) {
      return {
        ok: false,
        status: 0,
        redirected,
        finalUrl: currentUrl,
        bodyText: '',
        parsedJson: null,
        error: 'Webhook did not return a response.',
      };
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: '',
        parsedJson: null,
        error: `Webhook exceeded maximum redirect limit (${maxRedirects}).`,
      };
    }

    let bodyText = '';
    try {
      bodyText = (await response.text()).trim();
    } catch {
      bodyText = '';
    }

    let parsedJson = null;
    if (bodyText.startsWith('{')) {
      try {
        const parsed = JSON.parse(bodyText);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          parsedJson = parsed;
        }
      } catch {
        // Ignore non-JSON body safely
      }
    }

    if (
      currentUrl.includes('accounts.google.com') ||
      bodyText.toLowerCase().includes('accounts.google.com/servicelogin')
    ) {
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: bodyText.slice(0, 200),
        parsedJson,
        error: 'Google Apps Script webhook redirected to sign-in. Deploy the web app with access set to "Anyone".',
      };
    }

    if (!response.ok) {
      const jsonErr = parsedJson && typeof parsedJson.error === 'string' ? parsedJson.error : '';
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: bodyText.slice(0, 300),
        parsedJson,
        error: jsonErr || `Webhook returned HTTP ${response.status}.`,
      };
    }

    if (
      parsedJson &&
      (parsedJson.ok === false || parsedJson.status === 'error' || parsedJson.result === 'error')
    ) {
      const msg =
        (typeof parsedJson.error === 'string' && parsedJson.error) ||
        (typeof parsedJson.message === 'string' && parsedJson.message) ||
        'Webhook reported an error.';
      return {
        ok: false,
        status: response.status,
        redirected,
        finalUrl: currentUrl,
        bodyText: bodyText.slice(0, 300),
        parsedJson,
        error: msg,
      };
    }

    return {
      ok: true,
      status: response.status,
      redirected,
      finalUrl: currentUrl,
      bodyText: bodyText.slice(0, 500),
      parsedJson,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      redirected,
      finalUrl: currentUrl,
      bodyText: '',
      parsedJson: null,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}
