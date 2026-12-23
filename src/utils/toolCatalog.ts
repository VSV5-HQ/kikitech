export type ToolCategory =
  | 'organizer'
  | 'converter'
  | 'editor'
  | 'security'
  | 'optimization'
  | 'additional'
  | 'workspace'
  | 'image'
  | 'ai';

export type ToolSuiteGroup = 'all' | 'pdf' | 'image' | 'ai' | 'workspace';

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
  runnerKind?: 'pdf' | 'image' | 'ai' | 'workspace';
  processingMode?: 'local' | 'server-ai';
  subGroup?: string;
  steps: [string, string, string, string, string];
}

export const POPULAR_TOOL_IDS = [
  'merge-pdf',
  'compress-pdf',
  'pdf-to-word',
  'images-to-pdf',
  'edit-pdf',
  'add-signatures',
  'compress-image',
  'remove-background',
] as const;

export const CATEGORY_LABELS: Record<ToolCategory, { title: string; subtitle: string; group: Exclude<ToolSuiteGroup, 'all'> }> = {
  organizer: {
    title: 'Organize PDF',
    subtitle: 'Combine, split, rearrange, rotate, and tidy PDF pages in seconds.',
    group: 'pdf',
  },
  converter: {
    title: 'Convert PDF',
    subtitle: 'Convert between PDF, Word, Excel, PowerPoint, HTML, Markdown, images, and text cleanly.',
    group: 'pdf',
  },
  editor: {
    title: 'Edit PDF',
    subtitle: 'Add text, images, highlights, drawings, links, signatures, and watermarks.',
    group: 'pdf',
  },
  security: {
    title: 'Security & Privacy',
    subtitle: 'Protect, unlock, redact sensitive text, flatten forms, and edit metadata.',
    group: 'pdf',
  },
  optimization: {
    title: 'Optimize & OCR',
    subtitle: 'Shrink file sizes, repair damaged PDFs, and run OCR on scanned pages.',
    group: 'pdf',
  },
  additional: {
    title: 'Compare & Archive',
    subtitle: 'Compare two PDFs side by side, crop margins, or archive to PDF/A.',
    group: 'pdf',
  },
  image: {
    title: 'Image Tools',
    subtitle: 'Compress, resize, crop, edit, convert, blur faces, remove backgrounds, and upscale images in batches.',
    group: 'image',
  },
  ai: {
    title: 'AI Productivity',
    subtitle: 'Chat with PDFs, summarize, translate, check grammar, draft documents, and run Q&A via KiKi AI.',
    group: 'ai',
  },
  workspace: {
    title: 'Document Suites',
    subtitle: 'Create and edit Word, Excel, and PowerPoint files right in your browser.',
    group: 'workspace',
  },
};

export function getToolRunnerKind(tool: DocumentTool): 'pdf' | 'image' | 'ai' | 'workspace' {
  if (tool.workspaceMode) return 'workspace';
  if (tool.runnerKind) return tool.runnerKind;
  if (tool.category === 'image') return 'image';
  if (tool.category === 'ai') return 'ai';
  return 'pdf';
}

export function getToolGroup(category: ToolCategory): Exclude<ToolSuiteGroup, 'all'> {
  return CATEGORY_LABELS[category].group;
}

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
  {
    id: 'html-to-pdf',
    name: 'HTML to PDF',
    category: 'converter',
    shortDesc: 'Convert HTML files or pasted web markup into a clean PDF document.',
    accepts: '.html,.htm,.txt',
    outputFormat: 'PDF',
    keywords: ['html to pdf', 'webpage to pdf', 'markup', 'code to pdf'],
    steps: makePdfSteps('HTML to PDF', 'Upload an .html file or inspect the parsed text blocks before export.', 'Convert HTML to PDF'),
  },
  {
    id: 'pdf-to-markdown',
    name: 'PDF to Markdown',
    category: 'converter',
    shortDesc: 'Extract structured headings and text from PDFs into clean Markdown (.md).',
    accepts: '.pdf',
    outputFormat: 'MD',
    keywords: ['pdf to markdown', 'md', 'docs', 'notion', 'notes'],
    steps: makePdfSteps('PDF to Markdown', 'Upload a PDF to convert pages into formatted Markdown sections.', 'Export Markdown'),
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

  // Image Tools — Optimize
  {
    id: 'compress-image',
    name: 'Compress Image',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Optimize',
    shortDesc: 'Reduce JPG, PNG, and WEBP image file sizes locally with quality control.',
    accepts: '.jpg,.jpeg,.png,.webp',
    multiple: true,
    outputFormat: 'JPG / WEBP / ZIP',
    keywords: ['compress image', 'shrink photo', 'optimize image', 'reduce size', 'batch'],
    steps: [
      'Open "Compress Image" and drop one or multiple images.',
      'Select your desired quality slider (e.g. 75% for great balance).',
      'Choose whether to keep format or output modern WEBP/JPG.',
      'Click "Process Images" to compress everything in your browser.',
      'Download images individually or grab the full ZIP bundle.',
    ],
  },
  {
    id: 'resize-image',
    name: 'Resize Image',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Optimize',
    shortDesc: 'Resize images by exact pixels or percentage with aspect-ratio lock.',
    accepts: '.jpg,.jpeg,.png,.webp,.gif',
    multiple: true,
    outputFormat: 'PNG / JPG / ZIP',
    keywords: ['resize image', 'scale', 'dimensions', 'width', 'height', 'percentage'],
    steps: [
      'Open "Resize Image" and upload one or more images.',
      'Pick pixel dimensions or percentage scaling.',
      'Keep "Lock Aspect Ratio" checked to avoid stretching.',
      'Click "Process Images" to resize cleanly.',
      'Download your resized images or ZIP archive.',
    ],
  },

  // Image Tools — Edit
  {
    id: 'crop-image',
    name: 'Crop Image',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Edit',
    shortDesc: 'Trim images cleanly using exact percentages or preset aspect ratios.',
    accepts: '.jpg,.jpeg,.png,.webp',
    outputFormat: 'PNG / JPG',
    keywords: ['crop image', 'trim', 'cut photo', 'aspect ratio', 'square', '16:9'],
    steps: [
      'Open "Crop Image" and upload your photo.',
      'Choose an aspect ratio preset (Free, 1:1, 16:9, 4:3) or adjust crop sliders.',
      'Preview the exact framed area live.',
      'Click "Process Images" to export the cropped cutout.',
      'Download your freshly cropped image.',
    ],
  },
  {
    id: 'photo-editor',
    name: 'Photo Editor',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Edit',
    shortDesc: 'Adjust brightness, contrast, saturation, warmth, grayscale, and sharpness live.',
    accepts: '.jpg,.jpeg,.png,.webp',
    outputFormat: 'PNG / JPG',
    keywords: ['photo editor', 'filter', 'brightness', 'contrast', 'saturation', 'grayscale'],
    steps: [
      'Open "Photo Editor" and load an image.',
      'Tune brightness, contrast, saturation, blur, or preset filters.',
      'Compare your live preview before exporting.',
      'Click "Process Images" to apply your adjustments.',
      'Download your edited photo.',
    ],
  },
  {
    id: 'rotate-image',
    name: 'Rotate & Flip Image',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Edit',
    shortDesc: 'Rotate photos 90°, 180°, or 270° and mirror horizontally or vertically.',
    accepts: '.jpg,.jpeg,.png,.webp',
    multiple: true,
    outputFormat: 'PNG / JPG / ZIP',
    keywords: ['rotate image', 'flip', 'mirror', 'turn photo', 'orientation'],
    steps: [
      'Open "Rotate & Flip Image" and add one or more images.',
      'Pick a rotation angle (90°, 180°, 270°) or flip toggles.',
      'Check the live orientation preview.',
      'Click "Process Images" to save rotated copies.',
      'Download individually or as a ZIP file.',
    ],
  },
  {
    id: 'watermark-image',
    name: 'Watermark Image',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Edit',
    shortDesc: 'Stamp custom text watermarks across photos in batches with opacity control.',
    accepts: '.jpg,.jpeg,.png,.webp',
    multiple: true,
    outputFormat: 'PNG / JPG / ZIP',
    keywords: ['watermark image', 'logo', 'copyright', 'stamp photo', 'brand'],
    steps: [
      'Open "Watermark Image" and upload photos.',
      'Enter watermark text, color, position, and opacity.',
      'Inspect the live preview on your photo.',
      'Click "Process Images" to stamp every file locally.',
      'Download watermarked files or ZIP bundle.',
    ],
  },
  {
    id: 'meme-generator',
    name: 'Meme Generator',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Edit',
    shortDesc: 'Add crisp top and bottom captions with outlined typography in seconds.',
    accepts: '.jpg,.jpeg,.png,.webp',
    outputFormat: 'PNG',
    keywords: ['meme generator', 'caption', 'top text', 'bottom text', 'funny'],
    steps: [
      'Open "Meme Generator" and drop a template photo.',
      'Enter your top and bottom caption text.',
      'Adjust font size and text color.',
      'Click "Process Images" to render your high-res PNG meme.',
      'Download and share instantly.',
    ],
  },
  {
    id: 'blur-face',
    name: 'Blur Face & Privacy',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Edit',
    shortDesc: 'Click or drag privacy blur/pixelate regions (plus auto face detect where supported).',
    accepts: '.jpg,.jpeg,.png,.webp',
    outputFormat: 'PNG / JPG',
    keywords: ['blur face', 'pixelate', 'privacy', 'censor', 'hide face', 'anonymous'],
    steps: [
      'Open "Blur Face & Privacy" and upload a photo.',
      'Click directly on faces or sensitive info to place blur/pixelate boxes (or click Auto-Detect).',
      'Adjust blur intensity to suit your privacy needs.',
      'Click "Process Images" to permanently bake the blur into pixels.',
      'Download your anonymized image.',
    ],
  },

  // Image Tools — Convert
  {
    id: 'convert-to-jpg',
    name: 'Convert to JPG',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Convert',
    shortDesc: 'Batch convert PNG, WEBP, GIF, and SVG images into universal JPG files.',
    accepts: '.png,.webp,.gif,.svg,.jpeg,.jpg',
    multiple: true,
    outputFormat: 'JPG / ZIP',
    keywords: ['convert to jpg', 'jpeg converter', 'image converter', 'batch convert'],
    steps: [
      'Open "Convert to JPG" and upload one or multiple images.',
      'Choose JPG quality and background fill for transparent images.',
      'Review the output file list.',
      'Click "Process Images" to convert locally.',
      'Download individual JPGs or the ZIP bundle.',
    ],
  },
  {
    id: 'png-to-jpg',
    name: 'PNG to JPG',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Convert',
    shortDesc: 'Turn heavy PNG graphics into lightweight JPG photos with custom fill color.',
    accepts: '.png',
    multiple: true,
    outputFormat: 'JPG / ZIP',
    keywords: ['png to jpg', 'png converter', 'smaller photo'],
    steps: [
      'Open "PNG to JPG" and select your PNG files.',
      'Choose compression quality and matte background color.',
      'Click "Process Images" to convert immediately.',
      'Verify the file size savings.',
      'Download your JPG files or ZIP archive.',
    ],
  },
  {
    id: 'jpg-to-png',
    name: 'JPG to PNG',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Convert',
    shortDesc: 'Convert JPG photographs into lossless PNG format for editing and web graphics.',
    accepts: '.jpg,.jpeg',
    multiple: true,
    outputFormat: 'PNG / ZIP',
    keywords: ['jpg to png', 'jpeg to png', 'lossless'],
    steps: [
      'Open "JPG to PNG" and upload your JPG images.',
      'Verify the files queued for conversion.',
      'Click "Process Images" to encode lossless PNG files.',
      'Inspect the preview output.',
      'Download individual PNGs or the ZIP bundle.',
    ],
  },
  {
    id: 'webp-to-jpg',
    name: 'WEBP to JPG',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Convert',
    shortDesc: 'Convert modern WEBP web images into widely compatible JPG files.',
    accepts: '.webp',
    multiple: true,
    outputFormat: 'JPG / ZIP',
    keywords: ['webp to jpg', 'webp converter', 'convert webp'],
    steps: [
      'Open "WEBP to JPG" and drop your .webp files.',
      'Set your preferred JPG quality.',
      'Click "Process Images" to decode and re-encode locally.',
      'Preview the converted JPG.',
      'Download individually or as a ZIP.',
    ],
  },
  {
    id: 'jpg-to-webp',
    name: 'JPG to WEBP',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Convert',
    shortDesc: 'Convert JPG and PNG images to next-gen WEBP for faster websites.',
    accepts: '.jpg,.jpeg,.png',
    multiple: true,
    outputFormat: 'WEBP / ZIP',
    keywords: ['jpg to webp', 'png to webp', 'web performance', 'next-gen image'],
    steps: [
      'Open "JPG to WEBP" and upload your images.',
      'Tune the WEBP quality slider.',
      'Click "Process Images" to generate compact WEBP files.',
      'Compare file size savings.',
      'Download your WEBP assets or ZIP archive.',
    ],
  },
  {
    id: 'gif-convert',
    name: 'GIF Converter',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Convert',
    shortDesc: 'Extract crisp PNG or JPG frames from GIF images in your browser.',
    accepts: '.gif',
    multiple: true,
    outputFormat: 'PNG / JPG / ZIP',
    keywords: ['gif converter', 'gif to png', 'gif to jpg', 'extract frame'],
    steps: [
      'Open "GIF Converter" and upload your GIF file(s).',
      'Pick output format (PNG or JPG).',
      'Click "Process Images" to render crisp still frames.',
      'Review the output preview.',
      'Download your converted image(s).',
    ],
  },
  {
    id: 'svg-to-png',
    name: 'SVG to PNG',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Convert',
    shortDesc: 'Rasterize vector SVG graphics into high-resolution transparent PNG or JPG.',
    accepts: '.svg',
    multiple: true,
    outputFormat: 'PNG / JPG / ZIP',
    keywords: ['svg to png', 'svg converter', 'vector to raster', 'high dpi'],
    steps: [
      'Open "SVG to PNG" and upload your .svg artwork.',
      'Select output scale (1x, 2x, 3x, or 4x) and format.',
      'Preview crisp vector rendering.',
      'Click "Process Images" to rasterize locally.',
      'Download sharp high-DPI PNG files.',
    ],
  },

  // Image Tools — Smart / AI Image
  {
    id: 'remove-background',
    name: 'Remove Background',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Smart Image',
    shortDesc: 'Remove solid or light studio backgrounds locally using smart color-flood cutouts.',
    accepts: '.jpg,.jpeg,.png,.webp',
    outputFormat: 'PNG (Transparent)',
    keywords: ['remove background', 'cutout', 'transparent png', 'bg remover', 'isolate'],
    steps: [
      'Open "Remove Background" and upload a photo with a clean backdrop.',
      'Adjust color tolerance and edge feathering (or click a background color on the image).',
      'Preview the transparent checkerboard cutout live.',
      'Click "Process Images" to generate a transparent PNG.',
      'Download your cutout immediately.',
    ],
  },
  {
    id: 'image-upscaler',
    name: 'Image Upscaler',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Smart Image',
    shortDesc: 'Enlarge images 2x or 4x with multi-pass smoothing and unsharp clarity enhancement.',
    accepts: '.jpg,.jpeg,.png,.webp',
    outputFormat: 'PNG / JPG',
    keywords: ['upscale', 'enlarge', 'super resolution', '2x', '4x', 'sharpen'],
    steps: [
      'Open "Image Upscaler" and drop a low-resolution image.',
      'Select 2x or 4x upscale factor and sharpening strength.',
      'Check the output pixel dimensions.',
      'Click "Process Images" to render the enhanced image.',
      'Download your upscaled high-res asset.',
    ],
  },
  {
    id: 'image-enhancer',
    name: 'Image Enhancer',
    category: 'image',
    runnerKind: 'image',
    subGroup: 'Smart Image',
    shortDesc: 'Auto-balance contrast, dynamic range, vibrancy, and crispness in one click.',
    accepts: '.jpg,.jpeg,.png,.webp',
    multiple: true,
    outputFormat: 'PNG / JPG / ZIP',
    keywords: ['enhance image', 'auto enhance', 'fix photo', 'restore', 'clarity', 'vibrance'],
    steps: [
      'Open "Image Enhancer" and upload dull or dim photos.',
      'Tune enhancement intensity (auto-levels + clarity + vibrance).',
      'Preview the before/after improvement live.',
      'Click "Process Images" to enhance your batch.',
      'Download enhanced images or the ZIP bundle.',
    ],
  },

  // AI Productivity Tools
  {
    id: 'ai-pdf-chat',
    name: 'AI PDF Chat',
    category: 'ai',
    runnerKind: 'ai',
    processingMode: 'server-ai',
    shortDesc: 'Upload a PDF or document and ask KiKi AI questions, explanations, and citations.',
    accepts: '.pdf,.docx,.txt,.md,.csv,.pptx,.xlsx',
    outputFormat: 'AI Chat / TXT',
    keywords: ['ai pdf chat', 'chat with pdf', 'ask pdf', 'questions', 'kiki ai'],
    steps: [
      'Open "AI PDF Chat" and upload your PDF or document.',
      'Text is extracted locally in your browser; only excerpts you ask about are sent to KiKi AI.',
      'Type any question or pick a quick prompt.',
      'Review KiKi AI’s answer and suggested follow-ups.',
      'Copy or download the conversation notes.',
    ],
  },
  {
    id: 'ai-summarizer',
    name: 'AI Document Summarizer',
    category: 'ai',
    runnerKind: 'ai',
    processingMode: 'server-ai',
    shortDesc: 'Generate Short, Detailed, Key Points, or Conclusions summaries with KiKi AI.',
    accepts: '.pdf,.docx,.txt,.md,.csv,.pptx,.xlsx',
    outputFormat: 'TXT / MD',
    keywords: ['summarizer', 'summary', 'tldr', 'key points', 'conclusions', 'notes'],
    steps: [
      'Open "AI Document Summarizer" and upload a file or paste text.',
      'Pick a summary mode: Short, Detailed, Key Points, or Conclusions.',
      'Click "Run KiKi AI" to generate your summary.',
      'Review or refine the generated takeaways.',
      'Copy or download as Markdown / plain text.',
    ],
  },
  {
    id: 'ai-translator',
    name: 'AI Document Translator',
    category: 'ai',
    runnerKind: 'ai',
    processingMode: 'server-ai',
    shortDesc: 'Translate PDFs, essays, and business documents accurately across 12+ languages.',
    accepts: '.pdf,.docx,.txt,.md,.csv',
    outputFormat: 'TXT / MD',
    keywords: ['translate', 'translator', 'spanish', 'french', 'japanese', 'german', 'chinese'],
    steps: [
      'Open "AI Document Translator" and upload or paste your text.',
      'Select your target language from the dropdown.',
      'Click "Run KiKi AI" to produce a natural translation.',
      'Review formatting and phrasing.',
      'Copy or download the translated file.',
    ],
  },
  {
    id: 'ai-writer',
    name: 'AI Writing Assistant',
    category: 'ai',
    runnerKind: 'ai',
    processingMode: 'server-ai',
    shortDesc: 'Draft proposals, emails, outlines, or rewrite rough notes into polished prose.',
    accepts: '.txt,.md,.docx,.pdf',
    outputFormat: 'TXT / MD',
    keywords: ['ai writer', 'writing assistant', 'draft', 'rewrite', 'email', 'essay'],
    steps: [
      'Open "AI Writing Assistant" and choose Draft, Rewrite, or Improve.',
      'Enter your prompt, outline, or rough draft.',
      'Click "Run KiKi AI" to create polished text.',
      'Review and tweak if needed.',
      'Copy directly or download as a file.',
    ],
  },
  {
    id: 'ai-grammar',
    name: 'AI Grammar Checker',
    category: 'ai',
    runnerKind: 'ai',
    processingMode: 'server-ai',
    shortDesc: 'Fix spelling, grammar, punctuation, and awkward phrasing while keeping your voice.',
    accepts: '.txt,.md,.docx,.pdf',
    outputFormat: 'TXT / MD',
    keywords: ['grammar checker', 'proofread', 'spell check', 'fix english', 'polish'],
    steps: [
      'Open "AI Grammar Checker" and paste text or load a document.',
      'Review your excerpt before checking.',
      'Click "Run KiKi AI" to fix errors cleanly.',
      'Compare corrected copy with your original.',
      'Copy or download the proofread text.',
    ],
  },
  {
    id: 'ai-qa',
    name: 'AI Document Q&A',
    category: 'ai',
    runnerKind: 'ai',
    processingMode: 'server-ai',
    shortDesc: 'Ask focused questions and get grounded answers from contracts, papers, or reports.',
    accepts: '.pdf,.docx,.txt,.md,.csv,.pptx,.xlsx',
    outputFormat: 'TXT / MD',
    keywords: ['q&a', 'question answering', 'extract facts', 'analyze pdf', 'contract'],
    steps: [
      'Open "AI Document Q&A" and upload your file or paste content.',
      'Type a specific question about clauses, numbers, or facts.',
      'Click "Run KiKi AI" to extract the grounded answer.',
      'Ask follow-up questions to dig deeper.',
      'Copy or save your Q&A notes.',
    ],
  },
];

const RECENT_TOOLS_KEY = 'kiki_recent_tools';

export function getRecentToolIds(limit = 6): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_TOOLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is string => typeof id === 'string' && Boolean(findToolById(id)))
      .slice(0, limit);
  } catch {
    return [];
  }
}

export function recordRecentToolId(toolId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const current = getRecentToolIds(12).filter((id) => id !== toolId);
    const next = [toolId, ...current].slice(0, 8);
    window.localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function detectBestToolForFile(fileName: string): DocumentTool | undefined {
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.pdf')) return findToolById('edit-pdf');
  if (lower.endsWith('.docx')) return findToolById('word-editor');
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) return findToolById('excel-editor');
  if (lower.endsWith('.pptx')) return findToolById('powerpoint-editor');
  if (lower.endsWith('.png')) return findToolById('compress-image');
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return findToolById('compress-image');
  if (lower.endsWith('.webp')) return findToolById('webp-to-jpg');
  if (lower.endsWith('.gif')) return findToolById('gif-convert');
  if (lower.endsWith('.svg')) return findToolById('svg-to-png');
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return findToolById('html-to-pdf');
  return findToolById('ai-summarizer');
}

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
    if ((q.includes('smaller') || q.includes('shrink') || q.includes('reduce')) && q.includes('pdf') && tool.id === 'compress-pdf') score += 35;
    if ((q.includes('smaller') || q.includes('shrink') || q.includes('reduce')) && (q.includes('image') || q.includes('photo')) && tool.id === 'compress-image') score += 35;
    if (q.includes('background') && tool.id === 'remove-background') score += 45;
    if (q.includes('upscale') && tool.id === 'image-upscaler') score += 45;
    if (q.includes('blur') && tool.id === 'blur-face') score += 45;
    if (q.includes('meme') && tool.id === 'meme-generator') score += 45;
    if (q.includes('summar') && tool.id === 'ai-summarizer') score += 40;
    if (q.includes('translat') && tool.id === 'ai-translator') score += 40;
    if (q.includes('grammar') && tool.id === 'ai-grammar') score += 40;
    if (q.includes('word') && q.includes('edit') && tool.id === 'word-editor') score += 40;
    if ((q.includes('spreadsheet') || q.includes('csv')) && tool.id === 'excel-editor') score += 35;
    if ((q.includes('slide') || q.includes('presentation')) && tool.id === 'powerpoint-editor') score += 35;

    return { tool, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((item) => item.tool);
}
