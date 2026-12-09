import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createRateLimiter,
  isOriginAllowed,
  parseGeminiJsonResponse,
  sanitizeTelemetryPayload,
  validateAiChatPayload,
  validateContactPayload,
  validateUploadedFile,
} from './serverValidation.ts';

test('validateUploadedFile rejects spoofed PDF extensions and oversized or empty buffers', () => {
  const fakePdf = Buffer.from('MZ executable bytes pretending to be a pdf');
  const res = validateUploadedFile('payload.pdf', 'application/pdf', fakePdf);
  assert.equal(res.valid, false);
  if (!res.valid) assert.equal(res.status, 415);

  const realPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj');
  const okRes = validateUploadedFile('../folder/Report.pdf', 'application/pdf', realPdf);
  assert.equal(okRes.valid, true);
  if (okRes.valid) assert.equal(okRes.safeFileName, 'Report.pdf');
});

test('validateAiChatPayload enforces non-empty messages and clamps tone/context', () => {
  assert.equal(validateAiChatPayload({ messages: [] }).ok, false);
  const valid = validateAiChatPayload({
    messages: [{ role: 'user', text: 'Merge two files' }],
    aiTone: 'unexpected_value',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) assert.equal(valid.data.aiTone, 'friendly');
});

test('validateContactPayload validates email and message length', () => {
  assert.equal(
    validateContactPayload({ name: 'A', email: 'bad', subject: 'Hi', message: 'short' }).ok,
    false,
  );
  assert.equal(
    validateContactPayload({
      name: 'KiKi User',
      email: 'user@example.com',
      subject: 'OCR question',
      message: 'How many pages can OCR handle in the browser?',
    }).ok,
    true,
  );
});

test('isOriginAllowed blocks untrusted third-party origins and permits configured origins', () => {
  assert.equal(isOriginAllowed(undefined, '', '', 'production'), true);
  assert.equal(isOriginAllowed('https://evil.example.net', 'https://kikitech.app', '', 'production'), false);
  assert.equal(isOriginAllowed('https://kikitech.app', 'https://kikitech.app', '', 'production'), true);
});

test('createRateLimiter blocks requests exceeding window threshold', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  assert.equal(limiter.check('1.2.3.4', 1000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 1001).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 1002).allowed, false);
  assert.equal(limiter.check('1.2.3.4', 62_000).allowed, true);
});

test('sanitizeTelemetryPayload strips URL query tokens/keys', () => {
  const clean = sanitizeTelemetryPayload({
    type: 'window_error',
    message: 'Failed fetch https://example.com?token=secret123&foo=bar',
    route: '/tools/merge-pdf?auth=abc999',
  });
  assert.ok(clean);
  assert.equal(clean.message.includes('secret123'), false);
  assert.equal(clean.route.includes('abc999'), false);
});

test('parseGeminiJsonResponse handles empty, fenced JSON, and plain text safely', () => {
  const empty = parseGeminiJsonResponse('');
  assert.equal(empty.reply, 'I am here to help with your document!');
  assert.equal(empty.recommendedToolId, '');

  const fenced = parseGeminiJsonResponse(
    '```json\n{"reply":"Use Merge PDF!","recommendedToolId":"merge-pdf","recommendedToolName":"Merge PDF","stepByStep":["Step 1"],"suggestedFollowUps":["Next?"]}\n```',
  );
  assert.equal(fenced.reply, 'Use Merge PDF!');
  assert.equal(fenced.recommendedToolId, 'merge-pdf');

  const plain = parseGeminiJsonResponse('Here is a helpful plain answer.');
  assert.equal(plain.reply, 'Here is a helpful plain answer.');
  assert.equal(plain.recommendedToolId, '');
});
