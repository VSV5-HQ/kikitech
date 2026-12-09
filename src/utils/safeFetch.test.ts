import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiResponseError, parseResponseSafely, safeFetchJson } from './safeFetch.ts';
import { postToContactWebhook } from './webhookClient.ts';

test('parseResponseSafely parses valid JSON response cleanly', async () => {
  const res = new Response(JSON.stringify({ ok: true, ticketId: 'KIKI-1234' }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
  const parsed = await parseResponseSafely<{ ok: boolean; ticketId: string }>(res, '/api/contact');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data?.ticketId, 'KIKI-1234');
});

test('parseResponseSafely handles empty 200 and empty 502 responses without Unexpected end of JSON input', async () => {
  const emptyOk = new Response('', { status: 200, headers: { 'Content-Type': 'application/json' } });
  const res1 = await parseResponseSafely(emptyOk, '/api/ai/chat');
  assert.equal(res1.ok, false);
  assert.equal(res1.data, null);
  assert.match(res1.errorMessage || '', /empty response/i);

  const empty502 = new Response('', { status: 502, statusText: 'Bad Gateway' });
  const res2 = await parseResponseSafely(empty502, '/api/ai/write');
  assert.equal(res2.ok, false);
  assert.match(res2.errorMessage || '', /502/);
  assert.match(res2.errorMessage || '', /empty response/i);
});

test('parseResponseSafely handles HTML fallback pages and malformed JSON', async () => {
  const htmlRes = new Response('<!doctype html><html><body>Not Found</body></html>', {
    status: 405,
    headers: { 'Content-Type': 'text/html' },
  });
  const res1 = await parseResponseSafely(htmlRes, '/api/contact');
  assert.equal(res1.ok, false);
  assert.match(res1.errorMessage || '', /HTML/i);

  const malformed = new Response('{"reply": "hello"', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const res2 = await parseResponseSafely(malformed, '/api/ai/chat');
  assert.equal(res2.ok, false);
  assert.match(res2.errorMessage || '', /malformed|non-JSON/i);
});

test('parseResponseSafely surfaces API JSON error message on HTTP error status', async () => {
  const errRes = new Response(JSON.stringify({ error: 'KiKi AI is experiencing high demand.' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' },
  });
  const parsed = await parseResponseSafely(errRes, '/api/ai/chat');
  assert.equal(parsed.ok, false);
  assert.equal(parsed.errorMessage, 'KiKi AI is experiencing high demand.');
});

test('parseResponseSafely handles empty HTTP 400/401/403/404/405/429/500 responses with clear messages', async () => {
  const statuses = [400, 401, 403, 404, 405, 429, 500];
  for (const status of statuses) {
    const res = new Response('', { status });
    const parsed = await parseResponseSafely(res, '/api/ai/write');
    assert.equal(parsed.ok, false);
    assert.equal(parsed.data, null);
    assert.ok(parsed.errorMessage?.includes(String(status)), `Expected message to mention HTTP ${status}`);
    assert.match(parsed.errorMessage || '', /empty response/i);
  }
});

test('safeFetchJson throws ApiResponseError on network failure or invalid JSON', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response('', { status: 500, statusText: 'Internal Server Error' })) as typeof fetch;
    await assert.rejects(
      () => safeFetchJson('/api/files/inspect', { method: 'POST' }),
      (err: unknown) => err instanceof ApiResponseError && err.status === 500 && err.url === '/api/files/inspect',
    );

    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    await assert.rejects(
      () => safeFetchJson('/api/ai/write', { method: 'POST' }),
      (err: unknown) =>
        err instanceof ApiResponseError && err.status === 0 && /network connection/i.test(err.message),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('postToContactWebhook handles Google Apps Script 302 redirect and empty/non-JSON responses', async () => {
  const calls: Array<{ url: string; method: string }> = [];
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    calls.push({ url, method });
    if (calls.length === 1) {
      return new Response('', {
        status: 302,
        headers: { Location: 'https://script.googleusercontent.com/macros/echo?user_content_key=abc' },
      });
    }
    // Apps Script echo returning plain text instead of JSON
    return new Response('OK', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }) as typeof fetch;

  const result = await postToContactWebhook(
    'https://script.google.com/macros/s/demo/exec',
    { name: 'Test', email: 'test@example.com', message: 'Hello KiKi' },
    { fetchImpl: mockFetch },
  );

  assert.equal(result.ok, true);
  assert.equal(result.redirected, true);
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[1].method, 'GET');
  assert.equal(result.bodyText, 'OK');
});

test('postToContactWebhook handles empty 200 response and Google login redirect detection', async () => {
  const emptyMock = (async () => new Response('', { status: 200 })) as typeof fetch;
  const emptyRes = await postToContactWebhook('https://example.com/hook', { a: 1 }, { fetchImpl: emptyMock });
  assert.equal(emptyRes.ok, true);

  const loginRedirectMock = (async (input: RequestInfo | URL) => {
    if (String(input).includes('accounts.google.com')) {
      return new Response('<html>Sign in</html>', { status: 200 });
    }
    return new Response('', {
      status: 302,
      headers: { Location: 'https://accounts.google.com/ServiceLogin?continue=https://script.google.com' },
    });
  }) as typeof fetch;
  const loginRes = await postToContactWebhook(
    'https://script.google.com/macros/s/demo/exec',
    { a: 1 },
    { fetchImpl: loginRedirectMock },
  );
  assert.equal(loginRes.ok, false);
  assert.match(loginRes.error || '', /Anyone/i);
});
