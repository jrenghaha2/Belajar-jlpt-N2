import assert from 'node:assert/strict';
import test from 'node:test';
import firebaseConfig from '../firebase-applet-config.json';
import {
  CLOUD_SESSION_HINT_KEY,
  FIREBASE_APP_NAME,
  getIsolatedFirebaseAppName,
} from './firebase';

test('Firebase app instance name is isolated from [DEFAULT] and scoped to the dedicated Firestore DB', () => {
  assert.notEqual(FIREBASE_APP_NAME, '[DEFAULT]');
  assert.ok(FIREBASE_APP_NAME.startsWith('n2jago-'));
  assert.ok(FIREBASE_APP_NAME.includes(firebaseConfig.firestoreDatabaseId));
  assert.equal(FIREBASE_APP_NAME.includes(':'), false);
});

test('Different databases or app IDs produce distinct Firebase app names', () => {
  const a = getIsolatedFirebaseAppName('db-app-a', '1:123:web:aaa');
  const b = getIsolatedFirebaseAppName('db-app-b', '1:123:web:bbb');
  const fallback = getIsolatedFirebaseAppName('(default)', '1:123:web:ccc');

  assert.notEqual(a, b);
  assert.notEqual(a, '[DEFAULT]');
  assert.ok(fallback.startsWith('n2jago-1-123-web-ccc'));
});

test('Cloud session hint key is versioned and scoped to this app instance', () => {
  assert.notEqual(CLOUD_SESSION_HINT_KEY, 'n2jago.hasCloudSession');
  assert.ok(CLOUD_SESSION_HINT_KEY.includes(FIREBASE_APP_NAME));
});
