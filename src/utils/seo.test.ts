import assert from 'node:assert/strict';
import test from 'node:test';
import { getSeoMetadataForRoute, parseAppRoute, routeToPath } from './seo.ts';

test('parseAppRoute resolves tool SEO pages, workspaces, and legal routes accurately', () => {
  assert.deepEqual(parseAppRoute('/'), { kind: 'home' });
  assert.deepEqual(parseAppRoute('/tools/merge-pdf/'), { kind: 'tool', toolId: 'merge-pdf' });
  assert.deepEqual(parseAppRoute('/tools/word-editor'), { kind: 'workspace', mode: 'word' });
  assert.deepEqual(parseAppRoute('/workspace/excel'), { kind: 'workspace', mode: 'excel' });
  assert.deepEqual(parseAppRoute('/privacy'), { kind: 'legal', page: 'privacy' });
  assert.deepEqual(parseAppRoute('/data-retention'), { kind: 'legal', page: 'data-retention' });
  assert.deepEqual(parseAppRoute('/tools/nonexistent-slug'), { kind: 'home' });
});

test('getSeoMetadataForRoute builds canonical URLs and structured data for tool pages', () => {
  const meta = getSeoMetadataForRoute({ kind: 'tool', toolId: 'ocr-pdf' }, 'https://kikitech.example.com/');
  assert.equal(meta.canonicalUrl, 'https://kikitech.example.com/tools/ocr-pdf');
  assert.match(meta.title, /OCR PDF/i);
  assert.equal(meta.ogType, 'article');
  assert.equal(routeToPath({ kind: 'tool', toolId: 'ocr-pdf' }), '/tools/ocr-pdf');
});
