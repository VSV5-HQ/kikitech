import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  FileText,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { KikiMascot } from './KikiMascot';
import { extractPdfPagesText } from '../services/pdfProcessor';
import { importDocxToHtml, importPptxFile, importSpreadsheetFile } from '../services/officeProcessor';
import { findToolById } from '../utils/toolCatalog';
import { safeFetchJson } from '../utils/safeFetch';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedToolId?: string;
  recommendedToolName?: string;
  stepByStep?: string[];
  suggestedFollowUps?: string[];
}

interface KikiAiDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  onOpenTool: (toolId: string) => void;
  activeToolName?: string;
  documentContext?: string;
  aiTone?: 'friendly' | 'concise' | 'academic';
  hideFloatingButton?: boolean;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Hello! I'm KiKi! 🐰 Your little document expert. Let's make your documents beautiful, organized, and easy to manage!",
  suggestedFollowUps: [
    'I want to combine two PDF files.',
    'How do I extract text from a scanned PDF?',
    'Help me compress a large PDF.',
  ],
};

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const KikiAiDrawer: React.FC<KikiAiDrawerProps> = ({
  isOpen,
  onToggle,
  onOpenTool,
  activeToolName,
  documentContext,
  aiTone = 'friendly',
  hideFloatingButton = false,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedDocName, setUploadedDocName] = useState('');
  const [uploadedDocText, setUploadedDocText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, isOpen]);

  const handleUploadInChat = async (file: File) => {
    setErrorMsg('');
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg('Please upload a file smaller than 25 MB for KiKi AI to read.');
      return;
    }
    try {
      const lower = file.name.toLowerCase();
      let extracted = '';
      if (lower.endsWith('.pdf')) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const pages = await extractPdfPagesText(buf);
        extracted = pages.map((p, i) => `[Page ${i + 1}]\n${p}`).join('\n\n');
      } else if (lower.endsWith('.docx')) {
        const html = await importDocxToHtml(file);
        const parsed = new DOMParser().parseFromString(html, 'text/html');
        extracted = parsed.body.textContent || '';
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.csv')) {
        const { rows } = await importSpreadsheetFile(file);
        extracted = rows.slice(0, 80).map((r) => r.join(' | ')).join('\n');
      } else if (lower.endsWith('.pptx')) {
        const slides = await importPptxFile(file);
        extracted = slides.map((s, i) => `Slide ${i + 1}: ${s.title}\n${s.body}`).join('\n\n');
      } else {
        extracted = await file.text();
      }

      setUploadedDocName(file.name);
      setUploadedDocText(extracted.slice(0, 24000));
      setMessages((prev) => [
        ...prev,
        {
          id: `doc-${Date.now()}`,
          role: 'assistant',
          text: `I've read "${file.name}"! Ask me to summarize it, explain a paragraph, or extract key points.`,
          suggestedFollowUps: [
            `Summarize ${file.name} in bullet points.`,
            'What are the key takeaways in this document?',
          ],
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read that file.');
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textToSend) setInput('');
    setIsLoading(true);
    setErrorMsg('');

    try {
      const combinedContext = [documentContext, uploadedDocText]
        .filter(Boolean)
        .join('\n\n---\n\n');

      const data = await safeFetchJson<{
        reply?: string;
        recommendedToolId?: string;
        recommendedToolName?: string;
        stepByStep?: string[];
        suggestedFollowUps?: string[];
      }>('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          documentContext: combinedContext,
          activeTool: activeToolName || '',
          aiTone,
        }),
      });

      const matchedTool = data.recommendedToolId ? findToolById(data.recommendedToolId) : undefined;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'I am here to help with your document!',
          recommendedToolId: matchedTool ? matchedTool.id : undefined,
          recommendedToolName: matchedTool ? matchedTool.name : data.recommendedToolName,
          stepByStep: Array.isArray(data.stepByStep) ? data.stepByStep : undefined,
          suggestedFollowUps: Array.isArray(data.suggestedFollowUps) ? data.suggestedFollowUps : undefined,
        },
      ]);
    } catch (err) {
      console.error('[KIKI_AI_CHAT_FAILED]', err);
      const msg = err instanceof Error ? err.message : 'Unable to connect to KiKi AI.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVoice = () => {
    if (!speechSupported) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev: SpeechRecognitionEventLike) => {
      const transcript = ev.results[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  return (
    <>
      {/* Floating KiKi AI Trigger Button */}
      {!isOpen && !hideFloatingButton && (
        <button
          type="button"
          onClick={onToggle}
          aria-label="Open KiKi AI Assistant"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2.5 sm:gap-3 pl-1.5 pr-3.5 sm:pl-2 sm:pr-5 py-1.5 sm:py-2 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-white shadow-[0_14px_34px_rgba(20,10,45,0.55)] border border-[#DCC9FF]/40 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
        >
          <KikiMascot pose="waving" className="w-9 h-9 sm:w-11 sm:h-11 rounded-full shrink-0 border-2 border-white/80" />
          <span className="font-display font-semibold text-xs sm:text-sm whitespace-nowrap">Ask KiKi AI</span>
        </button>
      )}

      {/* Floating Chatbot Panel */}
      {isOpen && (
        <aside
          aria-label="KiKi AI Assistant Panel"
          className="fixed bottom-5 right-5 z-50 w-[min(420px,calc(100vw-24px))] h-[min(640px,calc(100vh-36px))] bg-[#34205F] text-white rounded-[28px] shadow-[0_24px_60px_rgba(12,6,30,0.75)] border border-[#A06AFF]/40 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#8750ED] to-[#A06AFF] px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <KikiMascot
                pose={isLoading ? 'thinking' : 'explaining'}
                className="w-12 h-12 rounded-2xl shrink-0 border-2 border-white/80 shadow-md"
              />
              <div className="min-w-0">
                <h2 className="font-display font-bold text-base leading-tight truncate">KiKi AI</h2>
                <p className="text-xs text-[#F0E6FF] truncate">Scholar Bunny Document Expert</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMessages([WELCOME_MESSAGE]);
                  setUploadedDocName('');
                  setUploadedDocText('');
                  setErrorMsg('');
                }}
                aria-label="Clear conversation"
                title="Clear conversation"
                className="p-2 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggle}
                aria-label="Close KiKi AI Assistant"
                className="p-2 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Attached File Indicator */}
          {uploadedDocName && (
            <div className="px-4 py-2 bg-[#49366F] border-b border-[#A06AFF]/25 flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-[#F0E6FF] truncate">
                <FileText className="w-3.5 h-3.5 shrink-0 text-[#DCC9FF]" />
                <span className="truncate">Context: {uploadedDocName}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setUploadedDocName('');
                  setUploadedDocText('');
                }}
                className="text-[#DCC9FF] hover:text-white shrink-0 cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}

          {/* Conversation History */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#8750ED] text-white rounded-br-sm shadow-md'
                      : 'bg-[#49366F] text-[#F0E6FF] rounded-bl-sm border border-[#A06AFF]/25'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {msg.stepByStep && msg.stepByStep.length > 0 && (
                    <ol className="mt-2.5 pt-2.5 border-t border-white/15 space-y-1 text-xs text-[#DCC9FF]">
                      {msg.stepByStep.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  )}

                  {msg.recommendedToolId && (
                    <button
                      type="button"
                      onClick={() => onOpenTool(msg.recommendedToolId!)}
                      className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#34205F] font-semibold text-xs hover:bg-[#F0E6FF] transition-colors shadow-sm cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#8750ED]" />
                      <span>Open {msg.recommendedToolName || 'Tool'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {msg.role === 'assistant' && msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                    {msg.suggestedFollowUps.map((sug, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendMessage(sug)}
                        className="text-left text-xs px-3 py-1.5 rounded-full bg-[#49366F]/80 hover:bg-[#8750ED] text-[#DCC9FF] hover:text-white border border-[#A06AFF]/30 transition-colors cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2.5 text-xs text-[#DCC9FF] bg-[#49366F]/70 rounded-2xl px-4 py-2.5 w-fit">
                <KikiMascot pose="thinking" className="w-6 h-6 rounded-full" />
                <span>KiKi is reading and thinking...</span>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl bg-red-500/20 border border-red-300/40 px-3.5 py-2.5 text-xs text-red-100">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-[#49366F] border-t border-[#A06AFF]/25 flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.xlsx,.csv,.pptx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadInChat(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload document to KiKi AI"
              title="Upload PDF, Word, Excel, or PowerPoint for KiKi to read"
              className="p-2.5 rounded-full bg-[#34205F] hover:bg-[#8750ED] text-[#DCC9FF] hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {speechSupported && (
              <button
                type="button"
                onClick={toggleVoice}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={isListening ? 'Listening...' : 'Voice input'}
                className={`p-2.5 rounded-full transition-colors shrink-0 cursor-pointer ${
                  isListening
                    ? 'bg-rose-500 text-white'
                    : 'bg-[#34205F] hover:bg-[#8750ED] text-[#DCC9FF] hover:text-white'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask KiKi anything about your document..."
              className="flex-1 min-w-0 bg-[#34205F] text-white placeholder-[#DCC9FF]/60 text-sm px-4 py-2.5 rounded-full border border-[#A06AFF]/30 focus:outline-none focus:border-white"
            />

            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message to KiKi AI"
              className="p-2.5 rounded-full bg-white text-[#34205F] hover:bg-[#F0E6FF] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
};
