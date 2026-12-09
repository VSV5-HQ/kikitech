import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  preferredWorkspace: 'word' | 'excel' | 'powerpoint' | 'pdf';
  aiTone: 'friendly' | 'concise' | 'academic';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedDocRecord {
  id: string;
  ownerId: string;
  title: string;
  docType: 'word' | 'excel' | 'powerpoint' | 'pdf';
  wordHtml?: string;
  sheetRows?: Array<Record<string, string>>;
  slides?: Array<{ id: string; title: string; body: string; accent: string }>;
  summaryText?: string;
  isFavorite: boolean;
  fileSizeBytes: number;
  pageCount: number;
  lastToolUsed?: string;
  updatedAtMs?: number;
}

export interface HistoryRecord {
  id: string;
  ownerId: string;
  toolId: string;
  toolName: string;
  inputFileName: string;
  outputFileName: string;
  inputSizeBytes: number;
  outputSizeBytes: number;
  status: 'completed' | 'failed';
  createdAtMs?: number;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `doc_${Date.now()}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileRecord;
    }
    const profile: UserProfileRecord = {
      uid: user.uid,
      displayName: (user.displayName || 'KiKi Scholar').slice(0, 120),
      ...(user.email ? { email: user.email.slice(0, 200) } : {}),
      ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
      preferredWorkspace: 'word',
      aiTone: 'friendly',
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(
  userId: string,
  patch: Partial<Pick<UserProfileRecord, 'displayName' | 'preferredWorkspace' | 'aiTone'>>,
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const ref = doc(db, 'users', userId);
    await updateDoc(ref, {
      ...(patch.displayName ? { displayName: patch.displayName.slice(0, 120) } : {}),
      ...(patch.preferredWorkspace ? { preferredWorkspace: patch.preferredWorkspace } : {}),
      ...(patch.aiTone ? { aiTone: patch.aiTone } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadUserDocuments(uid: string): Promise<SavedDocRecord[]> {
  const path = 'documents';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedAtMs =
        data.updatedAt && typeof data.updatedAt.toMillis === 'function'
          ? data.updatedAt.toMillis()
          : Date.now();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'Untitled Document'),
        docType: (data.docType || 'word') as SavedDocRecord['docType'],
        wordHtml: typeof data.wordHtml === 'string' ? data.wordHtml : undefined,
        sheetRows: Array.isArray(data.sheetRows) ? data.sheetRows : undefined,
        slides: Array.isArray(data.slides) ? data.slides : undefined,
        summaryText: typeof data.summaryText === 'string' ? data.summaryText : undefined,
        isFavorite: Boolean(data.isFavorite),
        fileSizeBytes: Number(data.fileSizeBytes || 0),
        pageCount: Math.max(1, Number(data.pageCount || 1)),
        lastToolUsed: typeof data.lastToolUsed === 'string' ? data.lastToolUsed : undefined,
        updatedAtMs,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveUserDocument(
  uid: string,
  docData: Omit<SavedDocRecord, 'ownerId' | 'updatedAtMs'> & { isNew?: boolean },
): Promise<string> {
  const docId = sanitizeId(docData.id);
  const path = `documents/${docId}`;
  const ref = doc(db, 'documents', docId);

  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: docData.title.slice(0, 180) || 'Untitled Document',
    docType: docData.docType,
    isFavorite: Boolean(docData.isFavorite),
    fileSizeBytes: Math.max(0, Math.min(500000000, Math.round(docData.fileSizeBytes))),
    pageCount: Math.max(1, Math.min(10000, Math.round(docData.pageCount))),
    updatedAt: serverTimestamp(),
  };

  if (docData.wordHtml !== undefined) payload.wordHtml = docData.wordHtml.slice(0, 300000);
  if (docData.sheetRows !== undefined) payload.sheetRows = docData.sheetRows.slice(0, 500);
  if (docData.slides !== undefined) payload.slides = docData.slides.slice(0, 100);
  if (docData.summaryText !== undefined) payload.summaryText = docData.summaryText.slice(0, 1000);
  if (docData.lastToolUsed !== undefined) payload.lastToolUsed = docData.lastToolUsed.slice(0, 80);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      const updatePayload = { ...payload };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    }
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function toggleDocumentFavorite(docId: string, isFavorite: boolean): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await updateDoc(doc(db, 'documents', docId), {
      isFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserDocument(docId: string): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await deleteDoc(doc(db, 'documents', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadProcessingHistory(uid: string): Promise<HistoryRecord[]> {
  const path = 'history';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAtMs =
        data.createdAt && typeof data.createdAt.toMillis === 'function'
          ? data.createdAt.toMillis()
          : Date.now();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        toolId: String(data.toolId || 'tool'),
        toolName: String(data.toolName || 'Document Tool'),
        inputFileName: String(data.inputFileName || 'document.pdf'),
        outputFileName: String(data.outputFileName || 'output.pdf'),
        inputSizeBytes: Number(data.inputSizeBytes || 0),
        outputSizeBytes: Number(data.outputSizeBytes || 0),
        status: (data.status === 'failed' ? 'failed' : 'completed') as 'completed' | 'failed',
        createdAtMs,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function logProcessingHistory(
  uid: string,
  record: Omit<HistoryRecord, 'id' | 'ownerId' | 'createdAtMs'>,
): Promise<void> {
  const id = sanitizeId(`hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `history/${id}`;
  try {
    await setDoc(doc(db, 'history', id), {
      ownerId: uid,
      toolId: sanitizeId(record.toolId).slice(0, 80),
      toolName: record.toolName.slice(0, 120) || 'Document Tool',
      inputFileName: record.inputFileName.slice(0, 200) || 'input.pdf',
      outputFileName: record.outputFileName.slice(0, 200) || 'output.pdf',
      inputSizeBytes: Math.max(0, Math.round(record.inputSizeBytes)),
      outputSizeBytes: Math.max(0, Math.round(record.outputSizeBytes)),
      status: record.status,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
