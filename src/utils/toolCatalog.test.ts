import test from 'node:test';
import assert from 'node:assert/strict';
import { DOCUMENT_TOOLS, detectBestToolForFile, findToolById, searchTools } from './toolCatalog';

test('tool catalog includes all required PDF, image, AI, converter, editor, security, optimization, and suite tools', () => {
  const requiredIds = [
    'merge-pdf', 'split-pdf', 'reorder-pages', 'delete-pages', 'extract-pages', 'rotate-pdf', 'organize-pdf',
    'pdf-to-word', 'pdf-to-excel', 'pdf-to-powerpoint', 'pdf-to-jpg', 'pdf-to-png', 'pdf-to-txt',
    'pdf-to-markdown', 'html-to-pdf',
    'word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf', 'images-to-pdf',
    'edit-pdf', 'add-text', 'add-images', 'highlight', 'underline', 'add-comments', 'draw',
    'add-shapes', 'add-links', 'add-signatures', 'add-watermarks', 'add-page-numbers',
    'protect-pdf', 'unlock-pdf', 'redact-pdf', 'flatten-pdf', 'manage-metadata',
    'compress-pdf', 'repair-pdf', 'ocr-pdf', 'optimize-pdf',
    'compare-pdf', 'crop-pdf', 'rotate-pages', 'pdf-to-pdfa',
    'word-editor', 'excel-editor', 'powerpoint-editor',
    'compress-image', 'resize-image', 'crop-image', 'photo-editor', 'rotate-image',
    'watermark-image', 'meme-generator', 'blur-face', 'convert-to-jpg', 'png-to-jpg',
    'jpg-to-png', 'webp-to-jpg', 'jpg-to-webp', 'gif-convert', 'svg-to-png',
    'remove-background', 'image-upscaler', 'image-enhancer',
    'ai-pdf-chat', 'ai-summarizer', 'ai-translator', 'ai-writer', 'ai-grammar', 'ai-qa',
  ];

  for (const id of requiredIds) {
    const tool = findToolById(id);
    assert.ok(tool, `Expected tool ${id} to exist`);
    assert.equal(tool.steps.length, 5, `Expected 5 KiKi guide steps for ${id}`);
  }
  assert.equal(DOCUMENT_TOOLS.length, 71);
});

test('natural-language search and file routing match user phrasing accurately', () => {
  assert.equal(searchTools('Merge two PDFs')[0]?.id, 'merge-pdf');
  assert.equal(searchTools('Convert PDF to Word')[0]?.id, 'pdf-to-word');
  assert.equal(searchTools('Compress a PDF')[0]?.id, 'compress-pdf');
  assert.equal(searchTools('Edit a Word document')[0]?.id, 'word-editor');
  assert.equal(searchTools('Extract text from a scanned PDF')[0]?.id, 'ocr-pdf');
  assert.equal(searchTools('remove background')[0]?.id, 'remove-background');
  assert.equal(searchTools('summarize pdf')[0]?.id, 'ai-summarizer');
  assert.equal(searchTools('translate document')[0]?.id, 'ai-translator');

  assert.equal(detectBestToolForFile('report.pdf')?.id, 'edit-pdf');
  assert.equal(detectBestToolForFile('photo.png')?.id, 'compress-image');
  assert.equal(detectBestToolForFile('logo.svg')?.id, 'svg-to-png');
  assert.equal(detectBestToolForFile('page.html')?.id, 'html-to-pdf');
  assert.equal(detectBestToolForFile('budget.xlsx')?.id, 'excel-editor');
});
