import JSZip from 'jszip';
import {
  OutputImageFormat,
  RgbColor,
  colorDistance,
  computeAspectCropRect,
  computeResizedDimensions,
  formatToExtension,
  formatToMime,
  hexToRgbTuple,
  swapFileExtension,
} from '../utils/imageHelpers';

export interface BlurRegion {
  id: string;
  // Normalized coordinates (0..1)
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhotoAdjustments {
  brightness: number; // 50..150 (100 = normal)
  contrast: number; // 50..150
  saturation: number; // 0..200
  grayscale: number; // 0..100
  sepia: number; // 0..100
  blur: number; // 0..10 px
}

export interface ImageProcessOptions {
  toolId: string;
  outputFormat: OutputImageFormat;
  quality: number; // 0.1..1.0
  matteColor: string;
  // Resize
  resizeMode: 'pixels' | 'percent';
  resizeWidth: number;
  resizeHeight: number;
  resizePercent: number;
  lockAspect: boolean;
  // Crop
  cropPreset: 'free' | '1:1' | '16:9' | '4:3' | '3:2' | '9:16';
  cropMargins: { top: number; right: number; bottom: number; left: number };
  // Rotate/Flip
  rotateDeg: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  // Photo editor
  adjustments: PhotoAdjustments;
  // Watermark
  watermarkText: string;
  watermarkColor: string;
  watermarkOpacity: number;
  watermarkPosition: 'center' | 'bottom-right' | 'top-left' | 'tiled';
  // Meme
  memeTopText: string;
  memeBottomText: string;
  memeFontSize: number;
  memeTextColor: string;
  // Blur face / privacy
  blurRegions: BlurRegion[];
  blurMode: 'blur' | 'pixelate';
  blurStrength: number;
  // SVG scale
  svgScale: 1 | 2 | 3 | 4;
  // Background removal
  bgTolerance: number; // 10..120
  bgFeather: number; // 0..40
  bgSampleColor: RgbColor | null;
  // Upscale
  upscaleFactor: 2 | 4;
  sharpenStrength: number; // 0..1
  // Auto Enhance
  enhanceStrength: number; // 0..1
}

export interface ProcessedImageResult {
  originalName: string;
  originalBytes: number;
  outputName: string;
  outputBlob: Blob;
  outputBytes: number;
  width: number;
  height: number;
  previewUrl: string;
}

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
  blur: 0,
};

export const DEFAULT_IMAGE_OPTIONS: ImageProcessOptions = {
  toolId: 'compress-image',
  outputFormat: 'jpeg',
  quality: 0.8,
  matteColor: '#FFFFFF',
  resizeMode: 'percent',
  resizeWidth: 1200,
  resizeHeight: 800,
  resizePercent: 75,
  lockAspect: true,
  cropPreset: '1:1',
  cropMargins: { top: 10, right: 10, bottom: 10, left: 10 },
  rotateDeg: 90,
  flipH: false,
  flipV: false,
  adjustments: DEFAULT_ADJUSTMENTS,
  watermarkText: 'KiKi Tech',
  watermarkColor: '#FFFFFF',
  watermarkOpacity: 0.45,
  watermarkPosition: 'bottom-right',
  memeTopText: 'WHEN ALL YOUR PDFS',
  memeBottomText: 'FINALLY WORK IN ONE PLACE',
  memeFontSize: 42,
  memeTextColor: '#FFFFFF',
  blurRegions: [],
  blurMode: 'pixelate',
  blurStrength: 18,
  svgScale: 2,
  bgTolerance: 42,
  bgFeather: 16,
  bgSampleColor: null,
  upscaleFactor: 2,
  sharpenStrength: 0.45,
  enhanceStrength: 0.7,
};

export async function loadImageElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to decode image "${file.name}".`));
      el.src = url;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Browser failed to encode the processed image.'));
        else resolve(blob);
      },
      mime,
      mime === 'image/png' ? undefined : Math.max(0.1, Math.min(1, quality)),
    );
  });
}

function applyUnsharpMask(ctx: CanvasRenderingContext2D, width: number, height: number, amount: number) {
  if (amount <= 0 || width * height > 12_000_000) return;
  const src = ctx.getImageData(0, 0, width, height);
  const out = ctx.createImageData(width, height);
  const d = src.data;
  const o = out.data;

  // 3x3 sharpening kernel blended with original by `amount`
  const k = Math.min(1, Math.max(0, amount)) * 0.65;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        o[idx] = d[idx];
        o[idx + 1] = d[idx + 1];
        o[idx + 2] = d[idx + 2];
        o[idx + 3] = d[idx + 3];
        continue;
      }
      for (let c = 0; c < 3; c++) {
        const center = d[idx + c];
        const neighbors =
          (d[idx - 4 + c] +
            d[idx + 4 + c] +
            d[idx - width * 4 + c] +
            d[idx + width * 4 + c]) /
          4;
        const sharpened = center + (center - neighbors) * k;
        o[idx + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
      }
      o[idx + 3] = d[idx + 3];
    }
  }
  ctx.putImageData(out, 0, 0);
}

function applyAutoEnhance(ctx: CanvasRenderingContext2D, width: number, height: number, strength: number) {
  if (strength <= 0) return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  // Sample percentile min/max luminance for auto-levels stretch
  const hist = new Uint32Array(256);
  const stride = Math.max(1, Math.floor((width * height) / 50000));
  let count = 0;
  for (let i = 0; i < d.length; i += 4 * stride) {
    const lum = Math.min(255, Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]));
    hist[lum] += 1;
    count += 1;
  }

  let low = 0;
  let high = 255;
  let acc = 0;
  const lowCut = count * 0.015;
  const highCut = count * 0.985;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc < lowCut) low = i;
    if (acc >= highCut) {
      high = i;
      break;
    }
  }
  const span = Math.max(32, high - low);
  const s = Math.max(0, Math.min(1, strength));
  const vib = 1 + 0.18 * s;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    const sr = Math.max(0, Math.min(255, ((r - low) / span) * 255));
    const sg = Math.max(0, Math.min(255, ((g - low) / span) * 255));
    const sb = Math.max(0, Math.min(255, ((b - low) / span) * 255));

    r = r * (1 - s * 0.75) + sr * (s * 0.75);
    g = g * (1 - s * 0.75) + sg * (s * 0.75);
    b = b * (1 - s * 0.75) + sb * (s * 0.75);

    const avg = (r + g + b) / 3;
    d[i] = Math.max(0, Math.min(255, Math.round(avg + (r - avg) * vib)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(avg + (g - avg) * vib)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(avg + (b - avg) * vib)));
  }

  ctx.putImageData(imgData, 0, 0);
  if (s >= 0.35) {
    applyUnsharpMask(ctx, width, height, 0.35 * s);
  }
}

function applySmartBackgroundRemoval(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tolerance: number,
  feather: number,
  sampleOverride: RgbColor | null,
) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  // Sample average corner pixels unless user explicitly clicked a backdrop pixel
  const readPx = (x: number, y: number): RgbColor => {
    const i = (y * width + x) * 4;
    return { r: d[i], g: d[i + 1], b: d[i + 2] };
  };

  let target: RgbColor;
  if (sampleOverride) {
    target = sampleOverride;
  } else {
    const corners = [
      readPx(0, 0),
      readPx(width - 1, 0),
      readPx(0, height - 1),
      readPx(width - 1, height - 1),
    ];
    target = {
      r: Math.round(corners.reduce((s, c) => s + c.r, 0) / 4),
      g: Math.round(corners.reduce((s, c) => s + c.g, 0) / 4),
      b: Math.round(corners.reduce((s, c) => s + c.b, 0) / 4),
    };
  }

  // Edge-connected flood fill so matching interior foreground colors are preserved
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];
  const hardLimit = Math.max(8, tolerance);
  const softLimit = hardLimit + Math.max(0, feather);

  const enqueue = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    visited[p] = 1;
    stack.push(p);
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (stack.length > 0) {
    const p = stack.pop()!;
    const i = p * 4;
    const dist = colorDistance({ r: d[i], g: d[i + 1], b: d[i + 2] }, target);

    if (dist <= hardLimit) {
      d[i + 3] = 0;
      const x = p % width;
      const y = (p - x) / width;
      enqueue(x + 1, y);
      enqueue(x - 1, y);
      enqueue(x, y + 1);
      enqueue(x, y - 1);
    } else if (dist <= softLimit && feather > 0) {
      const alphaFactor = (dist - hardLimit) / Math.max(1, softLimit - hardLimit);
      d[i + 3] = Math.round(d[i + 3] * alphaFactor);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  color: string,
  opacity: number,
  position: ImageProcessOptions['watermarkPosition'],
) {
  const clean = text.trim();
  if (!clean) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity));
  ctx.fillStyle = color || '#FFFFFF';
  const fontSize = Math.max(16, Math.round(Math.min(width, height) * 0.055));
  ctx.font = `700 ${fontSize}px sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 6;

  if (position === 'tiled') {
    ctx.rotate(-Math.PI / 6);
    const stepX = Math.max(180, fontSize * clean.length * 0.85);
    const stepY = Math.max(120, fontSize * 3.2);
    for (let y = -height; y < height * 2; y += stepY) {
      for (let x = -width; x < width * 2; x += stepX) {
        ctx.fillText(clean, x, y);
      }
    }
  } else if (position === 'center') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, width / 2, height / 2);
  } else if (position === 'top-left') {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(clean, Math.round(fontSize * 0.7), Math.round(fontSize * 0.6));
  } else {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(clean, width - Math.round(fontSize * 0.7), height - Math.round(fontSize * 0.6));
  }
  ctx.restore();
}

function drawMemeText(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  topText: string,
  bottomText: string,
  fontSize: number,
  fillColor: string,
) {
  const scaledSize = Math.max(20, Math.round((fontSize / 42) * Math.min(width, height) * 0.1));
  ctx.save();
  ctx.font = `900 ${scaledSize}px Impact, "Outfit", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = fillColor || '#FFFFFF';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = Math.max(3, Math.round(scaledSize * 0.12));
  ctx.lineJoin = 'round';

  const drawWrapped = (raw: string, startY: number, fromBottom: boolean) => {
    const upper = raw.trim().toUpperCase();
    if (!upper) return;
    const words = upper.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    const maxW = width * 0.9;
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width > maxW && current) {
        lines.push(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);

    lines.forEach((line, idx) => {
      const y = fromBottom
        ? startY - (lines.length - 1 - idx) * scaledSize * 1.12
        : startY + idx * scaledSize * 1.12;
      ctx.strokeText(line, width / 2, y);
      ctx.fillText(line, width / 2, y);
    });
  };

  ctx.textBaseline = 'top';
  drawWrapped(topText, Math.round(scaledSize * 0.35), false);
  ctx.textBaseline = 'bottom';
  drawWrapped(bottomText, height - Math.round(scaledSize * 0.35), true);
  ctx.restore();
}

function applyBlurRegions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  regions: BlurRegion[],
  mode: 'blur' | 'pixelate',
  strength: number,
) {
  if (regions.length === 0) return;
  for (const r of regions) {
    const rx = Math.max(0, Math.round(r.x * width));
    const ry = Math.max(0, Math.round(r.y * height));
    const rw = Math.max(4, Math.min(width - rx, Math.round(r.width * width)));
    const rh = Math.max(4, Math.min(height - ry, Math.round(r.height * height)));

    const off = document.createElement('canvas');
    if (mode === 'pixelate') {
      const block = Math.max(4, Math.min(40, Math.round(strength)));
      off.width = Math.max(1, Math.round(rw / block));
      off.height = Math.max(1, Math.round(rh / block));
      const octx = off.getContext('2d')!;
      octx.drawImage(ctx.canvas, rx, ry, rw, rh, 0, 0, off.width, off.height);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, off.width, off.height, rx, ry, rw, rh);
      ctx.restore();
    } else {
      off.width = rw;
      off.height = rh;
      const octx = off.getContext('2d')!;
      octx.filter = `blur(${Math.max(4, Math.round(strength))}px)`;
      octx.drawImage(ctx.canvas, rx, ry, rw, rh, 0, 0, rw, rh);
      ctx.drawImage(off, rx, ry);
    }
  }
}

export async function processSingleImage(
  file: File,
  options: ImageProcessOptions,
): Promise<ProcessedImageResult> {
  const img = await loadImageElement(file);
  const srcW = Math.max(1, img.naturalWidth || img.width || 800);
  const srcH = Math.max(1, img.naturalHeight || img.height || 600);

  let outFormat: OutputImageFormat = options.outputFormat;
  if (options.toolId === 'convert-to-jpg' || options.toolId === 'png-to-jpg' || options.toolId === 'webp-to-jpg') {
    outFormat = 'jpeg';
  } else if (options.toolId === 'jpg-to-png' || options.toolId === 'remove-background' || options.toolId === 'meme-generator') {
    outFormat = 'png';
  } else if (options.toolId === 'jpg-to-webp') {
    outFormat = 'webp';
  }

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  let dw = srcW;
  let dh = srcH;

  if (options.toolId === 'crop-image') {
    const rect = computeAspectCropRect(srcW, srcH, options.cropPreset, options.cropMargins);
    sx = rect.x;
    sy = rect.y;
    sw = rect.width;
    sh = rect.height;
    dw = sw;
    dh = sh;
  } else if (options.toolId === 'resize-image') {
    const dim = computeResizedDimensions(srcW, srcH, {
      mode: options.resizeMode,
      width: options.resizeWidth,
      height: options.resizeHeight,
      percent: options.resizePercent,
      lockAspect: options.lockAspect,
    });
    dw = dim.width;
    dh = dim.height;
  } else if (options.toolId === 'svg-to-png') {
    const scale = options.svgScale || 2;
    dw = Math.min(4096, Math.round(srcW * scale));
    dh = Math.min(4096, Math.round(srcH * scale));
  } else if (options.toolId === 'image-upscaler') {
    const factor = options.upscaleFactor || 2;
    dw = Math.min(4096, Math.round(srcW * factor));
    dh = Math.min(4096, Math.round(srcH * factor));
  }

  const rotated = options.toolId === 'rotate-image' && (options.rotateDeg === 90 || options.rotateDeg === 270);
  const canvasW = rotated ? dh : dw;
  const canvasH = rotated ? dw : dh;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, canvasW);
  canvas.height = Math.max(1, canvasH);
  const ctx = canvas.getContext('2d')!;

  if (outFormat === 'jpeg') {
    const rgb = hexToRgbTuple(options.matteColor || '#FFFFFF');
    ctx.fillStyle = `rgb(${rgb.r},${rgb.g},${rgb.b})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (options.toolId === 'photo-editor') {
    const a = options.adjustments;
    ctx.filter = `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%) grayscale(${a.grayscale}%) sepia(${a.sepia}%) blur(${a.blur}px)`;
  }

  if (options.toolId === 'rotate-image') {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((options.rotateDeg * Math.PI) / 180);
    ctx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1);
    ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  }
  ctx.restore();

  if (options.toolId === 'watermark-image') {
    drawWatermark(
      ctx,
      canvas.width,
      canvas.height,
      options.watermarkText,
      options.watermarkColor,
      options.watermarkOpacity,
      options.watermarkPosition,
    );
  } else if (options.toolId === 'meme-generator') {
    drawMemeText(
      ctx,
      canvas.width,
      canvas.height,
      options.memeTopText,
      options.memeBottomText,
      options.memeFontSize,
      options.memeTextColor,
    );
  } else if (options.toolId === 'blur-face') {
    applyBlurRegions(ctx, canvas.width, canvas.height, options.blurRegions, options.blurMode, options.blurStrength);
  } else if (options.toolId === 'remove-background') {
    applySmartBackgroundRemoval(
      ctx,
      canvas.width,
      canvas.height,
      options.bgTolerance,
      options.bgFeather,
      options.bgSampleColor,
    );
  } else if (options.toolId === 'image-upscaler') {
    applyUnsharpMask(ctx, canvas.width, canvas.height, options.sharpenStrength);
  } else if (options.toolId === 'image-enhancer') {
    applyAutoEnhance(ctx, canvas.width, canvas.height, options.enhanceStrength);
  }

  const mime = formatToMime(outFormat);
  const outputBlob = await canvasToBlob(canvas, mime, options.quality);
  const ext = formatToExtension(outFormat);
  const suffixMap: Record<string, string> = {
    'compress-image': '_compressed',
    'resize-image': `_${canvas.width}x${canvas.height}`,
    'crop-image': '_cropped',
    'photo-editor': '_edited',
    'rotate-image': '_rotated',
    'watermark-image': '_watermarked',
    'meme-generator': '_meme',
    'blur-face': '_privacy',
    'remove-background': '_cutout',
    'image-upscaler': `_${options.upscaleFactor}x`,
    'image-enhancer': '_enhanced',
  };
  const outputName = swapFileExtension(file.name, ext, suffixMap[options.toolId] || '');
  const previewUrl = URL.createObjectURL(outputBlob);

  return {
    originalName: file.name,
    originalBytes: file.size,
    outputName,
    outputBlob,
    outputBytes: outputBlob.size,
    width: canvas.width,
    height: canvas.height,
    previewUrl,
  };
}

export async function packageImagesAsZip(results: ProcessedImageResult[], zipName = 'KiKi_Images.zip'): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  for (const item of results) {
    let name = item.outputName;
    if (usedNames.has(name)) {
      const extIdx = name.lastIndexOf('.');
      const stem = extIdx > 0 ? name.slice(0, extIdx) : name;
      const ext = extIdx > 0 ? name.slice(extIdx) : '';
      let n = 2;
      while (usedNames.has(`${stem}_${n}${ext}`)) n += 1;
      name = `${stem}_${n}${ext}`;
    }
    usedNames.add(name);
    zip.file(name, item.outputBlob);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, filename: zipName };
}

export async function detectFacesIfSupported(file: File): Promise<BlurRegion[] | null> {
  if (typeof window === 'undefined' || !('FaceDetector' in window)) {
    return null;
  }
  try {
    const DetectorCtor = (window as unknown as {
      FaceDetector: new (opts?: { fastMode?: boolean }) => {
        detect: (img: ImageBitmap | HTMLImageElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
      };
    }).FaceDetector;
    const detector = new DetectorCtor({ fastMode: true });
    const img = await loadImageElement(file);
    const faces = await detector.detect(img);
    const w = Math.max(1, img.naturalWidth || img.width);
    const h = Math.max(1, img.naturalHeight || img.height);
    return faces.map((f, idx) => ({
      id: `face-${Date.now()}-${idx}`,
      x: Math.max(0, f.boundingBox.x / w),
      y: Math.max(0, f.boundingBox.y / h),
      width: Math.min(1, f.boundingBox.width / w),
      height: Math.min(1, f.boundingBox.height / h),
    }));
  } catch {
    return null;
  }
}

export async function createSampleStudioPhoto(variant: 'portrait' | 'svg' = 'portrait'): Promise<File> {
  if (variant === 'svg') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#8750ED"/>
          <stop offset="100%" stop-color="#34205F"/>
        </linearGradient>
      </defs>
      <rect width="600" height="400" rx="36" fill="url(#g)"/>
      <circle cx="300" cy="175" r="88" fill="#FFFFFF" fill-opacity="0.18"/>
      <polygon points="300,115 348,175 300,235 252,175" fill="#FFFFFF"/>
      <text x="300" y="310" font-family="sans-serif" font-weight="700" font-size="36" fill="#FFFFFF" text-anchor="middle">KiKi Tech Vector</text>
      <text x="300" y="348" font-family="sans-serif" font-size="18" fill="#F0E6FF" text-anchor="middle">Crisp SVG Sample Artwork</text>
    </svg>`;
    return new File([svg], 'KiKi_Sample_Vector.svg', { type: 'image/svg+xml' });
  }

  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 600;
  const ctx = canvas.getContext('2d')!;

  // Clean light studio background so Remove Background demonstrates cleanly
  ctx.fillStyle = '#F7F5FF';
  ctx.fillRect(0, 0, 900, 600);

  // Vibrant lavender geometric emblem + studio badge in center
  const grad = ctx.createLinearGradient(250, 100, 650, 500);
  grad.addColorStop(0, '#8750ED');
  grad.addColorStop(1, '#34205F');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(450, 300, 175, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KiKi', 450, 290);
  ctx.font = '600 28px sans-serif';
  ctx.fillStyle = '#DCC9FF';
  ctx.fillText('Studio Sample', 450, 342);

  const blob = await canvasToBlob(canvas, 'image/png', 0.92);
  return new File([blob], 'KiKi_Studio_Sample.png', { type: 'image/png' });
}
