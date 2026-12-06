import {useCallback, useEffect, useRef, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  getFirebaseServices,
  hasCloudSessionHint,
  setCloudSessionHint,
} from '../firebase';
import type {AppState} from '../types';
import {
  ensureUserProfileDoc,
  pullCloudProgress,
  pushCloudProgress,
  subscribeCloudProgress,
} from '../utils/cloudSync';
import {mergeAppStates} from '../utils/storage';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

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

  const stateRef = useRef(state);
  stateRef.current = state;

  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  const applySyncedRef = useRef(applySyncedState);
  applySyncedRef.current = applySyncedState;

  const hydratedUidRef = useRef<string | null>(null);
  const cloudDocExistsRef = useRef<boolean>(false);
  const lastPushedSigRef = useRef<string>('');
  const lastSyncedProfileSigRef = useRef<string>('');
  const payloadWarnedRef = useRef<boolean>(false);
  const suppressNextPushRef = useRef<boolean>(false);

  const warnIfPayloadConstrained = useCallback(
    (res: {byteSize: number; truncatedFields: string[]; nearLimit: boolean}) => {
      if (payloadWarnedRef.current) return;
      if (!res.nearLimit && res.truncatedFields.length === 0) return;
      payloadWarnedRef.current = true;
      const kb = Math.round(res.byteSize / 1024);
      const parts: string[] = [];
      if (res.nearLimit) {
        parts.push(`ukuran data cloud mendekati batas 1 MB (${kb} KB)`);
      }
      if (res.truncatedFields.length > 0) {
        parts.push(`sebagian riwayat dibatasi untuk cloud (${res.truncatedFields.join(', ')})`);
      }
      notifyRef.current(
        `Peringatan Sync Cloud: ${parts.join(' & ')}. Disarankan rutin ekspor Backup JSON lokal.`,
        'info'
      );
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
          setUser(nextUser);
          setAuthReady(true);
          setCloudSessionHint(Boolean(nextUser));
          if (!nextUser) {
            hydratedUidRef.current = null;
            cloudDocExistsRef.current = false;
            lastPushedSigRef.current = '';
            lastSyncedProfileSigRef.current = '';
            payloadWarnedRef.current = false;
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

  // Initial pull/merge + real-time listener once authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;
    let unsubSnapshot: (() => void) | null = null;

    const bootstrapSync = async () => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const localCurrent = stateRef.current;
        const effectiveProfile =
          localCurrent.profile.displayName === 'Pembelajar N2' && user.displayName
            ? {...localCurrent.profile, displayName: user.displayName.slice(0, 60)}
            : localCurrent.profile;

        // 1. Ensure parent /users/{uid} exists before accessing /progress/main (Master Gate)
        await ensureUserProfileDoc(user, effectiveProfile);
        lastSyncedProfileSigRef.current = JSON.stringify(effectiveProfile);
        if (cancelled) return;

        // 2. Pull existing cloud progress
        const pulled = await pullCloudProgress(user.uid);
        if (cancelled) return;

        let merged: AppState;
        if (pulled.exists && pulled.state) {
          cloudDocExistsRef.current = true;
          merged = mergeAppStates(
            {...localCurrent, profile: effectiveProfile},
            pulled.state
          );
        } else {
          cloudDocExistsRef.current = false;
          merged = {...localCurrent, profile: effectiveProfile};
        }

        suppressNextPushRef.current = true;
        applySyncedRef.current(merged);

        // 3. Push merged state so both local & cloud hold the complete combined progress
        const pushRes = await pushCloudProgress(user.uid, merged, cloudDocExistsRef.current);
        if (cancelled) return;
        warnIfPayloadConstrained(pushRes);

        cloudDocExistsRef.current = true;
        hydratedUidRef.current = user.uid;
        lastPushedSigRef.current = JSON.stringify(merged);
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');

        // 4. Subscribe for live updates from other devices
        const unsub = await subscribeCloudProgress(
          user.uid,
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
        }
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
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [authReady, user]);

  // Debounced auto-push whenever local progress changes while authenticated
  useEffect(() => {
    if (!authReady || !user || hydratedUidRef.current !== user.uid) return;

    const currentSig = JSON.stringify(state);
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      lastPushedSigRef.current = currentSig;
      return;
    }
    if (currentSig === lastPushedSigRef.current) return;

    const timer = window.setTimeout(async () => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const currentProfileSig = JSON.stringify(stateRef.current.profile);
        if (currentProfileSig !== lastSyncedProfileSigRef.current) {
          await ensureUserProfileDoc(user, stateRef.current.profile);
          lastSyncedProfileSigRef.current = currentProfileSig;
        }
        const pushRes = await pushCloudProgress(
          user.uid,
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
  }, [authReady, user, state, warnIfPayloadConstrained]);

  const signInWithGoogle = useCallback(async () => {
    try {
      setSyncError(null);
      setSdkActivated(true);
      const [{auth, googleProvider}, {signInWithPopup}] = await Promise.all([
        getFirebaseServices(),
        import('firebase/auth'),
      ]);
      const cred = await signInWithPopup(auth, googleProvider);
      setCloudSessionHint(true);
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
    if (!user) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const currentProfileSig = JSON.stringify(stateRef.current.profile);
      if (currentProfileSig !== lastSyncedProfileSigRef.current) {
        await ensureUserProfileDoc(user, stateRef.current.profile);
        lastSyncedProfileSigRef.current = currentProfileSig;
      }
      const pulled = await pullCloudProgress(user.uid);
      const merged =
        pulled.exists && pulled.state
          ? mergeAppStates(stateRef.current, pulled.state)
          : stateRef.current;
      suppressNextPushRef.current = true;
      applySyncedRef.current(merged);
      const pushRes = await pushCloudProgress(user.uid, merged, pulled.exists);
      warnIfPayloadConstrained(pushRes);
      cloudDocExistsRef.current = true;
      lastPushedSigRef.current = JSON.stringify(merged);
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus('synced');
      notifyRef.current('Semua progres berhasil disinkronkan ke cloud!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi.';
      setSyncError(msg);
      setSyncStatus('error');
      notifyRef.current('Gagal sinkronisasi ke cloud. Coba beberapa saat lagi.', 'error');
    }
  }, [user, warnIfPayloadConstrained]);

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
