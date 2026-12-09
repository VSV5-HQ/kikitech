import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';
import {
  Document as DocxDocument,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { evaluateCell, parseCsv, rowsToCsv } from '../utils/spreadsheetEngine';

export interface SlideItem {
  id: string;
  title: string;
  body: string;
  accent: string;
  imageDataUrl?: string;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function createSamplePdfFile(variant: 'primary' | 'secondary' = 'primary'): Promise<File> {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  const pagesContent =
    variant === 'primary'
      ? [
          {
            title: 'KiKi Tech — Quarterly Research Brief',
            lines: [
              'Prepared by KiKi Scholar Bunny Document Studio',
              'Section 1: Executive Overview',
              'Modern teams manage dozens of reports, invoices, spreadsheets, and slide decks weekly.',
              'Centralizing PDF organization, DOCX editing, and OCR extraction saves hours of manual retyping.',
              'Key Highlight: Browser-first processing keeps sensitive files responsive and private.',
            ],
          },
          {
            title: 'Page 2 — Quarterly Metrics & Milestones',
            lines: [
              'Quarter | Documents Processed | Avg Time Saved | Satisfaction',
              'Q1 2026 | 14,200 | 38 mins/day | 98.4%',
              'Q2 2026 | 19,850 | 44 mins/day | 99.1%',
              'Action Items: Review Appendix A, approve budget table, and archive final PDF/A copy.',
            ],
          },
          {
            title: 'Page 3 — Appendix & Review Notes',
            lines: [
              'Note: Use KiKi Highlight, Redact, or Add Signatures tools to annotate this sample.',
              'Contact: scholar@kikitech.example | Reference ID: KIKI-2026-001',
            ],
          },
        ]
      : [
          {
            title: 'KiKi Tech — Revised Research Brief (v2)',
            lines: [
              'Prepared by KiKi Scholar Bunny Document Studio',
              'Section 1: Executive Overview (Updated)',
              'Modern teams manage hundreds of reports, invoices, spreadsheets, and slide decks weekly.',
              'Centralizing PDF organization, DOCX editing, and AI summarization saves hours every week.',
              'Key Highlight: Browser-first processing plus KiKi AI guidance keeps workflows effortless.',
            ],
          },
          {
            title: 'Page 2 — Updated Metrics & Launch Targets',
            lines: [
              'Quarter | Documents Processed | Avg Time Saved | Satisfaction',
              'Q1 2026 | 14,200 | 38 mins/day | 98.4%',
              'Q2 2026 | 21,400 | 49 mins/day | 99.4%',
              'Action Items: Finalize budget table and export PDF/A compliance copy.',
            ],
          },
        ];

  for (const item of pagesContent) {
    const page = pdf.addPage([612, 792]);
    page.drawRectangle({ x: 36, y: 726, width: 540, height: 34, color: rgb(0.53, 0.31, 0.93) });
    page.drawText(item.title, { x: 48, y: 738, size: 14, font: bold, color: rgb(1, 1, 1) });

    let y = 690;
    for (const line of item.lines) {
      page.drawText(line, { x: 48, y, size: 11.5, font: regular, color: rgb(0.15, 0.1, 0.25) });
      y -= 26;
    }
    page.drawText('KiKi Tech Sample Document', {
      x: 48,
      y: 38,
      size: 9,
      font: regular,
      color: rgb(0.45, 0.35, 0.65),
    });
  }

  const bytes = await pdf.save();
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const name = variant === 'primary' ? 'KiKi_Sample_Brief.pdf' : 'KiKi_Sample_Brief_v2.pdf';
  return new File([blob], name, { type: 'application/pdf' });
}

export async function createSampleImageFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 500;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 800, 500);
  grad.addColorStop(0, '#49366F');
  grad.addColorStop(1, '#8750ED');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 800, 500);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('KiKi Tech Scholar Scan', 70, 180);
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#F0E6FF';
  ctx.fillText('Document OCR & Image-to-PDF Sample Page', 70, 240);
  ctx.fillText('Invoice #1042  |  Total: $1,250.00  |  Status: Approved', 70, 300);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b || new Blob()), 'image/png'),
  );
  return new File([blob], 'KiKi_Sample_Scan.png', { type: 'image/png' });
}

export async function importDocxToHtml(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  return result.value || '<p></p>';
}

export async function exportHtmlToDocxBlob(
  html: string,
  title: string,
  options?: { headerText?: string; footerText?: string },
): Promise<Blob> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html || '<p></p>', 'text/html');
  const children: Array<Paragraph | Table> = [];

  if (options?.headerText) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: options.headerText, italics: true, size: 18, color: '6B5B95' })],
      }),
    );
  }

  const walkElement = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    const text = (el.textContent || '').trim();
    if (!text && tag !== 'table') return;

    if (tag === 'h1') {
      children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_1 }));
    } else if (tag === 'h2') {
      children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_2 }));
    } else if (tag === 'h3') {
      children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_3 }));
    } else if (tag === 'ul' || tag === 'ol') {
      el.querySelectorAll('li').forEach((li, idx) => {
        const liText = (li.textContent || '').trim();
        if (liText) {
          children.push(
            new Paragraph({
              text: tag === 'ol' ? `${idx + 1}. ${liText}` : `• ${liText}`,
            }),
          );
        }
      });
    } else if (tag === 'table') {
      const trs = Array.from(el.querySelectorAll('tr'));
      if (trs.length > 0) {
        const tableRows = trs.map(
          (tr) =>
            new TableRow({
              children: Array.from(tr.querySelectorAll('th, td')).map(
                (cell) =>
                  new TableCell({
                    width: { size: 3000, type: WidthType.DXA },
                    children: [new Paragraph({ text: (cell.textContent || '').trim() })],
                  }),
              ),
            }),
        );
        children.push(new Table({ rows: tableRows }));
      }
    } else {
      const strong = el.querySelector('strong, b') !== null;
      const italic = el.querySelector('em, i') !== null;
      children.push(
        new Paragraph({
          children: [new TextRun({ text, bold: strong, italics: italic })],
        }),
      );
    }
  };

  Array.from(doc.body.children).forEach(walkElement);
  if (children.length === 0) {
    children.push(new Paragraph({ text: title }));
  }

  if (options?.footerText) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: options.footerText, italics: true, size: 18, color: '6B5B95' })],
      }),
    );
  }

  const docxFile = new DocxDocument({
    sections: [{ properties: {}, children }],
  });

  return Packer.toBlob(docxFile);
}

export async function exportHtmlToPdfBlob(
  html: string,
  title: string,
  options?: { marginPt?: number; headerText?: string; footerText?: string; showPageNumbers?: boolean },
): Promise<Blob> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html || '<p></p>', 'text/html');
  const blocks: string[] = [];
  parsed.body.querySelectorAll('h1, h2, h3, p, li, tr').forEach((el) => {
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t) blocks.push(t);
  });
  if (blocks.length === 0) blocks.push(title);

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 612;
  const pageHeight = 792;
  const margin = options?.marginPt ?? 54;
  const maxWidth = pageWidth - margin * 2;

  const wrapLine = (text: string, size: number) => {
    const words = text.split(' ');
    const lines: string[] = [];
    let curr = '';
    for (const w of words) {
      const candidate = curr ? `${curr} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && curr) {
        lines.push(curr);
        curr = w;
      } else {
        curr = candidate;
      }
    }
    if (curr) lines.push(curr);
    return lines;
  };

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawText(title, { x: margin, y, size: 18, font: bold, color: rgb(0.2, 0.12, 0.37) });
  y -= 28;

  for (const block of blocks) {
    const lines = wrapLine(block, 11.5);
    for (const line of lines) {
      if (y < margin + 30) {
        page = pdf.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      page.drawText(line, { x: margin, y, size: 11.5, font, color: rgb(0.14, 0.12, 0.2) });
      y -= 17;
    }
    y -= 6;
  }

  const allPages = pdf.getPages();
  allPages.forEach((p, idx) => {
    if (options?.headerText) {
      p.drawText(options.headerText, { x: margin, y: pageHeight - 28, size: 9, font, color: rgb(0.45, 0.35, 0.6) });
    }
    const footerParts = [
      options?.footerText || '',
      options?.showPageNumbers ? `Page ${idx + 1} of ${allPages.length}` : '',
    ].filter(Boolean);
    if (footerParts.length > 0) {
      p.drawText(footerParts.join('  •  '), { x: margin, y: 26, size: 9, font, color: rgb(0.45, 0.35, 0.6) });
    }
  });

  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export async function importSpreadsheetFile(file: File): Promise<{ sheetName: string; rows: string[][] }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv')) {
    const text = await file.text();
    const rows = parseCsv(text);
    return { sheetName: file.name.replace(/\.csv$/i, ''), rows: rows.length ? rows : [['']] };
  }
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheetName = wb.SheetNames[0] || 'Sheet1';
  const sheet = wb.Sheets[firstSheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  const rows = aoa.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []));
  return { sheetName: firstSheetName, rows: rows.length ? rows : [['']] };
}

export function exportSheetToXlsxBlob(rows: string[][], sheetName = 'Sheet1'): Blob {
  const evaluated = rows.map((r, rIdx) => r.map((_c, cIdx) => evaluateCell(rIdx, cIdx, rows)));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(evaluated);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31) || 'Sheet1');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([new Uint8Array(out)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportSheetToCsvBlob(rows: string[][]): Blob {
  const evaluated = rows.map((r, rIdx) => r.map((_c, cIdx) => evaluateCell(rIdx, cIdx, rows)));
  return new Blob([rowsToCsv(evaluated)], { type: 'text/csv;charset=utf-8' });
}

export async function exportSheetToPdfBlob(rows: string[][], title: string): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 792;
  const pageHeight = 612;
  const margin = 36;
  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 48;

  page.drawText(title, { x: margin, y, size: 15, font: bold, color: rgb(0.2, 0.12, 0.37) });
  y -= 24;

  const maxCols = Math.min(8, Math.max(1, ...rows.map((r) => r.length)));
  const colWidth = (pageWidth - margin * 2) / maxCols;

  for (let r = 0; r < rows.length; r++) {
    if (y < 44) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - 48;
    }
    const isHeader = r === 0;
    if (isHeader) {
      page.drawRectangle({ x: margin, y: y - 4, width: pageWidth - margin * 2, height: 18, color: rgb(0.94, 0.9, 1) });
    }
    for (let c = 0; c < maxCols; c++) {
      const val = evaluateCell(r, c, rows).slice(0, 22);
      page.drawText(val, {
        x: margin + c * colWidth + 4,
        y,
        size: 9.5,
        font: isHeader ? bold : font,
        color: rgb(0.15, 0.12, 0.22),
      });
    }
    y -= 20;
  }

  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export async function importPptxFile(file: File): Promise<SlideItem[]> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
      const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
      return na - nb;
    });

  const slides: SlideItem[] = [];
  const parser = new DOMParser();

  for (let i = 0; i < slidePaths.length; i++) {
    const xmlStr = await zip.files[slidePaths[i]].async('string');
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const texts = Array.from(xmlDoc.getElementsByTagName('a:t'))
      .map((n) => (n.textContent || '').trim())
      .filter(Boolean);
    slides.push({
      id: `slide-${i + 1}`,
      title: texts[0] || `Slide ${i + 1}`,
      body: texts.slice(1).join('\n') || 'Edit slide content here.',
      accent: i % 2 === 0 ? '#8750ED' : '#34205F',
    });
  }

  return slides.length > 0
    ? slides
    : [{ id: 'slide-1', title: 'Imported Presentation', body: 'Slide 1', accent: '#8750ED' }];
}

export async function exportSlidesToPptxBlob(slides: SlideItem[], title: string): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.title = title;
  pptx.layout = 'LAYOUT_16x9';

  for (const s of slides) {
    const slide = pptx.addSlide();
    slide.background = { color: '34205F' };
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.5,
      y: 0.45,
      w: 9.0,
      h: 4.7,
      fill: { color: s.accent.replace('#', '') || '8750ED' },
      line: { color: 'DCC9FF', width: 1 },
    });
    slide.addText(s.title || 'Untitled Slide', {
      x: 0.9,
      y: 0.85,
      w: 8.2,
      h: 0.8,
      fontSize: 26,
      bold: true,
      color: 'FFFFFF',
    });
    slide.addText(s.body || '', {
      x: 0.9,
      y: 1.8,
      w: s.imageDataUrl ? 4.8 : 8.2,
      h: 2.9,
      fontSize: 15,
      color: 'F0E6FF',
      valign: 'top',
    });
    if (s.imageDataUrl) {
      slide.addImage({
        data: s.imageDataUrl,
        x: 6.0,
        y: 1.8,
        w: 3.1,
        h: 2.4,
      });
    }
  }

  const output = await pptx.write({ outputType: 'blob' });
  return output as Blob;
}

export async function exportSlidesToPdfBlob(slides: SlideItem[], _title: string): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  for (const s of slides) {
    const page = pdf.addPage([792, 446]);
    page.drawRectangle({ x: 0, y: 0, width: 792, height: 446, color: rgb(0.2, 0.12, 0.37) });
    page.drawRectangle({ x: 32, y: 28, width: 728, height: 390, color: rgb(0.53, 0.31, 0.93) });
    page.drawText((s.title || 'Slide').slice(0, 70), { x: 56, y: 365, size: 22, font: bold, color: rgb(1, 1, 1) });

    let y = 318;
    const lines = (s.body || '').split('\n');
    for (const line of lines) {
      if (y < 52) break;
      page.drawText(line.slice(0, 95), { x: 56, y, size: 13, font: regular, color: rgb(0.94, 0.9, 1) });
      y -= 22;
    }
  }

  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}
