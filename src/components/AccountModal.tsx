import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Clock,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  LogOut,
  Presentation,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { KikiMascot } from './KikiMascot';
import {
  HistoryRecord,
  SavedDocRecord,
  UserProfileRecord,
} from '../services/firestoreService';
import { formatBytes } from '../services/officeProcessor';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserProfileRecord | null;
  documents: SavedDocRecord[];
  history: HistoryRecord[];
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenDocument: (doc: SavedDocRecord) => void;
  onToggleFavorite: (docId: string, current: boolean) => Promise<void>;
  onDeleteDocument: (docId: string) => Promise<void>;
  onUpdateSettings: (patch: Partial<Pick<UserProfileRecord, 'displayName' | 'preferredWorkspace' | 'aiTone'>>) => Promise<void>;
  onCreateNewDoc: (type: 'word' | 'excel' | 'powerpoint') => void;
  externalAuthError?: string;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  user,
  profile,
  documents,
  history,
  onSignInGoogle,
  onSignOut,
  onOpenDocument,
  onToggleFavorite,
  onDeleteDocument,
  onUpdateSettings,
  onCreateNewDoc,
  externalAuthError = '',
}) => {
  const [tab, setTab] = useState<'recent' | 'favorites' | 'history' | 'settings'>('recent');
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [preferredWorkspace, setPreferredWorkspace] = useState<'word' | 'excel' | 'powerpoint' | 'pdf'>(
    profile?.preferredWorkspace || 'word',
  );
  const [aiTone, setAiTone] = useState<'friendly' | 'concise' | 'academic'>(profile?.aiTone || 'friendly');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [docActionError, setDocActionError] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPreferredWorkspace(profile?.preferredWorkspace || 'word');
    setAiTone(profile?.aiTone || 'friendly');
  }, [profile, user, isOpen]);

  if (!isOpen) return null;

  const visibleDocs =
    tab === 'favorites' ? documents.filter((d) => d.isFavorite) : documents;

  const renderDocIcon = (docType: SavedDocRecord['docType']) => {
    if (docType === 'excel') return <FileSpreadsheet className="w-5 h-5 text-emerald-300" />;
    if (docType === 'powerpoint') return <Presentation className="w-5 h-5 text-amber-300" />;
    return <FileText className="w-5 h-5 text-[#DCC9FF]" />;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account and My Documents"
        className="w-full max-w-4xl max-h-[90vh] bg-[#34205F] text-white rounded-[32px] shadow-2xl border border-[#A06AFF]/40 flex flex-col overflow-hidden"
      >
        {/* Top Bar */}
        <div className="bg-gradient-to-r from-[#8750ED] to-[#A06AFF] px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <KikiMascot pose="celebrating" className="w-14 h-14 rounded-2xl shrink-0 border-2 border-white/80" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold truncate">
                {user ? `Welcome back, ${profile?.displayName || user.displayName || 'Scholar'}!` : 'KiKi Tech Account & Library'}
              </h2>
              <p className="text-xs text-[#F0E6FF] truncate">
                {user
                  ? `${user.email || 'Signed in with Google'} · Cloud sync active`
                  : 'Sign in with Google to save documents, favorites, and processing history across devices.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-2 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Auth Prompt when logged out */}
        {!user ? (
          <div className="p-8 flex-1 overflow-y-auto flex flex-col items-center justify-center text-center">
            <KikiMascot pose="waving" className="w-36 h-36 rounded-3xl mb-5 shadow-xl" />
            <h3 className="font-display text-2xl font-bold mb-2">Save Your Magical Library</h3>
            <p className="text-sm text-[#DCC9FF] max-w-md mb-6">
              Sign in or sign up in one click using Google to sync your Word, Excel, and PowerPoint documents, pin favorites, and track your PDF processing history.
            </p>
            {(authError || externalAuthError) && (
              <div className="mb-4 px-4 py-2 rounded-xl bg-red-500/20 border border-red-300/40 text-xs text-red-100">
                {authError || externalAuthError}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={signingIn}
                onClick={async () => {
                  if (signingIn) return;
                  setAuthError('');
                  setSigningIn(true);
                  try {
                    await onSignInGoogle();
                  } catch (err) {
                    setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
                  } finally {
                    setSigningIn(false);
                  }
                }}
                className="px-7 py-3.5 rounded-full bg-white text-[#34205F] font-semibold hover:bg-[#F0E6FF] disabled:opacity-60 transition-colors shadow-lg cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Continue with Google'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCreateNewDoc('word');
                }}
                className="px-6 py-3.5 rounded-full border border-white/50 text-white hover:bg-white/10 font-medium transition-colors cursor-pointer"
              >
                Continue as Guest
              </button>
            </div>
            {documents.length > 0 && (
              <div className="w-full max-w-2xl mt-8 text-left">
                <h4 className="font-display font-bold text-sm text-[#DCC9FF] mb-3">
                  Saved Locally on This Browser ({documents.length})
                </h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-2xl bg-[#49366F] p-3.5 flex items-center justify-between gap-2 border border-[#A06AFF]/25"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenDocument(doc);
                          onClose();
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-sm font-semibold text-white hover:underline truncate">{doc.title}</div>
                        <div className="text-xs text-[#DCC9FF]">{doc.docType.toUpperCase()} · Local</div>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setAuthError('');
                          try {
                            await onDeleteDocument(doc.id);
                          } catch (err) {
                            setAuthError(err instanceof Error ? err.message : 'Unable to delete local document.');
                          }
                        }}
                        aria-label={`Delete ${doc.title}`}
                        className="p-2 rounded-full hover:bg-rose-500/30 text-[#DCC9FF] hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Navigation Tabs */}
            <div className="px-6 py-3 bg-[#49366F] border-b border-[#A06AFF]/25 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab('recent')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'recent' ? 'bg-white text-[#34205F]' : 'bg-[#34205F] text-[#DCC9FF] hover:text-white'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>My Documents ({documents.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('favorites')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'favorites' ? 'bg-white text-[#34205F]' : 'bg-[#34205F] text-[#DCC9FF] hover:text-white'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>Favorites ({documents.filter((d) => d.isFavorite).length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'history' ? 'bg-white text-[#34205F]' : 'bg-[#34205F] text-[#DCC9FF] hover:text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>History ({history.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('settings')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'settings' ? 'bg-white text-[#34205F]' : 'bg-[#34205F] text-[#DCC9FF] hover:text-white'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Account Settings</span>
                </button>
              </div>

              <button
                type="button"
                onClick={async () => {
                  setDocActionError('');
                  try {
                    await onSignOut();
                  } catch (err) {
                    setDocActionError(err instanceof Error ? err.message : 'Unable to sign out right now.');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#34205F] hover:bg-rose-500/80 text-[#F0E6FF] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {(tab === 'recent' || tab === 'favorites') && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                    <h3 className="font-display text-lg font-bold">
                      {tab === 'favorites' ? 'Favorited Documents' : 'Recent & Saved Documents'}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCreateNewDoc('word');
                        }}
                        className="px-4 py-2 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-xs font-semibold cursor-pointer"
                      >
                        + New Word
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCreateNewDoc('excel');
                        }}
                        className="px-4 py-2 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-xs font-semibold cursor-pointer"
                      >
                        + New Excel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCreateNewDoc('powerpoint');
                        }}
                        className="px-4 py-2 rounded-full bg-[#8750ED] hover:bg-[#A06AFF] text-xs font-semibold cursor-pointer"
                      >
                        + New Slides
                      </button>
                    </div>
                  </div>

                  {(docActionError || externalAuthError) && (
                    <div className="mb-4 px-4 py-2.5 rounded-2xl bg-rose-500/20 border border-rose-300/40 text-xs text-rose-100">
                      {docActionError || externalAuthError}
                    </div>
                  )}

                  {visibleDocs.length === 0 ? (
                    <div className="rounded-3xl bg-[#49366F] p-8 text-center">
                      <KikiMascot pose="reading" className="w-24 h-24 rounded-2xl mx-auto mb-3" />
                      <p className="font-semibold mb-1">No documents here yet!</p>
                      <p className="text-xs text-[#DCC9FF]">
                        Create a Word, Excel, or PowerPoint file and click Save to keep it in your cloud library.
                      </p>
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-4">
                      {visibleDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="rounded-3xl bg-[#49366F] p-4 flex items-center justify-between gap-3 border border-[#A06AFF]/25 hover:border-[#DCC9FF]/60 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-2xl bg-[#34205F] flex items-center justify-center shrink-0">
                              {renderDocIcon(doc.docType)}
                            </div>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenDocument(doc);
                                  onClose();
                                }}
                                className="font-semibold text-sm text-white hover:underline truncate block text-left cursor-pointer"
                              >
                                {doc.title}
                              </button>
                              <p className="text-xs text-[#DCC9FF] truncate">
                                {doc.docType.toUpperCase()} · {doc.pageCount} page(s) · {formatBytes(doc.fileSizeBytes)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                setDocActionError('');
                                try {
                                  await onToggleFavorite(doc.id, !doc.isFavorite);
                                } catch (err) {
                                  setDocActionError(err instanceof Error ? err.message : 'Unable to update favorite status.');
                                }
                              }}
                              aria-label={doc.isFavorite ? `Remove ${doc.title} from favorites` : `Favorite ${doc.title}`}
                              className="p-2 rounded-full hover:bg-[#34205F] cursor-pointer"
                            >
                              <Star
                                className={`w-4 h-4 ${
                                  doc.isFavorite ? 'fill-amber-300 text-amber-300' : 'text-[#DCC9FF]'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setDocActionError('');
                                try {
                                  await onDeleteDocument(doc.id);
                                } catch (err) {
                                  setDocActionError(err instanceof Error ? err.message : 'Unable to delete document.');
                                }
                              }}
                              aria-label={`Delete ${doc.title}`}
                              className="p-2 rounded-full hover:bg-rose-500/30 text-[#DCC9FF] hover:text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'history' && (
                <div>
                  <h3 className="font-display text-lg font-bold mb-4">PDF & Document Processing History</h3>
                  {history.length === 0 ? (
                    <div className="rounded-3xl bg-[#49366F] p-8 text-center">
                      <p className="text-sm text-[#DCC9FF]">
                        Process a document with any KiKi PDF or Converter tool to see your activity log here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {history.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl bg-[#49366F] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-white">{item.toolName}</div>
                            <div className="text-xs text-[#DCC9FF] truncate">
                              {item.inputFileName} ({formatBytes(item.inputSizeBytes)}) → {item.outputFileName} ({formatBytes(item.outputSizeBytes)})
                            </div>
                          </div>
                          <span className="text-xs font-medium text-emerald-300">
                            {item.status === 'completed' ? 'Completed' : 'Failed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'settings' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingSettings(true);
                    setSettingsMsg('');
                    setSettingsError('');
                    try {
                      await onUpdateSettings({
                        displayName: displayName.trim() || 'KiKi Scholar',
                        preferredWorkspace,
                        aiTone,
                      });
                      setSettingsMsg('Settings saved!');
                    } catch (err) {
                      setSettingsError(err instanceof Error ? err.message : 'Unable to save settings.');
                    } finally {
                      setSavingSettings(false);
                    }
                  }}
                  className="max-w-lg space-y-4 bg-[#49366F] p-6 rounded-3xl"
                >
                  <h3 className="font-display text-lg font-bold">Profile & KiKi Preferences</h3>
                  <div>
                    <label className="block text-xs text-[#DCC9FF] mb-1.5" htmlFor="acct-display-name">
                      Display Name
                    </label>
                    <input
                      id="acct-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm text-white border border-[#A06AFF]/30 focus:outline-none focus:border-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#DCC9FF] mb-1.5" htmlFor="acct-workspace">
                      Default Document Suite
                    </label>
                    <select
                      id="acct-workspace"
                      value={preferredWorkspace}
                      onChange={(e) => setPreferredWorkspace(e.target.value as 'word' | 'excel' | 'powerpoint' | 'pdf')}
                      className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm text-white border border-[#A06AFF]/30"
                    >
                      <option value="word">Word Document Editor</option>
                      <option value="excel">Excel Spreadsheet Editor</option>
                      <option value="powerpoint">PowerPoint Slide Editor</option>
                      <option value="pdf">PDF Studio</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#DCC9FF] mb-1.5" htmlFor="acct-tone">
                      KiKi AI Assistant Style
                    </label>
                    <select
                      id="acct-tone"
                      value={aiTone}
                      onChange={(e) => setAiTone(e.target.value as 'friendly' | 'concise' | 'academic')}
                      className="w-full rounded-2xl bg-[#34205F] px-4 py-2.5 text-sm text-white border border-[#A06AFF]/30"
                    >
                      <option value="friendly">Friendly & Encouraging Scholar</option>
                      <option value="concise">Concise & Direct</option>
                      <option value="academic">Formal Academic Editor</option>
                    </select>
                  </div>
                  {settingsMsg && <p className="text-xs text-emerald-300">{settingsMsg}</p>}
                  {settingsError && <p className="text-xs text-rose-200">{settingsError}</p>}
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-6 py-2.5 rounded-full bg-white text-[#34205F] font-semibold text-sm hover:bg-[#F0E6FF] transition-colors cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
