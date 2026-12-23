import React, { useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Crop,
  Eraser,
  EyeOff,
  FileCheck2,
  FileCode2,
  FileDiff,
  FileImage,
  FileLock2,
  FileMinus2,
  FilePenLine,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Highlighter,
  Image as ImageIcon,
  Languages,
  Layers,
  Link2,
  Lock,
  Maximize2,
  Menu,
  MessageSquarePlus,
  MessageSquareText,
  Minimize2,
  Moon,
  PenTool,
  Presentation,
  RotateCw,
  ScanText,
  Scissors,
  Search,
  Shapes,
  ShieldAlert,
  Sliders,
  SmilePlus,
  Sparkles,
  SpellCheck2,
  Stamp,
  Sun,
  Underline,
  Unlock,
  Upload,
  Wand2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { KikiMascot } from './KikiMascot';
import {
  CATEGORY_LABELS,
  DOCUMENT_TOOLS,
  DocumentTool,
  POPULAR_TOOL_IDS,
  ToolCategory,
  ToolSuiteGroup,
  findToolById,
  getToolGroup,
  searchTools,
} from '../utils/toolCatalog';
import { WorkspaceMode } from './DocumentWorkspace';
import { FEATURED_SEO_TOOL_IDS, LegalPageId } from '../utils/seo';

interface HomePageProps {
  user: User | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  recentToolIds: string[];
  onUploadQuickFile: (file: File) => void;
  onOpenTool: (tool: DocumentTool) => void;
  onOpenToolSeoPage?: (toolId: string) => void;
  onOpenLegalPage?: (page: LegalPageId) => void;
  onOpenWorkspace: (mode: WorkspaceMode) => void;
  onOpenAi: () => void;
  onOpenAccount: () => void;
}

const TOOL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'merge-pdf': FilePlus2,
  'split-pdf': Scissors,
  'reorder-pages': Layers,
  'delete-pages': FileMinus2,
  'extract-pages': FileCheck2,
  'rotate-pdf': RotateCw,
  'organize-pdf': FolderKanban,
  'pdf-to-word': FileText,
  'pdf-to-excel': FileSpreadsheet,
  'pdf-to-powerpoint': Presentation,
  'pdf-to-jpg': FileImage,
  'pdf-to-png': ImageIcon,
  'pdf-to-txt': FileCode2,
  'pdf-to-markdown': FileCode2,
  'html-to-pdf': FileCode2,
  'word-to-pdf': FileText,
  'excel-to-pdf': FileSpreadsheet,
  'powerpoint-to-pdf': Presentation,
  'images-to-pdf': ImageIcon,
  'edit-pdf': FilePenLine,
  'add-text': FilePenLine,
  'add-images': ImageIcon,
  highlight: Highlighter,
  underline: Underline,
  'add-comments': MessageSquarePlus,
  draw: PenTool,
  'add-shapes': Shapes,
  'add-links': Link2,
  'add-signatures': PenTool,
  'add-watermarks': Stamp,
  'add-page-numbers': BookOpen,
  'protect-pdf': FileLock2,
  'unlock-pdf': Unlock,
  'redact-pdf': ShieldAlert,
  'flatten-pdf': Layers,
  'manage-metadata': FileCode2,
  'compress-pdf': Minimize2,
  'repair-pdf': Wrench,
  'ocr-pdf': ScanText,
  'optimize-pdf': Sparkles,
  'compare-pdf': FileDiff,
  'crop-pdf': Crop,
  'rotate-pages': RotateCw,
  'pdf-to-pdfa': FileCheck2,
  'word-editor': FileText,
  'excel-editor': FileSpreadsheet,
  'powerpoint-editor': Presentation,
  // Image Tools
  'compress-image': Minimize2,
  'resize-image': Maximize2,
  'crop-image': Crop,
  'photo-editor': Sliders,
  'rotate-image': RotateCw,
  'watermark-image': Stamp,
  'meme-generator': SmilePlus,
  'blur-face': EyeOff,
  'convert-to-jpg': FileImage,
  'png-to-jpg': FileImage,
  'jpg-to-png': ImageIcon,
  'webp-to-jpg': FileImage,
  'jpg-to-webp': ImageIcon,
  'gif-convert': ImageIcon,
  'svg-to-png': Shapes,
  'remove-background': Eraser,
  'image-upscaler': Wand2,
  'image-enhancer': Sparkles,
  // AI Tools
  'ai-pdf-chat': MessageSquareText,
  'ai-summarizer': BookOpen,
  'ai-translator': Languages,
  'ai-writer': FilePenLine,
  'ai-grammar': SpellCheck2,
  'ai-qa': Sparkles,
};

const HOME_FAQS = [
  {
    q: 'Are my PDFs and images uploaded to a server?',
    a: 'All PDF organization, conversions, OCR, and image editing run directly inside your browser memory so files stay on your device. Only the AI tools send the text or prompt you explicitly submit to the KiKi AI server endpoint.',
  },
  {
    q: 'How many tools are included in KiKi Tech?',
    a: 'KiKi Tech includes 71 integrated workflows covering PDF organization, conversion, editing, security, OCR, 18 batch image tools, 6 AI productivity assistants, and full Word, Excel, and PowerPoint browser editors.',
  },
  {
    q: 'Does KiKi Tech work on phones and tablets?',
    a: 'Yes. The workspace, tool modals, and document editors adapt cleanly to mobile, tablet, and desktop screens in both light and dark modes.',
  },
  {
    q: 'Do I need an account to process files?',
    a: 'No account is required to use PDF tools, image tools, or local document editing. Sign in with Google whenever you want cloud sync across devices, favorites, and processing history.',
  },
];

const SUITE_TABS: Array<{ id: ToolSuiteGroup; label: string }> = [
  { id: 'all', label: 'All Tools' },
  { id: 'pdf', label: 'PDF Tools' },
  { id: 'image', label: 'Image Tools' },
  { id: 'ai', label: 'AI Tools' },
  { id: 'workspace', label: 'Document Suites' },
];

export const HomePage: React.FC<HomePageProps> = ({
  user,
  theme,
  onToggleTheme,
  recentToolIds,
  onUploadQuickFile,
  onOpenTool,
  onOpenToolSeoPage,
  onOpenLegalPage,
  onOpenWorkspace,
  onOpenAi,
  onOpenAccount,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [suiteGroup, setSuiteGroup] = useState<ToolSuiteGroup>('all');
  const [pdfSubCategory, setPdfSubCategory] = useState<ToolCategory | 'all'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const quickUploadRef = useRef<HTMLInputElement>(null);

  const searchSuggestions = useMemo(() => searchTools(searchQuery, 7), [searchQuery]);

  const popularTools = useMemo(
    () =>
      POPULAR_TOOL_IDS.map((id) => findToolById(id)).filter((t): t is DocumentTool => Boolean(t)),
    [],
  );

  const recentTools = useMemo(
    () =>
      recentToolIds
        .map((id) => findToolById(id))
        .filter((t): t is DocumentTool => Boolean(t))
        .slice(0, 6),
    [recentToolIds],
  );

  const pdfCategories = useMemo(
    () =>
      (Object.keys(CATEGORY_LABELS) as ToolCategory[]).filter(
        (cat) => CATEGORY_LABELS[cat].group === 'pdf',
      ),
    [],
  );

  const visibleTools = useMemo(() => {
    if (suiteGroup === 'all') return DOCUMENT_TOOLS;
    if (suiteGroup === 'pdf') {
      const pdfOnly = DOCUMENT_TOOLS.filter((t) => getToolGroup(t.category) === 'pdf');
      return pdfSubCategory === 'all'
        ? pdfOnly
        : pdfOnly.filter((t) => t.category === pdfSubCategory);
    }
    return DOCUMENT_TOOLS.filter((t) => getToolGroup(t.category) === suiteGroup);
  }, [suiteGroup, pdfSubCategory]);

  const groupCounts = useMemo(
    () => ({
      all: DOCUMENT_TOOLS.length,
      pdf: DOCUMENT_TOOLS.filter((t) => getToolGroup(t.category) === 'pdf').length,
      image: DOCUMENT_TOOLS.filter((t) => getToolGroup(t.category) === 'image').length,
      ai: DOCUMENT_TOOLS.filter((t) => getToolGroup(t.category) === 'ai').length,
      workspace: DOCUMENT_TOOLS.filter((t) => getToolGroup(t.category) === 'workspace').length,
    }),
    [],
  );

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const jumpToGroup = (group: ToolSuiteGroup) => {
    setSuiteGroup(group);
    setPdfSubCategory('all');
    scrollToSection('tools-section');
  };

  return (
    <div className="w-full min-h-screen bg-[#F6F3FF] dark:bg-[#49366F] text-[#241447] dark:text-white overflow-x-hidden transition-colors duration-200">
      <input
        ref={quickUploadRef}
        type="file"
        className="hidden"
        accept=".pdf,.docx,.xlsx,.xls,.csv,.pptx,.png,.jpg,.jpeg,.webp,.gif,.svg,.html,.htm,.txt,.md"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadQuickFile(f);
          e.target.value = '';
        }}
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-5 pb-12">
        {/* TOP NAVIGATION BAR (Single-row 3-zone SaaS header) */}
        <header className="relative z-30 flex items-center justify-between gap-3 sm:gap-5 mb-6 lg:mb-8">
          {/* Zone 1: Brand */}
          <a
            href="#top"
            className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-2 focus-visible:outline-[#8750ED] dark:focus-visible:outline-white rounded-full"
          >
            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#A06AFF] to-[#8750ED] rotate-45 flex items-center justify-center shadow-[0_8px_20px_rgba(135,80,237,0.4)] group-hover:scale-105 transition-transform">
              <span className="w-3.5 h-3.5 rounded-sm bg-[#34205F] -rotate-45 block" />
            </span>
            <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-[#241447] dark:text-white whitespace-nowrap">
              KiKi Tech
            </span>
          </a>

          {/* Zone 2: Center Pill Nav */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-5 bg-[#8750ED] px-5 py-2.5 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.3)] dark:shadow-[0_14px_30px_rgba(24,10,56,0.45)]"
          >
            <button
              type="button"
              onClick={() => scrollToSection('top')}
              className="text-[13px] font-medium text-white hover:text-[#F0E6FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => jumpToGroup('pdf')}
              className="text-[13px] font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              PDF Tools
            </button>
            <button
              type="button"
              onClick={() => jumpToGroup('image')}
              className="text-[13px] font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Image Tools
            </button>
            <button
              type="button"
              onClick={() => jumpToGroup('ai')}
              className="text-[13px] font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Tools
            </button>
            <button
              type="button"
              onClick={() => onOpenWorkspace('word')}
              className="text-[13px] font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Document Editor
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              className="text-[13px] font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              My Files
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pricing-section')}
              className="text-[13px] font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pricing
            </button>
          </nav>

          {/* Zone 3: Theme Switcher + Account */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="p-2.5 rounded-full bg-white dark:bg-[#34205F] text-[#34205F] dark:text-[#F0E6FF] hover:bg-[#EDE6FF] dark:hover:bg-[#8750ED] border border-[#8750ED]/20 dark:border-[#A06AFF]/30 shadow-sm transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open mobile menu"
              className="lg:hidden p-2.5 rounded-full bg-[#8750ED] text-white cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              className="px-4 sm:px-5 py-2.5 rounded-full bg-[#34205F] dark:bg-white text-white dark:text-[#34205F] font-semibold text-xs sm:text-sm hover:opacity-90 shadow-[0_10px_25px_rgba(24,10,56,0.2)] dark:shadow-[0_10px_25px_rgba(24,10,56,0.35)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? user.displayName?.split(' ')[0] || 'My Files' : 'Sign In'}
            </button>
          </div>
        </header>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="mb-6 rounded-2xl bg-white dark:bg-[#34205F] p-4 border border-[#8750ED]/20 dark:border-[#A06AFF]/30 shadow-lg flex flex-wrap gap-2">
            <button type="button" onClick={() => jumpToGroup('pdf')} className="px-3.5 py-2 rounded-full bg-[#8750ED] text-white text-xs font-semibold cursor-pointer">
              PDF Tools
            </button>
            <button type="button" onClick={() => jumpToGroup('image')} className="px-3.5 py-2 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] text-[#241447] dark:text-white text-xs font-semibold cursor-pointer">
              Image Tools
            </button>
            <button type="button" onClick={() => jumpToGroup('ai')} className="px-3.5 py-2 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] text-[#241447] dark:text-white text-xs font-semibold cursor-pointer">
              AI Tools
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenWorkspace('word');
              }}
              className="px-3.5 py-2 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] text-[#241447] dark:text-white text-xs font-semibold cursor-pointer"
            >
              Word Editor
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenWorkspace('excel');
              }}
              className="px-3.5 py-2 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] text-[#241447] dark:text-white text-xs font-semibold cursor-pointer"
            >
              Excel Editor
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenWorkspace('powerpoint');
              }}
              className="px-3.5 py-2 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] text-[#241447] dark:text-white text-xs font-semibold cursor-pointer"
            >
              PowerPoint
            </button>
            <button type="button" onClick={() => { setMobileMenuOpen(false); onOpenAccount(); }} className="px-3.5 py-2 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] text-[#241447] dark:text-white text-xs font-semibold cursor-pointer">
              My Files
            </button>
            <button type="button" onClick={() => scrollToSection('pricing-section')} className="px-3.5 py-2 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] text-[#241447] dark:text-white text-xs font-semibold cursor-pointer">
              Pricing
            </button>
          </div>
        )}

        {/* HERO SECTION WITH STEPPED SEARCH BAR NOTCH */}
        <section id="top" className="relative mb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-end">
            <div className="hidden lg:block lg:col-span-6 h-14 bg-[#8750ED] rounded-tl-[36px] rounded-tr-[32px]" />

            <div className="lg:col-span-6 lg:pl-6 pb-3 relative z-20">
              <div className="relative">
                <label htmlFor="kiki-hero-search" className="sr-only">
                  Search PDF, image, office, or AI tools
                </label>
                <div className="flex items-center bg-[#7D4CE0] hover:bg-[#8750ED] transition-colors rounded-full px-4 sm:px-5 py-3 shadow-[0_14px_30px_rgba(24,10,56,0.28)] dark:shadow-[0_14px_30px_rgba(24,10,56,0.4)] border border-[#A06AFF]/40">
                  <input
                    id="kiki-hero-search"
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search 71 PDF, image &amp; AI tools…"
                    className="flex-1 bg-transparent text-white placeholder-[#F0E6FF]/85 text-xs sm:text-sm focus:outline-none min-w-0 pr-3"
                  />
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
                </div>

                {searchFocused && (
                  <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-[#34205F] rounded-2xl p-2 shadow-2xl border border-[#8750ED]/25 dark:border-[#A06AFF]/40 z-40">
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-[#5B4586] dark:text-[#DCC9FF]">
                      {searchQuery.trim()
                        ? `Matching Tools (${searchSuggestions.length})`
                        : 'Popular Quick Actions'}
                    </div>
                    {(searchQuery.trim() ? searchSuggestions : popularTools.slice(0, 6)).length === 0 ? (
                      <div className="px-3 py-3 text-xs text-[#5B4586] dark:text-[#DCC9FF]">
                        No tools matched &ldquo;{searchQuery}&rdquo;. Try &ldquo;compress&rdquo;, &ldquo;convert&rdquo;, or &ldquo;translate&rdquo;.
                      </div>
                    ) : (
                      (searchQuery.trim() ? searchSuggestions : popularTools.slice(0, 6)).map((tool) => (
                        <button
                          key={tool.id}
                          type="button"
                          onMouseDown={() => onOpenTool(tool)}
                          className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F5F1FF] dark:hover:bg-[#49366F] text-left transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#241447] dark:text-white truncate">
                              {tool.name}
                            </div>
                            <div className="text-xs text-[#5B4586] dark:text-[#DCC9FF] truncate">
                              {tool.shortDesc}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-[#8750ED] dark:text-[#DCC9FF] shrink-0">
                            {tool.outputFormat}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="relative lg:-mt-px bg-gradient-to-b from-[#8750ED] from-20% via-[#8F58F3] to-[#9B64FA] rounded-[32px] lg:rounded-tl-none lg:rounded-tr-[36px] lg:rounded-b-[36px] p-6 sm:p-10 lg:p-12 shadow-[0_24px_60px_rgba(24,10,56,0.3)] dark:shadow-[0_24px_60px_rgba(24,10,56,0.45)] overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-5 relative z-10">
                <h1 className="font-display font-bold text-white text-4xl sm:text-5xl lg:text-[52px] leading-[1.08] tracking-tight text-balance">
                  Everything You Need.
                  <br />
                  One Smart Workspace.
                </h1>

                <p className="text-[#F0E6FF] text-base sm:text-lg leading-relaxed max-w-xl">
                  Your complete online workspace for PDF editing, image processing, document conversion, and AI-powered productivity — guided by KiKi Scholar Bunny.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => quickUploadRef.current?.click()}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-[#34205F] font-semibold text-sm sm:text-base hover:bg-[#F0E6FF] shadow-[0_14px_28px_rgba(32,12,72,0.3)] transition-all hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('tools-section')}
                    className="px-6 py-3.5 rounded-full border-2 border-white/75 text-white font-semibold text-sm sm:text-base hover:bg-white/15 transition-all hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
                  >
                    Explore All Tools
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAi}
                    className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-[#34205F]/80 hover:bg-[#34205F] text-white font-semibold text-sm whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Ask KiKi AI</span>
                  </button>
                </div>

                {/* Quick shortcuts */}
                <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-[#F0E6FF]">
                  <span className="font-medium text-white/85">Quick jump:</span>
                  {(['merge-pdf', 'compress-pdf', 'remove-background', 'ai-summarizer'] as const).map((id) => {
                    const t = findToolById(id);
                    if (!t) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onOpenTool(t)}
                        className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white font-medium cursor-pointer transition-colors"
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mascot Column */}
              <div className="lg:col-span-6 relative flex justify-center items-center py-2">
                <div className="relative w-full max-w-[390px]">
                  <div className="bg-[#34205F] rounded-[34px] p-4 shadow-[0_24px_50px_rgba(24,10,56,0.45)]">
                    <KikiMascot
                      pose="hero"
                      className="w-full aspect-[4/5] rounded-[26px]"
                      imgClassName="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="animate-kiki-float absolute -top-3 right-2 sm:-right-4 bg-white text-[#34205F] font-semibold text-xs sm:text-sm px-4 py-2 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.3)] whitespace-nowrap">
                    71 Smart Tools
                  </div>
                  <div className="animate-kiki-float-alt hidden sm:block absolute top-16 -left-8 bg-white text-[#34205F] font-semibold text-xs sm:text-sm px-4 py-2 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.3)] whitespace-nowrap">
                    PDF + Image + AI
                  </div>
                  <div className="animate-kiki-float-alt absolute -bottom-3 right-3 sm:-right-6 bg-white text-[#34205F] font-semibold text-xs sm:text-sm px-4 py-2 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.3)] whitespace-nowrap">
                    Local-First Privacy
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RECENTLY USED TOOLS (only shown after user opens a tool) */}
        {recentTools.length > 0 && (
          <section className="mb-10" aria-label="Recently used tools">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-[#8750ED] dark:text-[#DCC9FF]" />
              <h2 className="font-display font-bold text-base">Recently Used</h2>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {recentTools.map((tool) => {
                const Icon = TOOL_ICONS[tool.id] || FileText;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onOpenTool(tool)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#34205F] hover:bg-[#EDE6FF] dark:hover:bg-[#8750ED] text-[#241447] dark:text-white border border-[#8750ED]/20 dark:border-[#A06AFF]/25 text-xs font-semibold shadow-sm cursor-pointer transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[#8750ED] dark:text-[#DCC9FF]" />
                    <span>{tool.name}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* POPULAR TOOLS (8-card showcase) */}
        <section className="mb-12" aria-label="Popular Tools">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl">Popular Tools</h2>
              <p className="text-sm text-[#5B4586] dark:text-[#DCC9FF] mt-1">
                Start right away with the most-used PDF and image workflows.
              </p>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('tools-section')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8750ED] dark:text-[#DCC9FF] hover:underline cursor-pointer"
            >
              <span>Browse all {DOCUMENT_TOOLS.length} tools</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {popularTools.map((tool) => {
              const Icon = TOOL_ICONS[tool.id] || FileText;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool)}
                  className="group bg-white dark:bg-[#34205F] hover:bg-[#EDE6FF] dark:hover:bg-[#2A1850] rounded-[24px] p-5 text-left border border-[#8750ED]/15 dark:border-[#A06AFF]/25 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[#8750ED] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-[11px] font-medium text-[#5B4586] dark:text-[#DCC9FF]">
                        {tool.outputFormat}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-base mb-1">{tool.name}</h3>
                    <p className="text-xs text-[#5B4586] dark:text-[#DCC9FF] leading-relaxed">
                      {tool.shortDesc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* DOCUMENT SUITES LAUNCH BAND */}
        <section className="mb-12 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 bg-white dark:bg-[#34205F] rounded-[30px] p-6 sm:p-7 flex flex-col justify-between border border-[#8750ED]/15 dark:border-[#A06AFF]/25 shadow-lg">
            <div className="flex items-center gap-4 mb-5">
              <KikiMascot pose="celebrating" className="w-20 h-20 rounded-2xl shrink-0 shadow-md" />
              <div>
                <h2 className="font-display font-bold text-xl sm:text-2xl">Online Document Suites</h2>
                <p className="text-xs sm:text-sm text-[#5B4586] dark:text-[#DCC9FF] mt-1">
                  Create, edit, and export Word, Excel, and PowerPoint files right in your browser.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorkspace('word')}
              className="w-full py-3 rounded-full bg-[#8750ED] hover:bg-[#6F3BD9] text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              Open Document Workspace
            </button>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(
              [
                {
                  mode: 'word' as const,
                  title: 'Word Editor',
                  desc: 'DOCX formatting, tables, headers, margins, find & replace, PDF export.',
                  Icon: FileText,
                },
                {
                  mode: 'excel' as const,
                  title: 'Excel Editor',
                  desc: 'XLSX & CSV sheets, live formulas (=SUM, =AVG), sorting, filtering.',
                  Icon: FileSpreadsheet,
                },
                {
                  mode: 'powerpoint' as const,
                  title: 'PowerPoint',
                  desc: 'Slide deck builder, reorder slides, insert images, export PPTX & PDF.',
                  Icon: Presentation,
                },
              ] as const
            ).map(({ mode, title, desc, Icon }) => (
              <button
                key={mode}
                type="button"
                onClick={() => onOpenWorkspace(mode)}
                className="group bg-[#8750ED] hover:bg-[#7A44E0] rounded-[26px] p-5 text-left flex flex-col justify-between text-white shadow-[0_14px_30px_rgba(24,10,56,0.2)] transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-[#34205F] flex items-center justify-center mb-3.5">
                    <Icon className="w-5 h-5 text-[#DCC9FF]" />
                  </div>
                  <h3 className="font-display font-bold text-base mb-1.5">{title}</h3>
                  <p className="text-xs text-[#F0E6FF] leading-relaxed">{desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-white">
                  <span>Launch Editor</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* ALL TOOLS DIRECTORY (PDF + Image + AI + Workspace) */}
        <section
          id="tools-section"
          className="mb-14 bg-[#8750ED] rounded-[34px] p-6 sm:p-9 shadow-[0_24px_55px_rgba(24,10,56,0.28)] dark:shadow-[0_24px_55px_rgba(24,10,56,0.4)] text-white"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
            <div>
              <h2 className="font-display font-bold text-2xl sm:text-4xl text-white mb-1.5">
                All Productivity Tools
              </h2>
              <p className="text-[#F0E6FF] text-sm max-w-2xl">
                Switch between PDF utilities, batch image tools, AI assistants, and full Office suites.
              </p>
            </div>

            {/* Suite group tabs */}
            <div className="flex flex-wrap gap-2">
              {SUITE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSuiteGroup(tab.id);
                    setPdfSubCategory('all');
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                    suiteGroup === tab.id
                      ? 'bg-white text-[#34205F] shadow-md'
                      : 'bg-[#34205F]/80 text-[#F0E6FF] hover:bg-[#34205F]'
                  }`}
                >
                  {tab.label} ({groupCounts[tab.id]})
                </button>
              ))}
            </div>
          </div>

          {/* Sub-filter when browsing PDF tools */}
          {suiteGroup === 'pdf' && (
            <div className="flex flex-wrap gap-2 mb-5 pb-4 border-b border-white/15">
              <button
                type="button"
                onClick={() => setPdfSubCategory('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                  pdfSubCategory === 'all' ? 'bg-white text-[#34205F]' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                All PDF ({groupCounts.pdf})
              </button>
              {pdfCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPdfSubCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                    pdfSubCategory === cat ? 'bg-white text-[#34205F]' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {CATEGORY_LABELS[cat].title}
                </button>
              ))}
            </div>
          )}

          {/* Tool Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleTools.map((tool) => {
              const Icon = TOOL_ICONS[tool.id] || FileText;
              const isAi = tool.processingMode === 'server-ai';
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool)}
                  className="group bg-[#34205F] hover:bg-[#2A1850] rounded-[24px] p-5 text-left flex flex-col justify-between shadow-[0_12px_26px_rgba(20,10,45,0.28)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[#8750ED] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-[11px] font-medium text-[#DCC9FF] text-right">
                        {tool.outputFormat}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-base text-white mb-1">{tool.name}</h3>
                    <p className="text-xs text-[#DCC9FF] leading-relaxed">{tool.shortDesc}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-[11px]">
                    <span className="text-white/75">{isAi ? 'KiKi AI Server' : 'Runs Locally'}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-white">
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* WHY KIKI TECH */}
        <section id="how-it-works" className="mb-14">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="font-display font-bold text-3xl sm:text-4xl mb-2">Why KiKi Tech</h2>
            <p className="text-[#5B4586] dark:text-[#DCC9FF] text-sm sm:text-base">
              Built for fast everyday document work without unnecessary friction or hidden uploads.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                Icon: Lock,
                title: 'Local-First Privacy',
                desc: 'PDF and image tools run directly in browser memory. Only text you explicitly submit to AI tools leaves your device.',
              },
              {
                Icon: Layers,
                title: 'One Unified Workspace',
                desc: 'Edit PDFs, batch-process images, draft Word/Excel/Slides files, and use AI assistants without switching apps.',
              },
              {
                Icon: Zap,
                title: 'Instant Previews & Batch ZIP',
                desc: 'Compare before/after image sizes, inspect PDF thumbnails, and download multiple outputs in a single ZIP archive.',
              },
              {
                Icon: Sparkles,
                title: 'Guided KiKi AI Support',
                desc: 'Summarize reports, translate documents, check grammar, or ask grounded Q&A whenever you need a hand.',
              },
            ].map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="bg-white dark:bg-[#34205F] rounded-[26px] p-6 border border-[#8750ED]/15 dark:border-[#A06AFF]/25 shadow-sm"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#8750ED] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-display font-bold text-lg mb-2">{title}</h3>
                <p className="text-xs text-[#5B4586] dark:text-[#DCC9FF] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* PRICING (Transparent & Honest) */}
        <section id="pricing-section" className="mb-14">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="font-display font-bold text-3xl sm:text-4xl mb-2">Simple, Honest Pricing</h2>
            <p className="text-[#5B4586] dark:text-[#DCC9FF] text-sm sm:text-base">
              Use the full browser workspace free today. Optional Pro and Team plans are planned for higher cloud and team needs.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-[#34205F] rounded-[28px] p-7 border-2 border-[#8750ED] shadow-lg flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-[#8750ED] dark:text-[#DCC9FF] mb-2">
                  Available Now
                </div>
                <h3 className="font-display font-bold text-2xl mb-1">Free Workspace</h3>
                <p className="font-display font-bold text-3xl mb-4 tabular-nums">
                  $0 <span className="text-sm font-normal text-[#5B4586] dark:text-[#DCC9FF]">/ forever</span>
                </p>
                <ul className="space-y-2.5 text-sm text-[#3F2A6B] dark:text-[#F0E6FF] mb-6">
                  {[
                    'All PDF tools, converters & OCR',
                    'All 18 batch image editing tools',
                    'Word, Excel & PowerPoint editors',
                    'Google Sign-In cloud library sync',
                    'KiKi AI tools (server key dependent)',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => scrollToSection('tools-section')}
                className="w-full py-3 rounded-full bg-[#8750ED] hover:bg-[#6F3BD9] text-white font-semibold text-sm cursor-pointer transition-colors"
              >
                Start Free
              </button>
            </div>

            <div className="bg-white dark:bg-[#34205F] rounded-[28px] p-7 border border-[#8750ED]/20 dark:border-[#A06AFF]/25 shadow-sm flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-[#5B4586] dark:text-[#DCC9FF] mb-2">
                  Coming Soon
                </div>
                <h3 className="font-display font-bold text-2xl mb-1">Pro</h3>
                <p className="font-display font-bold text-2xl mb-4 text-[#5B4586] dark:text-[#DCC9FF]">
                  In Planning
                </p>
                <ul className="space-y-2.5 text-sm text-[#3F2A6B] dark:text-[#F0E6FF] mb-6">
                  {[
                    'Higher file size limits via cloud processing',
                    'Dedicated AI document usage quotas',
                    'Server-side AES-256 PDF encryption',
                    'Priority support & custom presets',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#8750ED] dark:text-[#DCC9FF] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOpenLegalPage?.('contact')}
                className="w-full py-3 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] hover:bg-[#DCD0FF] dark:hover:bg-[#8750ED] text-[#241447] dark:text-white font-semibold text-sm cursor-pointer transition-colors"
              >
                Request Early Access
              </button>
            </div>

            <div className="bg-white dark:bg-[#34205F] rounded-[28px] p-7 border border-[#8750ED]/20 dark:border-[#A06AFF]/25 shadow-sm flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-[#5B4586] dark:text-[#DCC9FF] mb-2">
                  Coming Soon
                </div>
                <h3 className="font-display font-bold text-2xl mb-1">Teams</h3>
                <p className="font-display font-bold text-2xl mb-4 text-[#5B4586] dark:text-[#DCC9FF]">
                  Custom
                </p>
                <ul className="space-y-2.5 text-sm text-[#3F2A6B] dark:text-[#F0E6FF] mb-6">
                  {[
                    'Shared team folders & document templates',
                    'Role-based access controls',
                    'Audit logging & retention policies',
                    'Dedicated deployment assistance',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#8750ED] dark:text-[#DCC9FF] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOpenLegalPage?.('contact')}
                className="w-full py-3 rounded-full bg-[#EDE6FF] dark:bg-[#49366F] hover:bg-[#DCD0FF] dark:hover:bg-[#8750ED] text-[#241447] dark:text-white font-semibold text-sm cursor-pointer transition-colors"
              >
                Contact Sales
              </button>
            </div>
          </div>
        </section>

        {/* FAQ ACCORDION */}
        <section id="faq-section" className="mb-14 max-w-3xl mx-auto">
          <h2 className="font-display font-bold text-3xl text-center mb-6">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  className="bg-white dark:bg-[#34205F] rounded-2xl border border-[#8750ED]/15 dark:border-[#A06AFF]/25 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-display font-semibold text-sm sm:text-base cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#8750ED] dark:text-[#DCC9FF] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#5B4586] dark:text-[#DCC9FF] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ABOUT KIKI BAND */}
        <section
          id="about-kiki"
          className="bg-white dark:bg-gradient-to-br dark:from-[#34205F] dark:to-[#49366F] rounded-[34px] p-7 sm:p-10 border border-[#8750ED]/20 dark:border-[#A06AFF]/30 shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-4 flex justify-center">
            <KikiMascot pose="thinking" className="w-56 h-56 rounded-[30px] shadow-xl" />
          </div>
          <div className="lg:col-span-8 space-y-4">
            <h2 className="font-display font-bold text-3xl sm:text-4xl">
              Meet KiKi — Your Friendly Document Companion
            </h2>
            <p className="text-[#49366F] dark:text-[#F0E6FF] text-base leading-relaxed max-w-2xl">
              Whether you are merging contracts, removing backgrounds from product photos, running OCR on lecture scans, or polishing a Word proposal, KiKi explains every step in plain language.
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenAi}
                className="px-6 py-3 rounded-full bg-[#34205F] dark:bg-white text-white dark:text-[#34205F] font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer"
              >
                Chat with KiKi AI
              </button>
              <button
                type="button"
                onClick={onOpenAccount}
                className="px-6 py-3 rounded-full bg-[#8750ED] hover:bg-[#6F3BD9] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Open My Files
              </button>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-12 pt-8 border-t border-[#8750ED]/20 dark:border-white/15 space-y-5 text-xs text-[#5B4586] dark:text-[#DCC9FF]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-semibold text-[#241447] dark:text-white">Popular Guides:</span>
            {[...FEATURED_SEO_TOOL_IDS.slice(0, 8), 'compress-image', 'remove-background', 'ai-summarizer', 'ai-pdf-chat'].map((id) => {
              const t = findToolById(id);
              if (!t) return null;
              return (
                <a
                  key={id}
                  href={`/tools/${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    if (onOpenToolSeoPage) onOpenToolSeoPage(id);
                    else onOpenTool(t);
                  }}
                  className="hover:text-[#241447] dark:hover:text-white transition-colors"
                >
                  {t.name}
                </a>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#8750ED]/15 dark:border-white/10">
            <div>© {new Date().getFullYear()} KiKi Tech · Everything You Need. One Smart Workspace.</div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button type="button" onClick={() => jumpToGroup('pdf')} className="hover:text-[#241447] dark:hover:text-white cursor-pointer">
                PDF Tools
              </button>
              <button type="button" onClick={() => jumpToGroup('image')} className="hover:text-[#241447] dark:hover:text-white cursor-pointer">
                Image Tools
              </button>
              <button type="button" onClick={() => jumpToGroup('ai')} className="hover:text-[#241447] dark:hover:text-white cursor-pointer">
                AI Tools
              </button>
              <button type="button" onClick={() => onOpenWorkspace('word')} className="hover:text-[#241447] dark:hover:text-white cursor-pointer">
                Word Editor
              </button>
              <a href="/sitemap.xml" className="hover:text-[#241447] dark:hover:text-white">
                Sitemap
              </a>
              <a href="/about" onClick={(e) => { e.preventDefault(); onOpenLegalPage?.('about'); }} className="hover:text-[#241447] dark:hover:text-white">
                About
              </a>
              <a href="/privacy" onClick={(e) => { e.preventDefault(); onOpenLegalPage?.('privacy'); }} className="hover:text-[#241447] dark:hover:text-white">
                Privacy
              </a>
              <a href="/terms" onClick={(e) => { e.preventDefault(); onOpenLegalPage?.('terms'); }} className="hover:text-[#241447] dark:hover:text-white">
                Terms
              </a>
              <a href="/cookies" onClick={(e) => { e.preventDefault(); onOpenLegalPage?.('cookies'); }} className="hover:text-[#241447] dark:hover:text-white">
                Cookies
              </a>
              <a href="/data-retention" onClick={(e) => { e.preventDefault(); onOpenLegalPage?.('data-retention'); }} className="hover:text-[#241447] dark:hover:text-white">
                Data Retention
              </a>
              <a href="/contact" onClick={(e) => { e.preventDefault(); onOpenLegalPage?.('contact'); }} className="hover:text-[#241447] dark:hover:text-white">
                Contact
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
