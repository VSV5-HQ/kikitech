import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  Loader2,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DocumentTool } from '../utils/toolCatalog';
import { KikiMascot } from './KikiMascot';
import {
  CompareDiffResult,
  PdfMetadataInfo,
  PdfThumbnail,
  PdfVisualAnnotation,
  applyAnnotationsAndRedactionsToPdf,
  compareTwoPdfs,
  compressOrOptimizePdf,
  convertHtmlFileToPdfBlob,
  convertImagesToPdfBlob,
  convertOfficeFileToPdf,
  convertPdfToExcelBlob,
  convertPdfToImageArchive,
  convertPdfToMarkdownBlob,
  convertPdfToPdfA,
  convertPdfToPowerpointBlob,
  convertPdfToTxtBlob,
  convertPdfToWordBlob,
  cropPdfPages,
  flattenPdfFile,
  mergePdfFiles,
  organizePdfPages,
  protectPdfWithLockNotice,
  readPdfMetadata,
  renderPdfThumbnails,
  repairPdfFile,
  rotatePdfPages,
  runOcrOnFile,
  splitPdfFile,
  unlockProtectedPdf,
  updatePdfMetadata,
} from '../services/pdfProcessor';
import {
  createSampleImageFile,
  createSamplePdfFile,
  exportHtmlToDocxBlob,
  exportSheetToXlsxBlob,
  exportSlidesToPptxBlob,
  formatBytes,
  triggerBlobDownload,
} from '../services/officeProcessor';
import { safeFetchJson } from '../utils/safeFetch';

interface ToolRunnerModalProps {
  tool: DocumentTool | null;
  onClose: () => void;
  onAskKiki: (promptText: string, docContext?: string) => void;
  onRecordHistory?: (entry: {
    toolId: string;
    toolName: string;
    inputFileName: string;
    outputFileName: string;
    inputSizeBytes: number;
    outputSizeBytes: number;
    status: 'completed' | 'failed';
  }) => void;
}

const VISUAL_EDITOR_TOOLS = new Set([
  'edit-pdf', 'add-text', 'add-images', 'highlight', 'underline',
  'add-comments', 'draw', 'add-shapes', 'add-links', 'add-signatures', 'redact-pdf',
]);

const ORGANIZER_THUMB_TOOLS = new Set([
  'reorder-pages', 'delete-pages', 'extract-pages', 'organize-pdf',
]);

export const ToolRunnerModal: React.FC<ToolRunnerModalProps> = ({
  tool,
  onClose,
  onAskKiki,
  onRecordHistory,
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultFilename, setResultFilename] = useState('');
  const [ocrTextResult, setOcrTextResult] = useState('');
  const [compareResult, setCompareResult] = useState<CompareDiffResult | null>(null);
  const [cloudVerifiedInfo, setCloudVerifiedInfo] = useState<string>('');

  // Organizer thumbnails plan
  const [thumbs, setThumbs] = useState<PdfThumbnail[]>([]);
  const [pagePlan, setPagePlan] = useState<Array<{ id: string; sourcePageNumber: number; rotation: number; selected: boolean }>>([]);

  // Tool options
  const [splitMode, setSplitMode] = useState<'every' | 'ranges'>('ranges');
  const [splitRanges, setSplitRanges] = useState('1-2');
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [rotatePageExpr, setRotatePageExpr] = useState('');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL — KiKi Tech');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.22);
  const [pageNumPos, setPageNumPos] = useState<'bottom-center' | 'bottom-right'>('bottom-center');
  const [compressStrength, setCompressStrength] = useState<'balanced' | 'strong'>('balanced');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [protectStamp, setProtectStamp] = useState(true);
  const [protectNotice, setProtectNotice] = useState('PROTECTED COPY — DO NOT DISTRIBUTE');
  const [flattenRaster, setFlattenRaster] = useState(false);
  const [cropMargins, setCropMargins] = useState({ top: 24, right: 24, bottom: 24, left: 24 });
  const [metadata, setMetadata] = useState<PdfMetadataInfo>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: 'KiKi Tech',
    pageCount: 1,
  });

  // Visual PDF Editor state
  const [activePageNum, setActivePageNum] = useState(1);
  const [editorMode, setEditorMode] = useState<PdfVisualAnnotation['type']>('text');
  const [annotations, setAnnotations] = useState<PdfVisualAnnotation[]>([]);
  const [annotText, setAnnotText] = useState('Approved by KiKi');
  const [annotUrl, setAnnotUrl] = useState('https://kikitech.example');
  const [annotColor, setAnnotColor] = useState('#8750ED');
  const [annotFontSize, setAnnotFontSize] = useState(15);
  const [overlayImageDataUrl, setOverlayImageDataUrl] = useState('');
  const [isDrawingInk, setIsDrawingInk] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<Array<{ x: number; y: number }>>([]);

  // Signature Pad state
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const overlayImgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!tool) return;
    setFiles([]);
    setResultBlob(null);
    setResultFilename('');
    setOcrTextResult('');
    setCompareResult(null);
    setErrorMsg('');
    setCloudVerifiedInfo('');
    setThumbs([]);
    setPagePlan([]);
    setAnnotations([]);
    setActivePageNum(1);
    setProgressText('');
    setProgressPct(0);

    if (tool.id === 'add-text' || tool.id === 'edit-pdf') setEditorMode('text');
    else if (tool.id === 'add-images') setEditorMode('image');
    else if (tool.id === 'highlight') { setEditorMode('highlight'); setAnnotColor('#FDE047'); }
    else if (tool.id === 'underline') setEditorMode('underline');
    else if (tool.id === 'add-comments') setEditorMode('comment');
    else if (tool.id === 'draw') setEditorMode('draw');
    else if (tool.id === 'add-shapes') setEditorMode('shape');
    else if (tool.id === 'add-links') setEditorMode('link');
    else if (tool.id === 'add-signatures') setEditorMode('signature');
    else if (tool.id === 'redact-pdf') setEditorMode('redact');
  }, [tool]);

  // Load thumbnails & metadata when primary PDF is selected
  useEffect(() => {
    if (!tool || files.length === 0) return;
    const primary = files[0];
    const isPdf = primary.name.toLowerCase().endsWith('.pdf') || primary.type === 'application/pdf';
    if (!isPdf) return;

    let cancelled = false;
    (async () => {
      try {
        const buf = new Uint8Array(await primary.arrayBuffer());
        if (ORGANIZER_THUMB_TOOLS.has(tool.id) || VISUAL_EDITOR_TOOLS.has(tool.id)) {
          const rendered = await renderPdfThumbnails(buf, 20, VISUAL_EDITOR_TOOLS.has(tool.id) ? 1.2 : 0.45);
          if (cancelled) return;
          setThumbs(rendered);
          setPagePlan(
            rendered.map((t) => ({
              id: `pg-${t.pageNumber}-${Math.random().toString(36).slice(2, 6)}`,
              sourcePageNumber: t.pageNumber,
              rotation: 0,
              selected: tool.id === 'extract-pages' ? t.pageNumber === 1 : true,
            })),
          );
        }
        if (tool.id === 'manage-metadata' || tool.id === 'pdf-to-pdfa') {
          const meta = await readPdfMetadata(primary);
          if (!cancelled) setMetadata(meta);
        }
      } catch {
        // Ignore preview error on encrypted/damaged PDFs until explicit unlock/repair
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [files, tool]);

  if (!tool) return null;

  const handleLoadSample = async () => {
    setErrorMsg('');
    setResultBlob(null);
    if (tool.id === 'images-to-pdf') {
      const img = await createSampleImageFile();
      setFiles([img]);
      return;
    }
    if (tool.id === 'word-to-pdf') {
      const blob = await exportHtmlToDocxBlob(
        '<h1>KiKi Sample Word Document</h1><p>This sample DOCX file demonstrates instant browser-based Word to PDF conversion inside KiKi Tech.</p><ul><li>Clean typography</li><li>Instant PDF output</li></ul>',
        'KiKi_Sample_Document',
      );
      setFiles([new File([blob], 'KiKi_Sample_Document.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })]);
      return;
    }
    if (tool.id === 'excel-to-pdf') {
      const blob = exportSheetToXlsxBlob([
        ['Department', 'Q1 Budget', 'Q2 Budget', 'Owner'],
        ['Design', '12400', '14000', 'KiKi'],
        ['Engineering', '32000', '35500', 'Scholar Team'],
      ], 'Budgets');
      setFiles([new File([blob], 'KiKi_Sample_Sheet.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })]);
      return;
    }
    if (tool.id === 'powerpoint-to-pdf') {
      const blob = await exportSlidesToPptxBlob([
        { id: 's1', title: 'KiKi Tech Overview', body: 'Your Documents, Made Magical!', accent: '#8750ED' },
        { id: 's2', title: 'Key Benefits', body: 'Fast PDF conversion, smart editing, and KiKi AI.', accent: '#34205F' },
      ], 'KiKi_Sample_Deck');
      setFiles([new File([blob], 'KiKi_Sample_Deck.pptx', { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })]);
      return;
    }
    if (tool.id === 'html-to-pdf') {
      const htmlSample = `<!doctype html><html><body><h1>KiKi Tech HTML Sample</h1><p>This sample HTML file converts cleanly into a formatted PDF right inside your browser.</p><ul><li>Preserves headings and paragraphs</li><li>100% client-side conversion</li></ul></body></html>`;
      setFiles([new File([htmlSample], 'KiKi_Sample_Page.html', { type: 'text/html' })]);
      return;
    }
    if (tool.id === 'merge-pdf' || tool.id === 'compare-pdf') {
      const [f1, f2] = await Promise.all([createSamplePdfFile('primary'), createSamplePdfFile('secondary')]);
      setFiles([f1, f2]);
      return;
    }
    const sample = await createSamplePdfFile('primary');
    setFiles([sample]);
  };

  const handleFilesSelected = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    setErrorMsg('');
    setResultBlob(null);
    setCompareResult(null);
    setOcrTextResult('');
    const maxBytes = 25 * 1024 * 1024;
    const acceptedExts = tool.accepts
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.startsWith('.'));

    const validFiles: File[] = [];
    for (const file of Array.from(incoming)) {
      if (file.size === 0) {
        setErrorMsg(`"${file.name}" is empty.`);
        return;
      }
      if (file.size > maxBytes) {
        setErrorMsg(`"${file.name}" exceeds the 25 MB limit.`);
        return;
      }
      if (acceptedExts.length > 0 && !acceptedExts.some((ext) => file.name.toLowerCase().endsWith(ext))) {
        setErrorMsg(`"${file.name}" does not match supported format (${tool.accepts}).`);
        return;
      }
      validFiles.push(file);
    }

    if (tool.multiple) {
      setFiles((prev) => [...prev, ...validFiles]);
    } else if (validFiles[0]) {
      setFiles([validFiles[0]]);
    }
  };

  const handleServerInspect = async () => {
    if (!files[0]) return;
    setErrorMsg('');
    try {
      const form = new FormData();
      form.append('file', files[0]);
      const data = await safeFetchJson<{
        fileName: string;
        sizeBytes: number;
        sha256: string;
      }>('/api/files/inspect', { method: 'POST', body: form });
      setCloudVerifiedInfo(
        `Cloud verified: ${data.fileName} (${formatBytes(data.sizeBytes)}) · SHA-256 ${String(data.sha256).slice(0, 14)}...`,
      );
    } catch (err) {
      console.error('[FILE_INSPECT_FAILED]', err);
      setErrorMsg(err instanceof Error ? err.message : 'Cloud verification error.');
    }
  };

  const handleProcess = async () => {
    if (files.length === 0) {
      setErrorMsg('Please upload at least one file (or click "Use Sample File" to test).');
      return;
    }
    setIsProcessing(true);
    setErrorMsg('');
    setResultBlob(null);
    setCompareResult(null);
    setOcrTextResult('');

    const primary = files[0];
    const baseName = primary.name.replace(/\.[^.]+$/, '');
    let outBlob: Blob | null = null;
    let outName = `${baseName}_kiki.pdf`;

    try {
      switch (tool.id) {
        case 'merge-pdf': {
          outBlob = await mergePdfFiles(files);
          outName = 'KiKi_Merged.pdf';
          break;
        }
        case 'split-pdf': {
          const splitRes = await splitPdfFile(primary, splitMode, splitRanges);
          outBlob = splitRes.blob;
          outName = splitRes.filename;
          break;
        }
        case 'reorder-pages':
        case 'organize-pdf': {
          outBlob = await organizePdfPages(
            primary,
            pagePlan.map((p) => ({ sourcePageNumber: p.sourcePageNumber, extraRotationDeg: p.rotation })),
          );
          outName = `${baseName}_organized.pdf`;
          break;
        }
        case 'delete-pages': {
          const kept = pagePlan.filter((p) => p.selected);
          if (kept.length === 0) throw new Error('Please leave at least 1 page unselected for deletion.');
          outBlob = await organizePdfPages(
            primary,
            kept.map((p) => ({ sourcePageNumber: p.sourcePageNumber, extraRotationDeg: p.rotation })),
          );
          outName = `${baseName}_trimmed.pdf`;
          break;
        }
        case 'extract-pages': {
          const extracted = pagePlan.filter((p) => p.selected);
          if (extracted.length === 0) throw new Error('Select at least 1 page to extract.');
          outBlob = await organizePdfPages(
            primary,
            extracted.map((p) => ({ sourcePageNumber: p.sourcePageNumber, extraRotationDeg: p.rotation })),
          );
          outName = `${baseName}_extracted.pdf`;
          break;
        }
        case 'rotate-pdf':
        case 'rotate-pages': {
          outBlob = await rotatePdfPages(primary, rotateAngle, rotatePageExpr);
          outName = `${baseName}_rotated.pdf`;
          break;
        }
        case 'pdf-to-word': {
          outBlob = await convertPdfToWordBlob(primary);
          outName = `${baseName}.docx`;
          break;
        }
        case 'pdf-to-excel': {
          outBlob = await convertPdfToExcelBlob(primary);
          outName = `${baseName}.xlsx`;
          break;
        }
        case 'pdf-to-powerpoint': {
          outBlob = await convertPdfToPowerpointBlob(primary);
          outName = `${baseName}.pptx`;
          break;
        }
        case 'pdf-to-jpg': {
          const res = await convertPdfToImageArchive(primary, 'jpg');
          outBlob = res.blob;
          outName = res.filename;
          break;
        }
        case 'pdf-to-png': {
          const res = await convertPdfToImageArchive(primary, 'png');
          outBlob = res.blob;
          outName = res.filename;
          break;
        }
        case 'pdf-to-txt': {
          outBlob = await convertPdfToTxtBlob(primary, true);
          outName = `${baseName}.txt`;
          break;
        }
        case 'pdf-to-markdown': {
          outBlob = await convertPdfToMarkdownBlob(primary);
          outName = `${baseName}.md`;
          break;
        }
        case 'html-to-pdf': {
          outBlob = await convertHtmlFileToPdfBlob(primary);
          outName = `${baseName}.pdf`;
          break;
        }
        case 'word-to-pdf': {
          outBlob = await convertOfficeFileToPdf(primary, 'word');
          outName = `${baseName}.pdf`;
          break;
        }
        case 'excel-to-pdf': {
          outBlob = await convertOfficeFileToPdf(primary, 'excel');
          outName = `${baseName}.pdf`;
          break;
        }
        case 'powerpoint-to-pdf': {
          outBlob = await convertOfficeFileToPdf(primary, 'powerpoint');
          outName = `${baseName}.pdf`;
          break;
        }
        case 'images-to-pdf': {
          outBlob = await convertImagesToPdfBlob(files);
          outName = 'KiKi_Images.pdf';
          break;
        }
        case 'add-watermarks': {
          outBlob = await applyAnnotationsAndRedactionsToPdf(primary, [], {
            watermarkText,
            watermarkOpacity,
          });
          outName = `${baseName}_watermarked.pdf`;
          break;
        }
        case 'add-page-numbers': {
          outBlob = await applyAnnotationsAndRedactionsToPdf(primary, [], {
            addPageNumbers: true,
            pageNumberPosition: pageNumPos,
          });
          outName = `${baseName}_numbered.pdf`;
          break;
        }
        case 'protect-pdf': {
          outBlob = await protectPdfWithLockNotice(primary, protectStamp, protectNotice);
          outName = `${baseName}_protected.pdf`;
          break;
        }
        case 'unlock-pdf': {
          outBlob = await unlockProtectedPdf(primary, unlockPassword);
          outName = `${baseName}_unlocked.pdf`;
          break;
        }
        case 'flatten-pdf': {
          outBlob = await flattenPdfFile(primary, flattenRaster);
          outName = `${baseName}_flattened.pdf`;
          break;
        }
        case 'manage-metadata': {
          outBlob = await updatePdfMetadata(primary, metadata);
          outName = `${baseName}_metadata.pdf`;
          break;
        }
        case 'compress-pdf':
        case 'optimize-pdf': {
          outBlob = await compressOrOptimizePdf(primary, tool.id === 'optimize-pdf' ? 'balanced' : compressStrength);
          outName = `${baseName}_${tool.id === 'optimize-pdf' ? 'optimized' : 'compressed'}.pdf`;
          break;
        }
        case 'repair-pdf': {
          outBlob = await repairPdfFile(primary);
          outName = `${baseName}_repaired.pdf`;
          break;
        }
        case 'ocr-pdf': {
          const ocr = await runOcrOnFile(primary, (pct, msg) => {
            setProgressPct(pct);
            setProgressText(msg);
          });
          setOcrTextResult(ocr.text);
          outBlob = ocr.searchablePdfBlob;
          outName = `${baseName}_searchable_ocr.pdf`;
          break;
        }
        case 'compare-pdf': {
          if (files.length < 2) throw new Error('Please upload 2 PDF files to compare.');
          const diff = await compareTwoPdfs(files[0], files[1]);
          setCompareResult(diff);
          const reportTxt = [
            `Compare Report: ${files[0].name} vs ${files[1].name}`,
            `Pages: ${diff.pageA} vs ${diff.pageB}`,
            `Unchanged lines: ${diff.unchangedCount}`,
            `\n--- Added in Revised (${diff.addedLines.length}) ---\n${diff.addedLines.join('\n')}`,
            `\n--- Removed from Original (${diff.removedLines.length}) ---\n${diff.removedLines.join('\n')}`,
          ].join('\n');
          outBlob = new Blob([reportTxt], { type: 'text/plain;charset=utf-8' });
          outName = 'KiKi_Compare_Report.txt';
          break;
        }
        case 'crop-pdf': {
          outBlob = await cropPdfPages(primary, cropMargins);
          outName = `${baseName}_cropped.pdf`;
          break;
        }
        case 'pdf-to-pdfa': {
          outBlob = await convertPdfToPdfA(primary, {
            title: metadata.title || baseName,
            author: metadata.author || 'KiKi Scholar',
          });
          outName = `${baseName}_PDFA.pdf`;
          break;
        }
        default: {
          if (VISUAL_EDITOR_TOOLS.has(tool.id)) {
            if (annotations.length === 0) {
              throw new Error('Click on the page preview below to place at least one edit, highlight, drawing, or signature first.');
            }
            outBlob = await applyAnnotationsAndRedactionsToPdf(primary, annotations);
            outName = `${baseName}_edited.pdf`;
          }
        }
      }

      if (outBlob) {
        setResultBlob(outBlob);
        setResultFilename(outName);
        onRecordHistory?.({
          toolId: tool.id,
          toolName: tool.name,
          inputFileName: primary.name,
          outputFileName: outName,
          inputSizeBytes: files.reduce((s, f) => s + f.size, 0),
          outputSizeBytes: outBlob.size,
          status: 'completed',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Processing failed.';
      setErrorMsg(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const activeThumb = thumbs.find((t) => t.pageNumber === activePageNum) || thumbs[0];

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeThumb) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (editorMode === 'draw') {
      setIsDrawingInk(true);
      setCurrentStroke([{ x, y }]);
      return;
    }

    if ((editorMode === 'image' && !overlayImageDataUrl) || (editorMode === 'signature' && !signatureDataUrl)) {
      setErrorMsg(
        editorMode === 'signature'
          ? 'Please draw and save your signature in the signature pad first.'
          : 'Please upload an image to stamp first.',
      );
      return;
    }

    const newAnn: PdfVisualAnnotation = {
      id: `ann-${Date.now()}`,
      type: editorMode,
      pageNumber: activeThumb.pageNumber,
      x,
      y,
      width: editorMode === 'shape' ? 0.22 : editorMode === 'signature' || editorMode === 'image' ? 0.24 : 0.26,
      height: editorMode === 'shape' ? 0.1 : editorMode === 'signature' || editorMode === 'image' ? 0.11 : 0.045,
      text: annotText,
      url: annotUrl,
      color: annotColor,
      fontSize: annotFontSize,
      imageDataUrl: editorMode === 'signature' ? signatureDataUrl : editorMode === 'image' ? overlayImageDataUrl : undefined,
    };
    setAnnotations((prev) => [...prev, newAnn]);
    setErrorMsg('');
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingInk) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setCurrentStroke((prev) => [...prev, { x, y }]);
  };

  const handleCanvasPointerUp = () => {
    if (!isDrawingInk || !activeThumb) return;
    setIsDrawingInk(false);
    if (currentStroke.length > 1) {
      setAnnotations((prev) => [
        ...prev,
        {
          id: `draw-${Date.now()}`,
          type: 'draw',
          pageNumber: activeThumb.pageNumber,
          x: currentStroke[0].x,
          y: currentStroke[0].y,
          color: annotColor,
          points: currentStroke,
        },
      ]);
    }
    setCurrentStroke([]);
  };

  // Signature pad helpers
  const startSig = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#34205F';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsSigning(true);
  };

  const moveSig = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isSigning || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d')!;
    const rect = sigCanvasRef.current.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const endSig = () => {
    if (!isSigning || !sigCanvasRef.current) return;
    setIsSigning(false);
    setSignatureDataUrl(sigCanvasRef.current.toDataURL('image/png'));
  };

  const movePlanItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= pagePlan.length) return;
    const next = [...pagePlan];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setPagePlan(next);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tool.name}
        className="w-full max-w-5xl max-h-[92vh] bg-[#34205F] text-white rounded-[32px] shadow-2xl border border-[#A06AFF]/40 flex flex-col overflow-hidden"
      >
        {/* Modal Top Header */}
        <div className="bg-gradient-to-r from-[#8750ED] to-[#A06AFF] px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <KikiMascot
              pose={resultBlob ? 'celebrating' : isProcessing ? 'thinking' : 'reading'}
              className="w-12 h-12 rounded-2xl shrink-0 border-2 border-white/80"
            />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold truncate">{tool.name}</h2>
              <p className="text-xs text-[#F0E6FF] truncate">{tool.shortDesc}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAskKiki(`Help me use ${tool.name} step by step.`)}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask KiKi</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${tool.name}`}
              className="p-2 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* Privacy & KiKi Guide Row */}
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-3xl bg-[#49366F] p-5 border border-[#A06AFF]/25">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-[#DCC9FF] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                  Browser-side processing — your files stay on your device
                </span>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>Use Sample File</span>
                </button>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFilesSelected(e.dataTransfer.files);
                }}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                  isDragging ? 'border-white bg-[#8750ED]/25' : 'border-[#A06AFF]/60 bg-[#34205F]/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={tool.accepts}
                  multiple={Boolean(tool.multiple)}
                  className="hidden"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
                <Upload className="w-8 h-8 text-[#DCC9FF] mx-auto mb-2" />
                <p className="font-semibold text-sm mb-1">
                  Drop {tool.multiple ? 'files' : 'a file'} here ({tool.accepts})
                </p>
                <p className="text-xs text-[#DCC9FF] mb-3">Output format: {tool.outputFormat}</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-2 rounded-full bg-white text-[#34205F] font-semibold text-xs hover:bg-[#F0E6FF] transition-colors cursor-pointer"
                >
                  Choose File{tool.multiple ? 's' : ''}
                </button>
              </div>

              {/* Selected File List */}
              {files.length > 0 && (
                <div className="mt-4 space-y-2">
                  {files.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#34205F] text-xs"
                    >
                      <span className="truncate font-medium">
                        {idx + 1}. {f.name} · <span className="text-[#DCC9FF]">{formatBytes(f.size)}</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {files.length > 1 && idx > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...files];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              setFiles(next);
                            }}
                            aria-label={`Move ${f.name} up`}
                            className="p-1.5 rounded-full hover:bg-[#49366F] cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove ${f.name}`}
                          className="p-1.5 rounded-full hover:bg-rose-500/30 text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleServerInspect}
                      className="text-xs text-[#DCC9FF] hover:text-white underline cursor-pointer"
                    >
                      Verify file checksum via KiKi Cloud (uploads to server memory)
                    </button>
                    {cloudVerifiedInfo && (
                      <span className="text-xs text-emerald-300">{cloudVerifiedInfo}</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* KiKi 5-Step Guide Box */}
            <div className="rounded-3xl bg-[#49366F] p-5 border border-[#A06AFF]/25">
              <div className="flex items-center gap-2 mb-3">
                <KikiMascot pose="explaining" className="w-9 h-9 rounded-xl shrink-0" />
                <h3 className="font-display font-bold text-sm">KiKi&apos;s Quick Guide</h3>
              </div>
              <ol className="space-y-2 text-xs text-[#F0E6FF]">
                {tool.steps.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold text-[#DCC9FF] shrink-0">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Organizer Page Thumbnails Studio */}
          {ORGANIZER_THUMB_TOOLS.has(tool.id) && pagePlan.length > 0 && (
            <div className="rounded-3xl bg-[#49366F] p-5 border border-[#A06AFF]/25">
              <h3 className="font-display font-bold text-sm mb-3">
                {tool.id === 'delete-pages'
                  ? 'Uncheck pages to remove (checked pages will be kept)'
                  : tool.id === 'extract-pages'
                  ? 'Select pages to extract into your new PDF'
                  : 'Reorder, rotate, duplicate, or remove pages'}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {pagePlan.map((item, idx) => {
                  const thumb = thumbs.find((t) => t.pageNumber === item.sourcePageNumber);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl p-2.5 bg-[#34205F] border transition-colors ${
                        item.selected ? 'border-white/70' : 'border-rose-400/50 opacity-60'
                      }`}
                    >
                      {thumb && (
                        <img
                          src={thumb.dataUrl}
                          alt={`Page ${item.sourcePageNumber}`}
                          style={{ transform: `rotate(${item.rotation}deg)` }}
                          className="w-full h-32 object-contain rounded-xl bg-white mb-2 transition-transform"
                        />
                      )}
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-semibold">Page {item.sourcePageNumber}</span>
                        {(tool.id === 'delete-pages' || tool.id === 'extract-pages') && (
                          <input
                            type="checkbox"
                            checked={item.selected}
                            aria-label={`Select page ${item.sourcePageNumber}`}
                            onChange={(e) => {
                              const next = [...pagePlan];
                              next[idx] = { ...next[idx], selected: e.target.checked };
                              setPagePlan(next);
                            }}
                          />
                        )}
                      </div>
                      {(tool.id === 'reorder-pages' || tool.id === 'organize-pdf') && (
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => movePlanItem(idx, -1)}
                            aria-label={`Move page ${item.sourcePageNumber} up`}
                            className="p-1.5 rounded-lg bg-[#49366F] hover:bg-[#8750ED] cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePlanItem(idx, 1)}
                            aria-label={`Move page ${item.sourcePageNumber} down`}
                            className="p-1.5 rounded-lg bg-[#49366F] hover:bg-[#8750ED] cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...pagePlan];
                              next[idx] = { ...next[idx], rotation: (next[idx].rotation + 90) % 360 };
                              setPagePlan(next);
                            }}
                            aria-label={`Rotate page ${item.sourcePageNumber}`}
                            className="p-1.5 rounded-lg bg-[#49366F] hover:bg-[#8750ED] cursor-pointer"
                          >
                            <RotateCw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPagePlan((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label={`Remove page ${item.sourcePageNumber}`}
                            className="p-1.5 rounded-lg bg-rose-500/30 hover:bg-rose-500/60 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tool-Specific Settings Panels */}
          {tool.id === 'split-pdf' && (
            <div className="rounded-3xl bg-[#49366F] p-5 grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#DCC9FF] mb-1.5">Split Mode</label>
                <select
                  value={splitMode}
                  onChange={(e) => setSplitMode(e.target.value as 'every' | 'ranges')}
                  className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
                >
                  <option value="ranges">Custom Ranges (e.g. 1-2; 3-4)</option>
                  <option value="every">Every Page into Separate PDFs (ZIP)</option>
                </select>
              </div>
              {splitMode === 'ranges' && (
                <div>
                  <label className="block text-xs text-[#DCC9FF] mb-1.5">Page Ranges</label>
                  <input
                    type="text"
                    value={splitRanges}
                    onChange={(e) => setSplitRanges(e.target.value)}
                    placeholder="e.g. 1-2; 3-5"
                    className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
                  />
                </div>
              )}
            </div>
          )}

          {(tool.id === 'rotate-pdf' || tool.id === 'rotate-pages') && (
            <div className="rounded-3xl bg-[#49366F] p-5 grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#DCC9FF] mb-1.5">Rotation Angle</label>
                <select
                  value={rotateAngle}
                  onChange={(e) => setRotateAngle(Number(e.target.value) as 90 | 180 | 270)}
                  className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
                >
                  <option value={90}>90° Clockwise</option>
                  <option value={180}>180° Flip</option>
                  <option value={270}>270° (90° Counter-Clockwise)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#DCC9FF] mb-1.5">Pages (blank = all pages, or e.g. 1, 3)</label>
                <input
                  type="text"
                  value={rotatePageExpr}
                  onChange={(e) => setRotatePageExpr(e.target.value)}
                  placeholder="All pages"
                  className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
                />
              </div>
            </div>
          )}

          {tool.id === 'add-watermarks' && (
            <div className="rounded-3xl bg-[#49366F] p-5 grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#DCC9FF] mb-1.5">Watermark Text</label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
                />
              </div>
              <div>
                <label className="block text-xs text-[#DCC9FF] mb-1.5">
                  Opacity ({Math.round(watermarkOpacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.7}
                  step={0.05}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-[#8750ED]"
                />
              </div>
            </div>
          )}

          {tool.id === 'add-page-numbers' && (
            <div className="rounded-3xl bg-[#49366F] p-5">
              <label className="block text-xs text-[#DCC9FF] mb-1.5">Page Number Position</label>
              <select
                value={pageNumPos}
                onChange={(e) => setPageNumPos(e.target.value as 'bottom-center' | 'bottom-right')}
                className="w-full max-w-xs rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
              >
                <option value="bottom-center">Bottom Center (Page 1 of N)</option>
                <option value="bottom-right">Bottom Right (Page 1 of N)</option>
              </select>
            </div>
          )}

          {tool.id === 'compress-pdf' && (
            <div className="rounded-3xl bg-[#49366F] p-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setCompressStrength('balanced')}
                className={`px-4 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer ${
                  compressStrength === 'balanced' ? 'bg-white text-[#34205F]' : 'bg-[#34205F] text-[#DCC9FF]'
                }`}
              >
                Balanced (Lossless Object-Stream Compression)
              </button>
              <button
                type="button"
                onClick={() => setCompressStrength('strong')}
                className={`px-4 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer ${
                  compressStrength === 'strong' ? 'bg-white text-[#34205F]' : 'bg-[#34205F] text-[#DCC9FF]'
                }`}
              >
                Strong (Compressed JPEG Page Downsampling)
              </button>
            </div>
          )}

          {tool.id === 'unlock-pdf' && (
            <div className="rounded-3xl bg-[#49366F] p-5">
              <label className="block text-xs text-[#DCC9FF] mb-1.5">Document Password (if encrypted)</label>
              <input
                type="password"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                placeholder="Enter PDF password to unlock..."
                className="w-full max-w-md rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
              />
            </div>
          )}

          {tool.id === 'protect-pdf' && (
            <div className="rounded-3xl bg-[#49366F] p-5 space-y-3">
              <p className="text-xs text-[#F0E6FF]">
                Flattens editable form fields and stamps a protection notice across pages. Note: standard browser PDF processing cannot apply AES-256 user passwords without a server QPDF module.
              </p>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={protectStamp}
                  onChange={(e) => setProtectStamp(e.target.checked)}
                />
                <span>Add Protection Notice Stamp</span>
              </label>
              {protectStamp && (
                <input
                  type="text"
                  value={protectNotice}
                  onChange={(e) => setProtectNotice(e.target.value)}
                  className="w-full max-w-md rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm border border-[#A06AFF]/30"
                />
              )}
            </div>
          )}

          {tool.id === 'flatten-pdf' && (
            <div className="rounded-3xl bg-[#49366F] p-5">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={flattenRaster}
                  onChange={(e) => setFlattenRaster(e.target.checked)}
                />
                <span>Full Visual Flatten (rasterize all layers into non-selectable page images)</span>
              </label>
            </div>
          )}

          {(tool.id === 'manage-metadata' || tool.id === 'pdf-to-pdfa') && (
            <div className="rounded-3xl bg-[#49366F] p-5 grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#DCC9FF] mb-1">Title</label>
                <input
                  type="text"
                  value={metadata.title}
                  onChange={(e) => setMetadata((m) => ({ ...m, title: e.target.value }))}
                  className="w-full rounded-2xl bg-[#34205F] px-4 py-2 text-sm border border-[#A06AFF]/30"
                />
              </div>
              <div>
                <label className="block text-xs text-[#DCC9FF] mb-1">Author</label>
                <input
                  type="text"
                  value={metadata.author}
                  onChange={(e) => setMetadata((m) => ({ ...m, author: e.target.value }))}
                  className="w-full rounded-2xl bg-[#34205F] px-4 py-2 text-sm border border-[#A06AFF]/30"
                />
              </div>
              {tool.id === 'manage-metadata' && (
                <>
                  <div>
                    <label className="block text-xs text-[#DCC9FF] mb-1">Subject</label>
                    <input
                      type="text"
                      value={metadata.subject}
                      onChange={(e) => setMetadata((m) => ({ ...m, subject: e.target.value }))}
                      className="w-full rounded-2xl bg-[#34205F] px-4 py-2 text-sm border border-[#A06AFF]/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#DCC9FF] mb-1">Keywords (comma-separated)</label>
                    <input
                      type="text"
                      value={metadata.keywords}
                      onChange={(e) => setMetadata((m) => ({ ...m, keywords: e.target.value }))}
                      className="w-full rounded-2xl bg-[#34205F] px-4 py-2 text-sm border border-[#A06AFF]/30"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {tool.id === 'crop-pdf' && (
            <div className="rounded-3xl bg-[#49366F] p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                <div key={side}>
                  <label className="block text-xs text-[#DCC9FF] mb-1 capitalize">{side} trim (pt)</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={cropMargins[side]}
                    onChange={(e) =>
                      setCropMargins((prev) => ({ ...prev, [side]: Math.max(0, Number(e.target.value)) }))
                    }
                    className="w-full rounded-2xl bg-[#34205F] px-3 py-2 text-sm border border-[#A06AFF]/30"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Visual Interactive PDF Canvas Studio */}
          {VISUAL_EDITOR_TOOLS.has(tool.id) && activeThumb && (
            <div className="rounded-3xl bg-[#49366F] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['text', 'Text'],
                      ['highlight', 'Highlight'],
                      ['underline', 'Underline'],
                      ['comment', 'Comment'],
                      ['draw', 'Draw'],
                      ['shape', 'Shape'],
                      ['link', 'Link'],
                      ['signature', 'Signature'],
                      ['image', 'Image'],
                      ['redact', 'Redact'],
                    ] as const
                  ).map(([modeId, label]) => (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() => setEditorMode(modeId)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        editorMode === modeId ? 'bg-white text-[#34205F]' : 'bg-[#34205F] text-[#DCC9FF]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {thumbs.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span>Page:</span>
                    <select
                      value={activePageNum}
                      onChange={(e) => setActivePageNum(Number(e.target.value))}
                      className="rounded-xl bg-[#34205F] px-3 py-1.5 border border-[#A06AFF]/30"
                    >
                      {thumbs.map((t) => (
                        <option key={t.pageNumber} value={t.pageNumber}>
                          Page {t.pageNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Annotation Controls */}
              <div className="flex flex-wrap items-center gap-3 bg-[#34205F] p-3 rounded-2xl text-xs">
                {(editorMode === 'text' || editorMode === 'comment' || editorMode === 'link') && (
                  <input
                    type="text"
                    value={annotText}
                    onChange={(e) => setAnnotText(e.target.value)}
                    placeholder="Text label..."
                    className="rounded-xl bg-[#49366F] px-3 py-1.5 text-white border border-[#A06AFF]/30"
                  />
                )}
                {editorMode === 'link' && (
                  <input
                    type="url"
                    value={annotUrl}
                    onChange={(e) => setAnnotUrl(e.target.value)}
                    placeholder="https://..."
                    className="rounded-xl bg-[#49366F] px-3 py-1.5 text-white border border-[#A06AFF]/30"
                  />
                )}
                {editorMode === 'text' && (
                  <input
                    type="number"
                    min={9}
                    max={48}
                    value={annotFontSize}
                    onChange={(e) => setAnnotFontSize(Number(e.target.value))}
                    className="w-16 rounded-xl bg-[#49366F] px-2.5 py-1.5 text-white"
                    title="Font Size"
                  />
                )}
                {editorMode !== 'redact' && editorMode !== 'signature' && editorMode !== 'image' && (
                  <label className="flex items-center gap-1.5">
                    <span>Color</span>
                    <input
                      type="color"
                      value={annotColor}
                      onChange={(e) => setAnnotColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer bg-transparent"
                    />
                  </label>
                )}
                {editorMode === 'image' && (
                  <div>
                    <input
                      ref={overlayImgInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 10 * 1024 * 1024) {
                          setErrorMsg('Overlay stamp image must be smaller than 10 MB.');
                          return;
                        }
                        if (!/\.(png|jpe?g)$/i.test(f.name)) {
                          setErrorMsg('Please select a PNG or JPG image for your stamp.');
                          return;
                        }
                        const r = new FileReader();
                        r.onload = () => setOverlayImageDataUrl(String(r.result || ''));
                        r.readAsDataURL(f);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => overlayImgInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-full bg-[#8750ED] text-white font-semibold cursor-pointer"
                    >
                      {overlayImageDataUrl ? 'Change Image Ready' : 'Pick PNG/JPG Stamp'}
                    </button>
                  </div>
                )}
                <span className="text-[#DCC9FF] ml-auto">
                  Click/drag on the page preview below to place ({annotations.length} placed)
                </span>
                {annotations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAnnotations((prev) => prev.slice(0, -1))}
                    className="px-3 py-1 rounded-full bg-rose-500/30 hover:bg-rose-500/50 cursor-pointer"
                  >
                    Undo Last
                  </button>
                )}
              </div>

              {editorMode === 'signature' && (
                <div className="bg-white rounded-2xl p-3 text-[#34205F]">
                  <div className="flex items-center justify-between text-xs font-semibold mb-2">
                    <span>Draw your signature below, then click on the PDF page to stamp it:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const ctx = sigCanvasRef.current?.getContext('2d');
                        if (ctx && sigCanvasRef.current) {
                          ctx.clearRect(0, 0, sigCanvasRef.current.width, sigCanvasRef.current.height);
                          setSignatureDataUrl('');
                        }
                      }}
                      className="text-rose-600 underline cursor-pointer"
                    >
                      Clear Pad
                    </button>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={460}
                    height={110}
                    onPointerDown={startSig}
                    onPointerMove={moveSig}
                    onPointerUp={endSig}
                    onPointerLeave={endSig}
                    className="w-full max-w-md h-28 border border-[#DCC9FF] rounded-xl bg-[#F0E6FF]/30 touch-none cursor-crosshair"
                  />
                </div>
              )}

              {/* Page Canvas Preview */}
              <div className="flex justify-center bg-[#34205F] p-4 rounded-2xl overflow-auto">
                <div
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  className="relative inline-block shadow-2xl select-none touch-none cursor-crosshair"
                >
                  <img
                    src={activeThumb.dataUrl}
                    alt={`Page ${activeThumb.pageNumber} editor preview`}
                    className="max-w-full h-auto block rounded"
                    draggable={false}
                  />
                  {/* Live overlay preview */}
                  {annotations
                    .filter((a) => a.pageNumber === activeThumb.pageNumber)
                    .map((ann) => (
                      <div
                        key={ann.id}
                        style={{
                          left: `${ann.x * 100}%`,
                          top: `${ann.y * 100}%`,
                          width: ann.width ? `${ann.width * 100}%` : undefined,
                          height: ann.height ? `${ann.height * 100}%` : undefined,
                          borderColor: ann.color,
                        }}
                        className={`absolute pointer-events-none ${
                          ann.type === 'redact'
                            ? 'bg-black'
                            : ann.type === 'highlight'
                            ? 'bg-yellow-300/45'
                            : ann.type === 'shape'
                            ? 'border-2'
                            : ''
                        }`}
                      >
                        {ann.type === 'text' && (
                          <span style={{ color: ann.color, fontSize: `${ann.fontSize || 14}px` }} className="font-bold whitespace-nowrap">
                            {ann.text}
                          </span>
                        )}
                        {ann.type === 'comment' && (
                          <span className="inline-block bg-[#F0E6FF] text-[#34205F] border border-[#8750ED] px-2 py-0.5 rounded text-[11px] font-semibold">
                            {ann.text}
                          </span>
                        )}
                        {ann.type === 'link' && (
                          <span className="inline-block border border-[#8750ED] text-[#8750ED] bg-white/80 px-1.5 py-0.5 text-[10px] underline">
                            {ann.text || ann.url}
                          </span>
                        )}
                        {ann.type === 'underline' && (
                          <div style={{ backgroundColor: ann.color }} className="w-full h-0.5 mt-1" />
                        )}
                        {(ann.type === 'signature' || ann.type === 'image') && ann.imageDataUrl && (
                          <img src={ann.imageDataUrl} alt="Stamp" className="w-full h-full object-contain" />
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* Progress Bar for OCR */}
          {isProcessing && progressText && (
            <div className="rounded-2xl bg-[#49366F] p-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span>{progressText}</span>
                <span className="font-mono-tabular">{progressPct}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#34205F] overflow-hidden">
                <div
                  className="h-full bg-[#A06AFF] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Error Display */}
          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/20 border border-rose-300/40 px-4 py-3 text-sm text-rose-100">
              {errorMsg}
            </div>
          )}

          {/* OCR Extracted Text Output */}
          {ocrTextResult && (
            <div className="rounded-3xl bg-[#49366F] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm">Extracted OCR Text</h3>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(ocrTextResult)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#34205F] hover:bg-[#8750ED] text-xs cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Text</span>
                </button>
              </div>
              <textarea
                readOnly
                value={ocrTextResult}
                rows={7}
                className="w-full rounded-2xl bg-[#34205F] p-3 text-xs text-[#F0E6FF] font-mono-tabular border border-[#A06AFF]/25"
              />
            </div>
          )}

          {/* Compare PDF Visual Diff Output */}
          {compareResult && (
            <div className="rounded-3xl bg-[#49366F] p-5 space-y-4">
              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <span className="text-emerald-300">+{compareResult.addedLines.length} Added Lines</span>
                <span className="text-rose-300">-{compareResult.removedLines.length} Removed Lines</span>
                <span className="text-[#DCC9FF]">{compareResult.unchangedCount} Unchanged Lines</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-2xl bg-[#34205F] p-3 max-h-48 overflow-y-auto">
                  <div className="font-bold text-rose-300 mb-2">Removed from Original</div>
                  {compareResult.removedLines.length === 0 ? (
                    <p className="text-[#DCC9FF]">No removed lines.</p>
                  ) : (
                    compareResult.removedLines.map((l, i) => <p key={i} className="mb-1">- {l}</p>)
                  )}
                </div>
                <div className="rounded-2xl bg-[#34205F] p-3 max-h-48 overflow-y-auto">
                  <div className="font-bold text-emerald-300 mb-2">Added in Revised</div>
                  {compareResult.addedLines.length === 0 ? (
                    <p className="text-[#DCC9FF]">No added lines.</p>
                  ) : (
                    compareResult.addedLines.map((l, i) => <p key={i} className="mb-1">+ {l}</p>)
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Result Ready Card */}
          {resultBlob && (
            <div className="rounded-3xl bg-gradient-to-r from-[#8750ED]/40 to-[#A06AFF]/30 border border-[#DCC9FF]/50 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <KikiMascot pose="celebrating" className="w-14 h-14 rounded-2xl shrink-0" />
                <div>
                  <div className="flex items-center gap-1.5 font-display font-bold text-base">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>All done! Your file is ready.</span>
                  </div>
                  <p className="text-xs text-[#F0E6FF]">
                    {resultFilename} · {formatBytes(resultBlob.size)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => triggerBlobDownload(resultBlob, resultFilename)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#34205F] font-semibold text-sm hover:bg-[#F0E6FF] shadow-lg transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Result</span>
                </button>
                {ocrTextResult && (
                  <button
                    type="button"
                    onClick={() => onAskKiki('Please summarize this OCR extracted document:', ocrTextResult)}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-[#34205F] hover:bg-[#49366F] text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Summarize with KiKi</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="px-6 py-4 bg-[#49366F] border-t border-[#A06AFF]/25 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#DCC9FF]">
            {files.length === 0 ? 'Upload a file or use a sample to begin' : `${files.length} file(s) ready`}
          </span>
          <button
            type="button"
            disabled={isProcessing || files.length === 0}
            onClick={handleProcess}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-white text-[#34205F] font-semibold text-sm hover:bg-[#F0E6FF] disabled:opacity-45 transition-colors shadow-md cursor-pointer"
          >
            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#8750ED]" />}
            <span>{isProcessing ? 'Processing...' : `Run ${tool.name}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
