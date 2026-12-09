export type ToolCategory =
  | 'organizer'
  | 'converter'
  | 'editor'
  | 'security'
  | 'optimization'
  | 'additional'
  | 'workspace';

export interface DocumentTool {
  id: string;
  name: string;
  category: ToolCategory;
  shortDesc: string;
  accepts: string;
  multiple?: boolean;
  outputFormat: string;
  keywords: string[];
  workspaceMode?: 'word' | 'excel' | 'powerpoint';
  steps: [string, string, string, string, string];
}

export const CATEGORY_LABELS: Record<ToolCategory, { title: string; subtitle: string }> = {
  organizer: {
    title: 'PDF Organizer',
    subtitle: 'Combine, split, rearrange, rotate, and tidy PDF pages in seconds.',
  },
  converter: {
    title: 'PDF Converter',
    subtitle: 'Convert between PDF, Word, Excel, PowerPoint, images, and text cleanly.',
  },
  editor: {
    title: 'PDF Editor',
    subtitle: 'Add text, images, highlights, drawings, links, signatures, and watermarks.',
  },
  security: {
    title: 'PDF Security',
    subtitle: 'Protect, unlock, redact sensitive text, flatten forms, and edit metadata.',
  },
  optimization: {
    title: 'PDF Optimization',
    subtitle: 'Shrink file sizes, repair damaged PDFs, and run OCR on scanned pages.',
  },
  additional: {
    title: 'Additional Tools',
    subtitle: 'Compare two PDFs side by side, crop margins, or archive to PDF/A.',
  },
  workspace: {
    title: 'Document Suites',
    subtitle: 'Create and edit Word, Excel, and PowerPoint files right in your browser.',
  },
};

function makePdfSteps(toolName: string, settingHint: string, actionLabel: string): [string, string, string, string, string] {
  return [
    `Open "${toolName}" from the tools grid or search bar.`,
    'Drag and drop your file(s) onto the upload box (or click "Use Sample PDF" to try it).',
    settingHint,
    `Click the "${actionLabel}" button to process your file locally.`,
    'Click "Download Result" once KiKi confirms your file is ready!',
  ];
}

export const DOCUMENT_TOOLS: DocumentTool[] = [
  // PDF Organizer
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    category: 'organizer',
    shortDesc: 'Combine two or more PDFs into one neat document.',
    accepts: '.pdf',
    multiple: true,
    outputFormat: 'PDF',
    keywords: ['combine', 'join', 'merge', 'append', 'together', 'two pdfs'],
    steps: makePdfSteps('Merge PDF', 'Arrange your uploaded PDFs in the exact order you want them combined.', 'Merge PDFs'),
  },
  {
    id: 'split-pdf',
    name: 'Split PDF',
    category: 'organizer',
    shortDesc: 'Separate a PDF into individual pages or custom page ranges.',
    accepts: '.pdf',
    outputFormat: 'PDF / ZIP',
    keywords: ['split', 'separate', 'divide', 'cut', 'ranges', 'burst'],
    steps: makePdfSteps('Split PDF', 'Enter page ranges (e.g. 1-2, 3-5) or choose "Every Page".', 'Split PDF'),
  },
  {
    id: 'reorder-pages',
    name: 'Reorder Pages',
    category: 'organizer',
    shortDesc: 'Move PDF pages up or down with live visual thumbnails.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['reorder', 'rearrange', 'sort', 'move pages', 'order'],
    steps: makePdfSteps('Reorder Pages', 'Use the Up/Down buttons on page thumbnails to set the new page order.', 'Save Reordered PDF'),
  },
  {
    id: 'delete-pages',
    name: 'Delete Pages',
    category: 'organizer',
    shortDesc: 'Remove unwanted pages from any PDF document.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['delete', 'remove', 'drop', 'pages', 'trim'],
    steps: makePdfSteps('Delete Pages', 'Select the pages you want to remove (e.g. 2, 4) in the page selector.', 'Delete Selected Pages'),
  },
  {
    id: 'extract-pages',
    name: 'Extract Pages',
    category: 'organizer',
    shortDesc: 'Pull out specific pages into a brand-new PDF file.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['extract', 'pull', 'keep', 'select pages'],
    steps: makePdfSteps('Extract Pages', 'Click or type the page numbers you want to keep in your new PDF.', 'Extract Pages'),
  },
  {
    id: 'rotate-pdf',
    name: 'Rotate PDF',
    category: 'organizer',
    shortDesc: 'Turn upside-down or sideways PDF pages 90°, 180°, or 270°.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['rotate', 'turn', 'orientation', 'landscape', 'portrait'],
    steps: makePdfSteps('Rotate PDF', 'Choose 90° clockwise, 180°, or 270° and pick all or specific pages.', 'Rotate PDF'),
  },
  {
    id: 'organize-pdf',
    name: 'Organize PDF',
    category: 'organizer',
    shortDesc: 'Visual studio to reorder, rotate, duplicate, and delete pages.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['organize', 'manage', 'thumbnails', 'duplicate', 'arrange'],
    steps: makePdfSteps('Organize PDF', 'Reorder, rotate, duplicate, or remove pages in the thumbnail grid.', 'Export Organized PDF'),
  },

  // PDF Converter
  {
    id: 'pdf-to-word',
    name: 'PDF to Word',
    category: 'converter',
    shortDesc: 'Convert PDF text into an editable Microsoft Word (.docx) file.',
    accepts: '.pdf',
    outputFormat: 'DOCX',
    keywords: ['pdf to word', 'docx', 'doc', 'convert word', 'editable'],
    steps: makePdfSteps('PDF to Word', 'Select formatting preservation and choose whether to open directly in KiKi Word.', 'Convert to DOCX'),
  },
  {
    id: 'pdf-to-excel',
    name: 'PDF to Excel',
    category: 'converter',
    shortDesc: 'Extract rows and columns from PDFs into an XLSX spreadsheet.',
    accepts: '.pdf',
    outputFormat: 'XLSX',
    keywords: ['pdf to excel', 'xlsx', 'spreadsheet', 'table', 'csv'],
    steps: makePdfSteps('PDF to Excel', 'Choose page range or full document table extraction.', 'Convert to XLSX'),
  },
  {
    id: 'pdf-to-powerpoint',
    name: 'PDF to PowerPoint',
    category: 'converter',
    shortDesc: 'Turn each PDF page into a clean widescreen PowerPoint slide.',
    accepts: '.pdf',
    outputFormat: 'PPTX',
    keywords: ['pdf to powerpoint', 'pptx', 'slides', 'presentation'],
    steps: makePdfSteps('PDF to PowerPoint', 'Choose slide layout (16:9 Widescreen) and page range.', 'Convert to PPTX'),
  },
  {
    id: 'pdf-to-jpg',
    name: 'PDF to JPG',
    category: 'converter',
    shortDesc: 'Render PDF pages into crisp high-resolution JPG images.',
    accepts: '.pdf',
    outputFormat: 'JPG / ZIP',
    keywords: ['pdf to jpg', 'jpeg', 'image', 'photo', 'picture'],
    steps: makePdfSteps('PDF to JPG', 'Select image quality (Standard or High DPI).', 'Export JPG Images'),
  },
  {
    id: 'pdf-to-png',
    name: 'PDF to PNG',
    category: 'converter',
    shortDesc: 'Export PDF pages as lossless, crisp PNG graphics.',
    accepts: '.pdf',
    outputFormat: 'PNG / ZIP',
    keywords: ['pdf to png', 'image', 'lossless', 'graphic'],
    steps: makePdfSteps('PDF to PNG', 'Choose render scale (1.5x or 2x Retina) for sharp PNG pages.', 'Export PNG Images'),
  },
  {
    id: 'pdf-to-txt',
    name: 'PDF to TXT',
    category: 'converter',
    shortDesc: 'Extract clean plain text from every page of a PDF.',
    accepts: '.pdf',
    outputFormat: 'TXT',
    keywords: ['pdf to txt', 'text', 'plain text', 'copy text', 'extract text'],
    steps: makePdfSteps('PDF to TXT', 'Choose whether to include page break markers in the text file.', 'Extract Text'),
  },
  {
    id: 'word-to-pdf',
    name: 'Word to PDF',
    category: 'converter',
    shortDesc: 'Convert .docx Word documents into share-ready PDFs.',
    accepts: '.docx',
    outputFormat: 'PDF',
    keywords: ['word to pdf', 'docx to pdf', 'convert'],
    steps: makePdfSteps('Word to PDF', 'Select page margins and verify the preview summary.', 'Convert to PDF'),
  },
  {
    id: 'excel-to-pdf',
    name: 'Excel to PDF',
    category: 'converter',
    shortDesc: 'Turn XLSX or CSV spreadsheets into formatted PDF tables.',
    accepts: '.xlsx,.xls,.csv',
    outputFormat: 'PDF',
    keywords: ['excel to pdf', 'xlsx to pdf', 'csv to pdf', 'sheet'],
    steps: makePdfSteps('Excel to PDF', 'Pick orientation (Landscape recommended for wide tables).', 'Convert to PDF'),
  },
  {
    id: 'powerpoint-to-pdf',
    name: 'PowerPoint to PDF',
    category: 'converter',
    shortDesc: 'Convert .pptx slide decks into clean PDF handouts.',
    accepts: '.pptx',
    outputFormat: 'PDF',
    keywords: ['powerpoint to pdf', 'pptx to pdf', 'slides'],
    steps: makePdfSteps('PowerPoint to PDF', 'Verify slide order before exporting to PDF.', 'Convert to PDF'),
  },
  {
    id: 'images-to-pdf',
    name: 'Images to PDF',
    category: 'converter',
    shortDesc: 'Combine JPG and PNG photos into a single multi-page PDF.',
    accepts: '.jpg,.jpeg,.png',
    multiple: true,
    outputFormat: 'PDF',
    keywords: ['images to pdf', 'jpg to pdf', 'png to pdf', 'photos'],
    steps: makePdfSteps('Images to PDF', 'Upload one or more JPG/PNG images and pick page fit mode.', 'Create PDF from Images'),
  },

  // PDF Editor
  {
    id: 'edit-pdf',
    name: 'Edit PDF',
    category: 'editor',
    shortDesc: 'All-in-one visual PDF studio for text, images, shapes, and stamps.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['edit pdf', 'modify', 'annotate', 'studio'],
    steps: makePdfSteps('Edit PDF', 'Click anywhere on the page preview to place text, highlights, drawings, or stamps.', 'Apply Edits & Save PDF'),
  },
  {
    id: 'add-text',
    name: 'Add Text',
    category: 'editor',
    shortDesc: 'Type custom text anywhere on a PDF with size and color options.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['add text', 'type', 'fill form', 'write'],
    steps: makePdfSteps('Add Text', 'Enter your text, choose font size/color, and click on the page preview to place it.', 'Save PDF with Text'),
  },
  {
    id: 'add-images',
    name: 'Add Images',
    category: 'editor',
    shortDesc: 'Insert logos, photos, or stamps directly onto any PDF page.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['add image', 'insert logo', 'photo', 'picture'],
    steps: makePdfSteps('Add Images', 'Choose an image file (PNG/JPG) and position/scale it on the target page.', 'Save PDF with Image'),
  },
  {
    id: 'highlight',
    name: 'Highlight',
    category: 'editor',
    shortDesc: 'Add translucent yellow, lavender, or mint highlight bars to PDFs.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['highlight', 'marker', 'yellow', 'study'],
    steps: makePdfSteps('Highlight', 'Pick a highlight color and drag/click on the page area to highlight.', 'Apply Highlight'),
  },
  {
    id: 'underline',
    name: 'Underline',
    category: 'editor',
    shortDesc: 'Draw crisp emphasis underlines beneath important lines.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['underline', 'line', 'emphasis'],
    steps: makePdfSteps('Underline', 'Choose underline color and drag across the section to emphasize.', 'Apply Underline'),
  },
  {
    id: 'add-comments',
    name: 'Add Comments',
    category: 'editor',
    shortDesc: 'Attach sticky-note review comments directly onto PDF pages.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['comment', 'note', 'review', 'annotation', 'sticky'],
    steps: makePdfSteps('Add Comments', 'Type your review note and click on the page where you want the comment badge.', 'Save Comments'),
  },
  {
    id: 'draw',
    name: 'Draw',
    category: 'editor',
    shortDesc: 'Freehand pen drawing on PDF pages with adjustable stroke color.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['draw', 'pen', 'sketch', 'freehand', 'ink'],
    steps: makePdfSteps('Draw', 'Draw directly on the PDF page preview using your mouse or touch.', 'Save Drawing'),
  },
  {
    id: 'add-shapes',
    name: 'Add Shapes',
    category: 'editor',
    shortDesc: 'Place rectangles, circles, and callout boxes on your PDF.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['shape', 'rectangle', 'circle', 'box', 'callout'],
    steps: makePdfSteps('Add Shapes', 'Pick rectangle or circle, choose color, and place it on the page.', 'Save Shapes'),
  },
  {
    id: 'add-links',
    name: 'Add Links',
    category: 'editor',
    shortDesc: 'Embed clickable web URLs onto any region of a PDF page.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['link', 'url', 'hyperlink', 'clickable'],
    steps: makePdfSteps('Add Links', 'Enter the destination URL and position the clickable link area on the page.', 'Save Clickable Links'),
  },
  {
    id: 'add-signatures',
    name: 'Add Signatures',
    category: 'editor',
    shortDesc: 'Draw your handwritten signature and stamp it onto PDFs.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['sign', 'signature', 'esign', 'autograph'],
    steps: makePdfSteps('Add Signatures', 'Draw your signature on the signature pad and place it on the PDF page.', 'Sign & Save PDF'),
  },
  {
    id: 'add-watermarks',
    name: 'Add Watermarks',
    category: 'editor',
    shortDesc: 'Stamp custom diagonal text watermarks across every page.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['watermark', 'confidential', 'draft', 'stamp'],
    steps: makePdfSteps('Add Watermarks', 'Enter watermark text, opacity, and angle (e.g. CONFIDENTIAL).', 'Apply Watermark'),
  },
  {
    id: 'add-page-numbers',
    name: 'Add Page Numbers',
    category: 'editor',
    shortDesc: 'Automatically number every page in footer or header corners.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['page numbers', 'numbering', 'footer', 'header'],
    steps: makePdfSteps('Add Page Numbers', 'Choose position (Bottom Center/Right) and format ("Page 1 of N").', 'Add Page Numbers'),
  },

  // PDF Security
  {
    id: 'protect-pdf',
    name: 'Protect PDF',
    category: 'security',
    shortDesc: 'Flatten interactive forms, lock metadata, and stamp protection notice.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['protect', 'lock', 'security', 'confidential', 'secure'],
    steps: makePdfSteps('Protect PDF', 'Choose protection notice stamp and metadata lock options.', 'Apply Protection'),
  },
  {
    id: 'unlock-pdf',
    name: 'Unlock PDF',
    category: 'security',
    shortDesc: 'Remove password restrictions from a PDF when you know the password.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['unlock', 'decrypt', 'remove password', 'open'],
    steps: makePdfSteps('Unlock PDF', 'Enter the document password so KiKi can unlock and rebuild a clean PDF.', 'Unlock PDF'),
  },
  {
    id: 'redact-pdf',
    name: 'Redact PDF',
    category: 'security',
    shortDesc: 'Permanently black out and flatten sensitive areas from PDF pages.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['redact', 'hide', 'black out', 'censor', 'privacy', 'pii'],
    steps: makePdfSteps('Redact PDF', 'Draw black redaction boxes over sensitive text; pages are raster-flattened so text cannot be copied.', 'Permanently Redact'),
  },
  {
    id: 'flatten-pdf',
    name: 'Flatten PDF',
    category: 'security',
    shortDesc: 'Bake form fields and annotations into static, uneditable PDF layers.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['flatten', 'bake', 'forms', 'static'],
    steps: makePdfSteps('Flatten PDF', 'Choose standard form flattening or full visual raster flattening.', 'Flatten PDF'),
  },
  {
    id: 'manage-metadata',
    name: 'Manage PDF Metadata',
    category: 'security',
    shortDesc: 'Inspect, edit, or scrub PDF Title, Author, Subject, and Keywords.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['metadata', 'author', 'title', 'properties', 'scrub'],
    steps: makePdfSteps('Manage PDF Metadata', 'Edit or clear the Title, Author, Subject, and Keywords fields.', 'Save Metadata'),
  },

  // PDF Optimization
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    category: 'optimization',
    shortDesc: 'Reduce PDF file size using object-stream and image compression.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['compress', 'shrink', 'smaller', 'reduce size', 'mb'],
    steps: makePdfSteps('Compress PDF', 'Choose Balanced (object streams) or Strong (compressed page rendering).', 'Compress PDF'),
  },
  {
    id: 'repair-pdf',
    name: 'Repair PDF',
    category: 'optimization',
    shortDesc: 'Rebuild cross-reference tables and recover readable PDF pages.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['repair', 'fix', 'corrupt', 'broken', 'recover'],
    steps: makePdfSteps('Repair PDF', 'Upload the damaged PDF; KiKi will attempt structural recovery.', 'Repair PDF'),
  },
  {
    id: 'ocr-pdf',
    name: 'OCR PDF',
    category: 'optimization',
    shortDesc: 'Extract searchable text from scanned PDFs and photos using Tesseract OCR.',
    accepts: '.pdf,.png,.jpg,.jpeg',
    outputFormat: 'TXT + Searchable PDF',
    keywords: ['ocr', 'scan', 'scanned', 'extract text', 'recognize'],
    steps: makePdfSteps('OCR PDF', 'Select language (English) and let Tesseract OCR read every page.', 'Run OCR'),
  },
  {
    id: 'optimize-pdf',
    name: 'Optimize PDF',
    category: 'optimization',
    shortDesc: 'Clean unused objects and optimize PDFs for fast web viewing.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['optimize', 'web', 'fast', 'clean'],
    steps: makePdfSteps('Optimize PDF', 'Enable stream compression and optional metadata cleanup.', 'Optimize PDF'),
  },

  // Additional Tools
  {
    id: 'compare-pdf',
    name: 'Compare PDF',
    category: 'additional',
    shortDesc: 'Compare two PDF files page by page and inspect text differences.',
    accepts: '.pdf',
    multiple: true,
    outputFormat: 'Diff Report',
    keywords: ['compare', 'diff', 'difference', 'changes', 'two pdfs'],
    steps: makePdfSteps('Compare PDF', 'Upload Original PDF and Revised PDF to inspect text and page changes.', 'Compare PDFs'),
  },
  {
    id: 'crop-pdf',
    name: 'Crop PDF',
    category: 'additional',
    shortDesc: 'Trim outer page margins cleanly across all or selected pages.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['crop', 'trim', 'margins', 'edges'],
    steps: makePdfSteps('Crop PDF', 'Set top, right, bottom, and left margin trim values in points.', 'Crop PDF'),
  },
  {
    id: 'rotate-pages',
    name: 'Rotate Pages',
    category: 'additional',
    shortDesc: 'Rotate individual page numbers without touching the rest of the PDF.',
    accepts: '.pdf',
    outputFormat: 'PDF',
    keywords: ['rotate pages', 'single page', 'turn page'],
    steps: makePdfSteps('Rotate Pages', 'Specify page numbers (e.g. 2, 4) and rotation angle.', 'Rotate Selected Pages'),
  },
  {
    id: 'pdf-to-pdfa',
    name: 'Convert PDF to PDF/A',
    category: 'additional',
    shortDesc: 'Prepare PDFs for long-term archiving with PDF/A-1b XMP metadata.',
    accepts: '.pdf',
    outputFormat: 'PDF/A',
    keywords: ['pdf/a', 'archive', 'compliance', 'long-term'],
    steps: makePdfSteps('Convert PDF to PDF/A', 'Enter archival Title & Author metadata for PDF/A compliance tagging.', 'Convert to PDF/A'),
  },

  // Document Suites (Workspaces)
  {
    id: 'word-editor',
    name: 'Word Document Editor',
    category: 'workspace',
    shortDesc: 'Full DOCX editor with fonts, tables, margins, headers, and PDF export.',
    accepts: '.docx',
    outputFormat: 'DOCX / PDF',
    workspaceMode: 'word',
    keywords: ['word', 'docx', 'write', 'document', 'essay', 'letter', 'edit word'],
    steps: makePdfSteps('Word Document Editor', 'Write from scratch or import a .docx file, format text, and use KiKi AI.', 'Export DOCX / PDF'),
  },
  {
    id: 'excel-editor',
    name: 'Excel Spreadsheet Editor',
    category: 'workspace',
    shortDesc: 'Edit XLSX and CSV spreadsheets with formulas, sorting, and filtering.',
    accepts: '.xlsx,.csv',
    outputFormat: 'XLSX / CSV / PDF',
    workspaceMode: 'excel',
    keywords: ['excel', 'xlsx', 'csv', 'spreadsheet', 'formula', 'table', 'sum'],
    steps: makePdfSteps('Excel Spreadsheet Editor', 'Enter data or formulas like =SUM(B2:B5), sort columns, or import XLSX/CSV.', 'Export XLSX / CSV'),
  },
  {
    id: 'powerpoint-editor',
    name: 'PowerPoint Presentation Editor',
    category: 'workspace',
    shortDesc: 'Build, reorder, and style slide decks with PPTX & PDF export.',
    accepts: '.pptx',
    outputFormat: 'PPTX / PDF',
    workspaceMode: 'powerpoint',
    keywords: ['powerpoint', 'pptx', 'slides', 'deck', 'presentation'],
    steps: makePdfSteps('PowerPoint Presentation Editor', 'Add, edit, or reorder slides and customize slide colors or images.', 'Export PPTX / PDF'),
  },
];

export function findToolById(id: string): DocumentTool | undefined {
  return DOCUMENT_TOOLS.find((t) => t.id === id);
}

export function searchTools(query: string, limit = 8): DocumentTool[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const tokens = q.split(/\s+/).filter((t) => t.length > 1);
  const scored = DOCUMENT_TOOLS.map((tool) => {
    const haystack = `${tool.name} ${tool.shortDesc} ${tool.keywords.join(' ')} ${tool.outputFormat}`.toLowerCase();
    let score = 0;

    if (tool.name.toLowerCase() === q) score += 100;
    if (tool.name.toLowerCase().includes(q)) score += 45;
    if (tool.keywords.some((k) => k === q || q.includes(k))) score += 35;

    for (const token of tokens) {
      if (tool.name.toLowerCase().includes(token)) score += 15;
      else if (haystack.includes(token)) score += 8;
    }

    // Natural language intent boosts
    if ((q.includes('combine') || q.includes('join')) && tool.id === 'merge-pdf') score += 40;
    if ((q.includes('scanned') || q.includes('extract text')) && tool.id === 'ocr-pdf') score += 35;
    if ((q.includes('smaller') || q.includes('shrink') || q.includes('reduce')) && tool.id === 'compress-pdf') score += 35;
    if (q.includes('word') && q.includes('edit') && tool.id === 'word-editor') score += 40;
    if ((q.includes('spreadsheet') || q.includes('csv')) && tool.id === 'excel-editor') score += 35;
    if ((q.includes('slide') || q.includes('presentation')) && tool.id === 'powerpoint-editor') score += 35;

    return { tool, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((item) => item.tool);
}
