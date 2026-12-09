import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet as healthGet, onRequestOptions as healthOptions, onRequest as healthFallback } from '../../functions/api/health.js';
import { onRequestPost as aiWritePost, onRequestOptions as aiWriteOptions, onRequest as aiWriteFallback } from '../../functions/api/ai/write.js';
import { onRequestPost as aiChatPost, onRequestOptions as aiChatOptions, onRequest as aiChatFallback } from '../../functions/api/ai/chat.js';
import { onRequestPost as contactPost, onRequestOptions as contactOptions, onRequest as contactFallback } from '../../functions/api/contact.js';
import { onRequestPost as inspectPost, onRequestOptions as inspectOptions, onRequest as inspectFallback } from '../../functions/api/files/inspect.js';
import { onRequestPost as telemetryPost, onRequest as telemetryFallback } from '../../functions/api/telemetry/error.js';
import { onRequest as catchAllRequest, onRequestOptions as catchAllOptions } from '../../functions/api/[[path]].js';

function makeContext(url: string, init: RequestInit = {}, env: Record<string, unknown> = {}) {
  return {
    request: new Request(url, init),
    env: {
      APP_URL: 'https://kikitech.pages.dev',
      ALLOWED_ORIGINS: 'https://kikitech.pages.dev',
      ...env,
    },
  };
}

async function readJson(res: Response) {
  const ct = res.headers.get('content-type') || '';
  assert.match(ct, /application\/json/i);
  const text = await res.text();
  assert.ok(text.trim().length > 0, 'API response body must never be empty');
  return JSON.parse(text) as Record<string, unknown>;
}

test('GET /api/health returns 200 JSON and rejects POST with 405 JSON', async () => {
  const res = await healthGet(makeContext('https://kikitech.pages.dev/api/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = await readJson(res);
  assert.equal(body.ok, true);
  assert.equal(body.runtime, 'cloudflare-pages-functions');

  const preflight = await healthOptions(
    makeContext('https://kikitech.pages.dev/api/health', {
      method: 'OPTIONS',
      headers: { Origin: 'https://kikitech.pages.dev' },
    }),
  );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://kikitech.pages.dev');

  const wrongMethod = await healthFallback(makeContext('https://kikitech.pages.dev/api/health', { method: 'POST' }));
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET, OPTIONS');
  const errBody = await readJson(wrongMethod);
  assert.match(String(errBody.error), /not allowed/i);
});

test('POST /api/ai/write returns 200 JSON on success, 503 if key missing, 400 on bad payload, and 405 on GET', async () => {
  const missingKeyRes = await aiWritePost(
    makeContext(
      'https://kikitech.pages.dev/api/ai/write',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'improve', text: 'Hello world document text.' }),
      },
      { GEMINI_API_KEY: '' },
    ),
  );
  assert.equal(missingKeyRes.status, 503);
  const missingBody = await readJson(missingKeyRes);
  assert.match(String(missingBody.error), /GEMINI_API_KEY/i);

  const emptyPayloadRes = await aiWritePost(
    makeContext(
      'https://kikitech.pages.dev/api/ai/write',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'improve', text: '   ' }),
      },
      { GEMINI_API_KEY: 'test-key' },
    ),
  );
  assert.equal(emptyPayloadRes.status, 400);
  const emptyErr = await readJson(emptyPayloadRes);
  assert.match(String(emptyErr.error), /select or enter some text/i);

  const mockGeminiFetch = async () =>
    new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: 'Polished professional output.' }] } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );

  const okRes = await aiWritePost(
    makeContext(
      'https://kikitech.pages.dev/api/ai/write',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://kikitech.pages.dev' },
        body: JSON.stringify({ action: 'improve', text: 'Rough draft text.' }),
      },
      { GEMINI_API_KEY: 'test-key', __fetchImpl: mockGeminiFetch },
    ),
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get('access-control-allow-origin'), 'https://kikitech.pages.dev');
  const okBody = await readJson(okRes);
  assert.equal(okBody.result, 'Polished professional output.');

  const getRes = await aiWriteFallback(makeContext('https://kikitech.pages.dev/api/ai/write', { method: 'GET' }));
  assert.equal(getRes.status, 405);
  assert.equal(getRes.headers.get('allow'), 'POST, OPTIONS');
  await readJson(getRes);

  const optRes = await aiWriteOptions(
    makeContext('https://kikitech.pages.dev/api/ai/write', {
      method: 'OPTIONS',
      headers: { Origin: 'https://kikitech.pages.dev' },
    }),
  );
  assert.equal(optRes.status, 204);
});

test('POST /api/ai/chat returns parsed JSON schema response and maps 401/405 properly', async () => {
  const mockChatFetch = async () =>
    new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    reply: 'Use Merge PDF to combine your files!',
                    recommendedToolId: 'merge-pdf',
                    recommendedToolName: 'Merge PDF',
                    stepByStep: ['Step 1: Open Merge PDF'],
                    suggestedFollowUps: ['Can I reorder pages too?'],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );

  const okRes = await aiChatPost(
    makeContext(
      'https://kikitech.pages.dev/api/ai/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', text: 'How do I combine two PDFs?' }],
          aiTone: 'friendly',
        }),
      },
      { GEMINI_API_KEY: 'test-key', __fetchImpl: mockChatFetch },
    ),
  );
  assert.equal(okRes.status, 200);
  const okBody = await readJson(okRes);
  assert.equal(okBody.recommendedToolId, 'merge-pdf');
  assert.match(String(okBody.reply), /Merge PDF/);

  const invalidKeyFetch = async () =>
    new Response(JSON.stringify({ error: { code: 400, message: 'API key not valid.' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });

  const authErrRes = await aiChatPost(
    makeContext(
      'https://kikitech.pages.dev/api/ai/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', text: 'Hello KiKi' }] }),
      },
      { GEMINI_API_KEY: 'bad-key', __fetchImpl: invalidKeyFetch },
    ),
  );
  assert.equal(authErrRes.status, 401);
  const authErrBody = await readJson(authErrRes);
  assert.match(String(authErrBody.error), /GEMINI_API_KEY/i);

  const badMethod = await aiChatFallback(makeContext('https://kikitech.pages.dev/api/ai/chat', { method: 'PUT' }));
  assert.equal(badMethod.status, 405);
  await readJson(badMethod);

  const optRes = await aiChatOptions(
    makeContext('https://kikitech.pages.dev/api/ai/chat', {
      method: 'OPTIONS',
      headers: { Origin: 'https://kikitech.pages.dev' },
    }),
  );
  assert.equal(optRes.status, 204);
});

test('POST /api/contact refuses fake success when webhook is unconfigured or fails', async () => {
  const validPayload = {
    name: 'Alex Rivera',
    email: 'alex@example.org',
    subject: 'PDF OCR question',
    message: 'Testing real contact webhook configuration on Cloudflare Pages.',
  };

  const unconfiguredRes = await contactPost(
    makeContext(
      'https://kikitech.pages.dev/api/contact',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      },
      { CONTACT_WEBHOOK_URL: '' },
    ),
  );
  assert.equal(unconfiguredRes.status, 503);
  const unconfiguredBody = await readJson(unconfiguredRes);
  assert.equal(unconfiguredBody.ok, false);
  assert.equal(unconfiguredBody.configured, false);
  assert.match(String(unconfiguredBody.error), /CONTACT_WEBHOOK_URL/);

  const failingWebhookFetch = async () => new Response('Webhook Offline', { status: 500 });
  const failedRes = await contactPost(
    makeContext(
      'https://kikitech.pages.dev/api/contact',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      },
      {
        CONTACT_WEBHOOK_URL: 'https://script.google.com/macros/s/demo/exec',
        __fetchImpl: failingWebhookFetch,
      },
    ),
  );
  assert.equal(failedRes.status, 502);
  const failedBody = await readJson(failedRes);
  assert.equal(failedBody.ok, false);

  let hop = 0;
  const workingAppsScriptFetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
    hop += 1;
    if (hop === 1) {
      assert.equal(init?.method, 'POST');
      return new Response('', {
        status: 302,
        headers: { Location: 'https://script.googleusercontent.com/macros/echo?k=1' },
      });
    }
    assert.equal(init?.method, 'GET');
    return new Response('OK', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  };

  const okRes = await contactPost(
    makeContext(
      'https://kikitech.pages.dev/api/contact',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      },
      {
        CONTACT_WEBHOOK_URL: 'https://script.google.com/macros/s/demo/exec',
        __fetchImpl: workingAppsScriptFetch,
      },
    ),
  );
  assert.equal(okRes.status, 201);
  const okBody = await readJson(okRes);
  assert.equal(okBody.ok, true);
  assert.equal(okBody.webhookForwarded, true);
  assert.match(String(okBody.ticketId), /^KIKI-/);

  const methodErr = await contactFallback(makeContext('https://kikitech.pages.dev/api/contact', { method: 'GET' }));
  assert.equal(methodErr.status, 405);
  await readJson(methodErr);

  const optRes = await contactOptions(
    makeContext('https://kikitech.pages.dev/api/contact', {
      method: 'OPTIONS',
      headers: { Origin: 'https://kikitech.pages.dev' },
    }),
  );
  assert.equal(optRes.status, 204);
});

test('POST /api/files/inspect computes SHA-256 for valid PDFs and rejects spoofed headers', async () => {
  const pdfForm = new FormData();
  pdfForm.append('file', new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj'], 'sample.pdf', { type: 'application/pdf' }));

  const okRes = await inspectPost(
    makeContext('https://kikitech.pages.dev/api/files/inspect', {
      method: 'POST',
      body: pdfForm,
    }),
  );
  assert.equal(okRes.status, 200);
  const okBody = await readJson(okRes);
  assert.equal(okBody.fileName, 'sample.pdf');
  assert.equal(okBody.processedInCloud, true);
  assert.equal(String(okBody.sha256).length, 64);

  const spoofForm = new FormData();
  spoofForm.append('file', new File(['NOT_A_PDF_BYTES'], 'fake.pdf', { type: 'application/pdf' }));
  const spoofRes = await inspectPost(
    makeContext('https://kikitech.pages.dev/api/files/inspect', {
      method: 'POST',
      body: spoofForm,
    }),
  );
  assert.equal(spoofRes.status, 415);
  await readJson(spoofRes);

  const missingFileRes = await inspectPost(
    makeContext('https://kikitech.pages.dev/api/files/inspect', {
      method: 'POST',
      body: new FormData(),
    }),
  );
  assert.equal(missingFileRes.status, 400);
  await readJson(missingFileRes);

  const wrongMethod = await inspectFallback(makeContext('https://kikitech.pages.dev/api/files/inspect', { method: 'DELETE' }));
  assert.equal(wrongMethod.status, 405);
  await readJson(wrongMethod);

  const optRes = await inspectOptions(
    makeContext('https://kikitech.pages.dev/api/files/inspect', {
      method: 'OPTIONS',
      headers: { Origin: 'https://kikitech.pages.dev' },
    }),
  );
  assert.equal(optRes.status, 204);
});

test('POST /api/telemetry/error and catch-all /api/[[path]] always return valid JSON', async () => {
  const telOk = await telemetryPost(
    makeContext('https://kikitech.pages.dev/api/telemetry/error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'window_error', message: 'Boom', route: '/tools/merge-pdf' }),
    }),
  );
  assert.equal(telOk.status, 202);
  const telBody = await readJson(telOk);
  assert.equal(telBody.accepted, true);

  const telBadMethod = await telemetryFallback(
    makeContext('https://kikitech.pages.dev/api/telemetry/error', { method: 'GET' }),
  );
  assert.equal(telBadMethod.status, 405);
  await readJson(telBadMethod);

  const unknownApi = await catchAllRequest(
    makeContext('https://kikitech.pages.dev/api/does-not-exist', { method: 'POST' }),
  );
  assert.equal(unknownApi.status, 404);
  const notFoundBody = await readJson(unknownApi);
  assert.match(String(notFoundBody.error), /not found/i);

  const catchAllOpt = await catchAllOptions(
    makeContext('https://kikitech.pages.dev/api/does-not-exist', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example.org' },
    }),
  );
  assert.equal(catchAllOpt.status, 403);
  await readJson(catchAllOpt);
});
