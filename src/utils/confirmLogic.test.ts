import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeleteConfirmation,
  createActionConfirmation,
} from './confirmLogic.ts';

describe('confirmLogic', () => {
  it('creates a danger delete confirmation config and invokes callback when confirmed', () => {
    let deleted = false;
    const config = createDeleteConfirmation(
      'Worker',
      'Baring (Foreman)',
      () => {
        deleted = true;
      },
      'Delete Worker'
    );

    assert.equal(config.title, 'Delete Worker?');
    assert.equal(
      config.message,
      'Are you sure you want to delete "Baring (Foreman)"? This action cannot be undone.'
    );
    assert.equal(config.confirmLabel, 'Delete Worker');
    assert.equal(config.cancelLabel, 'Cancel');
    assert.equal(config.variant, 'danger');
    assert.equal(deleted, false);

    config.onConfirm();
    assert.equal(deleted, true);
  });

  it('falls back to itemType when itemName is empty in createDeleteConfirmation', () => {
    const config = createDeleteConfirmation('Safety Target', '   ', () => {});
    assert.equal(
      config.message,
      'Are you sure you want to delete "Safety Target"? This action cannot be undone.'
    );
    assert.equal(config.confirmLabel, 'Delete');
  });

  it('creates a custom warning or primary action confirmation config', () => {
    let executed = false;
    const config = createActionConfirmation(
      'Reset Daily Attendance?',
      'Reset all workers to Absent (0 Pax) for today?',
      'Reset Daily',
      'warning',
      () => {
        executed = true;
      }
    );

    assert.equal(config.title, 'Reset Daily Attendance?');
    assert.equal(config.confirmLabel, 'Reset Daily');
    assert.equal(config.variant, 'warning');
    config.onConfirm();
    assert.equal(executed, true);
  });
});
