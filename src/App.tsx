import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, formatFirebaseAuthError, googleProvider } from './firebase';
import {
  HistoryRecord,
  SavedDocRecord,
  UserProfileRecord,
  deleteUserDocument,
  ensureUserProfile,
  loadProcessingHistory,
  loadUserDocuments,
  logProcessingHistory,
  saveUserDocument,
  toggleDocumentFavorite,
  updateUserProfileSettings,
} from './services/firestoreService';
import {
  DocumentTool,
  detectBestToolForFile,
  findToolById,
  getRecentToolIds,
  getToolRunnerKind,
  recordRecentToolId,
} from './utils/toolCatalog';
import {
  AppRoute,
  LegalPageId,
  applySeoMetadata,
  getSeoMetadataForRoute,
  parseAppRoute,
  routeToPath,
} from './utils/seo';
import {
  CookieConsentStatus,
  clearCookieConsent,
  getCookieConsent,
  initConsentAnalytics,
  installGlobalErrorMonitor,
  reportClientError,
  setCookieConsent,
  trackActivityEvent,
  trackPageView,
} from './services/analyticsService';
import { HomePage } from './components/HomePage';
import { ToolRunnerModal } from './components/ToolRunnerModal';
import { ImageToolModal } from './components/ImageToolModal';
import { AiToolModal } from './components/AiToolModal';
import { DocumentWorkspace, WorkspaceMode } from './components/DocumentWorkspace';
import { KikiAiDrawer } from './components/KikiAiDrawer';
import { AccountModal } from './components/AccountModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToolSeoPage } from './components/ToolSeoPage';
import { LegalPages } from './components/LegalPages';
import { CookieConsentBanner } from './components/CookieConsentBanner';

const GUEST_DOCS_KEY = 'kiki_guest_docs';

function loadGuestDocs(): SavedDocRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_DOCS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [documents, setDocuments] = useState<SavedDocRecord[]>(() => loadGuestDocs());
  const [history, setHistory] = useState<HistoryRecord[]>([]);

  const [route, setRoute] = useState<AppRoute>(() =>
    parseAppRoute(typeof window !== 'undefined' ? window.location.pathname : '/'),
  );
  const [activeTool, setActiveTool] = useState<DocumentTool | null>(null);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode | null>(() => {
    const initialRoute = parseAppRoute(typeof window !== 'undefined' ? window.location.pathname : '/');
    return initialRoute.kind === 'workspace' ? initialRoute.mode : null;
  });
  const [activeSavedDoc, setActiveSavedDoc] = useState<SavedDocRecord | null>(null);

  const [aiOpen, setAiOpen] = useState(false);
  const [aiDocContext, setAiDocContext] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState('');

  const [consentStatus, setConsentStatus] = useState<CookieConsentStatus>(() => getCookieConsent());
  const [recentToolIds, setRecentToolIds] = useState<string[]>(() => getRecentToolIds(6));
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    try {
      return window.localStorage.getItem('kiki_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('kiki_theme', theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const navigate = (nextRoute: AppRoute, replace = false) => {
    setRoute(nextRoute);
    if (nextRoute.kind === 'workspace') {
      setWorkspaceMode(nextRoute.mode);
    } else {
      setWorkspaceMode(null);
    }
    if (typeof window !== 'undefined') {
      const targetPath = routeToPath(nextRoute);
      if (window.location.pathname !== targetPath) {
        if (replace) {
          window.history.replaceState(null, '', targetPath);
        } else {
          window.history.pushState(null, '', targetPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Sync browser back/forward navigation & ?autostart query param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart');
    if (autostart === 'word' || autostart === 'excel' || autostart === 'powerpoint') {
      setWorkspaceMode(autostart);
      setRoute({ kind: 'workspace', mode: autostart });
    }

    const onPopState = () => {
      const parsed = parseAppRoute(window.location.pathname);
      setRoute(parsed);
      setWorkspaceMode(parsed.kind === 'workspace' ? parsed.mode : null);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Install global error monitoring & initialize GA4 if user previously consented
  useEffect(() => {
    const uninstall = installGlobalErrorMonitor();
    if (consentStatus === 'accepted') {
      initConsentAnalytics();
    }
    return uninstall;
  }, [consentStatus]);

  // Apply SEO metadata & track page views on route/workspace transitions
  useEffect(() => {
    const effectiveRoute: AppRoute = workspaceMode
      ? { kind: 'workspace', mode: workspaceMode }
      : route;
    const siteOrigin =
      (import.meta.env.VITE_SITE_URL || '').trim() ||
      (typeof window !== 'undefined' ? window.location.origin : 'https://kikitech.pages.dev');
    const meta = getSeoMetadataForRoute(effectiveRoute, siteOrigin);
    applySeoMetadata(meta, import.meta.env.VITE_GSC_VERIFICATION);
    trackPageView(routeToPath(effectiveRoute), meta.title);
  }, [route, workspaceMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      async (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
        setAuthNotice('');
        if (nextUser) {
          try {
            const [prof, docs, hist] = await Promise.all([
              ensureUserProfile(nextUser),
              loadUserDocuments(nextUser.uid),
              loadProcessingHistory(nextUser.uid),
            ]);
            setProfile(prof);
            setDocuments(docs);
            setHistory(hist);
          } catch (err) {
            console.error('[FIRESTORE_INIT_FAILED]', err);
            reportClientError('firestore_init', err);
            setAuthNotice('Signed in, but cloud library sync is temporarily unavailable.');
          }
        } else {
          setProfile(null);
          setDocuments(loadGuestDocs());
          setHistory([]);
        }
      },
      (err) => {
        console.error('[FIREBASE_AUTH_STATE_ERROR]', err);
        reportClientError('firebase_auth_state', err);
        setAuthReady(true);
        setAuthNotice(formatFirebaseAuthError(err));
      },
    );
    return unsub;
  }, []);

  const refreshLibrary = async (uid: string) => {
    try {
      const [docs, hist] = await Promise.all([loadUserDocuments(uid), loadProcessingHistory(uid)]);
      setDocuments(docs);
      setHistory(hist);
    } catch (err) {
      reportClientError('firestore_refresh', err);
      throw err;
    }
  };

  const handleOpenToolOrSuite = (tool: DocumentTool) => {
    trackActivityEvent('open_tool', { tool_id: tool.id, category: tool.category });
    setRecentToolIds(recordRecentToolId(tool.id));
    if (tool.workspaceMode) {
      setActiveTool(null);
      setActiveSavedDoc(null);
      navigate({ kind: 'workspace', mode: tool.workspaceMode });
    } else {
      setActiveTool(tool);
    }
  };

  const handleUploadQuickFile = (file: File) => {
    const suggested = detectBestToolForFile(file.name);
    if (suggested) handleOpenToolOrSuite(suggested);
  };

  const handleOpenToolById = (toolId: string) => {
    const tool = findToolById(toolId);
    if (!tool) return;
    setAiOpen(false);
    handleOpenToolOrSuite(tool);
  };

  const handleSignInGoogle = async () => {
    setAuthNotice('');
    try {
      await signInWithPopup(auth, googleProvider);
      trackActivityEvent('login', { method: 'google' });
    } catch (err) {
      const friendly = formatFirebaseAuthError(err);
      console.error('[FIREBASE_SIGN_IN_ERROR]', err);
      reportClientError('firebase_signin', err);
      setAuthNotice(friendly);
      throw new Error(friendly);
    }
  };

  const handleSignOut = async () => {
    setAuthNotice('');
    try {
      await signOut(auth);
    } catch (err) {
      const friendly = formatFirebaseAuthError(err);
      console.error('[FIREBASE_SIGN_OUT_ERROR]', err);
      reportClientError('firebase_signout', err);
      setAuthNotice(friendly);
      throw new Error(friendly);
    }
  };

  const handleSaveWorkspaceDoc = async (docPayload: {
    id: string;
    title: string;
    docType: WorkspaceMode;
    wordHtml?: string;
    sheetRows?: Array<Record<string, string>>;
    slides?: Array<{ id: string; title: string; body: string; accent: string }>;
    fileSizeBytes: number;
    pageCount: number;
  }): Promise<string> => {
    if (!authReady || !user) {
      const existing = loadGuestDocs();
      const nextDoc: SavedDocRecord = {
        ...docPayload,
        ownerId: 'guest',
        isFavorite: false,
        updatedAtMs: Date.now(),
      };
      const updated = [nextDoc, ...existing.filter((d) => d.id !== docPayload.id)].slice(0, 20);
      localStorage.setItem(GUEST_DOCS_KEY, JSON.stringify(updated));
      setDocuments(updated);
      trackActivityEvent('save_document', { doc_type: docPayload.docType, storage: 'local' });
      return docPayload.id;
    }

    const savedId = await saveUserDocument(user.uid, {
      ...docPayload,
      isFavorite: activeSavedDoc?.isFavorite || false,
    });
    await refreshLibrary(user.uid);
    trackActivityEvent('save_document', { doc_type: docPayload.docType, storage: 'cloud' });
    return savedId;
  };

  const activeSeoTool =
    route.kind === 'tool' ? findToolById(route.toolId) || null : null;

  return (
    <ErrorBoundary>
      {workspaceMode ? (
        <DocumentWorkspace
          mode={workspaceMode}
          initialDoc={activeSavedDoc}
          onChangeMode={(m) => {
            setActiveSavedDoc(null);
            navigate({ kind: 'workspace', mode: m });
          }}
          onExit={() => {
            setActiveSavedDoc(null);
            navigate({ kind: 'home' });
          }}
          onOpenAi={(ctx) => {
            setAiDocContext(ctx);
            setAiOpen(true);
          }}
          onSaveDocument={handleSaveWorkspaceDoc}
        />
      ) : route.kind === 'legal' ? (
        <LegalPages
          page={route.page}
          onNavigateHome={() => navigate({ kind: 'home' })}
          onNavigateLegal={(p: LegalPageId) => navigate({ kind: 'legal', page: p })}
          consentStatus={consentStatus}
          onResetConsent={() => {
            clearCookieConsent();
            setConsentStatus(null);
          }}
        />
      ) : activeSeoTool ? (
        <ToolSeoPage
          tool={activeSeoTool}
          onLaunchTool={handleOpenToolOrSuite}
          onAskKiki={(prompt) => {
            setAiDocContext(prompt);
            setAiOpen(true);
          }}
          onNavigateHome={() => navigate({ kind: 'home' })}
          onNavigateTool={(toolId) => navigate({ kind: 'tool', toolId })}
          onNavigateLegal={(p) => navigate({ kind: 'legal', page: p })}
        />
      ) : (
        <HomePage
          user={user}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          recentToolIds={recentToolIds}
          onUploadQuickFile={handleUploadQuickFile}
          onOpenTool={handleOpenToolOrSuite}
          onOpenToolSeoPage={(toolId) => navigate({ kind: 'tool', toolId })}
          onOpenLegalPage={(p) => navigate({ kind: 'legal', page: p })}
          onOpenWorkspace={(m) => {
            setActiveSavedDoc(null);
            navigate({ kind: 'workspace', mode: m });
          }}
          onOpenAi={() => setAiOpen(true)}
          onOpenAccount={() => setAccountOpen(true)}
        />
      )}

      {activeTool && getToolRunnerKind(activeTool) === 'image' ? (
        <ImageToolModal
          tool={activeTool}
          onClose={() => setActiveTool(null)}
          onAskKiki={(_prompt) => setAiOpen(true)}
          onRecordHistory={async (entry) => {
            trackActivityEvent('process_document', {
              tool_id: entry.toolId,
              status: entry.status,
            });
            if (user) {
              try {
                await logProcessingHistory(user.uid, entry);
                const hist = await loadProcessingHistory(user.uid);
                setHistory(hist);
              } catch (err) {
                console.warn('[FIRESTORE_HISTORY_LOG_FAILED]', err);
              }
            }
          }}
        />
      ) : activeTool && getToolRunnerKind(activeTool) === 'ai' ? (
        <AiToolModal
          tool={activeTool}
          onClose={() => setActiveTool(null)}
          onRecordHistory={async (entry) => {
            trackActivityEvent('process_document', {
              tool_id: entry.toolId,
              status: entry.status,
            });
            if (user) {
              try {
                await logProcessingHistory(user.uid, entry);
                const hist = await loadProcessingHistory(user.uid);
                setHistory(hist);
              } catch (err) {
                console.warn('[FIRESTORE_HISTORY_LOG_FAILED]', err);
              }
            }
          }}
        />
      ) : (
        <ToolRunnerModal
          tool={activeTool}
          onClose={() => setActiveTool(null)}
          onAskKiki={(_prompt, ctx) => {
            if (ctx) setAiDocContext(ctx);
            setAiOpen(true);
          }}
          onRecordHistory={async (entry) => {
            trackActivityEvent('process_document', {
              tool_id: entry.toolId,
              status: entry.status,
            });
            if (user) {
              try {
                await logProcessingHistory(user.uid, entry);
                const hist = await loadProcessingHistory(user.uid);
                setHistory(hist);
              } catch (err) {
                console.warn('[FIRESTORE_HISTORY_LOG_FAILED]', err);
              }
            }
          }}
        />
      )}

      <AccountModal
        isOpen={accountOpen}
        onClose={() => setAccountOpen(false)}
        user={user}
        profile={profile}
        documents={documents}
        history={history}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onOpenDocument={(doc) => {
          if (doc.docType === 'pdf') {
            const pdfTool = findToolById('edit-pdf');
            if (pdfTool) setActiveTool(pdfTool);
          } else {
            setActiveSavedDoc(doc);
            navigate({ kind: 'workspace', mode: doc.docType });
          }
        }}
        onToggleFavorite={async (docId, nextFav) => {
          if (!user) return;
          await toggleDocumentFavorite(docId, nextFav);
          await refreshLibrary(user.uid);
        }}
        onDeleteDocument={async (docId) => {
          if (!user) {
            const next = loadGuestDocs().filter((d) => d.id !== docId);
            localStorage.setItem(GUEST_DOCS_KEY, JSON.stringify(next));
            setDocuments(next);
            return;
          }
          await deleteUserDocument(docId);
          await refreshLibrary(user.uid);
        }}
        onUpdateSettings={async (patch) => {
          if (!user) return;
          await updateUserProfileSettings(user.uid, patch);
          const prof = await ensureUserProfile(user);
          setProfile(prof);
        }}
        onCreateNewDoc={(type) => {
          setActiveSavedDoc(null);
          navigate({ kind: 'workspace', mode: type });
        }}
        externalAuthError={authNotice}
      />

      <KikiAiDrawer
        isOpen={aiOpen}
        onToggle={() => setAiOpen((v) => !v)}
        onOpenTool={handleOpenToolById}
        activeToolName={activeTool?.name || activeSeoTool?.name || (workspaceMode ? `${workspaceMode} Editor` : '')}
        documentContext={aiDocContext}
        aiTone={profile?.aiTone || 'friendly'}
        hideFloatingButton={Boolean(workspaceMode)}
      />

      {!workspaceMode && (
        <CookieConsentBanner
          visible={consentStatus === null}
          onAcceptAll={() => {
            setCookieConsent('accepted');
            setConsentStatus('accepted');
          }}
          onEssentialOnly={() => {
            setCookieConsent('essential');
            setConsentStatus('essential');
          }}
          onOpenCookiePolicy={(p) => navigate({ kind: 'legal', page: p })}
        />
      )}
    </ErrorBoundary>
  );
}
