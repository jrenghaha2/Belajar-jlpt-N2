import assert from 'node:assert/strict';
import fs from 'node:fs';
import {describe, it} from 'node:test';

const RULES_PATH = fs.existsSync('firestore.rules') ? 'firestore.rules' : 'DRAFT_firestore.rules';
const rulesText = fs.readFileSync(RULES_PATH, 'utf8');

describe('Firestore Security Rules — Dirty Dozen Structural Audit', () => {
  it('1. Enforces rules_version 2 and global default-deny safety net', () => {
    assert.match(rulesText, /rules_version\s*=\s*'2';/);
    assert.match(rulesText, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('2. Blocks unauthenticated and unverified email spoofing on all operations', () => {
    assert.match(rulesText, /request\.auth != null/);
    assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  });

  it('3. Isolates PII on /users/{userId} strictly to owner and disables list enumeration', () => {
    assert.match(rulesText, /match\s+\/users\/\{userId\}/);
    assert.match(rulesText, /allow list:\s*if false;/);
    assert.match(rulesText, /allow get:\s*if isValidId\(userId\) && isOwner\(userId\);/);
  });

  it('4. Enforces Master Gate parent existence on /users/{userId}/progress/{progressId}', () => {
    assert.match(rulesText, /function hasParentUser\(userId\)/);
    assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
  });

  it('5. Prevents shadow/ghost fields via strict hasAll + hasOnly + affectedKeys allowlists', () => {
    assert.match(rulesText, /data\.keys\(\)\.hasAll\(/);
    assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);
    assert.match(rulesText, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(/);
  });

  it('6. Enforces path and payload ID hardening (isValidId on userId, progressId, uid, and ownerId)', () => {
    assert.match(rulesText, /id\.size\(\)\s*<=\s*128/);
    assert.match(rulesText, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
    assert.match(rulesText, /isValidId\(data\.uid\)/);
    assert.match(rulesText, /isValidId\(data\.ownerId\)/);
  });

  it('7. Enforces server timestamps (request.time) and immutable ownership/createdAt', () => {
    assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
    assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
    assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
    assert.match(rulesText, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  });

  it('8. Enforces all-element string-list validation, map-list guards, and nested text/value bounds', () => {
    assert.match(rulesText, /val\.join\('\|'\)\.size\(\) <= maxItems \* 129/);
    assert.match(rulesText, /!val\.hasAny\(\[''\]\)/);
    assert.match(rulesText, /val\[0\] is map && val\[val\.size\(\) - 1\] is map/);
    assert.match(rulesText, /isStringBounded\(p\.displayName, 1, 60\)/);
    assert.match(rulesText, /isStringBounded\(p\.avatarColor, 7, 7\)/);
    assert.match(rulesText, /function isValidExamGoal\(g\)/);
    assert.match(rulesText, /isStringBounded\(g\.examDate, 0, 20\)/);
    assert.match(rulesText, /function isValidReminder\(r\)/);
    assert.match(rulesText, /isStringBounded\(r\.time, 4, 10\)/);
    assert.match(rulesText, /function isValidLastDiagnostic\(d\)/);
    assert.match(rulesText, /data\.srs is map && data\.srs\.size\(\) <= 3000/);
    assert.match(rulesText, /data\.cardNotes is map && data\.cardNotes\.size\(\) <= 1500/);
    assert.match(rulesText, /isMapListBounded\(data\.mistakeBank, 150\)/);
  });

  it('9. Validates optional syncMeta LWW timestamps and tombstone maps with strict bounds', () => {
    assert.match(rulesText, /function isValidSyncMeta\(meta\)/);
    assert.match(rulesText, /meta\.fieldUpdatedAt is map && meta\.fieldUpdatedAt\.size\(\) <= 1000/);
    assert.match(rulesText, /meta\.tombstones is map && meta\.tombstones\.size\(\) <= 1000/);
    assert.match(rulesText, /'syncMeta'/);
  });
});
