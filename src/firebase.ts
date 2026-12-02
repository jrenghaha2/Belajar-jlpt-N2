import type {FirebaseApp} from 'firebase/app';
import type {Auth, GoogleAuthProvider} from 'firebase/auth';
import type {Firestore} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  googleProvider: GoogleAuthProvider;
}

let cachedServices: FirebaseServices | null = null;
let servicesPromise: Promise<FirebaseServices> | null = null;
let connectionTested = false;

export function getIsolatedFirebaseAppName(
  databaseId?: string,
  appId?: string
): string {
  const rawScope =
    databaseId && databaseId !== '(default)' ? databaseId : appId || 'app';
  const safeScope = rawScope.replace(/[^a-zA-Z0-9._-]/g, '-');
  return `n2jago-${safeScope}`;
}

/**
 * Unique named FirebaseApp instance so Firebase Auth persistence
 * (`firebase:authUser:<apiKey>:<appName>`) and Firestore IndexedDB cache
 * stay strictly isolated from `[DEFAULT]` sessions of other web apps hosted
 * on the same origin (e.g. GitHub Pages or localhost).
 */
export const FIREBASE_APP_NAME = getIsolatedFirebaseAppName(
  firebaseConfig.firestoreDatabaseId,
  firebaseConfig.appId
);

export const CLOUD_SESSION_HINT_KEY = `n2jago.hasCloudSession.v2.${FIREBASE_APP_NAME}`;
const LEGACY_CLOUD_SESSION_HINT_KEY = 'n2jago.hasCloudSession';

export function hasCloudSessionHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    // Clear legacy un-scoped hint so sessions from shared `[DEFAULT]` apps are not auto-restored
    if (window.localStorage.getItem(LEGACY_CLOUD_SESSION_HINT_KEY) !== null) {
      window.localStorage.removeItem(LEGACY_CLOUD_SESSION_HINT_KEY);
    }
    return window.localStorage.getItem(CLOUD_SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setCloudSessionHint(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_CLOUD_SESSION_HINT_KEY);
    if (active) {
      window.localStorage.setItem(CLOUD_SESSION_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(CLOUD_SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Lazily loads Firebase App, Auth, and Firestore SDKs on demand (only when the user
 * signs in or has an existing cloud session) to keep initial page load fast and avoid
 * background Firestore connection attempts for local-only learners.
 *
 * Uses a dedicated named FirebaseApp (`FIREBASE_APP_NAME`) so browser Auth storage
 * never collides with `[DEFAULT]` apps on the same origin, and uses
 * `experimentalAutoDetectLongPolling: true` so Firestore connects reliably behind
 * restrictive proxies or sandboxed iframes.
 */
export async function getFirebaseServices(): Promise<FirebaseServices> {
  if (cachedServices) return cachedServices;
  if (servicesPromise) return servicesPromise;

  servicesPromise = (async () => {
    const [{initializeApp, getApps}, {getAuth, GoogleAuthProvider}, firestoreMod] =
      await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);

    const existingApp = getApps().find((candidate) => candidate.name === FIREBASE_APP_NAME);
    const app = existingApp ?? initializeApp(firebaseConfig, FIREBASE_APP_NAME);
    const auth = getAuth(app);
    const googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({prompt: 'select_account'});

    let db: Firestore;
    try {
      db = firestoreMod.initializeFirestore(
        app,
        {experimentalAutoDetectLongPolling: true},
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      db = firestoreMod.getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }

    const services: FirebaseServices = {app, auth, db, googleProvider};
    cachedServices = services;

    // Validate Firestore reachability once on first lazy initialization
    if (!connectionTested) {
      connectionTested = true;
      void firestoreMod
        .getDocFromServer(firestoreMod.doc(db, 'test', 'connection'))
        .catch((error: unknown) => {
          if (error instanceof Error && error.message.includes('the client is offline')) {
            console.warn(
              'Cloud Firestore sedang offline atau jaringan dibatasi. Progres lokal tetap aman.'
            );
          }
        });
    }

    return services;
  })();

  try {
    return await servicesPromise;
  } catch (err) {
    servicesPromise = null;
    throw err;
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  authInstance?: Auth | null
): never {
  const activeAuth = authInstance ?? cachedServices?.auth ?? null;
  const currentUser = activeAuth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
