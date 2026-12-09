import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { CATEGORY_LABELS, DOCUMENT_TOOLS, DocumentTool, findToolById } from '../utils/toolCatalog';
import { FEATURED_SEO_TOOL_IDS, LegalPageId } from '../utils/seo';
import { KikiMascot } from './KikiMascot';

interface ToolSeoPageProps {
  tool: DocumentTool;
  onLaunchTool: (tool: DocumentTool) => void;
  onAskKiki: (prompt: string) => void;
  onNavigateHome: () => void;
  onNavigateTool: (toolId: string) => void;
  onNavigateLegal: (page: LegalPageId) => void;
}

export const ToolSeoPage: React.FC<ToolSeoPageProps> = ({
  tool,
  onLaunchTool,
  onAskKiki,
  onNavigateHome,
  onNavigateTool,
  onNavigateLegal,
}) => {
  const category = CATEGORY_LABELS[tool.category];
  const relatedTools = DOCUMENT_TOOLS.filter(
    (t) => !t.workspaceMode && t.id !== tool.id && (t.category === tool.category || FEATURED_SEO_TOOL_IDS.includes(t.id as typeof FEATURED_SEO_TOOL_IDS[number])),
  ).slice(0, 6);

  const faqs = [
    {
      q: `Are my files uploaded to a public server when using ${tool.name}?`,
      a: `By default, ${tool.name} processes your ${tool.accepts} files directly inside your browser memory. If you optionally click the cloud checksum verification link, only that inspection runs in volatile server memory and is immediately cleared.`,
    },
    {
      q: `What file formats does ${tool.name} accept and produce?`,
      a: `You can upload ${tool.accepts} files up to 25 MB each. Your output is exported cleanly as ${tool.outputFormat}.`,
    },
    {
      q: `Can KiKi AI help if I get stuck using ${tool.name}?`,
      a: `Yes! Click "Ask KiKi AI" at any time for friendly, plain-language guidance or document summaries.`,
    },
  ];

  return (
    <div className="w-full min-h-screen bg-[#49366F] text-white overflow-x-hidden">
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-10">
        {/* Top Breadcrumb Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#34205F] hover:bg-[#8750ED] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to KiKi Tech Home</span>
          </button>
          <span className="text-xs font-medium text-[#DCC9FF]">{category.title}</span>
        </header>

        {/* Main Tool SEO Hero */}
        <section className="bg-gradient-to-br from-[#8750ED] to-[#9B64FA] rounded-[36px] p-7 sm:p-12 shadow-[0_24px_60px_rgba(24,10,56,0.45)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#34205F]/65 text-xs font-semibold text-[#F0E6FF]">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>Browser-Powered · {tool.accepts} → {tool.outputFormat}</span>
            </div>

            <h1 className="font-display font-bold text-3xl sm:text-5xl leading-tight">
              {tool.name}
            </h1>

            <p className="text-base sm:text-lg text-[#F0E6FF] leading-relaxed max-w-2xl">
              {tool.shortDesc} Built into KiKi Tech for instant online processing with clear guidance from KiKi AI.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onLaunchTool(tool)}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white text-[#34205F] font-semibold text-sm sm:text-base hover:bg-[#F0E6FF] shadow-xl transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                <span>Open {tool.name}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onAskKiki(`Guide me step by step on how to use ${tool.name}.`)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border-2 border-white/75 text-white font-semibold text-sm sm:text-base hover:bg-white/15 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Ask KiKi AI</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center">
            <div className="bg-[#34205F] rounded-[32px] p-4 shadow-2xl">
              <KikiMascot pose="explaining" className="w-56 h-56 sm:w-64 sm:h-64 rounded-[24px]" />
            </div>
          </div>
        </section>

        {/* How It Works Step-by-Step */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#34205F] rounded-[32px] p-7 sm:p-9 shadow-xl space-y-5">
            <h2 className="font-display font-bold text-2xl">
              How to Use {tool.name} in 5 Simple Steps
            </h2>
            <ol className="space-y-4">
              {tool.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3.5 bg-[#49366F] rounded-2xl p-4">
                  <span className="w-7 h-7 rounded-full bg-[#8750ED] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-sm text-[#F0E6FF] leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-5 bg-[#34205F] rounded-[32px] p-7 sm:p-9 shadow-xl space-y-5">
            <h2 className="font-display font-bold text-2xl">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {faqs.map((item, idx) => (
                <div key={idx} className="bg-[#49366F] rounded-2xl p-4 space-y-1.5">
                  <h3 className="font-display font-semibold text-sm text-white flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>{item.q}</span>
                  </h3>
                  <p className="text-xs text-[#DCC9FF] leading-relaxed pl-6">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Related Tools Directory for SEO Internal Linking */}
        <section className="bg-[#8750ED] rounded-[34px] p-7 sm:p-9 shadow-xl space-y-5">
          <h2 className="font-display font-bold text-2xl">More Popular KiKi PDF Tools</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {relatedTools.map((rel) => (
              <a
                key={rel.id}
                href={`/tools/${rel.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateTool(rel.id);
                }}
                className="bg-[#34205F] hover:bg-[#2A1850] rounded-2xl p-5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-display font-bold text-base text-white truncate">{rel.name}</div>
                  <div className="text-xs text-[#DCC9FF] truncate">{rel.shortDesc}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#DCC9FF] shrink-0" />
              </a>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            {FEATURED_SEO_TOOL_IDS.map((id) => {
              const t = findToolById(id);
              if (!t || t.id === tool.id) return null;
              return (
                <a
                  key={id}
                  href={`/tools/${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateTool(id);
                  }}
                  className="text-xs px-3 py-1.5 rounded-full bg-[#34205F]/80 hover:bg-[#34205F] text-[#F0E6FF]"
                >
                  {t.name}
                </a>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <footer className="pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-[#DCC9FF]">
          <div>© {new Date().getFullYear()} KiKi Tech · Your Documents, Made Magical!</div>
          <div className="flex flex-wrap items-center gap-4">
            <a href="/privacy" onClick={(e) => { e.preventDefault(); onNavigateLegal('privacy'); }} className="hover:text-white">Privacy Policy</a>
            <a href="/terms" onClick={(e) => { e.preventDefault(); onNavigateLegal('terms'); }} className="hover:text-white">Terms of Service</a>
            <a href="/data-retention" onClick={(e) => { e.preventDefault(); onNavigateLegal('data-retention'); }} className="hover:text-white">Data Retention</a>
            <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigateLegal('contact'); }} className="hover:text-white">Contact Us</a>
          </div>
        </footer>
      </div>
    </div>
  );
};
