import assert from 'node:assert/strict';
import test from 'node:test';
import {
  colorDistance,
  computeAspectCropRect,
  computeResizedDimensions,
  computeSavingsPercent,
  formatToExtension,
  formatToMime,
  hexToRgbTuple,
  pagesTextToMarkdown,
  stripHtmlToBlocks,
  swapFileExtension,
} from './imageHelpers';

test('formatToMime and formatToExtension map image formats accurately', () => {
  assert.equal(formatToMime('jpeg'), 'image/jpeg');
  assert.equal(formatToMime('png'), 'image/png');
  assert.equal(formatToMime('webp'), 'image/webp');
  assert.equal(formatToExtension('jpeg'), 'jpg');
  assert.equal(formatToExtension('png'), 'png');
  assert.equal(formatToExtension('webp'), 'webp');
});

test('swapFileExtension replaces extension and appends suffix', () => {
  assert.equal(swapFileExtension('photo.PNG', 'jpg', '_compressed'), 'photo_compressed.jpg');
  assert.equal(swapFileExtension('avatar', 'webp', '_cutout'), 'avatar_cutout.webp');
});

test('computeResizedDimensions supports percent and locked/unlocked pixels', () => {
  assert.deepEqual(
    computeResizedDimensions(1000, 500, { mode: 'percent', percent: 50 }),
    { width: 500, height: 250 },
  );
  assert.deepEqual(
    computeResizedDimensions(1000, 500, { mode: 'pixels', width: 400, height: 400, lockAspect: true }),
    { width: 400, height: 200 },
  );
  assert.deepEqual(
    computeResizedDimensions(1000, 500, { mode: 'pixels', width: 400, height: 400, lockAspect: false }),
    { width: 400, height: 400 },
  );
});

test('computeAspectCropRect centers preset crops and applies free margins', () => {
  assert.deepEqual(computeAspectCropRect(1600, 800, '1:1'), {
    x: 400,
    y: 0,
    width: 800,
    height: 800,
  });
  assert.deepEqual(
    computeAspectCropRect(1000, 500, 'free', { top: 10, right: 10, bottom: 10, left: 10 }),
    { x: 100, y: 50, width: 800, height: 400 },
  );
});

test('colorDistance, computeSavingsPercent, and hexToRgbTuple compute accurately', () => {
  assert.equal(colorDistance({ r: 0, g: 0, b: 0 }, { r: 3, g: 4, b: 0 }), 5);
  assert.equal(computeSavingsPercent(1000, 250), 75);
  assert.equal(computeSavingsPercent(0, 100), 0);
  assert.deepEqual(hexToRgbTuple('#8750ED'), { r: 135, g: 80, b: 237 });
  assert.deepEqual(hexToRgbTuple('#fff'), { r: 255, g: 255, b: 255 });
});

test('pagesTextToMarkdown formats headings, bullets, and pipe tables', () => {
  const md = pagesTextToMarkdown('Quarterly.pdf', [
    'Executive Summary\n- Fast processing\nQ1 | 100 | 99%',
    '',
  ]);
  assert.match(md, /# Quarterly/);
  assert.match(md, /## Page 1/);
  assert.match(md, /### Executive Summary/);
  assert.match(md, /- Fast processing/);
  assert.match(md, /\| Q1 \| 100 \| 99% \|/);
  assert.match(md, /No selectable text on this page/);
});

test('stripHtmlToBlocks strips scripts/styles and decodes entities', () => {
  const blocks = stripHtmlToBlocks(
    '<html><head><style>body{color:red}</style><script>alert(1)</script></head><body><h1>Hello &amp; Welcome</h1><p>Line 1</p></body></html>',
  );
  assert.deepEqual(blocks, ['Hello & Welcome', 'Line 1']);
});
