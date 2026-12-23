import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  MAX_UPLOAD_BYTES,
  VALID_TOOL_IDS,
  createRateLimiter,
  isOriginAllowed,
  isValidConfiguredWebhookUrl,
  parseGeminiJsonResponse,
  sanitizeTelemetryPayload,
  validateAiChatPayload,
  validateAiWritePayload,
  validateContactPayload,
  validateUploadedFile,
} from './src/utils/serverValidation';
import { postToContactWebhook } from './src/utils/webhookClient';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

// Respect reverse proxy headers (Cloud Run / load balancer) for accurate client IP rate limiting & HTTPS detection
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers middleware (compatible with AI Studio preview iframe)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Strict CORS middleware for API endpoints
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  const allowed = isOriginAllowed(
    origin,
    process.env.ALLOWED_ORIGINS || '',
    process.env.APP_URL || '',
    process.env.NODE_ENV || 'development',
  );

  if (origin && !allowed) {
    res.status(403).json({ error: 'Origin not permitted by KiKi Tech CORS policy.' });
    return;
  }

  if (origin && allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  // Ensure all API endpoints default to JSON responses
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  next();
});

app.use(express.json({ limit: '1mb' }));

// Rate limiters
const aiRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 25 });
const uploadRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });
const contactRateLimiter = createRateLimiter({ windowMs: 15 * 60_000, maxRequests: 10 });
const telemetryRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 40 });

function rateLimitMiddleware(
  limiter: ReturnType<typeof createRateLimiter>,
  maxRequests: number,
  friendlyMessage: string,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const check = limiter.check(clientIp);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(check.remaining));
    if (!check.allowed) {
      const retryAfterSec = Math.max(1, Math.ceil((check.resetAt - Date.now()) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: friendlyMessage });
      return;
    }
    next();
  };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add your key in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractFriendlyGeminiError(err: unknown): { status: number; message: string; retryable: boolean } {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown AI error');
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: raw, retryable: false };
  }

  let parsedMessage = raw;
  let code = 500;
  let apiStatus = '';

  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const obj = JSON.parse(raw.slice(jsonStart));
      const inner = obj?.error ?? obj;
      if (typeof inner?.message === 'string') parsedMessage = inner.message;
      if (typeof inner?.code === 'number') code = inner.code;
      if (typeof inner?.status === 'string') apiStatus = inner.status;
    } catch {
      // keep raw message
    }
  }

  const lower = `${parsedMessage} ${apiStatus}`.toLowerCase();
  const isInvalidKey =
    code === 401 || lower.includes('api key not valid') || lower.includes('unauthenticated');
  const isUnavailable =
    code === 503 || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded');
  const isRateLimit = code === 429 || lower.includes('resource_exhausted') || lower.includes('quota');
  const isNetwork = lower.includes('fetch failed') || lower.includes('econnreset') || lower.includes('timeout');

  if (isInvalidKey) {
    return {
      status: 401,
      message: 'The configured GEMINI_API_KEY was rejected by the AI provider. Please verify your API key.',
      retryable: false,
    };
  }
  if (isUnavailable) {
    return {
      status: 503,
      message: 'KiKi AI is experiencing high demand right now. Please try your question again in a moment.',
      retryable: true,
    };
  }
  if (isRateLimit) {
    return {
      status: 429,
      message: 'KiKi AI is temporarily rate-limited. Please wait a few seconds and try again.',
      retryable: true,
    };
  }
  if (isNetwork) {
    return {
      status: 503,
      message: 'Could not reach the AI service due to a temporary network issue. Please try again.',
      retryable: true,
    };
  }
  if (code === 400 || code === 403) {
    return { status: code, message: parsedMessage, retryable: false };
  }
  return { status: 500, message: 'Unable to complete the AI request right now.', retryable: false };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const info = extractFriendlyGeminiError(err);
      if (!info.retryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 800 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const KIKI_SYSTEM_INSTRUCTION = `You are KiKi AI, the Scholar Bunny assistant for KiKi Tech ("Your Documents, Made Magical!").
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

function resolvePublicBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL || process.env.VITE_SITE_URL || '';
  if (envUrl && !envUrl.includes('MY_APP_URL') && !envUrl.includes('example.com')) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0] || req.protocol || 'https';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'KiKi Tech Document Platform',
    timestamp: new Date().toISOString(),
  });
});

app.post(
  '/api/ai/chat',
  rateLimitMiddleware(aiRateLimiter, 25, 'Too many requests to KiKi AI. Please wait a minute and try again.'),
  async (req: Request, res: Response) => {
    try {
      const check = validateAiChatPayload(req.body);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const { messages, documentContext, activeTool, aiTone } = check.data;

      const ai = getGeminiClient();
      const recentMessages = messages.slice(-12).map((m) => {
        const speaker = m.role === 'user' ? 'User' : 'KiKi AI';
        return `${speaker}: ${m.text}`;
      });

      const contextBlock = [
        `Preferred tone: ${aiTone}`,
        activeTool ? `User currently has tool/workspace open: ${activeTool}` : '',
        documentContext
          ? `Uploaded/active document excerpt:\n"""\n${documentContext}\n"""`
          : '',
        `Conversation:\n${recentMessages.join('\n')}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: contextBlock,
          config: {
            systemInstruction: KIKI_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description: 'Helpful, warm, clear answer from KiKi AI.',
                },
                recommendedToolId: {
                  type: Type.STRING,
                  description: 'Exact toolId from the allowlist if a tool fits the user intent, or empty string if none.',
                },
                recommendedToolName: {
                  type: Type.STRING,
                  description: 'Human-readable name for the recommended tool button, e.g. Merge PDF.',
                },
                stepByStep: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Optional 5 concise step-by-step instructions when guiding a user through a tool.',
                },
                suggestedFollowUps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Up to 3 short suggested next questions.',
                },
              },
              required: ['reply', 'recommendedToolId', 'recommendedToolName', 'stepByStep', 'suggestedFollowUps'],
            },
          },
        }),
      );

      const parsed = parseGeminiJsonResponse(response.text);
      res.status(200).json(parsed);
    } catch (err: unknown) {
      const info = extractFriendlyGeminiError(err);
      console.error('[API /api/ai/chat ERROR]', {
        status: info.status,
        message: info.message,
        rawError: err instanceof Error ? err.message : String(err),
      });
      res.status(info.status).json({ error: info.message });
    }
  },
);

app.post(
  '/api/ai/write',
  rateLimitMiddleware(aiRateLimiter, 25, 'Too many writing requests right now. Please wait a minute and try again.'),
  async (req: Request, res: Response) => {
    try {
      const check = validateAiWritePayload(req.body);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const { action, text, targetLanguage, instructions, summaryMode } = check.data;

      const ai = getGeminiClient();
      const summaryPrompts: Record<string, string> = {
        short: 'Write a crisp 2-3 sentence executive summary capturing only the core message.',
        detailed: 'Write a thorough, well-structured detailed summary with section headings covering all major ideas, evidence, and context.',
        key_points: 'Extract the most important key points as a clean, easy-to-scan bulleted list.',
        conclusions: 'Identify the main conclusions, decisions, implications, and recommended next steps clearly.',
      };
      const promptMap: Record<string, string> = {
        grammar: 'Correct all spelling, grammar, and punctuation errors while preserving the original meaning and structure. Return only the corrected text.',
        rewrite: 'Rewrite this text so it is clearer, smoother, and better structured while keeping the core message. Return only the rewritten text.',
        improve: 'Polish and elevate this writing for professional clarity, flow, and readability. Return only the improved text.',
        translate: `Translate this text accurately and naturally into ${targetLanguage}. Return only the translated text.`,
        summarize: summaryPrompts[summaryMode] || summaryPrompts.key_points,
        explain: 'Explain this passage in simple, easy-to-understand everyday language.',
        generate: `Draft a clean, well-structured professional document based on these instructions: ${instructions || text}. Use clear headings and paragraphs.`,
        qa: `Answer the following question accurately using only the provided document text. If the answer is not in the document, say so clearly.\n\nQuestion: ${instructions}`,
      };

      const taskInstruction = promptMap[action] || promptMap.improve;
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `${taskInstruction}\n\n---\n${text}`,
          config: {
            systemInstruction: 'You are KiKi AI, an expert academic and business writing editor. Output clean, ready-to-paste text without conversational filler.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      );

      const resultText = (response.text ?? '').trim();
      if (!resultText) {
        console.warn('[API /api/ai/write EMPTY_RESPONSE]');
        res.status(502).json({ error: 'KiKi AI returned an empty response. Please try again.' });
        return;
      }
      res.status(200).json({ result: resultText });
    } catch (err: unknown) {
      const info = extractFriendlyGeminiError(err);
      console.error('[API /api/ai/write ERROR]', {
        status: info.status,
        message: info.message,
        rawError: err instanceof Error ? err.message : String(err),
      });
      res.status(info.status).json({ error: info.message });
    }
  },
);

app.post(
  '/api/files/inspect',
  rateLimitMiddleware(uploadRateLimiter, 30, 'Too many file verification requests. Please try again shortly.'),
  upload.single('file'),
  (req: Request, res: Response) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file received.' });
      return;
    }

    try {
      const validation = validateUploadedFile(file.originalname, file.mimetype, file.buffer);
      if (!validation.valid) {
        res.status(validation.status).json({ error: validation.error });
        return;
      }

      const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
      const previewText = validation.isText ? file.buffer.toString('utf8').slice(0, 4000) : '';

      res.status(200).json({
        fileName: validation.safeFileName,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        sha256,
        previewText,
        processedInCloud: true,
        note: 'Inspected strictly in temporary server memory and immediately zeroed/discarded.',
      });
    } catch (err: unknown) {
      console.error('[API /api/files/inspect ERROR]', err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: 'Unable to inspect the uploaded file.' });
    } finally {
      // Explicitly zero uploaded memory buffer after inspection
      file.buffer.fill(0);
    }
  },
);

app.post(
  '/api/contact',
  rateLimitMiddleware(contactRateLimiter, 10, 'Too many contact submissions. Please wait 15 minutes before trying again.'),
  async (req: Request, res: Response) => {
    try {
      const check = validateContactPayload(req.body);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }

      const webhookUrl = isValidConfiguredWebhookUrl(process.env.CONTACT_WEBHOOK_URL);
      if (!webhookUrl) {
        console.warn('[API /api/contact MISSING_WEBHOOK_CONFIG]');
        res.status(503).json({
          ok: false,
          configured: false,
          error:
            'Contact delivery webhook (CONTACT_WEBHOOK_URL) is not configured yet. Please email support directly or configure CONTACT_WEBHOOK_URL.',
        });
        return;
      }

      const ticketId = `KIKI-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const payload = {
        ticketId,
        receivedAt: new Date().toISOString(),
        name: check.data.name,
        email: check.data.email,
        subject: check.data.subject,
        messageLength: check.data.message.length,
      };

      console.info('[CONTACT_SUBMISSION]', JSON.stringify(payload));

      const webhookResult = await postToContactWebhook(webhookUrl, {
        ...payload,
        message: check.data.message,
      });

      if (!webhookResult.ok) {
        console.error('[API /api/contact WEBHOOK_FAILED]', {
          endpoint: '/api/contact',
          webhookStatus: webhookResult.status,
          redirected: webhookResult.redirected,
          error: webhookResult.error,
        });
        res.status(502).json({
          ok: false,
          error: webhookResult.error || 'Failed to deliver your contact message to the support webhook.',
        });
        return;
      }

      res.status(201).json({
        ok: true,
        ticketId,
        webhookForwarded: true,
        message: `Thank you, ${check.data.name}! Your inquiry (${ticketId}) has been delivered.`,
      });
    } catch (err: unknown) {
      console.error('[API /api/contact ERROR]', err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: 'Unable to submit your contact inquiry right now.' });
    }
  },
);

app.post(
  '/api/telemetry/error',
  rateLimitMiddleware(telemetryRateLimiter, 40, 'Telemetry rate limit reached.'),
  (req: Request, res: Response) => {
    try {
      const clean = sanitizeTelemetryPayload(req.body);
      if (!clean) {
        res.status(400).json({ error: 'Invalid telemetry payload.' });
        return;
      }
      console.error('[CLIENT_ERROR_MONITOR]', JSON.stringify({ ...clean, ts: new Date().toISOString() }));
      res.status(202).json({ accepted: true });
    } catch (err: unknown) {
      console.error('[API /api/telemetry/error ERROR]', err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: 'Unable to record telemetry event.' });
    }
  },
);

// Dynamic SEO routes
app.get('/robots.txt', (req: Request, res: Response) => {
  const baseUrl = resolvePublicBaseUrl(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(
    [
      'User-agent: *',
      'Allow: /',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n'),
  );
});

app.get('/sitemap.xml', (req: Request, res: Response) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const today = new Date().toISOString().split('T')[0];

  const staticRoutes = [
    '/',
    '/workspace/word',
    '/workspace/excel',
    '/workspace/powerpoint',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/cookies',
    '/data-retention',
  ];

  const toolRoutes = VALID_TOOL_IDS
    .filter((id) => !id.endsWith('-editor'))
    .map((id) => `/tools/${id}`);

  const urls = [...staticRoutes, ...toolRoutes];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((route) => {
      const priority = route === '/' ? '1.0' : route.startsWith('/tools/') ? '0.8' : '0.6';
      return `  <url><loc>${baseUrl}${route}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>${priority}</priority></url>`;
    }),
    '</urlset>',
  ].join('\n');

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

// JSON 405 for unsupported HTTP methods on known API endpoints
const METHOD_NOT_ALLOWED_ALLOW: Record<string, string> = {
  '/api/health': 'GET, OPTIONS',
  '/api/ai/chat': 'POST, OPTIONS',
  '/api/ai/write': 'POST, OPTIONS',
  '/api/files/inspect': 'POST, OPTIONS',
  '/api/contact': 'POST, OPTIONS',
  '/api/telemetry/error': 'POST, OPTIONS',
};

for (const [routePath, allowHeader] of Object.entries(METHOD_NOT_ALLOWED_ALLOW)) {
  app.all(routePath, (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Allow', allowHeader);
    res.status(405).json({
      error: `Method ${req.method} is not allowed on this endpoint. Allowed methods: ${allowHeader}.`,
    });
  });
}

// JSON 404 for unknown API paths
app.use('/api', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Express JSON error handler (catches multer LIMIT_FILE_SIZE, malformed JSON, and unexpected server errors)
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: `File exceeds maximum allowed upload size of ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`,
      });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }
  if (
    err &&
    typeof err === 'object' &&
    (('type' in err && (err as { type?: string }).type === 'entity.parse.failed') ||
      (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400))
  ) {
    res.status(400).json({ error: 'Malformed JSON request body.' });
    return;
  }
  console.error('[SERVER_ERROR]', {
    method: req.method,
    path: req.originalUrl,
    error: err instanceof Error ? err.message : String(err),
  });
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrEnabled ? { server: httpServer } : false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '7d',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KiKi Tech server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
