/**
 * Firestore Emulator integration tests covering all 12 Dirty Dozen security scenarios
 * from security_spec.md plus multi-device LWW + Tombstone sync convergence.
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
  Timestamp,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import {buildMutableProgressPayload} from '../src/utils/cloudSync';
import {createDefaultState} from '../src/utils/storage';
import {
  mergeAppStatesWithLwwAndTombstones,
  recordTombstone,
  touchSyncField,
} from '../src/utils/syncMerge';

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const REQUIRE_EMULATOR =
  process.env.CI === 'true' || process.env.REQUIRE_FIRESTORE_EMULATOR === '1';
const [HOST, PORT_STR] = EMULATOR_HOST.split(':');
const PORT = Number(PORT_STR || 8080);
const PROJECT_ID = 'demo-n2-jago-emulator';

async function isEmulatorReachable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    const res = await fetch(`http://${HOST}:${PORT}/`, {signal: controller.signal});
    const text = (await res.text()).trim();
    clearTimeout(timer);
    return res.status === 200 && text === 'Ok';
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

function makeClientForUser(uid: string, emailVerified: boolean): {app: FirebaseApp; db: Firestore} {
  const app = initializeApp(
    {projectId: PROJECT_ID, apiKey: 'demo-key'},
    `emu_${uid}_${emailVerified}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
  const db = getFirestore(app);
  connectFirestoreEmulator(db, HOST, PORT, {
    mockUserToken: {
      user_id: uid,
      email: `${uid}@example.com`,
      email_verified: emailVerified,
    },
  });
  return {app, db};
}

async function assertPermissionDenied(fn: () => Promise<unknown>, label: string): Promise<void> {
  try {
    await fn();
    assert.fail(`Expected PERMISSION_DENIED for: ${label}`);
  } catch (err) {
    const code = (err as {code?: string})?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    assert.ok(
      code.includes('permission-denied') || /permission[-_ ]denied|missing or insufficient/i.test(msg),
      `Expected permission-denied for "${label}", got: ${code || msg}`
    );
  }
}

describe('Firestore Emulator — Dirty Dozen (12/12) & Multi-Device LWW/Tombstone Sync', async () => {
  const available = await isEmulatorReachable();

  const appsToClose: FirebaseApp[] = [];
  let dbA: Firestore | null = null;
  let dbB: Firestore | null = null;
  let dbUnverified: Firestore | null = null;

  before(async () => {
    if (!available) {
      if (REQUIRE_EMULATOR) {
        assert.fail(
          `Firestore Emulator is required in CI (CI=${process.env.CI}, REQUIRE_FIRESTORE_EMULATOR=${process.env.REQUIRE_FIRESTORE_EMULATOR}) but not reachable at ${EMULATOR_HOST}`
        );
      }
      return;
    }
    await clearEmulatorDb();
    const a = makeClientForUser('learner_a', true);
    const b = makeClientForUser('learner_b', true);
    const u = makeClientForUser('learner_unverified', false);
    appsToClose.push(a.app, b.app, u.app);
    dbA = a.db;
    dbB = b.db;
    dbUnverified = u.db;
  });

  after(async () => {
    for (const a of appsToClose) {
      await deleteApp(a);
    }
  });

  it('DD-1: rejects unauthenticated GET on /users/{uid} and /users/{uid}/progress/main', async (t) => {
    if (!available) return t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
    assert.equal((await restGet('users/learner_a')).status, 403);
    assert.equal((await restGet('users/learner_a/progress/main')).status, 403);
  });

  it('DD-2: rejects cross-user PII and progress read even for another verified learner', async (t) => {
    if (!available) return t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
    const otherToken = makeEmulatorBearerToken('learner_b', true);
    assert.equal((await restGet('users/learner_a', otherToken)).status, 403);
    assert.equal((await restGet('users/learner_a/progress/main', otherToken)).status, 403);
  });

  it('DD-3: rejects unverified email spoof on CREATE /users/{uid}', async (t) => {
    if (!available || !dbUnverified) return t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
    await assertPermissionDenied(
      () =>
        setDoc(doc(dbUnverified!, 'users', 'learner_unverified'), {
          uid: 'learner_unverified',
          displayName: 'Unverified',
          avatarColor: '#0284c7',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      'unverified email profile create'
    );
  });

  it('DD-4: rejects shadow/ghost field injection (isAdmin: true) on CREATE /users/{uid}', async (t) => {
    if (!available || !dbA) return t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
    await assertPermissionDenied(
      () =>
        setDoc(doc(dbA!, 'users', 'learner_a'), {
          uid: 'learner_a',
          displayName: 'Learner A',
          avatarColor: '#0284c7',
          isAdmin: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      'ghost field isAdmin'
    );
  });

  it('DD-6: rejects orphaned progress CREATE when parent /users/{uid} does not exist (Master Gate)', async (t) => {
    if (!available || !dbA) return t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
    const payload = buildMutableProgressPayload(createDefaultState('2026-12-06'));
    await assertPermissionDenied(
      () =>
        setDoc(doc(dbA!, 'users', 'learner_a', 'progress', 'main'), {
          ownerId: 'learner_a',
          version: 2,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      'orphaned progress without parent user'
    );
  });

  it('DD-8: rejects client-forged createdAt timestamp on CREATE /users/{uid}', async (t) => {
    if (!available || !dbA) return t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);
    await assertPermissionDenied(
      () =>
        setDoc(doc(dbA!, 'users', 'learner_a'), {
          uid: 'learner_a',
          displayName: 'Learner A',
          avatarColor: '#0284c7',
          createdAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
          updatedAt: serverTimestamp(),
        }),
      'forged createdAt timestamp'
    );
  });

  it('DD-5, DD-7, DD-9, DD-10, DD-11, DD-12 & LWW sync convergence on verified owner documents', async (t) => {
    if (!available || !dbA || !dbB) return t.skip(`Firestore Emulator not reachable at ${EMULATOR_HOST}`);

    const uid = 'learner_a';
    const userRef = doc(dbA, 'users', uid);
    const progRef = doc(dbA, 'users', uid, 'progress', 'main');

    // Create valid parent UserProfile (Master Gate)
    await setDoc(userRef, {
      uid,
      displayName: 'Learner A',
      avatarColor: '#0284c7',
      email: 'learner_a@example.com',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const basePayload = buildMutableProgressPayload(createDefaultState('2026-12-06'));

    // DD-5: Identity spoofing (ownerId != auth.uid)
    await assertPermissionDenied(
      () =>
        setDoc(progRef, {
          ownerId: 'learner_b',
          version: 2,
          ...basePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      'identity spoofing ownerId'
    );

    // DD-7: ID poisoning (invalid progressId / >128 chars)
    await assertPermissionDenied(
      () =>
        setDoc(doc(dbA!, 'users', uid, 'progress', 'evil$id'), {
          ownerId: uid,
          version: 2,
          ...basePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      'ID poisoning invalid progressId'
    );
    await assertPermissionDenied(
      () =>
        setDoc(doc(dbA!, 'users', uid, 'progress', 'a'.repeat(130)), {
          ownerId: uid,
          version: 2,
          ...basePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      'ID poisoning >128 chars'
    );

    // Valid CREATE progress with LWW + tombstone metadata
    const t1 = 1_700_000_000_000;
    const t2 = t1 + 60_000;
    const deviceA = createDefaultState('2026-12-06');
    deviceA.customDecks = [
      {
        id: 'deck_n2_work',
        name: 'Kerja N2',
        description: 'Kosakata kerja N2',
        createdAt: new Date(t1).toISOString(),
        cards: [
          {
            id: 'c1',
            front: '勃発',
            reading: 'ぼっぱつ',
            meaning: 'meletus; pecah mendadak',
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
      version: 2,
      ...buildMutableProgressPayload(deviceA),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // DD-9: Immutable field tampering (createdAt / ownerId / version)
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          ownerId: 'learner_b',
          updatedAt: serverTimestamp(),
        }),
      'immutable ownerId tampering'
    );
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          createdAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
          updatedAt: serverTimestamp(),
        }),
      'immutable createdAt tampering'
    );
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          version: 3,
          updatedAt: serverTimestamp(),
        }),
      'immutable version tampering'
    );

    // DD-10: Value poisoning (oversized displayName, bad avatarColor, oversized examDate, bad reminder.time)
    await assertPermissionDenied(
      () =>
        updateDoc(userRef, {
          displayName: 'A'.repeat(61),
          updatedAt: serverTimestamp(),
        }),
      'displayName > 60 chars'
    );
    await assertPermissionDenied(
      () =>
        updateDoc(userRef, {
          avatarColor: 'red',
          updatedAt: serverTimestamp(),
        }),
      'invalid avatarColor hex'
    );
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          examGoal: {targetLevel: 'N2', examDate: '2'.repeat(25)},
          updatedAt: serverTimestamp(),
        }),
      'oversized examGoal.examDate'
    );
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          reminder: {enabled: true, time: 'not-a-time'},
          updatedAt: serverTimestamp(),
        }),
      'invalid reminder.time'
    );

    // DD-11: Array flooding & deep mid-array type poisoning (non-string or empty string inside list)
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          masteredKanji: ['k1', 12345, 'k2'] as unknown as string[],
          updatedAt: serverTimestamp(),
        }),
      'mid-array non-string type poisoning'
    );
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          masteredKanji: ['k1', '', 'k2'],
          updatedAt: serverTimestamp(),
        }),
      'mid-array empty string poisoning'
    );
    await assertPermissionDenied(
      () =>
        updateDoc(progRef, {
          completedDokkai: Array.from({length: 201}, (_, i) => `r${i}`),
          updatedAt: serverTimestamp(),
        }),
      'completedDokkai array flooding (>200)'
    );

    // DD-12: Collection enumeration (LIST /users and LIST /users/{uid}/progress)
    const tokenA = makeEmulatorBearerToken(uid, true);
    assert.equal((await restGet('users', tokenA)).status, 403);
    assert.equal((await restGet(`users/${uid}/progress`, tokenA)).status, 403);

    // Cross-user write rejected
    await assertPermissionDenied(
      () =>
        updateDoc(doc(dbB!, 'users', uid, 'progress', 'main'), {
          xp: 999,
          updatedAt: serverTimestamp(),
        }),
      'cross-user progress update'
    );

    // Multi-device LWW & Tombstone convergence verification
    const snapB = await getDoc(progRef);
    assert.equal(snapB.exists(), true);
    const deviceB = mergeAppStatesWithLwwAndTombstones(
      createDefaultState('2026-12-06'),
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

    const snapA = await getDoc(progRef);
    assert.equal(snapA.exists(), true);
    const convergedA = mergeAppStatesWithLwwAndTombstones(
      deviceA,
      snapA.data() as typeof deviceA,
      t2 + 1000
    );

    assert.equal(convergedA.customDecks.length, 0, 'Deleted custom deck must stay deleted');
    assert.equal(convergedA.cardNotes.k1, undefined, 'Deleted cardNote must stay deleted');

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
