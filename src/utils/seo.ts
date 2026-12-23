import { CATEGORY_LABELS, DOCUMENT_TOOLS, findToolById } from './toolCatalog';

export type LegalPageId = 'about' | 'contact' | 'privacy' | 'terms' | 'cookies' | 'data-retention';

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'tool'; toolId: string }
  | { kind: 'workspace'; mode: 'word' | 'excel' | 'powerpoint' }
  | { kind: 'legal'; page: LegalPageId };

export const FEATURED_SEO_TOOL_IDS = [
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'pdf-to-word',
  'word-to-pdf',
  'ocr-pdf',
  'edit-pdf',
  'protect-pdf',
  'pdf-to-excel',
  'images-to-pdf',
  'add-signatures',
  'redact-pdf',
  'compress-image',
  'remove-background',
  'resize-image',
  'image-upscaler',
  'ai-pdf-chat',
  'ai-summarizer',
] as const;

export const LEGAL_PAGE_META: Record<
  LegalPageId,
  { title: string; description: string; heading: string }
> = {
  about: {
    title: 'About Us — KiKi Tech AI Document Platform',
    description:
      'Learn about KiKi Tech, our Scholar Bunny assistant KiKi AI, and our mission to make PDF editing and Office workflows fast, clear, and accessible.',
    heading: 'About KiKi Tech',
  },
  contact: {
    title: 'Contact Us — KiKi Tech Support & Inquiries',
    description:
      'Reach out to the KiKi Tech team for support, bug reports, accessibility feedback, or partnership inquiries.',
    heading: 'Contact Us',
  },
  privacy: {
    title: 'Privacy Policy — KiKi Tech',
    description:
      'Read how KiKi Tech handles account data, browser-side file processing, optional AI requests, cookies, and your privacy rights.',
    heading: 'Privacy Policy',
  },
  terms: {
    title: 'Terms of Service — KiKi Tech',
    description:
      'Review the Terms of Service governing access to KiKi Tech online PDF tools, Office document suites, and KiKi AI.',
    heading: 'Terms of Service',
  },
  cookies: {
    title: 'Cookie Policy — KiKi Tech',
    description:
      'Understand essential storage, authentication tokens, and consent-based analytics cookies used by KiKi Tech.',
    heading: 'Cookie Policy',
  },
  'data-retention': {
    title: 'File Processing & Data Retention Policy — KiKi Tech',
    description:
      'Detailed transparency on browser-side document processing, temporary server memory inspection, and cloud document retention.',
    heading: 'File Processing & Data Retention Policy',
  },
};

export function parseAppRoute(pathname: string): AppRoute {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';

  if (clean === '/') return { kind: 'home' };

  if (clean === '/workspace/word') return { kind: 'workspace', mode: 'word' };
  if (clean === '/workspace/excel') return { kind: 'workspace', mode: 'excel' };
  if (clean === '/workspace/powerpoint') return { kind: 'workspace', mode: 'powerpoint' };

  const legalKey = clean.slice(1) as LegalPageId;
  if (legalKey in LEGAL_PAGE_META) {
    return { kind: 'legal', page: legalKey };
  }

  if (clean.startsWith('/tools/')) {
    const slug = clean.slice('/tools/'.length).trim().toLowerCase();
    const matched = findToolById(slug);
    if (matched) {
      if (matched.workspaceMode) {
        return { kind: 'workspace', mode: matched.workspaceMode };
      }
      return { kind: 'tool', toolId: matched.id };
    }
  }

  return { kind: 'home' };
}

export function routeToPath(route: AppRoute): string {
  switch (route.kind) {
    case 'home':
      return '/';
    case 'tool':
      return `/tools/${route.toolId}`;
    case 'workspace':
      return `/workspace/${route.mode}`;
    case 'legal':
      return `/${route.page}`;
  }
}

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'article';
  structuredData: Record<string, unknown>;
}

export function getSeoMetadataForRoute(route: AppRoute, origin: string): SeoMetadata {
  const baseOrigin = origin.replace(/\/+$/, '') || 'https://kikitech.pages.dev';

  if (route.kind === 'tool') {
    const tool = findToolById(route.toolId) || DOCUMENT_TOOLS[0];
    const cat = CATEGORY_LABELS[tool.category];
    const canonicalUrl = `${baseOrigin}/tools/${tool.id}`;
    return {
      title: `${tool.name} Online Free — KiKi Tech`,
      description: `${tool.shortDesc} Process ${tool.accepts} into ${tool.outputFormat} right in your browser with step-by-step guidance from KiKi AI.`,
      canonicalUrl,
      ogType: 'article',
      structuredData: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'SoftwareApplication',
            name: `${tool.name} — KiKi Tech`,
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Any (Web Browser)',
            url: canonicalUrl,
            description: tool.shortDesc,
            featureList: `${cat.title}: ${tool.accepts} to ${tool.outputFormat}`,
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
          {
            '@type': 'HowTo',
            name: `How to use ${tool.name} on KiKi Tech`,
            step: tool.steps.map((text, idx) => ({
              '@type': 'HowToStep',
              position: idx + 1,
              text,
            })),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'KiKi Tech Home', item: `${baseOrigin}/` },
              { '@type': 'ListItem', position: 2, name: cat.title, item: `${baseOrigin}/#tools-section` },
              { '@type': 'ListItem', position: 3, name: tool.name, item: canonicalUrl },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: `Does ${tool.name} process files privately?`,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text:
                    tool.processingMode === 'server-ai'
                      ? `${tool.name} parses your file locally first and sends only the extracted text or prompt you submit to the KiKi AI server endpoint.`
                      : `${tool.name} processes ${tool.accepts} files directly inside your browser memory so your files stay on your device.`,
                },
              },
              {
                '@type': 'Question',
                name: `What formats does ${tool.name} support?`,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: `Input: ${tool.accepts}. Output: ${tool.outputFormat}.`,
                },
              },
            ],
          },
        ],
      },
    };
  }

  if (route.kind === 'workspace') {
    const labelMap = {
      word: 'Online Word Document Editor (.DOCX & PDF)',
      excel: 'Online Excel Spreadsheet Editor (.XLSX & Formulas)',
      powerpoint: 'Online PowerPoint Slide Editor (.PPTX & PDF)',
    };
    const canonicalUrl = `${baseOrigin}/workspace/${route.mode}`;
    return {
      title: `${labelMap[route.mode]} — KiKi Tech`,
      description: `Create, edit, format, and export ${route.mode.toUpperCase()} documents directly in your browser with KiKi AI writing assistance.`,
      canonicalUrl,
      ogType: 'website',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `KiKi Tech ${labelMap[route.mode]}`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Any (Web Browser)',
        url: canonicalUrl,
      },
    };
  }

  if (route.kind === 'legal') {
    const info = LEGAL_PAGE_META[route.page];
    const canonicalUrl = `${baseOrigin}/${route.page}`;
    return {
      title: info.title,
      description: info.description,
      canonicalUrl,
      ogType: 'article',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: info.heading,
        url: canonicalUrl,
        description: info.description,
      },
    };
  }

  return {
    title: 'KiKi Tech – Free Online PDF, Word, Excel & PowerPoint Tools',
    description:
      'Edit PDFs, merge, split, compress, OCR scanned files, and edit Word, Excel, and PowerPoint documents in your browser with KiKi AI.',
    canonicalUrl: `${baseOrigin}/`,
    ogType: 'website',
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'KiKi Tech',
      alternateName: 'KiKi Tech Document Platform',
      applicationCategory: 'ProductivityApplication',
      operatingSystem: 'Any (Web Browser)',
      url: `${baseOrigin}/`,
      description:
        'Browser-powered PDF tools, Word/Excel/PowerPoint document editors, and KiKi AI scholar assistant.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applySeoMetadata(meta: SeoMetadata, gscVerificationToken?: string) {
  if (typeof document === 'undefined') return;

  document.title = meta.title;
  upsertMeta('name', 'robots', 'index, follow');
  upsertMeta('name', 'description', meta.description);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:type', meta.ogType);
  upsertMeta('property', 'og:url', meta.canonicalUrl);
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);

  if (
    gscVerificationToken &&
    gscVerificationToken.trim() &&
    !document.head.querySelector('meta[name="google-site-verification"]')
  ) {
    upsertMeta('name', 'google-site-verification', gscVerificationToken.trim());
  }

  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', meta.canonicalUrl);

  let ldScript = document.getElementById('kiki-json-ld') as HTMLScriptElement | null;
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.id = 'kiki-json-ld';
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }
  ldScript.textContent = JSON.stringify(meta.structuredData);
}
