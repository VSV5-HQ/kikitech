import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { DocumentTool } from '../utils/toolCatalog';
import { KikiMascot } from './KikiMascot';
import { extractPdfPagesText } from '../services/pdfProcessor';
import {
  formatBytes,
  importDocxToHtml,
  importPptxFile,
  importSpreadsheetFile,
  triggerBlobDownload,
} from '../services/officeProcessor';
import { stripHtmlToBlocks } from '../utils/imageHelpers';
import { safeFetchJson } from '../utils/safeFetch';

interface AiToolModalProps {
  tool: DocumentTool | null;
  onClose: () => void;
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

type SummaryMode = 'short' | 'detailed' | 'key_points' | 'conclusions';
type WriterMode = 'draft' | 'rewrite' | 'improve';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const LANGUAGES = [
  'Spanish',
  'French',
  'German',
  'Chinese (Simplified)',
  'Japanese',
  'Korean',
  'Portuguese',
  'Italian',
  'Arabic',
  'Hindi',
  'Dutch',
  'Russian',
  'Vietnamese',
  'Thai',
];

const SAMPLE_DOC_TEXT = `KiKi Tech Q2 2026 Productivity Brief

Executive Summary
Teams using unified browser document tools cut routine file-handling time across PDF review, invoice compression, spreadsheet extraction, and slide preparation.

Key Findings
- Combining PDF, image, and office workflows in one workspace reduces tab switching.
- Client-side processing keeps sensitive drafts local until a user explicitly invokes an AI feature.
- Automated OCR and Markdown export make archived research searchable.

Action Items
1. Finalize Q3 accessibility audit across light and dark modes.
2. Expand template packs for student theses and project proposals.
3. Publish updated privacy disclosures covering server-side AI endpoints.`;

export const AiToolModal: React.FC<AiToolModalProps> = ({ tool, onClose, onRecordHistory }) => {
  const [sourceText, setSourceText] = useState('');
  const [sourceFileName, setSourceFileName] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);

  const [summaryMode, setSummaryMode] = useState<SummaryMode>('key_points');
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [writerMode, setWriterMode] = useState<WriterMode>('draft');
  const [instruction, setInstruction] = useState('');
  const [question, setQuestion] = useState('');

  const [resultText, setResultText] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');

  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!tool) return;
    setResultText('');
    setErrorMsg('');
    setCopied(false);
    setChatMessages([]);
    setChatInput('');
    setQuestion('');
    setInstruction('');
  }, [tool]);

  if (!tool) return null;

  const isChatTool = tool.id === 'ai-pdf-chat';

  const extractTextFromFile = async (file: File) => {
    setIsExtracting(true);
    setErrorMsg('');
    try {
      const lower = file.name.toLowerCase();
      let extracted = '';
      if (lower.endsWith('.pdf')) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const pages = await extractPdfPagesText(buf);
        extracted = pages.map((p, idx) => `--- Page ${idx + 1} ---\n${p}`).join('\n\n');
      } else if (lower.endsWith('.docx')) {
        const html = await importDocxToHtml(file);
        extracted = stripHtmlToBlocks(html).join('\n');
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        const sheet = await importSpreadsheetFile(file);
        extracted = sheet.rows.map((r) => r.join(' | ')).join('\n');
      } else if (lower.endsWith('.pptx')) {
        const slides = await importPptxFile(file);
        extracted = slides.map((s, idx) => `Slide ${idx + 1}: ${s.title}\n${s.body}`).join('\n\n');
      } else {
        extracted = await file.text();
      }

      const trimmed = extracted.trim().slice(0, 22000);
      if (!trimmed) {
        setErrorMsg('No selectable text found in this file. Try OCR PDF first for scanned pages.');
        return;
      }
      setSourceText(trimmed);
      setSourceFileName(`${file.name} (${formatBytes(file.size)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to extract text from file.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleRunWriteTool = async () => {
    if (!sourceText.trim()) {
      setErrorMsg('Please upload a document, paste text, or click "Use Sample Text" first.');
      return;
    }
    if (tool.id === 'ai-qa' && !question.trim()) {
      setErrorMsg('Please type a question to ask about your document.');
      return;
    }

    setIsRunning(true);
    setErrorMsg('');
    setResultText('');

    try {
      const action =
        tool.id === 'ai-summarizer'
          ? 'summarize'
          : tool.id === 'ai-translator'
          ? 'translate'
          : tool.id === 'ai-grammar'
          ? 'grammar'
          : tool.id === 'ai-qa'
          ? 'qa'
          : writerMode;

      const data = await safeFetchJson<{ text?: string; error?: string }>('/api/ai/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          text: sourceText.slice(0, 24000),
          summaryMode: tool.id === 'ai-summarizer' ? summaryMode : undefined,
          targetLanguage: tool.id === 'ai-translator' ? targetLanguage : undefined,
          instruction: tool.id === 'ai-qa' ? question.trim() : instruction.trim() || undefined,
          tone: 'professional',
        }),
      });

      const out = (data.text || '').trim();
      if (!out) {
        throw new Error(data.error || 'KiKi AI returned an empty response.');
      }
      setResultText(out);
      onRecordHistory?.({
        toolId: tool.id,
        toolName: tool.name,
        inputFileName: sourceFileName || 'Pasted text',
        outputFileName: `${tool.id}_result.md`,
        inputSizeBytes: sourceText.length,
        outputSizeBytes: out.length,
        status: 'completed',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach KiKi AI server.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleSendChat = async () => {
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    if (!sourceText.trim()) {
      setErrorMsg('Load a PDF/document or paste text above so KiKi AI can answer against it.');
      return;
    }

    const nextHistory: ChatMessage[] = [...chatMessages, { role: 'user', content: trimmed }];
    setChatMessages(nextHistory);
    setChatInput('');
    setIsRunning(true);
    setErrorMsg('');

    try {
      const data = await safeFetchJson<{ reply?: string; error?: string }>('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.slice(-10),
          documentContext: sourceText.slice(0, 12000),
          activeTool: tool.name,
          tone: 'friendly',
        }),
      });

      const reply = (data.reply || '').trim();
      if (!reply) throw new Error(data.error || 'KiKi AI returned an empty reply.');
      setChatMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chat request failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('Clipboard access was denied by your browser.');
    }
  };

  const handleDownloadResult = (ext: 'txt' | 'md') => {
    const content = isChatTool
      ? chatMessages.map((m) => `### ${m.role === 'user' ? 'You' : 'KiKi AI'}\n${m.content}`).join('\n\n')
      : resultText;
    if (!content.trim()) return;
    const blob = new Blob([content], {
      type: ext === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    });
    triggerBlobDownload(blob, `${tool.id}_output.${ext}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tool.name}
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#34205F] text-[#241447] dark:text-white rounded-[28px] shadow-2xl border border-[#8750ED]/25 dark:border-[#A06AFF]/40 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#8750ED] to-[#6F3BD9] dark:from-[#8750ED] dark:to-[#A06AFF] px-6 py-4 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <KikiMascot
              pose={isRunning ? 'thinking' : resultText || chatMessages.length > 0 ? 'celebrating' : 'explaining'}
              className="w-11 h-11 rounded-2xl shrink-0 border-2 border-white/80"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold truncate">{tool.name}</h2>
              <p className="text-xs text-[#F0E6FF] truncate">{tool.shortDesc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${tool.name}`}
            className="p-2 rounded-full hover:bg-white/20 text-white cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {/* Honest Server-Side AI Disclosure */}
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-400/15 border border-amber-300 dark:border-amber-300/40 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-100">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300" />
            <span>
              Files are parsed locally in your browser. When you click run or send, only the extracted text or prompt shown below is sent to the KiKi AI server endpoint for processing.
            </span>
          </div>

          {/* Document Input */}
          <div className="rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-5 border border-[#8750ED]/20 dark:border-[#A06AFF]/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#8750ED] dark:text-[#DCC9FF]" />
                <span>Source Document or Text</span>
                {sourceFileName && (
                  <span className="font-normal text-[#5B4586] dark:text-[#DCC9FF]">· {sourceFileName}</span>
                )}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={tool.accepts}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) extractTextFromFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isExtracting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#34205F] text-[#34205F] dark:text-white text-xs font-semibold border border-[#8750ED]/20 cursor-pointer"
                >
                  {isExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceText(SAMPLE_DOC_TEXT);
                    setSourceFileName('KiKi_Sample_Brief.txt');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#8750ED] text-white text-xs font-semibold cursor-pointer hover:bg-[#6F3BD9]"
                >
                  Use Sample Text
                </button>
              </div>
            </div>
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              rows={isChatTool ? 4 : 6}
              placeholder="Upload a PDF, Word, Excel, PowerPoint, CSV, or text file above — or paste your text directly here…"
              className="w-full rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 p-3.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#8750ED]"
            />
            <p className="text-[11px] text-[#5B4586] dark:text-[#DCC9FF] tabular-nums">
              {sourceText.length.toLocaleString()} / 24,000 characters
            </p>
          </div>

          {/* Mode-specific controls */}
          {tool.id === 'ai-summarizer' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#49366F] dark:text-[#DCC9FF] mr-1">Summary Format:</span>
              {([
                { id: 'short', label: 'Short' },
                { id: 'detailed', label: 'Detailed' },
                { id: 'key_points', label: 'Key Points' },
                { id: 'conclusions', label: 'Conclusions' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSummaryMode(m.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    summaryMode === m.id
                      ? 'bg-[#8750ED] text-white'
                      : 'bg-[#F5F1FF] dark:bg-[#49366F] text-[#34205F] dark:text-[#DCC9FF]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {tool.id === 'ai-translator' && (
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-[#49366F] dark:text-[#DCC9FF]">Target Language</label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="rounded-xl bg-[#F5F1FF] dark:bg-[#49366F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3.5 py-2 text-sm"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          )}

          {tool.id === 'ai-writer' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { id: 'draft', label: 'Draft From Notes' },
                  { id: 'rewrite', label: 'Rewrite Clearly' },
                  { id: 'improve', label: 'Improve Polish' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setWriterMode(m.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      writerMode === m.id
                        ? 'bg-[#8750ED] text-white'
                        : 'bg-[#F5F1FF] dark:bg-[#49366F] text-[#34205F] dark:text-[#DCC9FF]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Optional instruction (e.g., 'Format as an executive email under 180 words')"
                className="w-full rounded-xl bg-[#F5F1FF] dark:bg-[#49366F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {tool.id === 'ai-qa' && (
            <div>
              <label className="block text-xs font-semibold text-[#49366F] dark:text-[#DCC9FF] mb-1.5">
                Your Question About the Document
              </label>
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g., What are the main action items and deadlines?"
                className="w-full rounded-xl bg-[#F5F1FF] dark:bg-[#49366F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-400/50 text-rose-800 dark:text-rose-100 px-4 py-3 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Output Area */}
          {isChatTool ? (
            <div className="rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-4 border border-[#8750ED]/20 dark:border-[#A06AFF]/25 space-y-3">
              <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-[#5B4586] dark:text-[#DCC9FF] text-center py-6">
                    Upload a PDF or paste text above, then ask KiKi AI a question below.
                  </p>
                ) : (
                  chatMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#8750ED] text-white ml-8'
                          : 'bg-white dark:bg-[#34205F] text-[#241447] dark:text-[#F0E6FF] mr-8 border border-[#8750ED]/15'
                      }`}
                    >
                      {m.content}
                    </div>
                  ))
                )}
                {isRunning && (
                  <div className="inline-flex items-center gap-2 text-xs text-[#5B4586] dark:text-[#DCC9FF]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>KiKi AI is reading your document…</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendChat();
                    }
                  }}
                  placeholder="Ask a question about this document…"
                  className="flex-1 rounded-xl bg-white dark:bg-[#34205F] border border-[#8750ED]/25 dark:border-[#A06AFF]/30 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={handleSendChat}
                  disabled={isRunning || !chatInput.trim()}
                  aria-label="Send message"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8750ED] hover:bg-[#6F3BD9] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </div>
          ) : (
            resultText && (
              <div className="rounded-2xl bg-[#F5F1FF] dark:bg-[#49366F] p-5 border border-[#8750ED]/20 dark:border-[#A06AFF]/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm">KiKi AI Result</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(resultText)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#34205F] text-xs font-semibold cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadResult('md')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#34205F] text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.MD</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadResult('txt')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#34205F] text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.TXT</span>
                    </button>
                  </div>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#34205F] p-4 text-sm whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto border border-[#8750ED]/15">
                  {resultText}
                </div>
              </div>
            )
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F5F1FF] dark:bg-[#2A194E] border-t border-[#8750ED]/20 dark:border-[#A06AFF]/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isChatTool && chatMessages.length > 0 && (
              <button
                type="button"
                onClick={() => handleDownloadResult('md')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-[#34205F] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Chat (.MD)</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-[#49366F] dark:text-[#DCC9FF] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Close
            </button>
            {!isChatTool && (
              <button
                type="button"
                onClick={handleRunWriteTool}
                disabled={isRunning || !sourceText.trim()}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#8750ED] hover:bg-[#6F3BD9] text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
              >
                {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{isRunning ? 'Running KiKi AI…' : 'Run KiKi AI'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
