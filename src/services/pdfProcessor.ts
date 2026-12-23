import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import PptxGenJS from 'pptxgenjs';
import { Document as DocxDocument, HeadingLevel, Packer, Paragraph } from 'docx';
import { createWorker } from 'tesseract.js';
import {
  exportHtmlToPdfBlob,
  exportSheetToPdfBlob,
  exportSlidesToPdfBlob,
  importDocxToHtml,
  importPptxFile,
  importSpreadsheetFile,
} from './officeProcessor';
import { pagesTextToMarkdown, stripHtmlToBlocks } from '../utils/imageHelpers';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfThumbnail {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface PdfVisualAnnotation {
  id: string;
  type: 'text' | 'highlight' | 'underline' | 'comment' | 'shape' | 'link' | 'image' | 'signature' | 'draw' | 'redact';
  pageNumber: number;
  // Normalized coordinates (0..1) relative to page width & height (top-left origin)
  x: number;
  y: number;
  width?: number;
  height?: number;
  text?: string;
  url?: string;
  color?: string;
  fontSize?: number;
  imageDataUrl?: string;
  points?: Array<{ x: number; y: number }>;
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  pageCount: number;
}

export function hexToRgbColor(hex: string) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return rgb(Number.isNaN(r) ? 0.2 : r, Number.isNaN(g) ? 0.1 : g, Number.isNaN(b) ? 0.4 : b);
}

export async function renderPdfThumbnails(
  bytes: Uint8Array,
  maxPages = 24,
  scale = 0.7,
  password?: string,
): Promise<PdfThumbnail[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(), password });
  const pdf = await loadingTask.promise;
  const total = Math.min(pdf.numPages, maxPages);
  const thumbs: PdfThumbnail[] = [];

  for (let p = 1; p <= total; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d')!;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    thumbs.push({
      pageNumber: p,
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    });
  }
  return thumbs;
}

export async function extractPdfPagesText(bytes: Uint8Array, password?: string): Promise<string[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(), password });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const lines: string[] = [];
    let currentY: number | null = null;
    let currentLine = '';

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : 0;
      if (currentY !== null && Math.abs(y - currentY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine && item.str ? ' ' : '') + item.str;
      }
      currentY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    pages.push(lines.join('\n'));
  }
  return pages;
}

export function parsePageRangeList(expr: string, totalPages: number): number[] {
  const clean = expr.trim();
  if (!clean) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const result: number[] = [];
  for (const part of clean.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes('-')) {
      const [s, e] = trimmed.split('-').map((n) => parseInt(n.trim(), 10));
      if (!Number.isNaN(s) && !Number.isNaN(e)) {
        const lo = Math.max(1, Math.min(s, e));
        const hi = Math.min(totalPages, Math.max(s, e));
        for (let p = lo; p <= hi; p++) result.push(p);
      }
    } else {
      const n = parseInt(trimmed, 10);
      if (!Number.isNaN(n) && n >= 1 && n <= totalPages) result.push(n);
    }
  }
  return result;
}

export async function mergePdfFiles(files: File[]): Promise<Blob> {
  if (files.length < 2) {
    throw new Error('Please upload at least 2 PDF files to merge.');
  }
  const merged = await PDFDocument.create();
  for (const file of files) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  const out = await merged.save();
  return new Blob([new Uint8Array(out)], { type: 'application/pdf' });
}

export async function splitPdfFile(
  file: File,
  mode: 'every' | 'ranges',
  rangeExpr: string,
): Promise<{ blob: Blob; filename: string }> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const baseName = file.name.replace(/\.pdf$/i, '');

  if (mode === 'every') {
    const zip = new JSZip();
    for (let i = 0; i < total; i++) {
      const part = await PDFDocument.create();
      const [page] = await part.copyPages(src, [i]);
      part.addPage(page);
      const partBytes = await part.save();
      zip.file(`${baseName}_page_${i + 1}.pdf`, partBytes);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return { blob: zipBlob, filename: `${baseName}_split_pages.zip` };
  }

  const groups = rangeExpr
    .split(';')
    .map((g) => g.trim())
    .filter(Boolean);

  if (groups.length <= 1) {
    const pages = parsePageRangeList(groups[0] || `1-${total}`, total);
    if (pages.length === 0) throw new Error('No valid page numbers matched your range.');
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(src, pages.map((p) => p - 1));
    copied.forEach((p) => outDoc.addPage(p));
    const bytes = await outDoc.save();
    return {
      blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
      filename: `${baseName}_split.pdf`,
    };
  }

  const zip = new JSZip();
  for (let idx = 0; idx < groups.length; idx++) {
    const pages = parsePageRangeList(groups[idx], total);
    if (pages.length === 0) continue;
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(src, pages.map((p) => p - 1));
    copied.forEach((p) => outDoc.addPage(p));
    zip.file(`${baseName}_part_${idx + 1}.pdf`, await outDoc.save());
  }
  return { blob: await zip.generateAsync({ type: 'blob' }), filename: `${baseName}_split_parts.zip` };
}

export async function organizePdfPages(
  file: File,
  plan: Array<{ sourcePageNumber: number; extraRotationDeg: number }>,
): Promise<Blob> {
  if (plan.length === 0) throw new Error('A PDF must keep at least 1 page.');
  const buf = new Uint8Array(await file.arrayBuffer());
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();

  for (const item of plan) {
    const [copied] = await out.copyPages(src, [item.sourcePageNumber - 1]);
    if (item.extraRotationDeg % 360 !== 0) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees((current + item.extraRotationDeg) % 360));
    }
    out.addPage(copied);
  }
  const bytes = await out.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export async function rotatePdfPages(
  file: File,
  angleDeg: 90 | 180 | 270,
  pageRangeExpr: string,
): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages();
  const targetPages = new Set(parsePageRangeList(pageRangeExpr, pages.length));

  pages.forEach((p, idx) => {
    if (targetPages.has(idx + 1)) {
      const curr = p.getRotation().angle;
      p.setRotation(degrees((curr + angleDeg) % 360));
    }
  });
  const bytes = await doc.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export async function convertPdfToWordBlob(file: File): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const pagesText = await extractPdfPagesText(buf);
  const children: Paragraph[] = [
    new Paragraph({
      text: file.name.replace(/\.pdf$/i, ''),
      heading: HeadingLevel.HEADING_1,
    }),
  ];

  pagesText.forEach((txt, i) => {
    children.push(
      new Paragraph({
        text: `Page ${i + 1}`,
        heading: HeadingLevel.HEADING_2,
      }),
    );
    const lines = txt.split('\n').filter((l) => l.trim());
    if (lines.length === 0) {
      children.push(new Paragraph({ text: '(No selectable text on this page — try OCR PDF for scanned images.)' }));
    } else {
      lines.forEach((l) => children.push(new Paragraph({ text: l })));
    }
  });

  const doc = new DocxDocument({ sections: [{ properties: {}, children }] });
  return Packer.toBlob(doc);
}

export async function convertPdfToExcelBlob(file: File): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const pagesText = await extractPdfPagesText(buf);
  const wb = XLSX.utils.book_new();

  pagesText.forEach((txt, idx) => {
    const rows = txt
      .split('\n')
      .filter((l) => l.trim())
      .map((line) => line.split(/\s*\|\s*|\s{2,}|\t/).map((c) => c.trim()));
    const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(Empty Page)']]);
    XLSX.utils.book_append_sheet(wb, ws, `Page_${idx + 1}`);
  });

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([new Uint8Array(out)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function convertPdfToPowerpointBlob(file: File): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const thumbs = await renderPdfThumbnails(buf, 20, 1.5);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = file.name.replace(/\.pdf$/i, '');

  for (const t of thumbs) {
    const slide = pptx.addSlide();
    slide.background = { color: '34205F' };
    slide.addImage({
      data: t.dataUrl,
      x: 1.4,
      y: 0.3,
      w: 7.2,
      h: 5.0,
      sizing: { type: 'contain', w: 7.2, h: 5.0 },
    });
  }

  return (await pptx.write({ outputType: 'blob' })) as Blob;
}

export async function convertPdfToImageArchive(
  file: File,
  format: 'jpg' | 'png',
  scale = 1.8,
): Promise<{ blob: Blob; filename: string }> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: buf });
  const pdf = await loadingTask.promise;
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const ext = format;
  const baseName = file.name.replace(/\.pdf$/i, '');

  const dataBlobs: Array<{ name: string; blob: Blob }> = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d')!;
    if (format === 'jpg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), mime, 0.92),
    );
    dataBlobs.push({ name: `${baseName}_page_${p}.${ext}`, blob });
  }

  if (dataBlobs.length === 1) {
    return { blob: dataBlobs[0].blob, filename: dataBlobs[0].name };
  }

  const zip = new JSZip();
  for (const item of dataBlobs) {
    zip.file(item.name, item.blob);
  }
  return { blob: await zip.generateAsync({ type: 'blob' }), filename: `${baseName}_${ext}_pages.zip` };
}

export async function convertPdfToTxtBlob(file: File, includePageHeaders = true): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const pages = await extractPdfPagesText(buf);
  const text = pages
    .map((p, idx) => (includePageHeaders ? `--- Page ${idx + 1} ---\n${p}` : p))
    .join('\n\n');
  return new Blob([text || '(No selectable text found. Run OCR PDF for scanned images.)'], {
    type: 'text/plain;charset=utf-8',
  });
}

export async function convertImagesToPdfBlob(files: File[]): Promise<Blob> {
  if (files.length === 0) throw new Error('Please upload at least one JPG or PNG image.');
  const pdf = await PDFDocument.create();

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const lower = file.name.toLowerCase();
    let img;
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
      img = await pdf.embedJpg(bytes);
    } else if (lower.endsWith('.png')) {
      img = await pdf.embedPng(bytes);
    } else {
      throw new Error(`Unsupported image format: ${file.name}. Use JPG or PNG.`);
    }
    const page = pdf.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }

  const out = await pdf.save();
  return new Blob([new Uint8Array(out)], { type: 'application/pdf' });
}

export async function convertOfficeFileToPdf(
  file: File,
  kind: 'word' | 'excel' | 'powerpoint',
): Promise<Blob> {
  if (kind === 'word') {
    const html = await importDocxToHtml(file);
    return exportHtmlToPdfBlob(html, file.name.replace(/\.docx$/i, ''));
  }
  if (kind === 'excel') {
    const { rows } = await importSpreadsheetFile(file);
    return exportSheetToPdfBlob(rows, file.name.replace(/\.(xlsx|xls|csv)$/i, ''));
  }
  const slides = await importPptxFile(file);
  return exportSlidesToPdfBlob(slides, file.name.replace(/\.pptx$/i, ''));
}

export async function applyAnnotationsAndRedactionsToPdf(
  file: File,
  annotations: PdfVisualAnnotation[],
  options?: {
    watermarkText?: string;
    watermarkOpacity?: number;
    addPageNumbers?: boolean;
    pageNumberPosition?: 'bottom-center' | 'bottom-right';
  },
): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = pdf.getPages();

  const redactedPageNumbers = new Set<number>();

  for (const ann of annotations) {
    const page = pages[ann.pageNumber - 1];
    if (!page) continue;
    const { width, height } = page.getSize();
    const px = ann.x * width;
    const pyTop = ann.y * height;

    if (ann.type === 'text') {
      const size = ann.fontSize || 14;
      page.drawText(ann.text || 'Note', {
        x: px,
        y: Math.max(12, height - pyTop - size),
        size,
        font: bold,
        color: hexToRgbColor(ann.color || '#34205F'),
      });
    } else if (ann.type === 'highlight') {
      const w = (ann.width || 0.25) * width;
      const h = (ann.height || 0.04) * height;
      page.drawRectangle({
        x: px,
        y: height - pyTop - h,
        width: w,
        height: h,
        color: hexToRgbColor(ann.color || '#FDE047'),
        opacity: 0.42,
      });
    } else if (ann.type === 'underline') {
      const w = (ann.width || 0.25) * width;
      page.drawLine({
        start: { x: px, y: height - pyTop },
        end: { x: px + w, y: height - pyTop },
        thickness: 2.2,
        color: hexToRgbColor(ann.color || '#8750ED'),
      });
    } else if (ann.type === 'shape') {
      const w = (ann.width || 0.22) * width;
      const h = (ann.height || 0.12) * height;
      page.drawRectangle({
        x: px,
        y: height - pyTop - h,
        width: w,
        height: h,
        borderColor: hexToRgbColor(ann.color || '#8750ED'),
        borderWidth: 2,
      });
    } else if (ann.type === 'comment') {
      const yPos = height - pyTop - 28;
      page.drawRectangle({
        x: px,
        y: yPos,
        width: 170,
        height: 28,
        color: rgb(0.94, 0.9, 1),
        borderColor: rgb(0.53, 0.31, 0.93),
        borderWidth: 1,
      });
      page.drawText((ann.text || 'Comment').slice(0, 28), {
        x: px + 6,
        y: yPos + 9,
        size: 9.5,
        font,
        color: rgb(0.2, 0.12, 0.37),
      });
    } else if (ann.type === 'link') {
      const w = (ann.width || 0.24) * width;
      const h = (ann.height || 0.04) * height;
      const yBottom = height - pyTop - h;
      page.drawRectangle({
        x: px,
        y: yBottom,
        width: w,
        height: h,
        borderColor: rgb(0.53, 0.31, 0.93),
        borderWidth: 1,
      });
      page.drawText(ann.text || ann.url || 'Open Link', {
        x: px + 4,
        y: yBottom + 6,
        size: 10,
        font,
        color: rgb(0.35, 0.18, 0.8),
      });
      const rawUrl = (ann.url || 'https://example.com').trim();
      let safeUri = 'https://example.com';
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
          safeUri = parsed.toString();
        }
      } catch {
        // fallback to default safe URI if malformed
      }
      const linkAnnot = pdf.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [px, yBottom, px + w, yBottom + h],
        Border: [0, 0, 0],
        A: {
          Type: 'Action',
          S: 'URI',
          URI: PDFString.of(safeUri),
        },
      });
      const linkRef = pdf.context.register(linkAnnot);
      const existingAnnots = page.node.lookup(PDFName.of('Annots'));
      if (existingAnnots instanceof PDFArray) {
        existingAnnots.push(linkRef);
      } else {
        page.node.set(PDFName.of('Annots'), pdf.context.obj([linkRef]));
      }
    } else if (
      (ann.type === 'image' || ann.type === 'signature') &&
      ann.imageDataUrl &&
      /^data:image\/(png|jpeg|jpg);base64,/i.test(ann.imageDataUrl)
    ) {
      const res = await fetch(ann.imageDataUrl);
      if (!res.ok) {
        throw new Error(`Failed to decode embedded image annotation (HTTP ${res.status}).`);
      }
      const imgBytes = new Uint8Array(await res.arrayBuffer());
      const embedded = ann.imageDataUrl.includes('image/jpeg')
        ? await pdf.embedJpg(imgBytes)
        : await pdf.embedPng(imgBytes);
      const w = (ann.width || 0.25) * width;
      const h = (ann.height || 0.12) * height;
      page.drawImage(embedded, {
        x: px,
        y: height - pyTop - h,
        width: w,
        height: h,
      });
    } else if (ann.type === 'draw' && ann.points && ann.points.length > 1) {
      const color = hexToRgbColor(ann.color || '#8750ED');
      for (let i = 1; i < ann.points.length; i++) {
        const p1 = ann.points[i - 1];
        const p2 = ann.points[i];
        page.drawLine({
          start: { x: p1.x * width, y: height - p1.y * height },
          end: { x: p2.x * width, y: height - p2.y * height },
          thickness: 2.5,
          color,
        });
      }
    } else if (ann.type === 'redact') {
      const w = (ann.width || 0.25) * width;
      const h = (ann.height || 0.05) * height;
      page.drawRectangle({
        x: px,
        y: height - pyTop - h,
        width: w,
        height: h,
        color: rgb(0, 0, 0),
        opacity: 1,
      });
      redactedPageNumbers.add(ann.pageNumber);
    }
  }

  if (options?.watermarkText) {
    const wm = options.watermarkText.trim();
    if (wm) {
      pages.forEach((p) => {
        const { width, height } = p.getSize();
        p.drawText(wm, {
          x: width * 0.18,
          y: height * 0.45,
          size: 42,
          font: bold,
          color: rgb(0.53, 0.31, 0.93),
          opacity: options.watermarkOpacity ?? 0.22,
          rotate: degrees(35),
        });
      });
    }
  }

  if (options?.addPageNumbers) {
    pages.forEach((p, idx) => {
      const { width } = p.getSize();
      const label = `Page ${idx + 1} of ${pages.length}`;
      const x = options.pageNumberPosition === 'bottom-right' ? width - 110 : width / 2 - 30;
      p.drawText(label, { x, y: 20, size: 10, font, color: rgb(0.3, 0.2, 0.5) });
    });
  }

  let saved = await pdf.save();

  // If any redaction boxes were applied, rasterize redacted pages so underlying text cannot be copied!
  if (redactedPageNumbers.size > 0) {
    const loadingTask = pdfjsLib.getDocument({ data: saved.slice() });
    const renderedPdf = await loadingTask.promise;
    const cleanPdf = await PDFDocument.create();

    for (let p = 1; p <= renderedPdf.numPages; p++) {
      if (redactedPageNumbers.has(p)) {
        const pg = await renderedPdf.getPage(p);
        const vp = pg.getViewport({ scale: 1.8 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        const jpgBlob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), 'image/jpeg', 0.9));
        const jpgImg = await cleanPdf.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
        const origSize = pages[p - 1].getSize();
        const newPage = cleanPdf.addPage([origSize.width, origSize.height]);
        newPage.drawImage(jpgImg, { x: 0, y: 0, width: origSize.width, height: origSize.height });
      } else {
        const tempSrc = await PDFDocument.load(saved);
        const [copied] = await cleanPdf.copyPages(tempSrc, [p - 1]);
        cleanPdf.addPage(copied);
      }
    }
    saved = await cleanPdf.save();
  }

  return new Blob([new Uint8Array(saved)], { type: 'application/pdf' });
}

export async function readPdfMetadata(file: File): Promise<PdfMetadataInfo> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    pageCount: doc.getPageCount(),
  };
}

export async function updatePdfMetadata(
  file: File,
  meta: Omit<PdfMetadataInfo, 'pageCount'>,
): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setKeywords(meta.keywords.split(',').map((k) => k.trim()).filter(Boolean));
  doc.setCreator(meta.creator || 'KiKi Tech Document Studio');
  const bytes = await doc.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export async function flattenPdfFile(file: File, rasterizeAll = false): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (!rasterizeAll) {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    try {
      doc.getForm().flatten();
    } catch {
      // Document had no AcroForm fields
    }
    const bytes = await doc.save();
    return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  }

  const loadingTask = pdfjsLib.getDocument({ data: buf });
  const src = await loadingTask.promise;
  const out = await PDFDocument.create();
  for (let p = 1; p <= src.numPages; p++) {
    const pg = await src.getPage(p);
    const vp = pg.getViewport({ scale: 1.6 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), 'image/jpeg', 0.9));
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const orig = pg.getViewport({ scale: 1 });
    const page = out.addPage([orig.width, orig.height]);
    page.drawImage(img, { x: 0, y: 0, width: orig.width, height: orig.height });
  }
  return new Blob([new Uint8Array(await out.save())], { type: 'application/pdf' });
}

export async function unlockProtectedPdf(file: File, password: string): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: buf, password });
  const src = await loadingTask.promise;
  const out = await PDFDocument.create();

  for (let p = 1; p <= src.numPages; p++) {
    const pg = await src.getPage(p);
    const vp = pg.getViewport({ scale: 1.8 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), 'image/jpeg', 0.92));
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const orig = pg.getViewport({ scale: 1 });
    const newPage = out.addPage([orig.width, orig.height]);
    newPage.drawImage(img, { x: 0, y: 0, width: orig.width, height: orig.height });
  }
  return new Blob([new Uint8Array(await out.save())], { type: 'application/pdf' });
}

export async function protectPdfWithLockNotice(
  file: File,
  stampNotice: boolean,
  noticeText: string,
): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  try {
    doc.getForm().flatten();
  } catch {
    // No form fields
  }
  doc.setProducer('KiKi Tech Protected Document');
  if (stampNotice && noticeText.trim()) {
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    for (const p of doc.getPages()) {
      const { width, height } = p.getSize();
      p.drawText(noticeText.trim().slice(0, 48), {
        x: 36,
        y: height - 22,
        size: 9,
        font: bold,
        color: rgb(0.53, 0.31, 0.93),
      });
      p.drawText(noticeText.trim().slice(0, 48), {
        x: width * 0.22,
        y: height * 0.48,
        size: 28,
        font: bold,
        color: rgb(0.53, 0.31, 0.93),
        opacity: 0.14,
        rotate: degrees(32),
      });
    }
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
}

export async function compressOrOptimizePdf(
  file: File,
  mode: 'balanced' | 'strong',
): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (mode === 'balanced') {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const bytes = await doc.save({ useObjectStreams: true });
    return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  }

  const loadingTask = pdfjsLib.getDocument({ data: buf });
  const src = await loadingTask.promise;
  const out = await PDFDocument.create();
  for (let p = 1; p <= src.numPages; p++) {
    const pg = await src.getPage(p);
    const vp = pg.getViewport({ scale: 1.15 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), 'image/jpeg', 0.62));
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const orig = pg.getViewport({ scale: 1 });
    const page = out.addPage([orig.width, orig.height]);
    page.drawImage(img, { x: 0, y: 0, width: orig.width, height: orig.height });
  }
  const bytes = await out.save({ useObjectStreams: true });
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export async function repairPdfFile(file: File): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  try {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true, throwOnInvalidObject: false });
    const repaired = await PDFDocument.create();
    const pages = await repaired.copyPages(src, src.getPageIndices());
    pages.forEach((p) => repaired.addPage(p));
    return new Blob([new Uint8Array(await repaired.save({ useObjectStreams: true }))], {
      type: 'application/pdf',
    });
  } catch {
    return flattenPdfFile(file, true);
  }
}

export async function runOcrOnFile(
  file: File,
  onProgress?: (pct: number, statusText: string) => void,
): Promise<{ text: string; searchablePdfBlob: Blob }> {
  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  const imagesToScan: Array<{ dataUrl: string; width: number; height: number }> = [];

  if (isPdf) {
    onProgress?.(5, 'Rendering PDF pages for KiKi OCR...');
    const buf = new Uint8Array(await file.arrayBuffer());
    const thumbs = await renderPdfThumbnails(buf, 12, 1.8);
    thumbs.forEach((t) => imagesToScan.push({ dataUrl: t.dataUrl, width: t.width, height: t.height }));
  } else {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    imagesToScan.push({ dataUrl, width: 612, height: 792 });
  }

  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.min(95, Math.round(15 + m.progress * 75)), 'Recognizing text with Tesseract OCR...');
      }
    },
  });

  const allText: string[] = [];
  const searchablePdf = await PDFDocument.create();
  const font = await searchablePdf.embedFont(StandardFonts.Helvetica);

  try {
    for (let i = 0; i < imagesToScan.length; i++) {
      onProgress?.(Math.round(((i + 0.5) / imagesToScan.length) * 90), `Scanning page ${i + 1} of ${imagesToScan.length}...`);
      const res = await worker.recognize(imagesToScan[i].dataUrl);
      const text = (res.data.text || '').trim();
      allText.push(`--- Page ${i + 1} ---\n${text}`);

      const imgRes = await fetch(imagesToScan[i].dataUrl);
      if (!imgRes.ok) {
        throw new Error(`Failed to decode OCR page image (HTTP ${imgRes.status}).`);
      }
      const imgBytes = new Uint8Array(await imgRes.arrayBuffer());
      const embedded = imagesToScan[i].dataUrl.includes('image/jpeg')
        ? await searchablePdf.embedJpg(imgBytes)
        : await searchablePdf.embedPng(imgBytes);
      const page = searchablePdf.addPage([612, Math.round((612 / Math.max(1, imagesToScan[i].width)) * imagesToScan[i].height)]);
      const { width, height } = page.getSize();

      // Embed recognized text transparently behind image so PDF is searchable
      const lines = text.split('\n').slice(0, 45);
      lines.forEach((line, idx) => {
        page.drawText(line.slice(0, 95), {
          x: 24,
          y: Math.max(18, height - 30 - idx * 14),
          size: 9,
          font,
          color: rgb(0, 0, 0),
          opacity: 0.01,
        });
      });
      page.drawImage(embedded, { x: 0, y: 0, width, height });
    }
  } finally {
    await worker.terminate();
  }

  onProgress?.(100, 'OCR complete!');
  const pdfBytes = await searchablePdf.save();
  return {
    text: allText.join('\n\n'),
    searchablePdfBlob: new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
  };
}

export interface CompareDiffResult {
  pageA: number;
  pageB: number;
  addedLines: string[];
  removedLines: string[];
  unchangedCount: number;
  thumbsA: PdfThumbnail[];
  thumbsB: PdfThumbnail[];
}

export async function compareTwoPdfs(fileA: File, fileB: File): Promise<CompareDiffResult> {
  const [bufA, bufB] = await Promise.all([
    fileA.arrayBuffer().then((b) => new Uint8Array(b)),
    fileB.arrayBuffer().then((b) => new Uint8Array(b)),
  ]);

  const [textA, textB, thumbsA, thumbsB] = await Promise.all([
    extractPdfPagesText(bufA),
    extractPdfPagesText(bufB),
    renderPdfThumbnails(bufA, 6, 0.55),
    renderPdfThumbnails(bufB, 6, 0.55),
  ]);

  const linesA = textA.join('\n').split('\n').map((s) => s.trim()).filter(Boolean);
  const linesB = textB.join('\n').split('\n').map((s) => s.trim()).filter(Boolean);
  const setA = new Set(linesA);
  const setB = new Set(linesB);

  const addedLines = linesB.filter((l) => !setA.has(l));
  const removedLines = linesA.filter((l) => !setB.has(l));
  const unchangedCount = linesB.filter((l) => setA.has(l)).length;

  return {
    pageA: textA.length,
    pageB: textB.length,
    addedLines,
    removedLines,
    unchangedCount,
    thumbsA,
    thumbsB,
  };
}

export async function cropPdfPages(
  file: File,
  margins: { top: number; right: number; bottom: number; left: number },
): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const x = Math.max(0, margins.left);
    const y = Math.max(0, margins.bottom);
    const w = Math.max(72, width - margins.left - margins.right);
    const h = Math.max(72, height - margins.top - margins.bottom);
    page.setCropBox(x, y, w, h);
    page.setMediaBox(x, y, w, h);
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
}

export async function convertPdfToPdfA(
  file: File,
  meta: { title: string; author: string },
): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  doc.setTitle(meta.title || file.name.replace(/\.pdf$/i, ''));
  doc.setAuthor(meta.author || 'KiKi Tech Scholar');
  doc.setSubject('PDF/A-1b Archival Copy');
  doc.setCreator('KiKi Tech PDF/A Archiver');
  doc.setProducer('KiKi Tech (PDF/A-1b Metadata Tagged)');
  try {
    doc.getForm().flatten();
  } catch {
    // No forms
  }
  return new Blob([new Uint8Array(await doc.save({ useObjectStreams: false }))], {
    type: 'application/pdf',
  });
}

export async function convertPdfToMarkdownBlob(file: File): Promise<Blob> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const pages = await extractPdfPagesText(buf);
  const md = pagesTextToMarkdown(file.name, pages);
  return new Blob([md], { type: 'text/markdown;charset=utf-8' });
}

export async function convertHtmlFileToPdfBlob(file: File): Promise<Blob> {
  const rawHtml = await file.text();
  const blocks = stripHtmlToBlocks(rawHtml);
  const safeHtml = blocks.map((b) => `<p>${b.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).join('\n');
  return exportHtmlToPdfBlob(safeHtml || '<p>(Empty HTML document)</p>', file.name.replace(/\.(html?|txt)$/i, ''));
}
