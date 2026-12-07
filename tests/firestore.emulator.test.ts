/**
 * Firestore Emulator integration tests for multi-device LWW + Tombstone sync & security rules.
 *
 * Requires Firestore Emulator running on FIRESTORE_EMULATOR_HOST (default 127.0.0.1:8080):
 *   firebase emulators:exec --only firestore "npx tsx --test tests/firestore.emulator.test.ts"
 *
 * Automatically skips with a clear diagnostic message if the emulator is not reachable
 * (e.g. environments without a JDK), and runs end-to-end in GitHub Actions CI.
 */
import assert from 'node:assert/strict';
import {after, before, describe, it} from 'node:test';
import {initializeApp, deleteApp, type FirebaseApp} from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import {createDefaultState} from '../src/utils/storage';
import {
  mergeAppStatesWithLwwAndTombstones,
  recordTombstone,
  touchSyncField,
} from '../src/utils/syncMerge';

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [HOST, PORT_STR] = EMULATOR_HOST.split(':');
const PORT = Number(PORT_STR || 8080);
const PROJECT_ID = 'demo-n2-jago-emulator';

async function isEmulatorReachable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    const res = await fetch(`http://${HOST}:${PORT}/`, {signal: controller.signal});
    clearTimeout(timer);
    return res.status >= 200 && res.status < 500;
  } catch {
    return false;
  }
}

async function clearEmulatorDb(): Promise<void> {
  await fetch(
    `http://${HOST}:${PORT}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    {method: 'DELETE'}
  );
}

/**
 * Generates an unsigned emulator JWT accepted by the Firestore Emulator to evaluate
 * `request.auth.uid` and `request.auth.token.email_verified` in `firestore.rules`.
 */
function makeEmulatorBearerToken(uid: string, emailVerified: boolean): string {
  const header = Buffer.from(JSON.stringify({alg: 'none', typ: 'JWT'})).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      sub: uid,
      user_id: uid,
      email: `${uid}@example.com`,
      email_verified: emailVerified,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).toString('base64url');
  return `Bearer ${header}.${payload}.`;
}

async function restGet(docPath: string, authHeader?: string): Promise<Response> {
  const headers: Record<string, string> = {};
  if (authHeader) headers.Authorization = authHeader;
  return fetch(
    `http://${HOST}:${PORT}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`,
    {method: 'GET', headers}
  );
}

describe('Firestore Emulator — Multi-Device LWW/Tombstone Sync & Rules', async () => {
  const available = await isEmulatorReachable();

  let app: FirebaseApp | null = null;
  let db: Firestore | null = null;

  before(async () => {
    if (!available) return;
    await clearEmulatorDb();
    app = initializeApp({projectId: PROJECT_ID, apiKey: 'demo-key'}, `emu_${Date.now()}`);
    db = getFirestore(app);
    connectFirestoreEmulator(db, HOST, PORT, {
      mockUserToken: {
        user_id: 'learner_a',
        email: 'learner_a@example.com',
        email_verified: true,
      },
    });
  });

  after(async () => {
    if (app) {
      await deleteApp(app);
    }
  });

  it('rejects unauthenticated reads on /users/{uid}/progress/main via security rules', async (t) => {
    if (!available) {
      t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
      return;
    }
    const res = await restGet('users/learner_a/progress/main');
    assert.equal(res.status, 403);
  });

  it('rejects cross-user reads even for another verified learner', async (t) => {
    if (!available) {
      t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
      return;
    }
    const otherToken = makeEmulatorBearerToken('learner_b', true);
    const res = await restGet('users/learner_a/progress/main', otherToken);
    assert.equal(res.status, 403);
  });

  it('persists UserProgress with syncMeta LWW & tombstones and converges two devices without resurrecting deletions', async (t) => {
    if (!available || !db) {
      t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
      return;
    }

    const uid = 'learner_a';
    const userRef = doc(db, 'users', uid);
    const progRef = doc(db, 'users', uid, 'progress', 'main');

    // Create parent UserProfile document first (Master Gate)
    await setDoc(userRef, {
      uid,
      displayName: 'Learner A',
      avatarColor: '#0284c7',
      email: 'learner_a@example.com',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const t1 = 1_700_000_000_000;
    const t2 = t1 + 60_000;

    // Device A creates a custom deck & personal note at t1
    const deviceA = createDefaultState();
    deviceA.customDecks = [
      {
        id: 'deck_n2_work',
        name: 'Kerja N2',
        description: 'Kosakata kerja N2',
        createdAt: new Date(t1).toISOString(),
        cards: [
          {
            id: 'c1',
            front: '勃つ',
            reading: 'たつ',
            meaning: 'bangkit',
            createdAt: new Date(t1).toISOString(),
          },
        ],
      },
    ];
    deviceA.cardNotes = {k1: 'Mnemonic awal'};
    deviceA.syncMeta = touchSyncField(
      touchSyncField(deviceA.syncMeta, 'deck:deck_n2_work', t1),
      'note:k1',
      t1
    );

    await setDoc(progRef, {
      ownerId: uid,
      ...deviceA,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Device B reads snapshot from Firestore, deletes deck & note at t2, and pushes back
    const snapB = await getDoc(progRef);
    assert.equal(snapB.exists(), true);
    const deviceB = mergeAppStatesWithLwwAndTombstones(
      createDefaultState(),
      snapB.data() as typeof deviceA,
      t2
    );
    assert.equal(deviceB.customDecks.length, 1);

    const updatedByB = {
      ...deviceB,
      customDecks: [],
      cardNotes: {},
      syncMeta: recordTombstone(
        recordTombstone(deviceB.syncMeta, 'deck:deck_n2_work', t2),
        'note:k1',
        t2
      ),
    };

    await updateDoc(progRef, {
      customDecks: updatedByB.customDecks,
      cardNotes: updatedByB.cardNotes,
      syncMeta: updatedByB.syncMeta,
      updatedAt: serverTimestamp(),
    });

    // Device A (still holding stale deck/note locally) pulls from Firestore and merges
    const snapA = await getDoc(progRef);
    assert.equal(snapA.exists(), true);
    const convergedA = mergeAppStatesWithLwwAndTombstones(
      deviceA,
      snapA.data() as typeof deviceA,
      t2 + 1000
    );

    assert.equal(convergedA.customDecks.length, 0, 'Deleted custom deck must stay deleted');
    assert.equal(convergedA.cardNotes.k1, undefined, 'Deleted cardNote must stay deleted');

    // Verify full production buildMutableProgressPayload updateDoc passes every firestore.rules check
    const {buildMutableProgressPayload} = await import('../src/utils/cloudSync');
    const fullMutable = buildMutableProgressPayload({
      ...convergedA,
      xp: 125,
      streak: 2,
      bestStreak: 2,
      masteredKanji: ['k1', 'k2'],
      profile: {displayName: 'Learner A', avatarColor: '#0284c7'},
    });
    await updateDoc(progRef, {
      ...fullMutable,
      updatedAt: serverTimestamp(),
    });
    const finalSnap = await getDoc(progRef);
    assert.equal(finalSnap.data()?.xp, 125);
  });
});
