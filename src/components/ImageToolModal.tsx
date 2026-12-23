import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Eraser,
  FilePlus2,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  Pipette,
  RotateCcw,
  RotateCw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DocumentTool } from '../utils/toolCatalog';
import { KikiMascot } from './KikiMascot';
import {
  BlurRegion,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_IMAGE_OPTIONS,
  ImageProcessOptions,
  ProcessedImageResult,
  createSampleStudioPhoto,
  detectFacesIfSupported,
  loadImageElement,
  packageImagesAsZip,
  processSingleImage,
} from '../services/imageProcessor';
import { OutputImageFormat, computeSavingsPercent } from '../utils/imageHelpers';
import { formatBytes, triggerBlobDownload } from '../services/officeProcessor';

interface ImageToolModalProps {
  tool: DocumentTool | null;
  onClose: () => void;
  onAskKiki: (promptText: string) => void;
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

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.28) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.28) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.28) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.28) 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
};

const PHOTO_PRESETS = [
  { label: 'Original', adj: DEFAULT_ADJUSTMENTS },
  {
    label: 'Vivid',
    adj: { brightness: 105, contrast: 115, saturation: 135, grayscale: 0, sepia: 0, blur: 0 },
  },
  {
    label: 'Warm Film',
    adj: { brightness: 104, contrast: 108, saturation: 110, grayscale: 0, sepia: 35, blur: 0 },
  },
  {
    label: 'Crisp B&W',
    adj: { brightness: 104, contrast: 125, saturation: 0, grayscale: 100, sepia: 0, blur: 0 },
  },
];

const LOCAL_PROCESSING_NOTES: Record<string, string> = {
  'remove-background':
    'Runs locally using edge-connected color removal with feathering. Best on clean or solid backdrops — click any backdrop area in the preview to sample a custom color.',
  'image-upscaler':
    'Runs locally using multi-pass bicubic scaling plus unsharp-mask sharpening (up to 4x, max 4096 px). No images leave your browser.',
  'image-enhancer':
    'Runs locally using percentile auto-levels stretch, subtle vibrance boost, and edge sharpening. No images leave your browser.',
  'blur-face':
    'Drag rectangles directly on the preview to blur or pixelate faces/sensitive info. On supported browsers you can also trigger local Auto-Detect.',
};

export const ImageToolModal: React.FC<ImageToolModalProps> = ({
  tool,
  onClose,
  onAskKiki,
  onRecordHistory,
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string>('');
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const [options, setOptions] = useState<ImageProcessOptions>(DEFAULT_IMAGE_OPTIONS);
  const [results, setResults] = useState<ProcessedImageResult[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [eyedropperActive, setEyedropperActive] = useState(false);
  const [detectStatus, setDetectStatus] = useState('');
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragDraft, setDragDraft] = useState<BlurRegion | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewImgRef = useRef<HTMLImageElement>(null);
  const resultSectionRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<ProcessedImageResult[]>([]);

  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  // Reset modal cleanly when switching tools
  useEffect(() => {
    if (!tool) return;
    resultsRef.current.forEach((r) => URL.revokeObjectURL(r.previewUrl));
    setFiles([]);
    setResults([]);
    setErrorMsg('');
    setDetectStatus('');
    setEyedropperActive(false);
    setDragStart(null);
    setDragDraft(null);
    setSourceDims(null);

    const defaultFormat: OutputImageFormat =
      tool.id === 'jpg-to-png' || tool.id === 'svg-to-png' || tool.id === 'remove-background' || tool.id === 'meme-generator'
        ? 'png'
        : tool.id === 'jpg-to-webp'
        ? 'webp'
        : 'jpeg';

    setOptions({
      ...DEFAULT_IMAGE_OPTIONS,
      toolId: tool.id,
      outputFormat: defaultFormat,
      quality: tool.id === 'compress-image' ? 0.72 : 0.88,
      blurRegions: [],
      bgSampleColor: null,
    });
  }, [tool]);

  // Manage preview object URL for the first selected file
  useEffect(() => {
    if (!files[0]) {
      setSourcePreviewUrl('');
      setSourceDims(null);
      return;
    }
    const url = URL.createObjectURL(files[0]);
    setSourcePreviewUrl(url);
    loadImageElement(files[0])
      .then((img) => {
        const w = img.naturalWidth || img.width || 800;
        const h = img.naturalHeight || img.height || 600;
        setSourceDims({ w, h });
        setOptions((prev) => ({
          ...prev,
          resizeWidth: prev.resizeWidth || w,
          resizeHeight: prev.resizeHeight || h,
        }));
      })
      .catch(() => {
        setSourceDims(null);
      });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [files]);

  useEffect(() => {
    return () => {
      resultsRef.current.forEach((r) => URL.revokeObjectURL(r.previewUrl));
    };
  }, []);

  if (!tool) return null;

  const isSvgTool = tool.id === 'svg-to-png';
  const showFormatPicker = ['compress-image', 'resize-image', 'crop-image', 'photo-editor', 'rotate-image', 'watermark-image', 'blur-face', 'gif-convert', 'image-upscaler', 'image-enhancer'].includes(tool.id);

  const handleLoadSample = async () => {
    setErrorMsg('');
    results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
    setResults([]);
    const sample = await createSampleStudioPhoto(isSvgTool ? 'svg' : 'portrait');
    setFiles([sample]);
  };

  const handleFilesSelected = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    setErrorMsg('');
    results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
    setResults([]);

    const maxBytes = 25 * 1024 * 1024;
    const acceptedExts = tool.accepts
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.startsWith('.'));

    const valid: File[] = [];
    for (const f of Array.from(incoming)) {
      if (f.size === 0) {
        setErrorMsg(`"${f.name}" is empty.`);
        return;
      }
      if (f.size > maxBytes) {
        setErrorMsg(`"${f.name}" exceeds the 25 MB browser limit.`);
        return;
      }
      if (acceptedExts.length > 0 && !acceptedExts.some((ext) => f.name.toLowerCase().endsWith(ext))) {
        setErrorMsg(`"${f.name}" is not a supported format (${tool.accepts}).`);
        return;
      }
      valid.push(f);
    }

    if (tool.multiple) {
      setFiles((prev) => [...prev, ...valid].slice(0, 20));
    } else if (valid[0]) {
      setFiles([valid[0]]);
    }
  };

  const handleProcess = async () => {
    if (files.length === 0) {
      setErrorMsg('Please upload at least one image (or click "Use Sample Image" to try it).');
      return;
    }
    setIsProcessing(true);
    setErrorMsg('');
    results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
    setResults([]);

    try {
      const processed: ProcessedImageResult[] = [];
      for (const file of files) {
        const res = await processSingleImage(file, { ...options, toolId: tool.id });
        processed.push(res);
      }
      setResults(processed);
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
      const totalIn = processed.reduce((s, p) => s + p.originalBytes, 0);
      const totalOut = processed.reduce((s, p) => s + p.outputBytes, 0);
      onRecordHistory?.({
        toolId: tool.id,
        toolName: tool.name,
        inputFileName: files.length === 1 ? files[0].name : `${files.length} images`,
        outputFileName: processed.length === 1 ? processed[0].outputName : `KiKi_${tool.id}.zip`,
        inputSizeBytes: totalIn,
        outputSizeBytes: totalOut,
        status: 'completed',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (results.length === 0) return;
    const archive = await packageImagesAsZip(results, `KiKi_${tool.id}.zip`);
    triggerBlobDownload(archive.blob, archive.filename);
  };

  const handleEyedropperClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!eyedropperActive || !previewImgRef.current) return;
    const img = previewImgRef.current;
    const rect = img.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const w = img.naturalWidth || 1;
    const h = img.naturalHeight || 1;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(Math.min(w - 1, Math.floor(nx * w)), Math.min(h - 1, Math.floor(ny * h)), 1, 1).data;
    setOptions((prev) => ({
      ...prev,
      bgSampleColor: { r: px[0], g: px[1], b: px[2] },
    }));
    setEyedropperActive(false);
  };

  const handleAutoDetectFaces = async () => {
    if (!files[0]) return;
    setDetectStatus('Checking browser face detection…');
    const detected = await detectFacesIfSupported(files[0]);
    if (detected === null) {
      setDetectStatus('Auto-detect is not supported in this browser — drag boxes directly on the preview to blur.');
      return;
    }
    if (detected.length === 0) {
      setDetectStatus('No faces detected automatically. You can still drag custom blur boxes on the image.');
      return;
    }
    setOptions((prev) => ({ ...prev, blurRegions: detected }));
    setDetectStatus(`Added ${detected.length} detected region${detected.length === 1 ? '' : 's'}.`);
  };

  const handleBlurPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool.id !== 'blur-face') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setDragStart({ x, y });
    setDragDraft({ id: 'draft', x, y, width: 0, height: 0 });
  };

  const handleBlurPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setDragDraft({
      id: 'draft',
      x: Math.min(dragStart.x, x),
      y: Math.min(dragStart.y, y),
      width: Math.abs(x - dragStart.x),
      height: Math.abs(y - dragStart.y),
    });
  };

  const handleBlurPointerUp = () => {
    if (dragDraft && dragDraft.width > 0.025 && dragDraft.height > 0.025) {
      setOptions((prev) => ({
        ...prev,
        blurRegions: [...prev.blurRegions, { ...dragDraft, id: `region-${Date.now()}` }],
      }));
    }
    setDragStart(null);
    setDragDraft(null);
  };

  const totalInputBytes = results.reduce((s, r) => s + r.originalBytes, 0);
  const totalOutputBytes = results.reduce((s, r) => s + r.outputBytes, 0);
  const totalSavingsPct = computeSavingsPercent(totalInputBytes, totalOutputBytes);
  const primaryResult = results[0] || null;
  const localNote = LOCAL_PROCESSING_NOTES[tool.id];

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tool.name}
        className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-[#34205F] text-[#241447] dark:text-white rounded-[28px] shadow-2xl border border-[#8750ED]/25 dark:border-[#A06AFF]/40 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#8750ED] to-[#6F3BD9] dark:from-[#8750ED] dark:to-[#A06AFF] px-6 py-4 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <KikiMascot
              pose={results.length > 0 ? 'celebrating' : isProcessing ? 'thinking' : 'explaining'}
              className="w-11 h-11 rounded-2xl shrink-0 border-2 border-white/80"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold truncate">{tool.name}</h2>
              <p className="text-xs text-[#F0E6FF] truncate">{tool.shortDesc}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAskKiki(`Help me get the best result with ${tool.name}.`)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask KiKi</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${tool.name}`}
              className="p-2 rounded-full hover:bg-white/20 text-white cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Privacy + Dropzone + Guide */}
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-5 border border-[#8750ED]/20 dark:border-[#A06AFF]/25">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-[#49366F] dark:text-[#DCC9FF] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                  100% browser-side Canvas processing — images stay on your device
                </span>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#8750ED] hover:bg-[#6F3BD9] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>{isSvgTool ? 'Use Sample SVG' : 'Use Sample Image'}</span>
                </button>
              </div>

              {localNote && (
                <p className="text-xs text-[#49366F] dark:text-[#F0E6FF]/90 bg-white/80 dark:bg-[#34205F]/65 rounded-xl px-3.5 py-2.5 mb-3 border border-[#8750ED]/15 dark:border-[#A06AFF]/20">
                  {localNote}
                </p>
              )}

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
                className={`rounded-2xl border-2 border-dashed ${files.length > 0 ? 'p-3' : 'p-5'} text-center transition-colors ${
                  isDragging
                    ? 'border-[#8750ED] bg-[#8750ED]/15 dark:border-white dark:bg-[#8750ED]/30'
                    : 'border-[#8750ED]/40 bg-white/70 dark:border-[#A06AFF]/60 dark:bg-[#34205F]/60'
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
                <Upload className="w-7 h-7 text-[#8750ED] dark:text-[#DCC9FF] mx-auto mb-2" />
                <p className="font-semibold text-sm mb-1">
                  Drop {tool.multiple ? 'images (up to 20)' : 'an image'} here ({tool.accepts})
                </p>
                <p className="text-xs text-[#5B4586] dark:text-[#DCC9FF] mb-3">
                  Output: {tool.outputFormat}
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-2 rounded-full bg-[#34205F] dark:bg-white text-white dark:text-[#34205F] font-semibold text-xs hover:opacity-90 cursor-pointer transition-opacity"
                >
                  Choose Image{tool.multiple ? 's' : ''}
                </button>
              </div>

              {files.length > 0 && (
                <div className="mt-3 space-y-1.5 max-h-36 overflow-y-auto">
                  {files.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#34205F] text-xs border border-[#8750ED]/15 dark:border-transparent"
                    >
                      <span className="truncate font-medium">
                        {idx + 1}. {f.name}{' '}
                        <span className="text-[#5B4586] dark:text-[#DCC9FF] tabular-nums">
                          ({formatBytes(f.size)})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${f.name}`}
                        className="p-1 rounded-full hover:bg-rose-500/20 text-rose-600 dark:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5-step guide */}
            <div className="rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-5 border border-[#8750ED]/20 dark:border-[#A06AFF]/25">
              <div className="flex items-center gap-2 mb-3">
                <KikiMascot pose="reading" className="w-8 h-8 rounded-xl shrink-0" />
                <h3 className="font-display font-bold text-sm">Quick Steps</h3>
              </div>
              <ol className="space-y-2 text-xs text-[#3F2A6B] dark:text-[#F0E6FF]">
                {tool.steps.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold text-[#8750ED] dark:text-[#DCC9FF] shrink-0">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Tool-specific controls */}
          <div className="rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-5 border border-[#8750ED]/20 dark:border-[#A06AFF]/25 space-y-4">
            <h3 className="font-display font-bold text-sm">Settings</h3>

            {tool.id === 'compress-image' && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#49366F] dark:text-[#DCC9FF] mb-1.5">
                    Compression Quality: <span className="tabular-nums font-bold">{Math.round(options.quality * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.15}
                    max={0.98}
                    step={0.02}
                    value={options.quality}
                    onChange={(e) => setOptions((o) => ({ ...o, quality: Number(e.target.value) }))}
                    className="w-full accent-[#8750ED]"
                  />
                  <p className="text-[11px] text-[#5B4586] dark:text-[#DCC9FF] mt-1">
                    Lower quality shrinks file size more; JPEG or WEBP gives the smallest output.
                  </p>
                </div>
                {showFormatPicker && (
                  <div>
                    <label className="block text-xs font-medium text-[#49366F] dark:text-[#DCC9FF] mb-1.5">Output Format</label>
                    <select
                      value={options.outputFormat}
                      onChange={(e) => setOptions((o) => ({ ...o, outputFormat: e.target.value as OutputImageFormat }))}
                      className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3.5 py-2 text-sm"
                    >
                      <option value="jpeg">JPG (Smallest for photos)</option>
                      <option value="webp">WEBP (Modern web compression)</option>
                      <option value="png">PNG (Lossless / transparency)</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {tool.id === 'resize-image' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, resizeMode: 'percent' }))}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      options.resizeMode === 'percent'
                        ? 'bg-[#8750ED] text-white'
                        : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                    }`}
                  >
                    By Percentage
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, resizeMode: 'pixels' }))}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      options.resizeMode === 'pixels'
                        ? 'bg-[#8750ED] text-white'
                        : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                    }`}
                  >
                    By Pixels
                  </button>
                  {sourceDims && (
                    <span className="text-xs text-[#5B4586] dark:text-[#DCC9FF] self-center tabular-nums">
                      Original: {sourceDims.w} × {sourceDims.h} px
                    </span>
                  )}
                </div>

                {options.resizeMode === 'percent' ? (
                  <div className="max-w-md">
                    <label className="block text-xs font-medium text-[#49366F] dark:text-[#DCC9FF] mb-1">
                      Scale: <span className="tabular-nums font-bold">{options.resizePercent}%</span>
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={5}
                      value={options.resizePercent}
                      onChange={(e) => setOptions((o) => ({ ...o, resizePercent: Number(e.target.value) }))}
                      className="w-full accent-[#8750ED]"
                    />
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Width (px)</label>
                      <input
                        type="number"
                        min={1}
                        max={8192}
                        value={options.resizeWidth}
                        onChange={(e) => setOptions((o) => ({ ...o, resizeWidth: Number(e.target.value) }))}
                        className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Height (px)</label>
                      <input
                        type="number"
                        min={1}
                        max={8192}
                        value={options.resizeHeight}
                        onChange={(e) => setOptions((o) => ({ ...o, resizeHeight: Number(e.target.value) }))}
                        className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium py-2">
                      <input
                        type="checkbox"
                        checked={options.lockAspect}
                        onChange={(e) => setOptions((o) => ({ ...o, lockAspect: e.target.checked }))}
                        className="accent-[#8750ED]"
                      />
                      <span>Lock aspect ratio</span>
                    </label>
                  </div>
                )}
              </div>
            )}

            {tool.id === 'crop-image' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(['1:1', '16:9', '4:3', '3:2', '9:16', 'free'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, cropPreset: preset }))}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        options.cropPreset === preset
                          ? 'bg-[#8750ED] text-white'
                          : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                      }`}
                    >
                      {preset === 'free' ? 'Custom Margins' : preset}
                    </button>
                  ))}
                </div>
                {options.cropPreset === 'free' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                      <div key={side}>
                        <label className="block text-xs capitalize text-[#49366F] dark:text-[#DCC9FF] mb-1">
                          {side}: <span className="tabular-nums">{options.cropMargins[side]}%</span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={40}
                          value={options.cropMargins[side]}
                          onChange={(e) =>
                            setOptions((o) => ({
                              ...o,
                              cropMargins: { ...o.cropMargins, [side]: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-[#8750ED]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tool.id === 'photo-editor' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {PHOTO_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, adjustments: preset.adj }))}
                      className="px-3 py-1.5 rounded-full bg-white dark:bg-[#34205F] hover:bg-[#8750ED] hover:text-white text-xs font-semibold border border-[#8750ED]/20 dark:border-[#A06AFF]/25 cursor-pointer transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, adjustments: DEFAULT_ADJUSTMENTS }))}
                    className="inline-flex items-center gap-1 text-xs text-[#5B4586] dark:text-[#DCC9FF] hover:underline ml-auto cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    { key: 'brightness', label: 'Brightness', min: 50, max: 150, unit: '%' },
                    { key: 'contrast', label: 'Contrast', min: 50, max: 150, unit: '%' },
                    { key: 'saturation', label: 'Saturation', min: 0, max: 200, unit: '%' },
                    { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, unit: '%' },
                    { key: 'sepia', label: 'Sepia', min: 0, max: 100, unit: '%' },
                    { key: 'blur', label: 'Blur', min: 0, max: 8, unit: 'px' },
                  ].map((slider) => {
                    const k = slider.key as keyof typeof options.adjustments;
                    return (
                      <div key={slider.key}>
                        <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">
                          {slider.label}: <span className="tabular-nums font-semibold">{options.adjustments[k]}{slider.unit}</span>
                        </label>
                        <input
                          type="range"
                          min={slider.min}
                          max={slider.max}
                          value={options.adjustments[k]}
                          onChange={(e) =>
                            setOptions((o) => ({
                              ...o,
                              adjustments: { ...o.adjustments, [k]: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-[#8750ED]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tool.id === 'rotate-image' && (
              <div className="flex flex-wrap items-center gap-2.5">
                {([0, 90, 180, 270] as const).map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, rotateDeg: deg }))}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      options.rotateDeg === deg
                        ? 'bg-[#8750ED] text-white'
                        : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{deg}°</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setOptions((o) => ({ ...o, flipH: !o.flipH }))}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    options.flipH
                      ? 'bg-[#8750ED] text-white'
                      : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>Flip Horizontal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOptions((o) => ({ ...o, flipV: !o.flipV }))}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    options.flipV
                      ? 'bg-[#8750ED] text-white'
                      : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                  }`}
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                  <span>Flip Vertical</span>
                </button>
              </div>
            )}

            {tool.id === 'watermark-image' && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Watermark Text</label>
                  <input
                    type="text"
                    value={options.watermarkText}
                    onChange={(e) => setOptions((o) => ({ ...o, watermarkText: e.target.value }))}
                    className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Position</label>
                  <select
                    value={options.watermarkPosition}
                    onChange={(e) =>
                      setOptions((o) => ({
                        ...o,
                        watermarkPosition: e.target.value as ImageProcessOptions['watermarkPosition'],
                      }))
                    }
                    className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3 py-2 text-sm"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="center">Center</option>
                    <option value="top-left">Top Left</option>
                    <option value="tiled">Diagonal Tiled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">
                    Opacity: <span className="tabular-nums">{Math.round(options.watermarkOpacity * 100)}%</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Watermark color"
                      value={options.watermarkColor}
                      onChange={(e) => setOptions((o) => ({ ...o, watermarkColor: e.target.value }))}
                      className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={options.watermarkOpacity}
                      onChange={(e) => setOptions((o) => ({ ...o, watermarkOpacity: Number(e.target.value) }))}
                      className="flex-1 accent-[#8750ED]"
                    />
                  </div>
                </div>
              </div>
            )}

            {tool.id === 'meme-generator' && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Top Caption</label>
                  <input
                    type="text"
                    value={options.memeTopText}
                    onChange={(e) => setOptions((o) => ({ ...o, memeTopText: e.target.value }))}
                    className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Bottom Caption</label>
                  <input
                    type="text"
                    value={options.memeBottomText}
                    onChange={(e) => setOptions((o) => ({ ...o, memeBottomText: e.target.value }))}
                    className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">
                    Text Scale: <span className="tabular-nums">{options.memeFontSize}</span>
                  </label>
                  <input
                    type="range"
                    min={24}
                    max={64}
                    value={options.memeFontSize}
                    onChange={(e) => setOptions((o) => ({ ...o, memeFontSize: Number(e.target.value) }))}
                    className="w-full accent-[#8750ED]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Text Color</label>
                  <input
                    type="color"
                    aria-label="Meme text color"
                    value={options.memeTextColor}
                    onChange={(e) => setOptions((o) => ({ ...o, memeTextColor: e.target.value }))}
                    className="w-full h-9 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            )}

            {tool.id === 'blur-face' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={options.blurMode}
                    onChange={(e) => setOptions((o) => ({ ...o, blurMode: e.target.value as 'blur' | 'pixelate' }))}
                    className="rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3 py-2 text-xs font-medium"
                  >
                    <option value="pixelate">Pixelate Mosaic</option>
                    <option value="blur">Smooth Blur</option>
                  </select>
                  <label className="flex items-center gap-2 text-xs">
                    <span>Strength:</span>
                    <input
                      type="range"
                      min={6}
                      max={32}
                      value={options.blurStrength}
                      onChange={(e) => setOptions((o) => ({ ...o, blurStrength: Number(e.target.value) }))}
                      className="w-24 accent-[#8750ED]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoDetectFaces}
                    disabled={!files[0]}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8750ED] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <ScanFace className="w-3.5 h-3.5" />
                    <span>Auto-Detect Faces</span>
                  </button>
                  {options.blurRegions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, blurRegions: [] }))}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-200 text-xs font-semibold cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Clear {options.blurRegions.length} region{options.blurRegions.length === 1 ? '' : 's'}</span>
                    </button>
                  )}
                </div>
                {detectStatus && (
                  <p className="text-xs text-[#5B4586] dark:text-[#DCC9FF]">{detectStatus}</p>
                )}
              </div>
            )}

            {tool.id === 'remove-background' && (
              <div className="grid sm:grid-cols-3 gap-4 items-center">
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">
                    Color Tolerance: <span className="tabular-nums font-semibold">{options.bgTolerance}</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={120}
                    value={options.bgTolerance}
                    onChange={(e) => setOptions((o) => ({ ...o, bgTolerance: Number(e.target.value) }))}
                    className="w-full accent-[#8750ED]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">
                    Edge Feathering: <span className="tabular-nums font-semibold">{options.bgFeather}</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={options.bgFeather}
                    onChange={(e) => setOptions((o) => ({ ...o, bgFeather: Number(e.target.value) }))}
                    className="w-full accent-[#8750ED]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!sourcePreviewUrl}
                    onClick={() => setEyedropperActive((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                      eyedropperActive
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-white border border-[#8750ED]/25'
                    }`}
                  >
                    <Pipette className="w-3.5 h-3.5" />
                    <span>{eyedropperActive ? 'Click image backdrop…' : 'Sample Color'}</span>
                  </button>
                  {options.bgSampleColor && (
                    <span
                      title="Sampled backdrop color"
                      className="w-7 h-7 rounded-lg border border-black/20 shrink-0"
                      style={{
                        backgroundColor: `rgb(${options.bgSampleColor.r}, ${options.bgSampleColor.g}, ${options.bgSampleColor.b})`,
                      }}
                    />
                  )}
                </div>
              </div>
            )}

            {tool.id === 'svg-to-png' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#49366F] dark:text-[#DCC9FF] mr-2">Raster Scale:</span>
                {([1, 2, 3, 4] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, svgScale: scale }))}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      options.svgScale === scale
                        ? 'bg-[#8750ED] text-white'
                        : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                    }`}
                  >
                    {scale}×
                  </button>
                ))}
              </div>
            )}

            {tool.id === 'image-upscaler' && (
              <div className="grid sm:grid-cols-2 gap-4 items-center">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#49366F] dark:text-[#DCC9FF] mr-1">Scale Factor:</span>
                  {([2, 4] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, upscaleFactor: f }))}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        options.upscaleFactor === f
                          ? 'bg-[#8750ED] text-white'
                          : 'bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#DCC9FF]'
                      }`}
                    >
                      {f}× Upscale
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">
                    Sharpening: <span className="tabular-nums">{Math.round(options.sharpenStrength * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={options.sharpenStrength}
                    onChange={(e) => setOptions((o) => ({ ...o, sharpenStrength: Number(e.target.value) }))}
                    className="w-full accent-[#8750ED]"
                  />
                </div>
              </div>
            )}

            {tool.id === 'image-enhancer' && (
              <div className="max-w-md">
                <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">
                  Enhancement Strength: <span className="tabular-nums font-semibold">{Math.round(options.enhanceStrength * 100)}%</span>
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={options.enhanceStrength}
                  onChange={(e) => setOptions((o) => ({ ...o, enhanceStrength: Number(e.target.value) }))}
                  className="w-full accent-[#8750ED]"
                />
              </div>
            )}

            {(tool.id === 'convert-to-jpg' || tool.id === 'png-to-jpg' || tool.id === 'webp-to-jpg') && (
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs">
                  <span>Transparent Matte Color:</span>
                  <input
                    type="color"
                    value={options.matteColor}
                    onChange={(e) => setOptions((o) => ({ ...o, matteColor: e.target.value }))}
                    className="w-8 h-8 rounded-lg cursor-pointer"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs flex-1 max-w-xs">
                  <span>Quality ({Math.round(options.quality * 100)}%):</span>
                  <input
                    type="range"
                    min={0.5}
                    max={1}
                    step={0.02}
                    value={options.quality}
                    onChange={(e) => setOptions((o) => ({ ...o, quality: Number(e.target.value) }))}
                    className="flex-1 accent-[#8750ED]"
                  />
                </label>
              </div>
            )}

            {tool.id === 'gif-convert' && showFormatPicker && (
              <div className="max-w-xs">
                <label className="block text-xs text-[#49366F] dark:text-[#DCC9FF] mb-1">Convert GIF Frame To</label>
                <select
                  value={options.outputFormat}
                  onChange={(e) => setOptions((o) => ({ ...o, outputFormat: e.target.value as OutputImageFormat }))}
                  className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3.5 py-2 text-sm"
                >
                  <option value="png">PNG (Lossless frame)</option>
                  <option value="jpeg">JPG</option>
                  <option value="webp">WEBP</option>
                </select>
              </div>
            )}
          </div>

          {/* Live Before / After Preview */}
          {(sourcePreviewUrl || primaryResult) && (
            <div className="grid md:grid-cols-2 gap-4">
              {sourcePreviewUrl && (
                <div className="rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-4 border border-[#8750ED]/20 dark:border-[#A06AFF]/25">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-bold">Original</span>
                    {files[0] && (
                      <span className="text-[#5B4586] dark:text-[#DCC9FF] tabular-nums">
                        {sourceDims ? `${sourceDims.w}×${sourceDims.h} · ` : ''}
                        {formatBytes(files[0].size)}
                      </span>
                    )}
                  </div>
                  <div
                    className={`relative rounded-xl overflow-hidden flex items-center justify-center min-h-[210px] max-h-[340px] select-none ${
                      eyedropperActive ? 'cursor-crosshair ring-2 ring-emerald-500' : tool.id === 'blur-face' ? 'cursor-crosshair' : ''
                    }`}
                    style={CHECKERBOARD_STYLE}
                    onPointerDown={handleBlurPointerDown}
                    onPointerMove={handleBlurPointerMove}
                    onPointerUp={handleBlurPointerUp}
                  >
                    <img
                      ref={previewImgRef}
                      src={sourcePreviewUrl}
                      alt="Original preview"
                      onClick={handleEyedropperClick}
                      draggable={false}
                      className="max-h-[320px] w-auto object-contain"
                      style={
                        tool.id === 'photo-editor'
                          ? {
                              filter: `brightness(${options.adjustments.brightness}%) contrast(${options.adjustments.contrast}%) saturate(${options.adjustments.saturation}%) grayscale(${options.adjustments.grayscale}%) sepia(${options.adjustments.sepia}%) blur(${options.adjustments.blur}px)`,
                            }
                          : undefined
                      }
                    />
                    {tool.id === 'blur-face' &&
                      [...options.blurRegions, ...(dragDraft ? [dragDraft] : [])].map((r) => (
                        <div
                          key={r.id}
                          style={{
                            left: `${r.x * 100}%`,
                            top: `${r.y * 100}%`,
                            width: `${r.width * 100}%`,
                            height: `${r.height * 100}%`,
                          }}
                          className="absolute border-2 border-amber-300 bg-amber-300/25 pointer-events-none"
                        />
                      ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-4 border border-[#8750ED]/20 dark:border-[#A06AFF]/25 flex flex-col">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold">Processed Preview</span>
                  {primaryResult && (
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold tabular-nums">
                      {primaryResult.width}×{primaryResult.height} · {formatBytes(primaryResult.outputBytes)}
                    </span>
                  )}
                </div>
                <div
                  className="flex-1 rounded-xl overflow-hidden flex items-center justify-center min-h-[210px] max-h-[340px]"
                  style={CHECKERBOARD_STYLE}
                >
                  {primaryResult ? (
                    <img
                      src={primaryResult.previewUrl}
                      alt="Processed output preview"
                      className="max-h-[320px] w-auto object-contain"
                    />
                  ) : (
                    <p className="text-xs text-[#5B4586] dark:text-[#DCC9FF] px-4 text-center">
                      Click <strong>Run {tool.name}</strong> below to generate and inspect your processed output.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-400/50 text-rose-800 dark:text-rose-100 px-4 py-3 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Batch Results List */}
          {results.length > 0 && (
            <div ref={resultSectionRef} className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-300/40 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                  <div>
                    <p className="font-display font-bold text-sm">
                      Processed {results.length} image{results.length === 1 ? '' : 's'}
                    </p>
                    <p className="text-xs text-emerald-800 dark:text-emerald-100 tabular-nums">
                      {formatBytes(totalInputBytes)} → {formatBytes(totalOutputBytes)}{' '}
                      {totalSavingsPct > 0
                        ? `(${totalSavingsPct}% smaller)`
                        : totalSavingsPct < 0
                        ? `(+${Math.abs(totalSavingsPct)}% larger)`
                        : '(same size)'}
                    </p>
                  </div>
                </div>
                {results.length > 1 ? (
                  <button
                    type="button"
                    onClick={handleDownloadAllZip}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Archive className="w-4 h-4" />
                    <span>Download All (ZIP)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(results[0].outputBlob, results[0].outputName)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download {results[0].outputName}</span>
                  </button>
                )}
              </div>

              {results.length > 1 && (
                <div className="divide-y divide-emerald-200 dark:divide-emerald-300/20 max-h-48 overflow-y-auto">
                  {results.map((r, idx) => {
                    const pct = computeSavingsPercent(r.originalBytes, r.outputBytes);
                    return (
                      <div key={`${r.outputName}-${idx}`} className="py-2 flex items-center justify-between gap-3 text-xs">
                        <span className="truncate font-medium">
                          {r.outputName}{' '}
                          <span className="text-emerald-800 dark:text-emerald-200 tabular-nums">
                            ({formatBytes(r.originalBytes)} → {formatBytes(r.outputBytes)}
                            {pct > 0 ? `, -${pct}%` : ''})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => triggerBlobDownload(r.outputBlob, r.outputName)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white dark:bg-[#34205F] text-[#34205F] dark:text-white font-semibold shrink-0 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Save</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="px-6 py-4 bg-[#F5F1FF] dark:bg-[#2A194E] border-t border-[#8750ED]/20 dark:border-[#A06AFF]/25 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#5B4586] dark:text-[#DCC9FF]">
            {files.length} file{files.length === 1 ? '' : 's'} queued · Max 25 MB each
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-[#49366F] dark:text-[#DCC9FF] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleProcess}
              disabled={isProcessing || files.length === 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#8750ED] hover:bg-[#6F3BD9] text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
            >
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{isProcessing ? 'Processing…' : `Run ${tool.name}`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
