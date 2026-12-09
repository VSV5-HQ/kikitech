import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import FontFamily from '@tiptap/extension-font-family';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TiptapImage from '@tiptap/extension-image';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Highlighter,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Plus,
  Presentation,
  Redo2,
  Save,
  Search,
  Sparkles,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { KikiMascot } from './KikiMascot';
import {
  SlideItem,
  exportHtmlToDocxBlob,
  exportHtmlToPdfBlob,
  exportSheetToCsvBlob,
  exportSheetToPdfBlob,
  exportSheetToXlsxBlob,
  exportSlidesToPdfBlob,
  exportSlidesToPptxBlob,
  formatBytes,
  importDocxToHtml,
  importPptxFile,
  importSpreadsheetFile,
  triggerBlobDownload,
} from '../services/officeProcessor';
import {
  CellStyle,
  colIndexToLetter,
  evaluateCell,
  sortRowsByColumn,
} from '../utils/spreadsheetEngine';
import { SavedDocRecord } from '../services/firestoreService';
import { safeFetchJson } from '../utils/safeFetch';

export type WorkspaceMode = 'word' | 'excel' | 'powerpoint';

interface DocumentWorkspaceProps {
  mode: WorkspaceMode;
  initialDoc?: SavedDocRecord | null;
  onChangeMode: (mode: WorkspaceMode) => void;
  onExit: () => void;
  onOpenAi: (contextText: string) => void;
  onSaveDocument: (doc: {
    id: string;
    title: string;
    docType: WorkspaceMode;
    wordHtml?: string;
    sheetRows?: Array<Record<string, string>>;
    slides?: Array<{ id: string; title: string; body: string; accent: string }>;
    fileSizeBytes: number;
    pageCount: number;
  }) => Promise<string>;
}

const DEFAULT_WORD_HTML = `<h1>Project Proposal — KiKi Scholar Studio</h1>
<p>Welcome to your distraction-free Word Document Editor! Edit typography, insert tables or images, adjust margins, and ask KiKi AI to polish or translate your writing anytime.</p>
<h2>Key Objectives</h2>
<ul>
  <li>Prepare structured reports with clean headings and page numbering.</li>
  <li>Export seamlessly to Microsoft Word (.docx) or share-ready PDF.</li>
</ul>
<table>
  <tr><th>Milestone</th><th>Owner</th><th>Target</th></tr>
  <tr><td>Draft Review</td><td>KiKi Scholar</td><td>Week 1</td></tr>
  <tr><td>Final Export</td><td>Editorial Team</td><td>Week 2</td></tr>
</table>`;

const DEFAULT_EXCEL_ROWS: string[][] = [
  ['Item', 'Category', 'Units', 'Unit Cost', 'Subtotal'],
  ['Academic Notebooks', 'Supplies', '12', '8.50', '=C2*D2'],
  ['Laser Toner', 'Hardware', '4', '42.00', '=C3*D3'],
  ['Studio Licenses', 'Software', '6', '25.00', '=C4*D4'],
  ['Total Budget', '', '=SUM(C2:C4)', '', '=SUM(E2:E4)'],
];

const DEFAULT_SLIDES: SlideItem[] = [
  {
    id: 'slide-1',
    title: 'KiKi Tech — Quarterly Showcase',
    body: 'Your Documents, Made Magical!\nPrepared with KiKi Scholar Bunny Studio.',
    accent: '#8750ED',
  },
  {
    id: 'slide-2',
    title: 'Key Workflow Highlights',
    body: '• Fast browser-side PDF editing & conversion\n• Full Word, Excel & PowerPoint suites\n• Contextual KiKi AI guidance on every step',
    accent: '#34205F',
  },
];

export const DocumentWorkspace: React.FC<DocumentWorkspaceProps> = ({
  mode,
  initialDoc,
  onChangeMode,
  onExit,
  onOpenAi,
  onSaveDocument,
}) => {
  const [docId, setDocId] = useState(initialDoc?.id || `doc_${Date.now()}`);
  const [docTitle, setDocTitle] = useState(
    initialDoc?.title ||
      (mode === 'word'
        ? 'Untitled Word Document'
        : mode === 'excel'
        ? 'Budget Spreadsheet'
        : 'Quarterly Presentation'),
  );
  const [saveStatus, setSaveStatus] = useState('Ready');
  const [zoom, setZoom] = useState(100);
  const [activePage, setActivePage] = useState(1);

  // Word State
  const [wordFont, setWordFont] = useState('DM Sans');
  const [wordFontSize, setWordFontSize] = useState('15px');
  const [wordMargins, setWordMargins] = useState<'normal' | 'narrow' | 'wide'>('normal');
  const [headerText, setHeaderText] = useState('KiKi Tech Scholar Document');
  const [footerText, setFooterText] = useState('Prepared with KiKi Tech');
  const [showPageNumbers, setShowPageNumbers] = useState(true);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [showFindBar, setShowFindBar] = useState(false);

  // Excel State
  const [sheetRows, setSheetRows] = useState<string[][]>(() => {
    if (initialDoc?.sheetRows && initialDoc.sheetRows.length > 0) {
      return initialDoc.sheetRows.map((rowObj) => {
        const keys = Object.keys(rowObj).sort((a, b) => Number(a) - Number(b));
        return keys.map((k) => String(rowObj[k] ?? ''));
      });
    }
    return DEFAULT_EXCEL_ROWS;
  });
  const [cellStyles, setCellStyles] = useState<Record<string, CellStyle>>({
    '0:0': { bold: true },
    '0:1': { bold: true },
    '0:2': { bold: true },
    '0:3': { bold: true },
    '0:4': { bold: true },
  });
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({ row: 1, col: 4 });
  const [sheetFilter, setSheetFilter] = useState('');
  const [excelUndoStack, setExcelUndoStack] = useState<string[][][]>([]);
  const [excelRedoStack, setExcelRedoStack] = useState<string[][][]>([]);

  // PowerPoint State
  const [slides, setSlides] = useState<SlideItem[]>(() =>
    initialDoc?.slides && initialDoc.slides.length > 0 ? initialDoc.slides : DEFAULT_SLIDES,
  );
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [slidesUndoStack, setSlidesUndoStack] = useState<SlideItem[][]>([]);
  const [slidesRedoStack, setSlidesRedoStack] = useState<SlideItem[][]>([]);

  // Right Sidebar KiKi AI State
  const [aiActionLoading, setAiActionLoading] = useState(false);
  const [aiResultPreview, setAiResultPreview] = useState('');
  const [aiError, setAiError] = useState('');
  const [translateLang, setTranslateLang] = useState('Spanish');

  const importInputRef = useRef<HTMLInputElement>(null);
  const wordImgInputRef = useRef<HTMLInputElement>(null);
  const slideImgInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      FontFamily,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TiptapImage,
    ],
    content: initialDoc?.wordHtml || DEFAULT_WORD_HTML,
    onUpdate: () => {
      setSaveStatus('Unsaved edits');
    },
  });

  useEffect(() => {
    if (initialDoc) {
      setDocId(initialDoc.id);
      setDocTitle(initialDoc.title);
      if (initialDoc.wordHtml && editor) {
        editor.commands.setContent(initialDoc.wordHtml);
      }
    }
  }, [initialDoc, editor]);

  useEffect(() => {
    if (!initialDoc) {
      setDocTitle((prev) => {
        const defaultTitles = ['Untitled Word Document', 'Budget Spreadsheet', 'Quarterly Presentation'];
        if (!defaultTitles.includes(prev)) return prev;
        return mode === 'word'
          ? 'Untitled Word Document'
          : mode === 'excel'
          ? 'Budget Spreadsheet'
          : 'Quarterly Presentation';
      });
    }
  }, [mode, initialDoc]);

  const wordStats = useMemo(() => {
    if (mode === 'word') {
      const text = editor?.getText() || '';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      const pages = Math.max(1, Math.ceil(words / 320));
      return { primaryLabel: `${words} words`, pages, sizeBytes: new Blob([editor?.getHTML() || '']).size };
    }
    if (mode === 'excel') {
      const cells = sheetRows.reduce((acc, r) => acc + r.length, 0);
      return { primaryLabel: `${sheetRows.length} rows · ${cells} cells`, pages: 1, sizeBytes: JSON.stringify(sheetRows).length };
    }
    return { primaryLabel: `${slides.length} slides`, pages: slides.length, sizeBytes: JSON.stringify(slides).length };
  }, [mode, editor, sheetRows, slides]);

  const getCurrentContextText = (): string => {
    if (mode === 'word') return editor?.getText() || '';
    if (mode === 'excel') {
      return sheetRows
        .map((r, rIdx) => r.map((_c, cIdx) => evaluateCell(rIdx, cIdx, sheetRows)).join(' | '))
        .join('\n');
    }
    return slides.map((s, i) => `Slide ${i + 1}: ${s.title}\n${s.body}`).join('\n\n');
  };

  const handleSave = async () => {
    setSaveStatus('Saving...');
    try {
      const serializedRows = sheetRows.map((row) => {
        const obj: Record<string, string> = {};
        row.forEach((cell, idx) => {
          obj[String(idx)] = cell;
        });
        return obj;
      });
      const savedId = await onSaveDocument({
        id: docId,
        title: docTitle.trim() || 'Untitled Document',
        docType: mode,
        wordHtml: mode === 'word' ? editor?.getHTML() || '' : undefined,
        sheetRows: mode === 'excel' ? serializedRows : undefined,
        slides: mode === 'powerpoint' ? slides.map(({ id, title, body, accent }) => ({ id, title, body, accent })) : undefined,
        fileSizeBytes: wordStats.sizeBytes,
        pageCount: wordStats.pages,
      });
      setDocId(savedId);
      setSaveStatus('Saved');
    } catch (err) {
      console.error('[DOCUMENT_SAVE_FAILED]', err);
      setSaveStatus('Save failed');
      setAiError(err instanceof Error ? err.message : 'Unable to save document.');
    }
  };

  const handleImportFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    try {
      if (mode === 'word' && lower.endsWith('.docx')) {
        const html = await importDocxToHtml(file);
        editor?.commands.setContent(html);
        setDocTitle(file.name.replace(/\.docx$/i, ''));
        setSaveStatus('Imported DOCX');
      } else if (mode === 'excel' && (lower.endsWith('.xlsx') || lower.endsWith('.csv') || lower.endsWith('.xls'))) {
        const { rows } = await importSpreadsheetFile(file);
        setExcelUndoStack((u) => [...u, sheetRows]);
        setSheetRows(rows);
        setDocTitle(file.name.replace(/\.(xlsx|xls|csv)$/i, ''));
        setSaveStatus('Imported Sheet');
      } else if (mode === 'powerpoint' && lower.endsWith('.pptx')) {
        const importedSlides = await importPptxFile(file);
        setSlidesUndoStack((u) => [...u, slides]);
        setSlides(importedSlides);
        setActiveSlideIdx(0);
        setDocTitle(file.name.replace(/\.pptx$/i, ''));
        setSaveStatus('Imported PPTX');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not import file.');
    }
  };

  const handleUndo = () => {
    if (mode === 'word') editor?.chain().focus().undo().run();
    else if (mode === 'excel' && excelUndoStack.length > 0) {
      const prev = excelUndoStack[excelUndoStack.length - 1];
      setExcelRedoStack((r) => [...r, sheetRows]);
      setExcelUndoStack((u) => u.slice(0, -1));
      setSheetRows(prev);
    } else if (mode === 'powerpoint' && slidesUndoStack.length > 0) {
      const prev = slidesUndoStack[slidesUndoStack.length - 1];
      setSlidesRedoStack((r) => [...r, slides]);
      setSlidesUndoStack((u) => u.slice(0, -1));
      setSlides(prev);
    }
  };

  const handleRedo = () => {
    if (mode === 'word') editor?.chain().focus().redo().run();
    else if (mode === 'excel' && excelRedoStack.length > 0) {
      const next = excelRedoStack[excelRedoStack.length - 1];
      setExcelUndoStack((u) => [...u, sheetRows]);
      setExcelRedoStack((r) => r.slice(0, -1));
      setSheetRows(next);
    } else if (mode === 'powerpoint' && slidesRedoStack.length > 0) {
      const next = slidesRedoStack[slidesRedoStack.length - 1];
      setSlidesUndoStack((u) => [...u, slides]);
      setSlidesRedoStack((r) => r.slice(0, -1));
      setSlides(next);
    }
  };

  const handleFindReplaceAll = () => {
    if (!editor || !findQuery) return;
    const html = editor.getHTML();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'g');
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.includes(findQuery)) {
        node.nodeValue = node.nodeValue.replace(regex, replaceQuery);
      }
    }
    editor.commands.setContent(doc.body.innerHTML);
    setSaveStatus('Replaced matches');
  };

  const updateExcelCell = (r: number, c: number, value: string) => {
    setExcelUndoStack((u) => [...u.slice(-15), sheetRows]);
    setSheetRows((prev) =>
      prev.map((row, rIdx) => (rIdx === r ? row.map((cell, cIdx) => (cIdx === c ? value : cell)) : row)),
    );
    setSaveStatus('Unsaved edits');
  };

  const updateActiveSlide = (patch: Partial<SlideItem>) => {
    setSlidesUndoStack((u) => [...u.slice(-15), slides]);
    setSlides((prev) => prev.map((s, idx) => (idx === activeSlideIdx ? { ...s, ...patch } : s)));
    setSaveStatus('Unsaved edits');
  };

  const runAiWritingHelper = async (action: 'grammar' | 'rewrite' | 'improve' | 'translate' | 'summarize' | 'generate') => {
    setAiActionLoading(true);
    setAiError('');
    setAiResultPreview('');
    try {
      const text =
        mode === 'word'
          ? editor?.getText() || ''
          : mode === 'powerpoint'
          ? `${slides[activeSlideIdx]?.title || ''}\n${slides[activeSlideIdx]?.body || ''}`
          : getCurrentContextText();

      const data = await safeFetchJson<{ result?: string }>('/api/ai/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          text,
          targetLanguage: translateLang,
          instructions: `Create a helpful draft for "${docTitle}"`,
        }),
      });
      setAiResultPreview(data.result || '');
    } catch (err) {
      console.error('[KIKI_AI_WRITE_FAILED]', err);
      setAiError(err instanceof Error ? err.message : 'KiKi AI request failed.');
    } finally {
      setAiActionLoading(false);
    }
  };

  const marginPaddingClass =
    wordMargins === 'narrow' ? 'p-6' : wordMargins === 'wide' ? 'p-16' : 'p-11';

  const visibleExcelRowIndices = sheetRows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r, idx }) => {
      if (idx === 0 || !sheetFilter.trim()) return true;
      return r.some((c) => c.toLowerCase().includes(sheetFilter.trim().toLowerCase()));
    });

  const activeSlide = slides[activeSlideIdx] || slides[0];

  return (
    <div className="min-h-screen bg-[#49366F] text-white flex flex-col">
      {/* TOP BAR (Section 9) */}
      <header className="bg-[#34205F] border-b border-[#A06AFF]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label="Back to KiKi Tech Home"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>

          {/* Suite Switcher */}
          <div className="hidden md:flex items-center gap-1 bg-[#49366F] p-1 rounded-full">
            {(
              [
                ['word', 'Word', FileText],
                ['excel', 'Excel', FileSpreadsheet],
                ['powerpoint', 'Slides', Presentation],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeMode(m)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  mode === m ? 'bg-[#8750ED] text-white' : 'text-[#DCC9FF] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <input
            type="text"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setSaveStatus('Unsaved edits');
            }}
            aria-label="Document name"
            className="bg-[#49366F] text-white font-display font-semibold text-sm px-3.5 py-1.5 rounded-full border border-[#A06AFF]/30 focus:outline-none focus:border-white min-w-[160px] max-w-[260px]"
          />

          <span className="hidden sm:inline text-xs text-[#DCC9FF] whitespace-nowrap">{saveStatus}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            aria-label="Undo"
            title="Undo"
            className="p-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-white transition-colors cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            aria-label="Redo"
            title="Redo"
            className="p-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-white transition-colors cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept={mode === 'word' ? '.docx' : mode === 'excel' ? '.xlsx,.xls,.csv' : '.pptx'}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>

          {/* Export Primary */}
          {mode === 'word' && (
            <>
              <button
                type="button"
                onClick={async () => {
                  const blob = await exportHtmlToDocxBlob(editor?.getHTML() || '', docTitle, { headerText, footerText });
                  triggerBlobDownload(blob, `${docTitle.replace(/\s+/g, '_')}.docx`);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#34205F] hover:bg-[#F0E6FF] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>DOCX</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const marginPt = wordMargins === 'narrow' ? 32 : wordMargins === 'wide' ? 76 : 54;
                  const blob = await exportHtmlToPdfBlob(editor?.getHTML() || '', docTitle, {
                    marginPt,
                    headerText,
                    footerText,
                    showPageNumbers,
                  });
                  triggerBlobDownload(blob, `${docTitle.replace(/\s+/g, '_')}.pdf`);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </>
          )}

          {mode === 'excel' && (
            <>
              <button
                type="button"
                onClick={() => triggerBlobDownload(exportSheetToXlsxBlob(sheetRows, docTitle), `${docTitle.replace(/\s+/g, '_')}.xlsx`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#34205F] hover:bg-[#F0E6FF] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>XLSX</span>
              </button>
              <button
                type="button"
                onClick={() => triggerBlobDownload(exportSheetToCsvBlob(sheetRows), `${docTitle.replace(/\s+/g, '_')}.csv`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={async () => triggerBlobDownload(await exportSheetToPdfBlob(sheetRows, docTitle), `${docTitle.replace(/\s+/g, '_')}.pdf`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </>
          )}

          {mode === 'powerpoint' && (
            <>
              <button
                type="button"
                onClick={async () => triggerBlobDownload(await exportSlidesToPptxBlob(slides, docTitle), `${docTitle.replace(/\s+/g, '_')}.pptx`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#34205F] hover:bg-[#F0E6FF] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PPTX</span>
              </button>
              <button
                type="button"
                onClick={async () => triggerBlobDownload(await exportSlidesToPdfBlob(slides, docTitle), `${docTitle.replace(/\s+/g, '_')}.pdf`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onOpenAi(getCurrentContextText())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#A06AFF] hover:bg-[#8750ED] text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>KiKi AI</span>
          </button>
        </div>
      </header>

      {/* MAIN 3-COLUMN WORKSPACE */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[220px_1fr_290px] overflow-hidden">
        {/* LEFT SIDEBAR: Pages / Sheets / Slides Thumbnails */}
        <aside className="bg-[#34205F]/90 border-r border-[#A06AFF]/25 p-4 overflow-y-auto hidden lg:flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xs text-[#DCC9FF]">
              {mode === 'word' ? 'Document Pages' : mode === 'excel' ? 'Spreadsheet Map' : 'Slide Deck'}
            </h2>
            {mode === 'powerpoint' && (
              <button
                type="button"
                onClick={() => {
                  const nextSlide: SlideItem = {
                    id: `slide-${Date.now()}`,
                    title: `Slide ${slides.length + 1}`,
                    body: 'Add your key bullet points here.',
                    accent: slides.length % 2 === 0 ? '#8750ED' : '#34205F',
                  };
                  setSlidesUndoStack((u) => [...u, slides]);
                  setSlides((prev) => [...prev, nextSlide]);
                  setActiveSlideIdx(slides.length);
                }}
                aria-label="Add new slide"
                className="p-1.5 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {mode === 'word' && (
            <div className="space-y-2.5">
              {Array.from({ length: wordStats.pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActivePage(p)}
                  className={`w-full rounded-2xl p-3 text-left border transition-colors cursor-pointer ${
                    activePage === p
                      ? 'bg-[#8750ED]/35 border-white'
                      : 'bg-[#49366F]/60 border-[#A06AFF]/25 hover:border-[#DCC9FF]/60'
                  }`}
                >
                  <div className="h-20 rounded-xl bg-white/95 p-2 mb-2 overflow-hidden">
                    <div className="h-2 w-3/4 bg-[#8750ED]/60 rounded mb-1.5" />
                    <div className="h-1.5 w-full bg-[#34205F]/20 rounded mb-1" />
                    <div className="h-1.5 w-5/6 bg-[#34205F]/20 rounded mb-1" />
                    <div className="h-1.5 w-2/3 bg-[#34205F]/20 rounded" />
                  </div>
                  <span className="text-xs font-semibold">Page {p}</span>
                </button>
              ))}
            </div>
          )}

          {mode === 'excel' && (
            <div className="space-y-2 text-xs text-[#F0E6FF]">
              <div className="rounded-2xl bg-[#49366F] p-3">
                <div className="font-semibold mb-1">Active Sheet</div>
                <p className="text-[#DCC9FF]">{sheetRows.length} rows × {sheetRows[0]?.length || 0} columns</p>
              </div>
              <div className="rounded-2xl bg-[#49366F] p-3 space-y-1">
                <div className="font-semibold text-[#DCC9FF]">Supported Formulas</div>
                <p className="font-mono-tabular text-[11px]">=SUM(A1:A5)</p>
                <p className="font-mono-tabular text-[11px]">=AVERAGE(B2:B4)</p>
                <p className="font-mono-tabular text-[11px]">=MIN / MAX / COUNT</p>
                <p className="font-mono-tabular text-[11px]">=C2*D2 + 10</p>
              </div>
            </div>
          )}

          {mode === 'powerpoint' && (
            <div className="space-y-2.5">
              {slides.map((s, idx) => (
                <div
                  key={s.id}
                  className={`rounded-2xl p-2.5 border transition-colors ${
                    idx === activeSlideIdx
                      ? 'bg-[#8750ED]/40 border-white'
                      : 'bg-[#49366F]/70 border-[#A06AFF]/25'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className="w-full text-left cursor-pointer"
                  >
                    <div
                      style={{ backgroundColor: s.accent }}
                      className="h-20 rounded-xl p-2.5 mb-2 flex flex-col justify-center overflow-hidden"
                    >
                      <div className="text-[11px] font-bold text-white truncate">{s.title}</div>
                      <div className="text-[9px] text-[#F0E6FF] line-clamp-2">{s.body}</div>
                    </div>
                  </button>
                  <div className="flex items-center justify-between text-[11px]">
                    <span>Slide {idx + 1}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (idx === 0) return;
                          const next = [...slides];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setSlides(next);
                          setActiveSlideIdx(idx - 1);
                        }}
                        aria-label={`Move slide ${idx + 1} up`}
                        className="p-1 rounded hover:bg-[#34205F] cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (idx === slides.length - 1) return;
                          const next = [...slides];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          setSlides(next);
                          setActiveSlideIdx(idx + 1);
                        }}
                        aria-label={`Move slide ${idx + 1} down`}
                        className="p-1 rounded hover:bg-[#34205F] cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      {slides.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = slides.filter((_, i) => i !== idx);
                            setSlides(next);
                            setActiveSlideIdx(Math.max(0, activeSlideIdx - 1));
                          }}
                          aria-label={`Delete slide ${idx + 1}`}
                          className="p-1 rounded hover:bg-rose-500/40 text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* CENTER WORKSPACE */}
        <main className="bg-[#49366F] flex flex-col overflow-hidden">
          {/* WORD TOOLBAR & CANVAS */}
          {mode === 'word' && editor && (
            <>
              <div className="bg-[#34205F]/75 border-b border-[#A06AFF]/25 px-4 py-2.5 flex flex-wrap items-center gap-1.5">
                <select
                  value={wordFont}
                  aria-label="Font family"
                  onChange={(e) => {
                    setWordFont(e.target.value);
                    editor.chain().focus().setFontFamily(e.target.value).run();
                  }}
                  className="rounded-xl bg-[#49366F] px-2.5 py-1.5 text-xs border border-[#A06AFF]/30"
                >
                  <option value="DM Sans">DM Sans</option>
                  <option value="Outfit">Outfit</option>
                  <option value="Georgia">Georgia Serif</option>
                  <option value="JetBrains Mono">JetBrains Mono</option>
                </select>

                <select
                  value={wordFontSize}
                  aria-label="Font size"
                  onChange={(e) => setWordFontSize(e.target.value)}
                  className="rounded-xl bg-[#49366F] px-2.5 py-1.5 text-xs border border-[#A06AFF]/30"
                >
                  {['13px', '15px', '17px', '20px', '24px'].map((sz) => (
                    <option key={sz} value={sz}>{sz}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleBold().run()}
                  aria-label="Bold"
                  className={`p-2 rounded-lg cursor-pointer ${editor.isActive('bold') ? 'bg-[#8750ED]' : 'hover:bg-[#49366F]'}`}
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleItalic().run()}
                  aria-label="Italic"
                  className={`p-2 rounded-lg cursor-pointer ${editor.isActive('italic') ? 'bg-[#8750ED]' : 'hover:bg-[#49366F]'}`}
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleUnderline().run()}
                  aria-label="Underline"
                  className={`p-2 rounded-lg cursor-pointer ${editor.isActive('underline') ? 'bg-[#8750ED]' : 'hover:bg-[#49366F]'}`}
                >
                  <UnderlineIcon className="w-3.5 h-3.5" />
                </button>

                <input
                  type="color"
                  title="Text Color"
                  aria-label="Text Color"
                  onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
                  className="w-7 h-7 rounded bg-transparent cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleHighlight({ color: '#FDE047' }).run()}
                  aria-label="Highlight text"
                  className={`p-2 rounded-lg cursor-pointer ${editor.isActive('highlight') ? 'bg-[#8750ED]' : 'hover:bg-[#49366F]'}`}
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('left').run()}
                  aria-label="Align left"
                  className="p-2 rounded-lg hover:bg-[#49366F] cursor-pointer"
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('center').run()}
                  aria-label="Align center"
                  className="p-2 rounded-lg hover:bg-[#49366F] cursor-pointer"
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('right').run()}
                  aria-label="Align right"
                  className="p-2 rounded-lg hover:bg-[#49366F] cursor-pointer"
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setTextAlign('justify').run()}
                  aria-label="Justify"
                  className="p-2 rounded-lg hover:bg-[#49366F] cursor-pointer"
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleBulletList().run()}
                  aria-label="Bullet list"
                  className={`p-2 rounded-lg cursor-pointer ${editor.isActive('bulletList') ? 'bg-[#8750ED]' : 'hover:bg-[#49366F]'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleOrderedList().run()}
                  aria-label="Ordered list"
                  className={`p-2 rounded-lg cursor-pointer ${editor.isActive('orderedList') ? 'bg-[#8750ED]' : 'hover:bg-[#49366F]'}`}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                  aria-label="Insert table"
                  className="p-2 rounded-lg hover:bg-[#49366F] cursor-pointer"
                >
                  <TableIcon className="w-3.5 h-3.5" />
                </button>

                <input
                  ref={wordImgInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => editor.chain().focus().setImage({ src: String(reader.result || '') }).run();
                    reader.readAsDataURL(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => wordImgInputRef.current?.click()}
                  aria-label="Insert image"
                  className="p-2 rounded-lg hover:bg-[#49366F] cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                </button>

                <select
                  value={wordMargins}
                  aria-label="Page Margins"
                  onChange={(e) => setWordMargins(e.target.value as 'normal' | 'narrow' | 'wide')}
                  className="rounded-xl bg-[#49366F] px-2.5 py-1.5 text-xs border border-[#A06AFF]/30"
                >
                  <option value="normal">Margins: Normal</option>
                  <option value="narrow">Margins: Narrow</option>
                  <option value="wide">Margins: Wide</option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowFindBar((v) => !v)}
                  aria-label="Find and Replace"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs cursor-pointer ${
                    showFindBar ? 'bg-[#8750ED]' : 'bg-[#49366F]'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Find</span>
                </button>
              </div>

              {showFindBar && (
                <div className="bg-[#34205F] px-4 py-2 border-b border-[#A06AFF]/25 flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    value={findQuery}
                    onChange={(e) => setFindQuery(e.target.value)}
                    placeholder="Find text..."
                    className="rounded-xl bg-[#49366F] px-3 py-1.5 text-white"
                  />
                  <input
                    type="text"
                    value={replaceQuery}
                    onChange={(e) => setReplaceQuery(e.target.value)}
                    placeholder="Replace with..."
                    className="rounded-xl bg-[#49366F] px-3 py-1.5 text-white"
                  />
                  <button
                    type="button"
                    onClick={handleFindReplaceAll}
                    className="px-3.5 py-1.5 rounded-full bg-white text-[#34205F] font-semibold cursor-pointer"
                  >
                    Replace All
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-6 sm:p-10 flex justify-center">
                <div
                  style={{
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: 'top center',
                    fontSize: wordFontSize,
                    fontFamily: wordFont,
                  }}
                  className={`w-full max-w-[780px] bg-white rounded-3xl shadow-2xl kiki-word-prose flex flex-col justify-between ${marginPaddingClass}`}
                >
                  <input
                    type="text"
                    value={headerText}
                    onChange={(e) => setHeaderText(e.target.value)}
                    aria-label="Document header"
                    className="text-xs text-[#6B5B95] border-b border-[#F0E6FF] pb-2 mb-5 focus:outline-none bg-transparent"
                  />
                  <EditorContent editor={editor} className="flex-1" />
                  <div className="border-t border-[#F0E6FF] pt-3 mt-6 flex items-center justify-between text-xs text-[#6B5B95]">
                    <input
                      type="text"
                      value={footerText}
                      onChange={(e) => setFooterText(e.target.value)}
                      aria-label="Document footer"
                      className="bg-transparent focus:outline-none flex-1"
                    />
                    <label className="flex items-center gap-1.5 shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showPageNumbers}
                        onChange={(e) => setShowPageNumbers(e.target.checked)}
                      />
                      <span>{showPageNumbers ? `Page ${activePage} of ${wordStats.pages}` : 'No page #'}</span>
                    </label>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* EXCEL SPREADSHEET WORKSPACE */}
          {mode === 'excel' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Formula Bar & Tools */}
              <div className="bg-[#34205F]/75 border-b border-[#A06AFF]/25 px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-[#49366F] font-mono-tabular font-bold">
                  {colIndexToLetter(selectedCell.col)}{selectedCell.row + 1}
                </span>
                <span className="text-[#DCC9FF] font-semibold">fx</span>
                <input
                  type="text"
                  aria-label="Formula bar"
                  value={sheetRows[selectedCell.row]?.[selectedCell.col] ?? ''}
                  onChange={(e) => updateExcelCell(selectedCell.row, selectedCell.col, e.target.value)}
                  className="flex-1 min-w-[180px] rounded-xl bg-[#49366F] px-3 py-1.5 text-white font-mono-tabular border border-[#A06AFF]/30 focus:outline-none focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const key = `${selectedCell.row}:${selectedCell.col}`;
                    setCellStyles((prev) => ({
                      ...prev,
                      [key]: { ...prev[key], bold: !prev[key]?.bold },
                    }));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#49366F] hover:bg-[#8750ED] font-bold cursor-pointer"
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const key = `${selectedCell.row}:${selectedCell.col}`;
                    setCellStyles((prev) => ({
                      ...prev,
                      [key]: { ...prev[key], bg: prev[key]?.bg ? undefined : '#F0E6FF' },
                    }));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#49366F] hover:bg-[#8750ED] cursor-pointer"
                >
                  Tint
                </button>
                <button
                  type="button"
                  onClick={() => setSheetRows((prev) => sortRowsByColumn(prev, selectedCell.col, 'asc', true))}
                  className="px-3 py-1.5 rounded-xl bg-[#49366F] hover:bg-[#8750ED] cursor-pointer"
                >
                  Sort A-Z
                </button>
                <button
                  type="button"
                  onClick={() => setSheetRows((prev) => sortRowsByColumn(prev, selectedCell.col, 'desc', true))}
                  className="px-3 py-1.5 rounded-xl bg-[#49366F] hover:bg-[#8750ED] cursor-pointer"
                >
                  Sort Z-A
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSheetRows((prev) => [...prev, Array.from({ length: prev[0]?.length || 5 }, () => '')])
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#8750ED] hover:bg-[#A06AFF] cursor-pointer"
                >
                  + Row
                </button>
                <button
                  type="button"
                  onClick={() => setSheetRows((prev) => prev.map((r) => [...r, '']))}
                  className="px-3 py-1.5 rounded-xl bg-[#8750ED] hover:bg-[#A06AFF] cursor-pointer"
                >
                  + Col
                </button>
                <input
                  type="text"
                  value={sheetFilter}
                  onChange={(e) => setSheetFilter(e.target.value)}
                  placeholder="Filter rows..."
                  className="rounded-xl bg-[#49366F] px-3 py-1.5 text-white border border-[#A06AFF]/30 w-32"
                />
              </div>

              {/* Spreadsheet Grid */}
              <div className="flex-1 overflow-auto p-6">
                <div
                  style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}
                  className="inline-block bg-white text-[#1F123B] rounded-2xl shadow-2xl overflow-hidden"
                >
                  <table className="border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#34205F] text-white">
                        <th className="w-12 px-2 py-2 border border-[#49366F] text-xs font-mono-tabular">#</th>
                        {(sheetRows[0] || []).map((_c, cIdx) => (
                          <th
                            key={cIdx}
                            className="min-w-[130px] px-3 py-2 border border-[#49366F] text-xs font-mono-tabular"
                          >
                            {colIndexToLetter(cIdx)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleExcelRowIndices.map(({ r, idx: rIdx }) => (
                        <tr key={rIdx} className={rIdx === 0 ? 'bg-[#F0E6FF]/70' : ''}>
                          <td className="px-2 py-1.5 border border-[#DCC9FF] bg-[#F0E6FF] text-center text-xs font-mono-tabular text-[#49366F]">
                            {rIdx + 1}
                          </td>
                          {r.map((rawVal, cIdx) => {
                            const isSelected = selectedCell.row === rIdx && selectedCell.col === cIdx;
                            const style = cellStyles[`${rIdx}:${cIdx}`];
                            const displayVal = isSelected ? rawVal : evaluateCell(rIdx, cIdx, sheetRows);
                            return (
                              <td
                                key={cIdx}
                                style={{ backgroundColor: style?.bg }}
                                className={`border border-[#DCC9FF] p-0 ${
                                  isSelected ? 'ring-2 ring-[#8750ED] ring-inset' : ''
                                }`}
                              >
                                <input
                                  type="text"
                                  value={displayVal}
                                  onFocus={() => setSelectedCell({ row: rIdx, col: cIdx })}
                                  onChange={(e) => updateExcelCell(rIdx, cIdx, e.target.value)}
                                  className={`w-full px-3 py-2 bg-transparent focus:outline-none text-sm font-mono-tabular ${
                                    style?.bold || rIdx === 0 ? 'font-bold text-[#34205F]' : ''
                                  }`}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* POWERPOINT SLIDE WORKSPACE */}
          {mode === 'powerpoint' && activeSlide && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="bg-[#34205F]/75 border-b border-[#A06AFF]/25 px-4 py-2.5 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-[#DCC9FF]">Slide Background:</span>
                {['#8750ED', '#34205F', '#49366F', '#6D28D9'].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => updateActiveSlide({ accent: col })}
                    aria-label={`Set slide accent ${col}`}
                    style={{ backgroundColor: col }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      activeSlide.accent === col ? 'border-white scale-110' : 'border-white/30'
                    }`}
                  />
                ))}

                <input
                  ref={slideImgInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => updateActiveSlide({ imageDataUrl: String(reader.result || '') });
                    reader.readAsDataURL(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => slideImgInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#49366F] hover:bg-[#8750ED] cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Insert Slide Image</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 sm:p-10 flex flex-col items-center gap-6">
                {/* 16:9 Live Slide Canvas */}
                <div
                  style={{
                    backgroundColor: activeSlide.accent,
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: 'top center',
                  }}
                  className="w-full max-w-[820px] aspect-video rounded-[28px] p-8 sm:p-12 shadow-2xl border border-[#DCC9FF]/40 flex flex-col justify-between gap-4"
                >
                  <input
                    type="text"
                    value={activeSlide.title}
                    onChange={(e) => updateActiveSlide({ title: e.target.value })}
                    aria-label="Slide title"
                    className="font-display text-2xl sm:text-4xl font-bold text-white bg-transparent border-b border-white/20 pb-3 focus:outline-none focus:border-white"
                  />
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-5 gap-6 items-start">
                    <textarea
                      value={activeSlide.body}
                      onChange={(e) => updateActiveSlide({ body: e.target.value })}
                      aria-label="Slide body"
                      className={`${
                        activeSlide.imageDataUrl ? 'sm:col-span-3' : 'sm:col-span-5'
                      } w-full h-full min-h-[160px] bg-transparent text-[#F0E6FF] text-base sm:text-lg leading-relaxed resize-none focus:outline-none`}
                    />
                    {activeSlide.imageDataUrl && (
                      <div className="sm:col-span-2 relative rounded-2xl overflow-hidden bg-black/20">
                        <img
                          src={activeSlide.imageDataUrl}
                          alt="Slide visual"
                          className="w-full h-44 object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => updateActiveSlide({ imageDataUrl: undefined })}
                          className="absolute top-2 right-2 px-2 py-1 rounded-full bg-black/60 text-[10px] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* RIGHT SIDEBAR: KiKi AI Writing Assistant & Document Info (Section 9) */}
        <aside className="bg-[#34205F]/95 border-l border-[#A06AFF]/25 p-4 overflow-y-auto flex flex-col gap-4">
          <div className="rounded-3xl bg-[#49366F] p-4 flex items-center gap-3">
            <KikiMascot pose="explaining" className="w-12 h-12 rounded-2xl shrink-0" />
            <div>
              <h2 className="font-display font-bold text-sm">KiKi Writing Studio</h2>
              <p className="text-[11px] text-[#DCC9FF]">Instant AI polish & summaries</p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={aiActionLoading}
                onClick={() => runAiWritingHelper('grammar')}
                className="px-3 py-2 rounded-2xl bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold transition-colors cursor-pointer"
              >
                Fix Grammar
              </button>
              <button
                type="button"
                disabled={aiActionLoading}
                onClick={() => runAiWritingHelper('rewrite')}
                className="px-3 py-2 rounded-2xl bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold transition-colors cursor-pointer"
              >
                Rewrite
              </button>
              <button
                type="button"
                disabled={aiActionLoading}
                onClick={() => runAiWritingHelper('improve')}
                className="px-3 py-2 rounded-2xl bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold transition-colors cursor-pointer"
              >
                Improve
              </button>
              <button
                type="button"
                disabled={aiActionLoading}
                onClick={() => runAiWritingHelper('summarize')}
                className="px-3 py-2 rounded-2xl bg-[#49366F] hover:bg-[#8750ED] text-xs font-semibold transition-colors cursor-pointer"
              >
                Summarize
              </button>
            </div>

            <div className="flex gap-2">
              <select
                value={translateLang}
                aria-label="Target language"
                onChange={(e) => setTranslateLang(e.target.value)}
                className="flex-1 rounded-2xl bg-[#49366F] px-3 py-2 text-xs border border-[#A06AFF]/30"
              >
                {['Spanish', 'French', 'German', 'Japanese', 'Korean', 'Chinese'].map((lang) => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={aiActionLoading}
                onClick={() => runAiWritingHelper('translate')}
                className="px-3.5 py-2 rounded-2xl bg-[#8750ED] hover:bg-[#A06AFF] text-xs font-semibold cursor-pointer"
              >
                Translate
              </button>
            </div>

            <button
              type="button"
              disabled={aiActionLoading}
              onClick={() => runAiWritingHelper('generate')}
              className="w-full py-2.5 rounded-2xl bg-white text-[#34205F] hover:bg-[#F0E6FF] text-xs font-semibold transition-colors cursor-pointer"
            >
              {aiActionLoading ? 'KiKi is writing...' : 'Generate Draft from Title'}
            </button>
          </div>

          {aiError && (
            <div className="rounded-2xl bg-rose-500/20 border border-rose-300/40 p-3 text-xs text-rose-100">
              {aiError}
            </div>
          )}

          {aiResultPreview && (
            <div className="rounded-2xl bg-[#49366F] p-3 space-y-2 border border-[#DCC9FF]/30">
              <div className="text-xs font-bold text-[#DCC9FF]">KiKi Suggestion</div>
              <textarea
                readOnly
                value={aiResultPreview}
                rows={7}
                className="w-full rounded-xl bg-[#34205F] p-2.5 text-xs text-[#F0E6FF]"
              />
              {mode === 'word' && editor && (
                <button
                  type="button"
                  onClick={() => {
                    const escapeHtml = (s: string) =>
                      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                    editor.commands.setContent(
                      aiResultPreview
                        .split('\n\n')
                        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
                        .join(''),
                    );
                    setAiResultPreview('');
                  }}
                  className="w-full py-2 rounded-full bg-white text-[#34205F] text-xs font-semibold cursor-pointer"
                >
                  Apply to Document
                </button>
              )}
            </div>
          )}

          {/* Document Information */}
          <div className="rounded-3xl bg-[#49366F] p-4 text-xs space-y-1.5 mt-auto">
            <h3 className="font-display font-bold text-[#DCC9FF] mb-2">Document Info</h3>
            <div className="flex justify-between">
              <span className="text-[#DCC9FF]">Format</span>
              <span className="font-semibold uppercase">{mode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#DCC9FF]">Metrics</span>
              <span className="font-mono-tabular">{wordStats.primaryLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#DCC9FF]">Est. Size</span>
              <span className="font-mono-tabular">{formatBytes(wordStats.sizeBytes)}</span>
            </div>
          </div>
        </aside>
      </div>

      {/* BOTTOM STATUS & ZOOM BAR (Section 9) */}
      <footer className="bg-[#34205F] border-t border-[#A06AFF]/30 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#DCC9FF]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (mode === 'powerpoint') setActiveSlideIdx((i) => Math.max(0, i - 1));
              else setActivePage((p) => Math.max(1, p - 1));
            }}
            aria-label="Previous page"
            className="p-1 rounded hover:bg-[#49366F] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono-tabular">
            {mode === 'powerpoint'
              ? `Slide ${activeSlideIdx + 1} of ${slides.length}`
              : `Page ${activePage} of ${wordStats.pages}`}
          </span>
          <button
            type="button"
            onClick={() => {
              if (mode === 'powerpoint') setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1));
              else setActivePage((p) => Math.min(wordStats.pages, p + 1));
            }}
            aria-label="Next page"
            className="p-1 rounded hover:bg-[#49366F] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(75, z - 25))}
            aria-label="Zoom out"
            className="p-1 rounded hover:bg-[#49366F] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono-tabular w-12 text-center">{zoom}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(150, z + 25))}
            aria-label="Zoom in"
            className="p-1 rounded hover:bg-[#49366F] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
