import path from 'node:path';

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
] as const;

export type FileValidationResult =
  | { valid: true; ext: string; isText: boolean; safeFileName: string }
  | { valid: false; status: number; error: string };

function hasPrefix(buf: Uint8Array, bytes: number[]): boolean {
  if (buf.length < bytes.length) return false;
  for (let i = 0; i < bytes.length; i++) {
    if (buf[i] !== bytes[i]) return false;
  }
  return true;
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(String(rawName || 'document')).replace(/[^\w.\-() ]+/g, '_').trim();
  return base.slice(0, 180) || 'document';
}

export function validateUploadedFile(
  fileName: string,
  _mimeType: string,
  buffer: Uint8Array,
): FileValidationResult {
  const safeFileName = sanitizeFileName(fileName);
  const ext = path.extname(safeFileName).toLowerCase();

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
    // %PDF-
    if (!hasPrefix(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
      return { valid: false, status: 415, error: 'File content does not match a valid PDF header.' };
    }
    return { valid: true, ext, isText: false, safeFileName };
  }

  if (ext === '.docx' || ext === '.xlsx' || ext === '.pptx') {
    // OOXML files are ZIP containers starting with PK\x03\x04 or PK\x05\x06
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

  // Text-based formats (.txt, .csv, .md, .json): reject binary NUL bytes
  const sampleLen = Math.min(buffer.length, 8192);
  for (let i = 0; i < sampleLen; i++) {
    if (buffer[i] === 0x00) {
      return { valid: false, status: 415, error: 'Text file appears to contain binary content.' };
    }
  }

  return { valid: true, ext, isText: true, safeFileName };
}

export interface ChatPayloadValidation {
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  documentContext: string;
  activeTool: string;
  aiTone: 'friendly' | 'concise' | 'academic';
}

export function validateAiChatPayload(
  body: unknown,
): { ok: true; data: ChatPayloadValidation } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }
  const raw = body as Record<string, unknown>;
  if (!Array.isArray(raw.messages) || raw.messages.length === 0) {
    return { ok: false, error: 'Please enter a message for KiKi AI.' };
  }

  const messages = raw.messages
    .slice(-16)
    .map((m) => {
      if (!m || typeof m !== 'object') return null;
      const entry = m as Record<string, unknown>;
      const role = entry.role === 'assistant' ? 'assistant' : 'user';
      const text = typeof entry.text === 'string' ? entry.text.trim().slice(0, 4000) : '';
      return text ? { role, text } : null;
    })
    .filter((m): m is { role: 'user' | 'assistant'; text: string } => m !== null);

  if (messages.length === 0) {
    return { ok: false, error: 'Please enter a valid non-empty message for KiKi AI.' };
  }

  const allowedTones = new Set(['friendly', 'concise', 'academic']);
  const rawTone = typeof raw.aiTone === 'string' ? raw.aiTone : 'friendly';
  const aiTone = (allowedTones.has(rawTone) ? rawTone : 'friendly') as ChatPayloadValidation['aiTone'];

  return {
    ok: true,
    data: {
      messages,
      documentContext: typeof raw.documentContext === 'string' ? raw.documentContext.slice(0, 24000) : '',
      activeTool: typeof raw.activeTool === 'string' ? raw.activeTool.slice(0, 120) : '',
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

export type SummaryMode = 'short' | 'detailed' | 'key_points' | 'conclusions';
const VALID_SUMMARY_MODES = new Set<SummaryMode>(['short', 'detailed', 'key_points', 'conclusions']);

export interface WritePayloadValidation {
  action: 'grammar' | 'rewrite' | 'improve' | 'translate' | 'summarize' | 'explain' | 'generate' | 'qa';
  text: string;
  targetLanguage: string;
  instructions: string;
  summaryMode: SummaryMode;
}

export function validateAiWritePayload(
  body: unknown,
): { ok: true; data: WritePayloadValidation } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }
  const raw = body as Record<string, unknown>;
  const rawAction = typeof raw.action === 'string' ? raw.action : 'improve';
  const action = (VALID_WRITE_ACTIONS.has(rawAction) ? rawAction : 'improve') as WritePayloadValidation['action'];
  const text = typeof raw.text === 'string' ? raw.text.slice(0, 24000) : '';
  const instructions = typeof raw.instructions === 'string' ? raw.instructions.slice(0, 2000) : '';
  const rawSummaryMode = typeof raw.summaryMode === 'string' ? (raw.summaryMode as SummaryMode) : 'key_points';
  const summaryMode: SummaryMode = VALID_SUMMARY_MODES.has(rawSummaryMode) ? rawSummaryMode : 'key_points';
  const targetLanguage =
    typeof raw.targetLanguage === 'string' && raw.targetLanguage.trim()
      ? raw.targetLanguage.trim().replace(/[^\w\s-]/g, '').slice(0, 40)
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

export interface ContactPayloadValidation {
  name: string;
  email: string;
  subject: string;
  message: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateContactPayload(
  body: unknown,
): { ok: true; data: ContactPayloadValidation } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid contact request body.' };
  }
  const raw = body as Record<string, unknown>;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 100) : '';
  const email = typeof raw.email === 'string' ? raw.email.trim().slice(0, 160) : '';
  const subject = typeof raw.subject === 'string' ? raw.subject.trim().slice(0, 150) : '';
  const message = typeof raw.message === 'string' ? raw.message.trim().slice(0, 4000) : '';

  if (name.length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (subject.length < 3) {
    return { ok: false, error: 'Please enter a brief subject (at least 3 characters).' };
  }
  if (message.length < 10) {
    return { ok: false, error: 'Please enter a message of at least 10 characters.' };
  }

  return { ok: true, data: { name, email, subject, message } };
}

export function sanitizeTelemetryPayload(body: unknown): {
  type: string;
  message: string;
  route: string;
  stack: string;
} | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;
  const message = typeof raw.message === 'string' ? raw.message.trim().slice(0, 500) : '';
  if (!message) return null;

  const stripSecrets = (val: string) =>
    val.replace(/([?&](token|key|secret|auth|code)=)[^&\s]+/gi, '$1[REDACTED]');

  return {
    type: typeof raw.type === 'string' ? raw.type.slice(0, 40) : 'client_error',
    message: stripSecrets(message),
    route: typeof raw.route === 'string' ? stripSecrets(raw.route.slice(0, 200)) : '/',
    stack: typeof raw.stack === 'string' ? stripSecrets(raw.stack.slice(0, 1000)) : '',
  };
}

export function isValidConfiguredWebhookUrl(rawUrl: string | undefined): string | null {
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

export function isOriginAllowed(
  originHeader: string | undefined,
  allowedOriginsEnv = '',
  appUrlEnv = '',
  nodeEnv = 'development',
): boolean {
  // Same-origin browser navigations / curl / server-to-server requests omit Origin header
  if (!originHeader) return true;

  try {
    const parsed = new URL(originHeader);
    const normalizedOrigin = parsed.origin;

    const configured = [
      ...allowedOriginsEnv.split(',').map((s) => s.trim()),
      appUrlEnv.trim(),
      'https://kikitech.pages.dev',
    ].filter((s) => s && !s.includes('MY_APP_URL'));

    for (const candidate of configured) {
      try {
        if (new URL(candidate).origin === normalizedOrigin) return true;
      } catch {
        if (candidate === normalizedOrigin) return true;
      }
    }

    if (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      return true;
    }

    // Allow AI Studio / Cloud Run / Cloudflare Pages / Firebase hosting domains
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.pages.dev') ||
        parsed.hostname.endsWith('.run.app') ||
        parsed.hostname.endsWith('.web.app') ||
        parsed.hostname.endsWith('.firebaseapp.com'))
    ) {
      return true;
    }

    if (nodeEnv !== 'production' && parsed.hostname.endsWith('.local')) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  const prune = (now: number) => {
    if (buckets.size < 2000) return;
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) buckets.delete(key);
    }
  };

  return {
    check(key: string, now = Date.now()): { allowed: boolean; remaining: number; resetAt: number } {
      prune(now);
      const existing = buckets.get(key);
      if (!existing || now >= existing.resetAt) {
        const next = { count: 1, resetAt: now + options.windowMs };
        buckets.set(key, next);
        return {
          allowed: true,
          remaining: Math.max(0, options.maxRequests - 1),
          resetAt: next.resetAt,
        };
      }
      if (existing.count >= options.maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          resetAt: existing.resetAt,
        };
      }
      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, options.maxRequests - existing.count),
        resetAt: existing.resetAt,
      };
    },
  };
}

export interface ParsedAiChatResponse {
  reply: string;
  recommendedToolId: string;
  recommendedToolName: string;
  stepByStep: string[];
  suggestedFollowUps: string[];
}

export function parseGeminiJsonResponse(rawText: string | undefined): ParsedAiChatResponse {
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

  // Strip optional markdown code fence if returned by the model
  const unfenced = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(unfenced) as Record<string, unknown>;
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
    const safeToolId = (VALID_TOOL_IDS as readonly string[]).includes(rawToolId) ? rawToolId : '';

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
    // Graceful fallback when model outputs plain text instead of valid JSON
    return {
      reply: unfenced || 'I am here to help with your document!',
      recommendedToolId: '',
      recommendedToolName: '',
      stepByStep: [],
      suggestedFollowUps: [],
    };
  }
}
