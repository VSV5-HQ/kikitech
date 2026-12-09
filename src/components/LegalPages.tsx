import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, Send, ShieldCheck } from 'lucide-react';
import { LEGAL_PAGE_META, LegalPageId } from '../utils/seo';
import { KikiMascot } from './KikiMascot';
import { ApiResponseError, safeFetchJson } from '../utils/safeFetch';

interface LegalPagesProps {
  page: LegalPageId;
  onNavigateHome: () => void;
  onNavigateLegal: (page: LegalPageId) => void;
  consentStatus: 'accepted' | 'essential' | null;
  onResetConsent: () => void;
}

const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL || '').trim() || 'support@kikitech.example.com';

export const LegalPages: React.FC<LegalPagesProps> = ({
  page,
  onNavigateHome,
  onNavigateLegal,
  consentStatus,
  onResetConsent,
}) => {
  const meta = LEGAL_PAGE_META[page];

  // Contact form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactSuccess, setContactSuccess] = useState('');

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    setContactSuccess('');
    setSending(true);
    try {
      const data = await safeFetchJson<{ ok?: boolean; ticketId?: string; message?: string }>(
        '/api/contact',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, subject, message }),
        },
      );
      setContactSuccess(data.message || 'Inquiry submitted!');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      const clientWebhookUrl = (import.meta.env.VITE_CONTACT_WEBHOOK_URL || '').trim();
      const hasValidClientWebhook =
        /^https?:\/\//i.test(clientWebhookUrl) &&
        !clientWebhookUrl.startsWith('MY_') &&
        !clientWebhookUrl.includes('example.com');
      const canFallbackToAppsScript =
        hasValidClientWebhook &&
        err instanceof ApiResponseError &&
        (err.status === 404 || err.status === 405 || err.message.includes('HTML'));

      if (canFallbackToAppsScript) {
        try {
          const webhookRes = await fetch(clientWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            redirect: 'follow',
            body: JSON.stringify({ name, email, subject, message }),
          });
          const rawText = (await webhookRes.text().catch(() => '')).trim();
          if (!webhookRes.ok) {
            throw new Error(`Contact webhook failed (HTTP ${webhookRes.status}).`);
          }
          if (rawText.startsWith('{')) {
            try {
              const parsed = JSON.parse(rawText) as { ok?: boolean; status?: string; error?: string; message?: string };
              if (parsed.ok === false || parsed.status === 'error') {
                throw new Error(parsed.error || parsed.message || 'Contact webhook rejected the submission.');
              }
            } catch (parseErr) {
              if (parseErr instanceof SyntaxError) {
                console.warn('[CONTACT_WEBHOOK_NON_JSON]', rawText.slice(0, 120));
              } else {
                throw parseErr;
              }
            }
          }
          setContactSuccess(`Thank you, ${name}! Your inquiry has been sent.`);
          setName('');
          setEmail('');
          setSubject('');
          setMessage('');
          return;
        } catch (webhookErr) {
          console.error('[CONTACT_WEBHOOK_FAILED]', webhookErr);
          setContactError(
            webhookErr instanceof Error ? webhookErr.message : 'Unable to send message via contact webhook.',
          );
          return;
        }
      }

      console.error('[CONTACT_SUBMIT_FAILED]', err);
      setContactError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#49366F] text-white overflow-x-hidden">
      <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#34205F] hover:bg-[#8750ED] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to KiKi Tech</span>
          </button>

          <nav aria-label="Legal and Company Navigation" className="flex flex-wrap gap-2">
            {(Object.keys(LEGAL_PAGE_META) as LegalPageId[]).map((id) => (
              <a
                key={id}
                href={`/${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateLegal(id);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  page === id
                    ? 'bg-white text-[#34205F]'
                    : 'bg-[#34205F] text-[#DCC9FF] hover:bg-[#8750ED] hover:text-white'
                }`}
              >
                {LEGAL_PAGE_META[id].heading.replace(' Policy', '').replace('File Processing & ', '')}
              </a>
            ))}
          </nav>
        </header>

        {/* Hero Banner */}
        <section className="bg-gradient-to-br from-[#8750ED] to-[#9B64FA] rounded-[34px] p-7 sm:p-10 shadow-2xl flex flex-col sm:flex-row items-center gap-6">
          <div className="bg-[#34205F] rounded-[28px] p-3 shrink-0">
            <KikiMascot pose={page === 'about' ? 'waving' : page === 'contact' ? 'celebrating' : 'reading'} className="w-28 h-28 rounded-2xl" />
          </div>
          <div className="space-y-2 text-center sm:text-left">
            <h1 className="font-display font-bold text-3xl sm:text-4xl">{meta.heading}</h1>
            <p className="text-sm sm:text-base text-[#F0E6FF] max-w-2xl">{meta.description}</p>
            <p className="text-xs text-[#DCC9FF]">Effective Date: December 2026 · KiKi Tech Platform</p>
          </div>
        </section>

        {/* Main Content Card */}
        <main className="bg-[#34205F] rounded-[34px] p-6 sm:p-10 shadow-xl space-y-6 text-sm leading-relaxed text-[#F0E6FF]">
          {page === 'about' && (
            <>
              <h2 className="font-display font-bold text-2xl text-white">Making Every Document Workflow Simple</h2>
              <p>
                <strong>KiKi Tech</strong> (&ldquo;Your Documents, Made Magical!&rdquo;) is an online PDF utility suite, Office document workspace, and AI assistant experience designed so anyone—students, teams, creators, and everyday readers—can organize, convert, edit, and polish files without steep learning curves.
              </p>
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div className="bg-[#49366F] rounded-2xl p-5 space-y-2">
                  <h3 className="font-display font-bold text-base text-white">45+ Integrated Tools &amp; Suites</h3>
                  <p className="text-xs text-[#DCC9FF]">
                    Merge, split, compress, annotate, sign, OCR, and convert PDFs alongside built-in Word, Excel, and PowerPoint editors directly in the browser.
                  </p>
                </div>
                <div className="bg-[#49366F] rounded-2xl p-5 space-y-2">
                  <h3 className="font-display font-bold text-base text-white">Meet KiKi — The Scholar Bunny</h3>
                  <p className="text-xs text-[#DCC9FF]">
                    KiKi AI translates confusing document tasks into clear, step-by-step advice, summarizes uploaded text, and helps refine your writing.
                  </p>
                </div>
              </div>
            </>
          )}

          {page === 'contact' && (
            <div className="grid lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 space-y-4">
                <h2 className="font-display font-bold text-2xl text-white">Get in Touch</h2>
                <p className="text-xs sm:text-sm text-[#DCC9FF]">
                  Have a question about a PDF tool, need help with your saved library, or want to report a technical issue? Send us a message directly using this form.
                </p>
                <div className="bg-[#49366F] rounded-2xl p-4 flex items-center gap-3">
                  <Mail className="w-5 h-5 text-[#DCC9FF] shrink-0" />
                  <div>
                    <div className="text-xs text-[#DCC9FF]">Support Email</div>
                    <div className="font-semibold text-white">{SUPPORT_EMAIL}</div>
                  </div>
                </div>
                <div className="bg-[#49366F] rounded-2xl p-4 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <p className="text-xs text-[#DCC9FF]">
                    Please do not include passwords, payment card details, or confidential documents inside support messages.
                  </p>
                </div>
              </div>

              <form onSubmit={handleContactSubmit} className="lg:col-span-7 space-y-4 bg-[#49366F] p-6 rounded-3xl">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs text-[#DCC9FF] mb-1">Your Name</label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm text-white border border-[#A06AFF]/30 focus:outline-none focus:border-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-xs text-[#DCC9FF] mb-1">Email Address</label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm text-white border border-[#A06AFF]/30 focus:outline-none focus:border-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-xs text-[#DCC9FF] mb-1">Subject</label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    minLength={3}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Question about OCR or Document Workspace"
                    className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm text-white border border-[#A06AFF]/30 focus:outline-none focus:border-white"
                  />
                </div>
                <div>
                  <label htmlFor="contact-message" className="block text-xs text-[#DCC9FF] mb-1">Message</label>
                  <textarea
                    id="contact-message"
                    required
                    minLength={10}
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us how KiKi Tech can help..."
                    className="w-full rounded-2xl bg-[#34205F] px-4 py-3 text-sm text-white border border-[#A06AFF]/30 focus:outline-none focus:border-white"
                  />
                </div>

                {contactError && (
                  <div className="rounded-2xl bg-rose-500/20 border border-rose-300/40 px-4 py-2.5 text-xs text-rose-100 space-y-1">
                    <div>{contactError}</div>
                    {contactError.includes('CONTACT_WEBHOOK_URL') && (
                      <div>
                        Direct support:{' '}
                        <a href={`mailto:${SUPPORT_EMAIL}`} className="underline font-semibold text-white">
                          {SUPPORT_EMAIL}
                        </a>
                      </div>
                    )}
                  </div>
                )}
                {contactSuccess && (
                  <div className="rounded-2xl bg-emerald-500/20 border border-emerald-300/40 px-4 py-2.5 text-xs text-emerald-100 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{contactSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#34205F] font-semibold text-sm hover:bg-[#F0E6FF] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? 'Sending...' : 'Send Message'}</span>
                </button>
              </form>
            </div>
          )}

          {page === 'privacy' && (
            <>
              <h2 className="font-display font-bold text-xl text-white">1. Information We Collect</h2>
              <p>
                <strong>Account Information:</strong> If you choose to sign in using Google Firebase Authentication, we receive your Firebase user identifier, display name, email address, and optional profile photo URL strictly to manage your personal KiKi Tech workspace and document library. Guest users can use all local PDF and editor tools without creating an account.
              </p>
              <p>
                <strong>Saved Documents &amp; Preferences:</strong> When you click &ldquo;Save&rdquo; while signed in, your document title, editor contents, preferences, and processing metadata are stored under your account inside Cloud Firestore.
              </p>

              <h2 className="font-display font-bold text-xl text-white">2. How Files &amp; AI Prompts Are Processed</h2>
              <p>
                Most PDF, spreadsheet, presentation, and Word operations run locally inside your web browser. When you invoke <strong>KiKi AI</strong> chat or writing features, the prompt and optional excerpt you choose to share are transmitted over HTTPS to our backend API and processed by Google&apos;s Gemini API to generate your response. We do not sell your documents or prompts.
              </p>

              <h2 className="font-display font-bold text-xl text-white">3. Analytics &amp; Error Diagnostics</h2>
              <p>
                Optional Google Analytics 4 usage tracking activates only if you grant consent in our cookie banner. Basic anonymized server error logs may record technical failure codes and routes (with query secrets stripped) to keep the service reliable.
              </p>

              <h2 className="font-display font-bold text-xl text-white">4. Your Choices &amp; Deletion Rights</h2>
              <p>
                You may delete saved documents from your library at any time inside Account &rarr; My Documents, revoke cookie consent on our Cookie Policy page, or contact us at {SUPPORT_EMAIL} for assistance with account removal.
              </p>
            </>
          )}

          {page === 'terms' && (
            <>
              <h2 className="font-display font-bold text-xl text-white">1. Acceptance of Terms</h2>
              <p>
                By accessing or using KiKi Tech, you agree to comply with these Terms of Service and applicable laws. If you do not agree, please discontinue use of the platform.
              </p>

              <h2 className="font-display font-bold text-xl text-white">2. User Content &amp; Responsibilities</h2>
              <p>
                You retain ownership of all documents, spreadsheets, slides, images, and text you process or create on KiKi Tech. You confirm that you hold the necessary rights to upload, edit, unlock, or convert any files you supply, and you agree not to upload malicious files, malware, or unlawful material, nor attempt to bypass rate limits or security controls.
              </p>

              <h2 className="font-display font-bold text-xl text-white">3. AI Outputs &amp; Service Limitations</h2>
              <p>
                KiKi AI provides automated writing, summarization, and tool guidance. AI outputs can occasionally contain inaccuracies and should be reviewed by you before relying on them for legal, financial, academic, or medical purposes. Standard browser PDF password protection flattens forms and stamps visual notices; verify critical cryptographic requirements independently.
              </p>

              <h2 className="font-display font-bold text-xl text-white">4. Disclaimer</h2>
              <p>
                KiKi Tech is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of uninterrupted availability or fitness for a particular purpose. Always retain original backups of important files.
              </p>
            </>
          )}

          {page === 'cookies' && (
            <>
              <h2 className="font-display font-bold text-xl text-white">1. How KiKi Tech Uses Storage &amp; Cookies</h2>
              <p>
                We distinguish between strictly necessary browser storage needed for core functionality and optional analytics cookies that require your explicit consent.
              </p>
              <div className="bg-[#49366F] rounded-2xl p-5 space-y-2">
                <h3 className="font-display font-bold text-base text-white">Essential Storage (Always Active)</h3>
                <ul className="list-disc pl-5 text-xs text-[#DCC9FF] space-y-1">
                  <li><code>kiki_cookie_consent</code>: Remembers whether you accepted or declined optional analytics.</li>
                  <li><code>kiki_guest_docs</code>: Stores local drafts when using Word/Excel/Slides as a guest without signing in.</li>
                  <li>Firebase Auth session state: Keeps signed-in users authenticated cleanly across reloads.</li>
                </ul>
              </div>
              <div className="bg-[#49366F] rounded-2xl p-5 space-y-2">
                <h3 className="font-display font-bold text-base text-white">Optional Analytics Cookies (Consent Required)</h3>
                <p className="text-xs text-[#DCC9FF]">
                  When you click &ldquo;Accept Analytics&rdquo; and a Google Analytics 4 measurement ID is configured, GA4 scripts record aggregated page views and feature usage with IP anonymization enabled. Clicking &ldquo;Essential Only&rdquo; prevents GA4 from loading.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#49366F] rounded-2xl p-4">
                <span className="text-xs text-[#F0E6FF]">
                  Current preference: <strong>{consentStatus || 'Not yet selected'}</strong>
                </span>
                <button
                  type="button"
                  onClick={onResetConsent}
                  className="px-4 py-2 rounded-full bg-white text-[#34205F] font-semibold text-xs hover:bg-[#F0E6FF] cursor-pointer"
                >
                  Change Cookie Preference
                </button>
              </div>
            </>
          )}

          {page === 'data-retention' && (
            <>
              <h2 className="font-display font-bold text-xl text-white">1. Browser-Side Processing (No Server Upload)</h2>
              <p>
                PDF merging, splitting, rotation, compression, OCR, redaction, watermarking, metadata editing, and Word/Excel/PowerPoint conversion run directly inside your browser&apos;s memory. Once you close or refresh the tab, temporary browser blobs are released automatically.
              </p>

              <h2 className="font-display font-bold text-xl text-white">2. Optional Cloud Checksum Inspection</h2>
              <p>
                If you explicitly click &ldquo;Verify file checksum via KiKi Cloud&rdquo; inside a PDF tool, the file (up to 25 MB) is transmitted to temporary server RAM solely to validate its format header and compute a SHA-256 digest. The uploaded memory buffer is immediately overwritten with zeros and discarded as soon as the response completes—no copy is written to disk.
              </p>

              <h2 className="font-display font-bold text-xl text-white">3. Cloud Library &amp; History Retention</h2>
              <p>
                Documents you save while signed in, along with tool processing history entries, remain stored under your isolated Firebase account until you delete them using the trash icon in &ldquo;My Documents&rdquo; or request account deletion.
              </p>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
