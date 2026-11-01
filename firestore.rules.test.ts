import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('firestore.rules enforces default-deny, strict ownership, and size/key validation', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rules.includes("rules_version = '2';"));
  assert.ok(rules.includes('allow read, write: if false;'));
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes('isValidWorkspaceState(incoming(), userId)'));
  assert.ok(rules.includes('isValidSafetyInspectionLog(incoming(), userId, logId)'));
  assert.ok(rules.includes('data.updatedAt == request.time'));
  assert.ok(rules.includes('data.createdAt == request.time'));
});
