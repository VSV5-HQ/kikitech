import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  Crop,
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
  Layers,
  Link2,
  Menu,
  MessageSquarePlus,
  Minimize2,
  PenTool,
  Presentation,
  RotateCw,
  ScanText,
  Scissors,
  Search,
  Shapes,
  ShieldAlert,
  Sparkles,
  Stamp,
  Underline,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { KikiMascot } from './KikiMascot';
import {
  CATEGORY_LABELS,
  DOCUMENT_TOOLS,
  DocumentTool,
  ToolCategory,
  searchTools,
} from '../utils/toolCatalog';
import { WorkspaceMode } from './DocumentWorkspace';
import { FEATURED_SEO_TOOL_IDS, LegalPageId } from '../utils/seo';
import { findToolById } from '../utils/toolCatalog';

interface HomePageProps {
  user: User | null;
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
};

export const HomePage: React.FC<HomePageProps> = ({
  user,
  onOpenTool,
  onOpenToolSeoPage,
  onOpenLegalPage,
  onOpenWorkspace,
  onOpenAi,
  onOpenAccount,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeCategory, setActiveCategory] = useState<ToolCategory | 'all'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const searchSuggestions = useMemo(() => searchTools(searchQuery, 6), [searchQuery]);

  const visibleTools = useMemo(() => {
    if (activeCategory === 'all') return DOCUMENT_TOOLS;
    return DOCUMENT_TOOLS.filter((t) => t.category === activeCategory);
  }, [activeCategory]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="w-full min-h-screen bg-[#49366F] overflow-x-hidden">
      {/* Full-Screen Deep Purple Container */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-5 pb-12">
        {/* TOP NAVIGATION BAR */}
        <header className="relative z-30 flex items-center justify-between gap-4 sm:gap-8 mb-6 lg:mb-8">
          {/* Zone 1: KiKi Tech Diamond-Inspired Logo */}
          <a
            href="#top"
            className="flex items-center gap-3 shrink-0 group focus-visible:outline-2 focus-visible:outline-white rounded-full"
          >
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#A06AFF] to-[#8750ED] rotate-45 flex items-center justify-center shadow-[0_8px_20px_rgba(135,80,237,0.45)] group-hover:scale-105 transition-transform">
              <span className="w-3.5 h-3.5 rounded-sm bg-[#34205F] -rotate-45 block" />
            </span>
            <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-white whitespace-nowrap">
              KiKi Tech
            </span>
          </a>

          {/* Zone 2: Floating Purple Pill Navigation Bar */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 bg-[#8750ED] px-6 py-2.5 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.45)]"
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle quick tool directory"
              className="text-white/90 hover:text-white transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('top')}
              className="text-sm font-medium text-white hover:text-[#F0E6FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('tools-section')}
              className="text-sm font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              PDF Tools
            </button>
            <button
              type="button"
              onClick={() => onOpenWorkspace('word')}
              className="text-sm font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Document Editor
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="text-sm font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about-kiki')}
              className="text-sm font-medium text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              About
            </button>
          </nav>

          {/* Zone 3: Sign In / Sign Up Action Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open mobile menu"
              className="lg:hidden p-2.5 rounded-full bg-[#8750ED] text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              className="px-5 py-2.5 rounded-full bg-white text-[#34205F] font-semibold text-sm hover:bg-[#F0E6FF] shadow-[0_10px_25px_rgba(24,10,56,0.35)] transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? user.displayName?.split(' ')[0] || 'My Docs' : 'Sign In / Up'}
            </button>
          </div>
        </header>

        {/* Mobile / Quick Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="mb-6 rounded-3xl bg-[#34205F] p-5 border border-[#A06AFF]/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => scrollToSection('tools-section')}
                className="px-4 py-2 rounded-full bg-[#8750ED] text-xs font-semibold cursor-pointer"
              >
                All PDF Tools
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenWorkspace('word');
                }}
                className="px-4 py-2 rounded-full bg-[#49366F] text-xs font-semibold cursor-pointer"
              >
                Word Editor
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenWorkspace('excel');
                }}
                className="px-4 py-2 rounded-full bg-[#49366F] text-xs font-semibold cursor-pointer"
              >
                Excel Editor
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenWorkspace('powerpoint');
                }}
                className="px-4 py-2 rounded-full bg-[#49366F] text-xs font-semibold cursor-pointer"
              >
                PowerPoint Editor
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="px-4 py-2 rounded-full bg-[#49366F] text-xs font-semibold cursor-pointer"
              >
                How It Works
              </button>
            </div>
          </div>
        )}

        {/* HERO SECTION WITH STEPPED SEARCH BAR NOTCH (Matching Reference Image) */}
        <section id="top" className="relative mb-12">
          {/* Top Stepped Search Row (sits inside #49366F notch on the right, while left violet shoulder rises up) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 items-end">
            {/* Left Violet Shoulder */}
            <div className="hidden lg:block lg:col-span-6 h-16 bg-[#8750ED] rounded-tl-[36px] rounded-tr-[32px]" />

            {/* Right Search Bar Notch */}
            <div className="lg:col-span-6 lg:pl-6 pb-4 relative z-20">
              <div className="relative">
                <label htmlFor="kiki-hero-search" className="sr-only">
                  What would you like to do with your document?
                </label>
                <div className="flex items-center bg-[#7D4CE0] hover:bg-[#8750ED] transition-colors rounded-full px-4 sm:px-5 py-3 shadow-[0_14px_30px_rgba(24,10,56,0.4)] border border-[#A06AFF]/40">
                  <input
                    id="kiki-hero-search"
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="What would you like to do with your document?"
                    className="flex-1 bg-transparent text-white placeholder-[#F0E6FF]/85 text-xs sm:text-sm focus:outline-none min-w-0 pr-2 sm:pr-3"
                  />
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
                </div>

                {/* Live Natural-Language Suggestions Dropdown */}
                {searchFocused && (searchQuery.trim() ? searchSuggestions : [
                  DOCUMENT_TOOLS[0],
                  DOCUMENT_TOOLS[7],
                  DOCUMENT_TOOLS[34],
                  DOCUMENT_TOOLS[43],
                ]).length > 0 && (
                  <div className="absolute left-0 right-0 mt-2 bg-[#34205F] rounded-3xl p-2 shadow-2xl border border-[#A06AFF]/40 z-40">
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-[#DCC9FF]">
                      {searchQuery.trim() ? 'Matching Tools' : 'Try searching: "Merge two PDFs", "Convert PDF to Word", "Compress a PDF"'}
                    </div>
                    {(searchQuery.trim()
                      ? searchSuggestions
                      : DOCUMENT_TOOLS.filter((t) =>
                          ['merge-pdf', 'pdf-to-word', 'compress-pdf', 'word-editor', 'ocr-pdf'].includes(t.id),
                        )
                    ).map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onMouseDown={() => onOpenTool(tool)}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-[#49366F] text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{tool.name}</div>
                          <div className="text-xs text-[#DCC9FF] truncate">{tool.shortDesc}</div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#DCC9FF] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Main Vibrant Violet Hero Card */}
          <div className="relative lg:-mt-px bg-gradient-to-b from-[#8750ED] from-20% via-[#8F58F3] to-[#9B64FA] rounded-[32px] lg:rounded-tl-none lg:rounded-tr-[36px] lg:rounded-b-[36px] p-6 sm:p-10 lg:p-14 shadow-[0_24px_60px_rgba(24,10,56,0.45)] overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Hero Left Column */}
              <div className="lg:col-span-6 space-y-6 relative z-10">
                <h1 className="font-display font-bold text-white text-4xl sm:text-5xl lg:text-[54px] leading-[1.08] tracking-tight text-balance">
                  Meet KiKi —
                  <br />
                  Your Smart Document Assistant
                </h1>

                <p className="text-[#F0E6FF] text-base sm:text-lg leading-relaxed max-w-xl">
                  Edit PDFs, create Word documents, convert files and organize everything in one place. Let KiKi AI guide you through every step!
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToSection('tools-section')}
                    className="px-7 py-3.5 rounded-full bg-white text-[#34205F] font-semibold text-sm sm:text-base hover:bg-[#F0E6FF] shadow-[0_14px_28px_rgba(32,12,72,0.35)] transition-all hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
                  >
                    Explore Free Tools
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAi}
                    className="px-7 py-3.5 rounded-full border-2 border-white/70 text-white font-semibold text-sm sm:text-base hover:bg-white/15 transition-all hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
                  >
                    Meet KiKi AI
                  </button>
                </div>
              </div>

              {/* Hero Right Column: Deep Purple Asymmetric Backdrop + KiKi 3D + Floating White Badges */}
              <div className="lg:col-span-6 relative flex justify-center items-center py-4">
                <div className="relative w-full max-w-[440px]">
                  {/* Asymmetric Deep Purple Frame matching Reference Image */}
                  <div className="bg-[#34205F] rounded-[36px] p-4 sm:p-5 shadow-[0_24px_50px_rgba(24,10,56,0.5)]">
                    <KikiMascot
                      pose="hero"
                      className="w-full aspect-[3/4] rounded-[28px]"
                      imgClassName="w-full h-full object-cover object-top"
                    />
                  </div>

                  {/* Floating White Pill Badges with soft 3D shadows */}
                  <div className="animate-kiki-float absolute -top-3 right-2 sm:-right-4 bg-white text-[#34205F] font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.35)] whitespace-nowrap">
                    Available 24/7
                  </div>

                  <div className="animate-kiki-float-alt hidden sm:block absolute top-14 -left-8 bg-white text-[#34205F] font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.35)] whitespace-nowrap">
                    Your Document Expert
                  </div>

                  <div className="animate-kiki-float absolute bottom-20 -left-3 sm:-left-10 bg-white text-[#34205F] font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.35)] whitespace-nowrap">
                    Always Learning
                  </div>

                  <div className="animate-kiki-float-alt absolute -bottom-3 right-3 sm:-right-6 bg-white text-[#34205F] font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-[0_14px_30px_rgba(24,10,56,0.35)] whitespace-nowrap">
                    Here to Help!
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ASYMMETRIC DOCUMENT SUITES LAUNCH BAND (Word / Excel / PowerPoint) */}
        <section className="mb-14 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-[#34205F] rounded-[34px] p-7 sm:p-8 flex flex-col justify-between shadow-[0_20px_45px_rgba(20,10,45,0.4)]">
            <div className="flex items-center gap-4 mb-5">
              <KikiMascot pose="celebrating" className="w-24 h-24 rounded-3xl shrink-0 shadow-lg" />
              <div>
                <h2 className="font-display font-bold text-2xl text-white">Online Document Suites</h2>
                <p className="text-sm text-[#DCC9FF] mt-1">
                  Create, edit, and export Word, Excel, and PowerPoint files with KiKi AI right beside you.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorkspace('word')}
              className="w-full py-3.5 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-white font-semibold text-sm transition-colors cursor-pointer"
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
                className="group bg-[#8750ED] hover:bg-[#A06AFF] rounded-[30px] p-6 text-left flex flex-col justify-between shadow-[0_18px_35px_rgba(20,10,45,0.35)] transition-all hover:-translate-y-1 cursor-pointer"
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-[#34205F] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                    <Icon className="w-6 h-6 text-[#DCC9FF]" />
                  </div>
                  <h3 className="font-display font-bold text-lg text-white mb-2">{title}</h3>
                  <p className="text-xs text-[#F0E6FF] leading-relaxed">{desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                  <span>Launch Editor</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* DOCUMENT TOOLS SECTION */}
        <section id="tools-section" className="mb-14 bg-[#8750ED] rounded-[36px] p-6 sm:p-10 shadow-[0_24px_55px_rgba(24,10,56,0.4)]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-white mb-2">
                Every Document Tool You Need
              </h2>
              <p className="text-[#F0E6FF] text-sm sm:text-base max-w-2xl">
                Organize, convert, edit, secure, and optimize your PDFs and Office files with real browser-powered processing.
              </p>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-white text-[#34205F] shadow-md'
                    : 'bg-[#34205F]/80 text-[#F0E6FF] hover:bg-[#34205F]'
                }`}
              >
                All Tools ({DOCUMENT_TOOLS.length})
              </button>
              {(Object.keys(CATEGORY_LABELS) as ToolCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-white text-[#34205F] shadow-md'
                      : 'bg-[#34205F]/80 text-[#F0E6FF] hover:bg-[#34205F]'
                  }`}
                >
                  {CATEGORY_LABELS[cat].title}
                </button>
              ))}
            </div>
          </div>

          {activeCategory !== 'all' && (
            <p className="text-sm text-[#F0E6FF] mb-6">{CATEGORY_LABELS[activeCategory].subtitle}</p>
          )}

          {/* Tool Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleTools.map((tool) => {
              const Icon = TOOL_ICONS[tool.id] || FileText;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool)}
                  className="group bg-[#34205F] hover:bg-[#2A1850] rounded-[26px] p-5 text-left flex flex-col justify-between shadow-[0_14px_30px_rgba(20,10,45,0.3)] transition-all duration-200 hover:-translate-y-1 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#8750ED] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-[11px] font-medium text-[#DCC9FF]">{tool.outputFormat}</span>
                    </div>
                    <h3 className="font-display font-bold text-base text-white mb-1.5">{tool.name}</h3>
                    <p className="text-xs text-[#DCC9FF] leading-relaxed">{tool.shortDesc}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-white/90 group-hover:text-white">
                    <span>Open Tool</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* HOW IT WORKS SECTION */}
        <section id="how-it-works" className="mb-14">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-white mb-2">
              How KiKi Tech Works
            </h2>
            <p className="text-[#DCC9FF] text-sm sm:text-base">
              Four simple steps from messy files to polished, share-ready documents.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                title: 'Choose your tool',
                desc: 'Pick any PDF tool, converter, or Word/Excel/Slides editor—or ask KiKi AI to pick for you.',
                pose: 'waving' as const,
              },
              {
                step: '02',
                title: 'Upload your document',
                desc: 'Drag and drop your PDF, DOCX, XLSX, PPTX, or scanned images right into your browser.',
                pose: 'reading' as const,
              },
              {
                step: '03',
                title: 'Let KiKi help you',
                desc: 'Adjust settings, summarize content, polish writing, or annotate pages with KiKi by your side.',
                pose: 'explaining' as const,
              },
              {
                step: '04',
                title: 'Download your result',
                desc: 'Save your finished document instantly or store it in your synced KiKi Tech library.',
                pose: 'celebrating' as const,
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-[#34205F] rounded-[30px] p-6 flex flex-col justify-between shadow-[0_18px_35px_rgba(20,10,45,0.35)]"
              >
                <div>
                  <KikiMascot pose={item.pose} className="w-full h-44 rounded-2xl mb-4" />
                  <div className="text-xs font-mono-tabular font-semibold text-[#DCC9FF] mb-1">
                    Step {item.step}
                  </div>
                  <h3 className="font-display font-bold text-lg text-white mb-2">{item.title}</h3>
                  <p className="text-xs text-[#F0E6FF] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ABOUT KIKI & FINAL BRAND SECTION */}
        <section
          id="about-kiki"
          className="bg-gradient-to-br from-[#34205F] to-[#49366F] rounded-[36px] p-7 sm:p-11 border border-[#A06AFF]/30 shadow-[0_24px_55px_rgba(20,10,45,0.45)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-4 flex justify-center">
            <KikiMascot pose="thinking" className="w-64 h-64 rounded-[32px] shadow-2xl" />
          </div>
          <div className="lg:col-span-8 space-y-4">
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-white">
              KiKi Tech – Your Documents, Made Magical!
            </h2>
            <p className="text-[#F0E6FF] text-base leading-relaxed max-w-2xl">
              &ldquo;Hello! I&apos;m KiKi! 🐰 Your little document expert. Let&apos;s make your documents beautiful, organized, and easy to manage!&rdquo; Whether you are merging contracts, running OCR on lecture scans, or polishing a Word proposal, I explain every technical step in friendly, everyday language.
            </p>
            <p className="text-sm text-[#DCC9FF]">
              Let KiKi handle the complicated stuff. You just enjoy creating! 🐰💜
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenAi}
                className="px-6 py-3 rounded-full bg-white text-[#34205F] font-semibold text-sm hover:bg-[#F0E6FF] transition-colors cursor-pointer"
              >
                Chat with KiKi AI
              </button>
              <button
                type="button"
                onClick={onOpenAccount}
                className="px-6 py-3 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Open My Documents
              </button>
            </div>
          </div>
        </section>

        {/* SEO POPULAR TOOL GUIDES & QUIET FOOTER */}
        <footer className="mt-12 pt-8 border-t border-white/15 space-y-6 text-xs text-[#DCC9FF]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-semibold text-white">Popular PDF Guides:</span>
            {FEATURED_SEO_TOOL_IDS.slice(0, 8).map((id) => {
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
                  className="hover:text-white transition-colors"
                >
                  {t.name}
                </a>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
            <div>© {new Date().getFullYear()} KiKi Tech · Your Documents, Made Magical!</div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button type="button" onClick={() => scrollToSection('tools-section')} className="hover:text-white cursor-pointer">
                PDF Tools
              </button>
              <button type="button" onClick={() => onOpenWorkspace('word')} className="hover:text-white cursor-pointer">
                Word Editor
              </button>
              <button type="button" onClick={() => onOpenWorkspace('excel')} className="hover:text-white cursor-pointer">
                Excel Editor
              </button>
              <button type="button" onClick={() => onOpenWorkspace('powerpoint')} className="hover:text-white cursor-pointer">
                PowerPoint Editor
              </button>
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegalPage?.('about');
                }}
                className="hover:text-white"
              >
                About Us
              </a>
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegalPage?.('privacy');
                }}
                className="hover:text-white"
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegalPage?.('terms');
                }}
                className="hover:text-white"
              >
                Terms
              </a>
              <a
                href="/cookies"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegalPage?.('cookies');
                }}
                className="hover:text-white"
              >
                Cookie Policy
              </a>
              <a
                href="/data-retention"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegalPage?.('data-retention');
                }}
                className="hover:text-white"
              >
                Data Retention
              </a>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLegalPage?.('contact');
                }}
                className="hover:text-white"
              >
                Contact Us
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
