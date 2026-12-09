import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { DOCUMENT_TOOLS } from '../utils/toolCatalog.ts';
import { VALID_TOOL_IDS as EXPRESS_TOOL_IDS } from '../utils/serverValidation.ts';
import { VALID_TOOL_IDS as CF_TOOL_IDS } from '../../functions/api/_shared.js';
import {
  createSamplePdfFile,
  exportSheetToCsvBlob,
  exportSheetToPdfBlob,
  exportSheetToXlsxBlob,
  exportSlidesToPdfBlob,
  exportSlidesToPptxBlob,
  importSpreadsheetFile,
} from './officeProcessor.ts';

test('all 45 tools in toolCatalog stay synchronized with Express and Cloudflare VALID_TOOL_IDS', () => {
  assert.equal(DOCUMENT_TOOLS.length, 45);
  assert.equal(EXPRESS_TOOL_IDS.length, 45);
  assert.equal(CF_TOOL_IDS.length, 45);

  const catalogIds = DOCUMENT_TOOLS.map((t) => t.id).sort();
  assert.deepEqual([...EXPRESS_TOOL_IDS].sort(), catalogIds);
  assert.deepEqual([...CF_TOOL_IDS].sort(), catalogIds);
});

test('sample PDF creation and pdf-lib merge/split roundtrip produce valid PDFs', async () => {
  const f1 = await createSamplePdfFile('primary');
  const f2 = await createSamplePdfFile('secondary');
  assert.equal(f1.type, 'application/pdf');
  assert.ok(f1.size > 1000);

  const doc1 = await PDFDocument.load(new Uint8Array(await f1.arrayBuffer()));
  const doc2 = await PDFDocument.load(new Uint8Array(await f2.arrayBuffer()));
  assert.equal(doc1.getPageCount(), 3);
  assert.equal(doc2.getPageCount(), 2);

  const merged = await PDFDocument.create();
  for (const src of [doc1, doc2]) {
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }
  const mergedBytes = await merged.save();
  const reloaded = await PDFDocument.load(mergedBytes);
  assert.equal(reloaded.getPageCount(), 5);
});

test('Excel spreadsheet exports (CSV, XLSX, PDF) evaluate formulas and preserve rows', async () => {
  const rows = [
    ['Item', 'Qty', 'Price', 'Total'],
    ['Notebook', '2', '15', '=B2*C2'],
    ['Total', '', '', '=SUM(D2:D2)'],
  ];

  const csvBlob = exportSheetToCsvBlob(rows);
  const csvText = await csvBlob.text();
  assert.match(csvText, /Notebook,2,15,30/);

  const xlsxBlob = exportSheetToXlsxBlob(rows, 'Budget');
  assert.ok(xlsxBlob.size > 500);
  const xlsxFile = new File([xlsxBlob], 'budget.xlsx', { type: xlsxBlob.type });
  const imported = await importSpreadsheetFile(xlsxFile);
  assert.equal(imported.sheetName, 'Budget');
  assert.equal(imported.rows[1][3], '30');

  const pdfBlob = await exportSheetToPdfBlob(rows, 'Budget Export');
  const pdfDoc = await PDFDocument.load(new Uint8Array(await pdfBlob.arrayBuffer()));
  assert.equal(pdfDoc.getPageCount(), 1);
});

test('PowerPoint presentation exports (PPTX, PDF) produce valid archives and slides', async () => {
  const slides = [
    { id: 's1', title: 'KiKi Tech Overview', body: 'Slide body line 1', accent: '#8750ED' },
    { id: 's2', title: 'Quarterly Plan', body: 'Slide body line 2', accent: '#34205F' },
  ];

  const pptxBlob = await exportSlidesToPptxBlob(slides, 'KiKi Deck');
  const header = new Uint8Array(await pptxBlob.slice(0, 4).arrayBuffer());
  assert.deepEqual(Array.from(header), [0x50, 0x4b, 0x03, 0x04]);

  const pdfBlob = await exportSlidesToPdfBlob(slides, 'KiKi Deck');
  const pdfDoc = await PDFDocument.load(new Uint8Array(await pdfBlob.arrayBuffer()));
  assert.equal(pdfDoc.getPageCount(), 2);
});
