import {useCallback, useEffect, useRef, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  getFirebaseServices,
  hasCloudSessionHint,
  setCloudSessionHint,
} from '../firebase';
import type {AppState} from '../types';
import {
  buildCloudTruncationWarning,
  clearCloudSyncCache,
  ensureUserProfileDoc,
  pullCloudProgress,
  pushCloudProgress,
  subscribeCloudProgress,
} from '../utils/cloudSync';
import {mergeAppStates} from '../utils/storage';
import {executeCloudBootstrapSync, resolveEffectiveProfile} from '../utils/syncMerge';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

async function ensureAuthTokenReady(activeUser: User): Promise<void> {
  try {
    await activeUser.getIdToken();
  } catch {
    // Allow Firestore call to surface concrete offline/auth error if token fetch fails
  }
}

export function useFirebaseSync({
  state,
  applySyncedState,
  notify,
}: {
  state: AppState;
  applySyncedState: (next: AppState) => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  // Local-only users start immediately ready without downloading Firebase SDK
  const [authReady, setAuthReady] = useState<boolean>(() => !hasCloudSessionHint());
  const [sdkActivated, setSdkActivated] = useState<boolean>(() => hasCloudSessionHint());
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [liveAttachNonce, setLiveAttachNonce] = useState<number>(0);

  const userUid = user?.uid ?? null;
  const userRef = useRef<User | null>(user);
  const stateRef = useRef(state);
  const notifyRef = useRef(notify);
  const applySyncedRef = useRef(applySyncedState);

  useEffect(() => {
    userRef.current = user;
    stateRef.current = state;
    notifyRef.current = notify;
    applySyncedRef.current = applySyncedState;
  });

  const hydratedUidRef = useRef<string | null>(null);
  const profileDocEnsuredUidRef = useRef<string | null>(null);
  const snapshotActiveUidRef = useRef<string | null>(null);
  const cloudDocExistsRef = useRef<boolean>(false);
  const lastPushedSigRef = useRef<string>('');
  const lastSyncedProfileSigRef = useRef<string>('');
  const lastWarnSigRef = useRef<string>('');
  const suppressNextPushRef = useRef<boolean>(false);
  const manualSyncInFlightRef = useRef<boolean>(false);

  const warnIfPayloadConstrained = useCallback(
    (res: {byteSize: number; truncatedFields: string[]; nearLimit: boolean}) => {
      const msg = buildCloudTruncationWarning(res);
      if (!msg) return;
      const sig = `${res.nearLimit ? '1' : '0'}|${[...res.truncatedFields].sort().join(',')}`;
      // Always alert immediately whenever srs or customDecks are truncated or the warning signature changes
      const hasCriticalTruncation =
        res.truncatedFields.includes('srs') || res.truncatedFields.includes('customDecks');
      if (!hasCriticalTruncation && lastWarnSigRef.current === sig) return;
      lastWarnSigRef.current = sig;
      notifyRef.current(msg, hasCriticalTruncation ? 'error' : 'info');
    },
    []
  );

  // Lazily attach Firebase Auth listener ONLY once cloud SDK is activated
  useEffect(() => {
    if (!sdkActivated) return;

    let cancelled = false;
    let unsub: (() => void) | null = null;

    void (async () => {
      try {
        const [{auth}, {onAuthStateChanged}] = await Promise.all([
          getFirebaseServices(),
          import('firebase/auth'),
        ]);
        if (cancelled) return;
        unsub = onAuthStateChanged(auth, (nextUser) => {
          setUser((prev) => {
            // Preserve stable state when the same UID re-emits right after signInWithPopup
            if (
              prev &&
              nextUser &&
              prev.uid === nextUser.uid &&
              prev.email === nextUser.email &&
              prev.displayName === nextUser.displayName &&
              prev.photoURL === nextUser.photoURL
            ) {
              return prev;
            }
            return nextUser;
          });
          setAuthReady(true);
          setCloudSessionHint(Boolean(nextUser));
          if (!nextUser) {
            clearCloudSyncCache();
            hydratedUidRef.current = null;
            profileDocEnsuredUidRef.current = null;
            snapshotActiveUidRef.current = null;
            cloudDocExistsRef.current = false;
            lastPushedSigRef.current = '';
            lastSyncedProfileSigRef.current = '';
            lastWarnSigRef.current = '';
            setSyncStatus('idle');
            setSyncError(null);
          }
        });
      } catch {
        if (!cancelled) {
          setAuthReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [sdkActivated]);

  // Initial pull/merge + real-time listener keyed on primitive userUid (prevents popup/auth-event races)
  useEffect(() => {
    if (!authReady || !userUid) return;

    const activeUser = userRef.current;
    if (!activeUser || activeUser.uid !== userUid) return;

    let cancelled = false;
    let unsubSnapshot: (() => void) | null = null;

    const attachLiveListener = async (uid: string) => {
      const unsub = await subscribeCloudProgress(
        uid,
        (remoteState) => {
          if (cancelled) return;
          const combined = mergeAppStates(stateRef.current, remoteState);
          const sig = JSON.stringify(combined);
          if (sig !== JSON.stringify(stateRef.current)) {
            suppressNextPushRef.current = true;
            lastPushedSigRef.current = sig;
            applySyncedRef.current(combined);
            setLastSyncedAt(new Date().toISOString());
          }
        },
        (err) => {
          if (cancelled) return;
          const msg = err instanceof Error ? err.message : 'Gagal menerima update cloud.';
          setSyncError(msg);
          setSyncStatus('error');
        }
      );
      if (cancelled) {
        unsub();
      } else {
        unsubSnapshot = unsub;
        snapshotActiveUidRef.current = uid;
      }
    };

    const bootstrapSync = async () => {
      // If already hydrated via manual syncNow, only attach the missing live listener
      if (hydratedUidRef.current === userUid && snapshotActiveUidRef.current !== userUid) {
        try {
          await ensureAuthTokenReady(activeUser);
          if (!cancelled) {
            await attachLiveListener(userUid);
          }
        } catch (err) {
          if (cancelled) return;
          const msg = err instanceof Error ? err.message : 'Gagal menerima update cloud.';
          setSyncError(msg);
          setSyncStatus('error');
        }
        return;
      }

      setSyncStatus('syncing');
      setSyncError(null);
      try {
        await ensureAuthTokenReady(activeUser);
        if (cancelled) return;

        const initialProfile = resolveEffectiveProfile(
          stateRef.current.profile,
          activeUser.displayName
        );

        // 1. Ensure parent /users/{uid} exists before accessing /progress/main (Master Gate)
        await ensureUserProfileDoc(activeUser, initialProfile);
        profileDocEnsuredUidRef.current = activeUser.uid;
        lastSyncedProfileSigRef.current = JSON.stringify(initialProfile);
        if (cancelled) return;

        // 2-3. Pull, merge against LATEST stateRef.current (post-await), apply, and push
        const syncRes = await executeCloudBootstrapSync({
          getLatestLocal: () => stateRef.current,
          authDisplayName: activeUser.displayName,
          pull: () => pullCloudProgress(activeUser.uid),
          applyMerged: (merged) => {
            suppressNextPushRef.current = true;
            stateRef.current = merged;
            applySyncedRef.current(merged);
          },
          push: (nextState, docExists) =>
            pushCloudProgress(activeUser.uid, nextState, docExists),
          isCancelled: () => cancelled,
        });
        if (syncRes.cancelled || !syncRes.pushedState || !syncRes.pushResult) return;
        warnIfPayloadConstrained(syncRes.pushResult);

        cloudDocExistsRef.current = syncRes.docExists;
        hydratedUidRef.current = activeUser.uid;
        lastPushedSigRef.current = JSON.stringify(syncRes.pushedState);
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');

        // 4. Subscribe for live updates from other devices
        await attachLiveListener(activeUser.uid);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi dengan Firebase.';
        setSyncError(msg);
        setSyncStatus('error');
        notifyRef.current('Sinkronisasi cloud gagal. Progres tetap aman tersimpan lokal.', 'error');
      }
    };

    void bootstrapSync();

    return () => {
      cancelled = true;
      if (snapshotActiveUidRef.current === userUid) {
        snapshotActiveUidRef.current = null;
      }
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [authReady, userUid, liveAttachNonce, warnIfPayloadConstrained]);

  // Debounced auto-push whenever local progress changes while authenticated
  useEffect(() => {
    if (!authReady || !userUid || hydratedUidRef.current !== userUid) return;

    const currentSig = JSON.stringify(state);
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      lastPushedSigRef.current = currentSig;
      return;
    }
    if (currentSig === lastPushedSigRef.current) return;

    const timer = window.setTimeout(async () => {
      const activeUser = userRef.current;
      if (!activeUser || activeUser.uid !== userUid) return;

      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const currentProfileSig = JSON.stringify(stateRef.current.profile);
        if (
          profileDocEnsuredUidRef.current !== activeUser.uid ||
          currentProfileSig !== lastSyncedProfileSigRef.current
        ) {
          await ensureUserProfileDoc(activeUser, stateRef.current.profile);
          profileDocEnsuredUidRef.current = activeUser.uid;
          lastSyncedProfileSigRef.current = currentProfileSig;
        }
        const pushRes = await pushCloudProgress(
          activeUser.uid,
          stateRef.current,
          cloudDocExistsRef.current
        );
        warnIfPayloadConstrained(pushRes);
        cloudDocExistsRef.current = true;
        lastPushedSigRef.current = JSON.stringify(stateRef.current);
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengunggah progres.';
        setSyncError(msg);
        setSyncStatus('error');
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [authReady, userUid, state, warnIfPayloadConstrained]);

  const signInWithGoogle = useCallback(async () => {
    try {
      setSyncError(null);
      setSdkActivated(true);
      const [{auth, googleProvider}, {signInWithPopup}] = await Promise.all([
        getFirebaseServices(),
        import('firebase/auth'),
      ]);
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureAuthTokenReady(cred.user);
      setCloudSessionHint(true);
      userRef.current = cred.user;
      setUser(cred.user);
      setAuthReady(true);
      notifyRef.current(
        `Berhasil login sebagai ${cred.user.displayName || cred.user.email || 'Google User'}. Sinkronisasi dimulai...`,
        'success'
      );
    } catch (err) {
      const code = (err as {code?: string})?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        notifyRef.current(
          'Domain ini belum ditambahkan ke Authorized Domains di Firebase Console (Authentication → Settings).',
          'error'
        );
        return;
      }
      notifyRef.current('Gagal login dengan Google. Silakan coba lagi.', 'error');
    }
  }, []);

  const signOutUser = useCallback(async () => {
    try {
      const [{auth}, {signOut}] = await Promise.all([
        getFirebaseServices(),
        import('firebase/auth'),
      ]);
      await signOut(auth);
      setCloudSessionHint(false);
      notifyRef.current('Berhasil keluar. Progres lokal tetap tersimpan di perangkat ini.', 'info');
    } catch {
      notifyRef.current('Gagal keluar dari akun.', 'error');
    }
  }, []);

  const syncNow = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser || manualSyncInFlightRef.current) return;
    manualSyncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await ensureAuthTokenReady(activeUser);

      const initialProfile = resolveEffectiveProfile(
        stateRef.current.profile,
        activeUser.displayName
      );

      const currentProfileSig = JSON.stringify(initialProfile);
      if (
        profileDocEnsuredUidRef.current !== activeUser.uid ||
        currentProfileSig !== lastSyncedProfileSigRef.current
      ) {
        await ensureUserProfileDoc(activeUser, initialProfile);
        profileDocEnsuredUidRef.current = activeUser.uid;
        lastSyncedProfileSigRef.current = currentProfileSig;
      }

      const syncRes = await executeCloudBootstrapSync({
        getLatestLocal: () => stateRef.current,
        authDisplayName: activeUser.displayName,
        pull: () => pullCloudProgress(activeUser.uid),
        applyMerged: (merged) => {
          suppressNextPushRef.current = true;
          stateRef.current = merged;
          applySyncedRef.current(merged);
        },
        push: (nextState, docExists) =>
          pushCloudProgress(activeUser.uid, nextState, docExists),
      });
      if (!syncRes.pushedState || !syncRes.pushResult) return;
      warnIfPayloadConstrained(syncRes.pushResult);

      cloudDocExistsRef.current = syncRes.docExists;
      hydratedUidRef.current = activeUser.uid;
      lastPushedSigRef.current = JSON.stringify(syncRes.pushedState);
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus('synced');

      // Ensure real-time listener is attached if initial bootstrap previously failed
      if (snapshotActiveUidRef.current !== activeUser.uid) {
        setLiveAttachNonce((n) => n + 1);
      }

      notifyRef.current('Semua progres berhasil disinkronkan ke cloud!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi.';
      setSyncError(msg);
      setSyncStatus('error');
      notifyRef.current('Gagal sinkronisasi ke cloud. Coba beberapa saat lagi.', 'error');
    } finally {
      manualSyncInFlightRef.current = false;
    }
  }, [warnIfPayloadConstrained]);

  return {
    user,
    authReady,
    syncStatus,
    lastSyncedAt,
    syncError,
    signInWithGoogle,
    signOutUser,
    syncNow,
  };
}
