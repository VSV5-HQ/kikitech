export type OutputImageFormat = 'jpeg' | 'png' | 'webp';

export interface Dimensions {
  width: number;
  height: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function formatToMime(format: OutputImageFormat): string {
  if (format === 'png') return 'image/png';
  if (format === 'webp') return 'image/webp';
  return 'image/jpeg';
}

export function formatToExtension(format: OutputImageFormat): string {
  if (format === 'png') return 'png';
  if (format === 'webp') return 'webp';
  return 'jpg';
}

export function swapFileExtension(fileName: string, newExt: string, suffix = ''): string {
  const cleanExt = newExt.replace(/^\.+/, '').toLowerCase();
  const base = (fileName || 'image').replace(/\.[^.]+$/, '') || 'image';
  return `${base}${suffix}.${cleanExt}`;
}

export function computeResizedDimensions(
  srcWidth: number,
  srcHeight: number,
  options: {
    mode: 'pixels' | 'percent';
    width?: number;
    height?: number;
    percent?: number;
    lockAspect?: boolean;
  },
): Dimensions {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));

  if (options.mode === 'percent') {
    const pct = Math.max(5, Math.min(400, Number(options.percent || 100))) / 100;
    return {
      width: Math.max(1, Math.round(safeW * pct)),
      height: Math.max(1, Math.round(safeH * pct)),
    };
  }

  const targetW = options.width && options.width > 0 ? Math.round(options.width) : undefined;
  const targetH = options.height && options.height > 0 ? Math.round(options.height) : undefined;
  const lock = options.lockAspect !== false;

  if (targetW && targetH) {
    if (!lock) {
      return {
        width: Math.max(1, Math.min(8192, targetW)),
        height: Math.max(1, Math.min(8192, targetH)),
      };
    }
    const scale = Math.min(targetW / safeW, targetH / safeH);
    return {
      width: Math.max(1, Math.min(8192, Math.round(safeW * scale))),
      height: Math.max(1, Math.min(8192, Math.round(safeH * scale))),
    };
  }

  if (targetW) {
    const width = Math.max(1, Math.min(8192, targetW));
    const height = lock ? Math.max(1, Math.round((width / safeW) * safeH)) : safeH;
    return { width, height };
  }

  if (targetH) {
    const height = Math.max(1, Math.min(8192, targetH));
    const width = lock ? Math.max(1, Math.round((height / safeH) * safeW)) : safeW;
    return { width, height };
  }

  return { width: safeW, height: safeH };
}

export function computeAspectCropRect(
  srcWidth: number,
  srcHeight: number,
  preset: 'free' | '1:1' | '16:9' | '4:3' | '3:2' | '9:16',
  marginsPct?: { top: number; right: number; bottom: number; left: number },
): CropRect {
  const safeW = Math.max(1, srcWidth);
  const safeH = Math.max(1, srcHeight);

  if (preset === 'free' && marginsPct) {
    const l = Math.max(0, Math.min(45, marginsPct.left)) / 100;
    const r = Math.max(0, Math.min(45, marginsPct.right)) / 100;
    const t = Math.max(0, Math.min(45, marginsPct.top)) / 100;
    const b = Math.max(0, Math.min(45, marginsPct.bottom)) / 100;
    const x = Math.round(safeW * l);
    const y = Math.round(safeH * t);
    return {
      x,
      y,
      width: Math.max(1, Math.round(safeW * (1 - l - r))),
      height: Math.max(1, Math.round(safeH * (1 - t - b))),
    };
  }

  const ratios: Record<string, number> = {
    '1:1': 1,
    '16:9': 16 / 9,
    '4:3': 4 / 3,
    '3:2': 3 / 2,
    '9:16': 9 / 16,
  };
  const targetRatio = ratios[preset];
  if (!targetRatio) {
    return { x: 0, y: 0, width: safeW, height: safeH };
  }

  const currentRatio = safeW / safeH;
  if (currentRatio > targetRatio) {
    const width = Math.max(1, Math.round(safeH * targetRatio));
    return { x: Math.round((safeW - width) / 2), y: 0, width, height: safeH };
  }
  const height = Math.max(1, Math.round(safeW / targetRatio));
  return { x: 0, y: Math.round((safeH - height) / 2), width: safeW, height };
}

export function colorDistance(a: RgbColor, b: RgbColor): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function computeSavingsPercent(originalBytes: number, processedBytes: number): number {
  if (originalBytes <= 0) return 0;
  return Math.round(((originalBytes - processedBytes) / originalBytes) * 100);
}

export function pagesTextToMarkdown(title: string, pages: string[]): string {
  const cleanTitle = (title || 'Document').replace(/\.pdf$/i, '').trim() || 'Document';
  const sections: string[] = [`# ${cleanTitle}`];

  pages.forEach((pageText, idx) => {
    sections.push(`\n## Page ${idx + 1}\n`);
    const lines = pageText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      sections.push('*(No selectable text on this page. Use OCR PDF for scanned pages.)*');
      return;
    }

    for (const line of lines) {
      if (line.includes('|')) {
        const cols = line.split('|').map((c) => c.trim()).filter(Boolean);
        sections.push(`| ${cols.join(' | ')} |`);
      } else if (/^[-•*]\s+/.test(line)) {
        sections.push(`- ${line.replace(/^[-•*]\s+/, '')}`);
      } else if (line.length < 70 && /^[A-Z][A-Za-z0-9\s:—–-]+$/.test(line) && !line.endsWith('.')) {
        sections.push(`### ${line}`);
      } else {
        sections.push(line);
      }
    }
  });

  return sections.join('\n').trim() + '\n';
}

export function stripHtmlToBlocks(html: string): string[] {
  const cleaned = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return cleaned
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function hexToRgbTuple(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return {
    r: Number.isNaN(r) ? 255 : Math.max(0, Math.min(255, r)),
    g: Number.isNaN(g) ? 255 : Math.max(0, Math.min(255, g)),
    b: Number.isNaN(b) ? 255 : Math.max(0, Math.min(255, b)),
  };
}
