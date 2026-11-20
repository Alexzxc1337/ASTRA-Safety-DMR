import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_DMR_METADATA,
  INITIAL_WORKERS,
  INITIAL_ACTIVITIES,
  INITIAL_SAFETY_ITEMS,
} from './dmrLogic';
import {
  buildWorkspaceCloudPayload,
  buildSafetyLogCloudPayload,
  sanitizeId,
} from './offlineSync';

test('buildWorkspaceCloudPayload produces schema-compliant payload within Firestore blueprint bounds', () => {
  const payload = buildWorkspaceCloudPayload(
    'user_123',
    INITIAL_DMR_METADATA,
    INITIAL_WORKERS,
    INITIAL_ACTIVITIES,
    INITIAL_SAFETY_ITEMS,
    'Morning walkthrough complete.'
  );

  assert.equal(payload.ownerId, 'user_123');
  assert.equal(payload.totalPresent, 21);
  assert.ok(payload.projectName.length >= 1 && payload.projectName.length <= 200);
  assert.ok(payload.workersPayload.length >= 2 && payload.workersPayload.length <= 50000);
  assert.ok(payload.activitiesPayload.length >= 2 && payload.activitiesPayload.length <= 30000);
  assert.ok(payload.safetyChecklistPayload.length >= 2 && payload.safetyChecklistPayload.length <= 50000);
});

test('buildSafetyLogCloudPayload sanitizes IDs and formats inspection log within blueprint bounds', () => {
  const logPayload = buildSafetyLogCloudPayload('user_123', {
    id: 'log-999',
    savedAt: '08:30 AM',
    dateFormatted: 'Oct.31,2026',
    projectName: '_VERTEX   CENTRAL',
    officerName: 'Alex',
    weather: 'SUNNY DAY',
    generalNotes: 'All lifelines checked.',
    passedCount: 7,
    actionCount: 0,
    totalItems: 7,
    totalPhotos: 2,
    itemsSnapshot: INITIAL_SAFETY_ITEMS,
  });

  assert.equal(logPayload.ownerId, 'user_123');
  assert.equal(logPayload.logId, 'log-999');
  assert.equal(logPayload.passedCount, 7);
  assert.equal(sanitizeId('bad id!@#'), 'bad_id___');
});
