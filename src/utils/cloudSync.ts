import type {User} from 'firebase/auth';
import type {Unsubscribe} from 'firebase/firestore';
import {getFirebaseServices, handleFirestoreError, OperationType} from '../firebase';
import type {AppState, UserProfile} from '../types';
import {sanitizeCardNotes, sanitizeMistakeBank} from './mistakes';
import {validateAndNormalizeState} from './storage';
import {sanitizeSyncMeta} from './syncMerge';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function stripUndefined<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefined(v);
    }
  }
  return out as T;
}

function sanitizeProfileFields(
  user: User,
  profile: UserProfile
): {displayName: string; avatarColor: string; email?: string} {
  const rawName = (profile.displayName || user.displayName || 'Pembelajar N2').trim();
  const displayName = (rawName || 'Pembelajar N2').slice(0, 60);
  const avatarColor = HEX_COLOR_RE.test(profile.avatarColor) ? profile.avatarColor : '#0284c7';
  const email = user.email ? user.email.trim().slice(0, 120) : undefined;
  return {
    displayName,
    avatarColor,
    ...(email && email.length >= 3 ? {email} : {}),
  };
}

/**
 * Enforces every schema & volumetric bound declared in firebase-blueprint.json
 * and firestore.rules before any outgoing write.
 */
export function buildMutableProgressPayload(state: AppState) {
  const srsEntries = Object.entries(state.srs).slice(0, 3000);
  const activityEntries = Object.entries(state.activity).slice(-1000);

  const safeDisplayName =
    (state.profile?.displayName || 'Pembelajar N2').trim().slice(0, 60) || 'Pembelajar N2';
  const safeAvatarColor = HEX_COLOR_RE.test(state.profile?.avatarColor || '')
    ? state.profile.avatarColor
    : '#0284c7';

  return stripUndefined({
    xp: clampInt(state.xp, 0, 10_000_000),
    streak: clampInt(state.streak, 0, 10_000),
    bestStreak: clampInt(state.bestStreak, 0, 10_000),
    lastStudyDate: String(state.lastStudyDate || '').slice(0, 20),
    lastFreezeUsedWeek: String(state.lastFreezeUsedWeek || '').slice(0, 20),
    freezeCountUsed: clampInt(state.freezeCountUsed, 0, 5000),
    srs: Object.fromEntries(srsEntries),
    masteredKanji: state.masteredKanji.filter((x) => typeof x === 'string').slice(0, 2000),
    hardKanji: state.hardKanji.filter((x) => typeof x === 'string').slice(0, 2000),
    masteredKotoba: state.masteredKotoba.filter((x) => typeof x === 'string').slice(0, 2000),
    hardKotoba: state.hardKotoba.filter((x) => typeof x === 'string').slice(0, 2000),
    learnedBunpou: state.learnedBunpou.filter((x) => typeof x === 'string').slice(0, 500),
    completedDokkai: state.completedDokkai.filter((x) => typeof x === 'string').slice(0, 200),
    completedListening: state.completedListening.filter((x) => typeof x === 'string').slice(0, 200),
    activity: Object.fromEntries(activityEntries),
    accuracyHistory: state.accuracyHistory.slice(-300),
    quizSessions: state.quizSessions.slice(-50),
    mockHistory: state.mockHistory.slice(-50),
    lastDiagnostic: state.lastDiagnostic ? stripUndefined(state.lastDiagnostic) : null,
    customDecks: state.customDecks.slice(0, 50),
    cardNotes: sanitizeCardNotes(state.cardNotes),
    mistakeBank: sanitizeMistakeBank(state.mistakeBank),
    examGoal: stripUndefined(state.examGoal),
    reminder: stripUndefined(state.reminder),
    furigana: stripUndefined(state.furigana),
    profile: {
      displayName: safeDisplayName,
      avatarColor: safeAvatarColor,
    },
    records: stripUndefined(state.records),
    syncMeta: sanitizeSyncMeta(state.syncMeta),
  });
}

export async function ensureUserProfileDoc(user: User, profile: UserProfile): Promise<void> {
  const [{db, auth}, {doc, getDoc, serverTimestamp, setDoc, updateDoc}] = await Promise.all([
    getFirebaseServices(),
    import('firebase/firestore'),
  ]);
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const fields = sanitizeProfileFields(user, profile);

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path, auth);
  }

  if (!exists) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path, auth);
    }
  } else {
    try {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path, auth);
    }
  }
}

export async function pullCloudProgress(
  uid: string
): Promise<{exists: boolean; state: AppState | null}> {
  const [{db, auth}, {doc, getDoc}] = await Promise.all([
    getFirebaseServices(),
    import('firebase/firestore'),
  ]);
  const path = `users/${uid}/progress/main`;
  const ref = doc(db, 'users', uid, 'progress', 'main');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return {exists: false, state: null};
    }
    const normalized = validateAndNormalizeState(snap.data());
    return {exists: true, state: normalized};
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path, auth);
  }
}

export async function pushCloudProgress(
  uid: string,
  state: AppState,
  docExistsHint?: boolean
): Promise<void> {
  const [{db, auth}, {doc, getDoc, serverTimestamp, setDoc, updateDoc}] = await Promise.all([
    getFirebaseServices(),
    import('firebase/firestore'),
  ]);
  const path = `users/${uid}/progress/main`;
  const ref = doc(db, 'users', uid, 'progress', 'main');
  const mutableFields = buildMutableProgressPayload(state);

  let exists = docExistsHint;
  if (exists === undefined) {
    try {
      const snap = await getDoc(ref);
      exists = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path, auth);
    }
  }

  if (!exists) {
    try {
      await setDoc(ref, {
        ownerId: uid,
        version: 2,
        ...mutableFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path, auth);
    }
  } else {
    try {
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path, auth);
    }
  }
}

export async function subscribeCloudProgress(
  uid: string,
  onRemoteState: (remote: AppState) => void,
  onSyncError?: (error: unknown) => void
): Promise<Unsubscribe> {
  const [{db, auth}, {doc, onSnapshot}] = await Promise.all([
    getFirebaseServices(),
    import('firebase/firestore'),
  ]);
  const path = `users/${uid}/progress/main`;
  const ref = doc(db, 'users', uid, 'progress', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const normalized = validateAndNormalizeState(snap.data());
      if (normalized) {
        onRemoteState(normalized);
      }
    },
    (error) => {
      if (onSyncError) onSyncError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path, auth);
      } catch {
        // Logged by handleFirestoreError; surfaced to caller via onSyncError
      }
    }
  );
}
