import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearActivationTrail,
  getActivationSnapshot,
  getActivationTrail,
  getLastActivation,
  recordActivation,
} from '../src/js/ui/activation-trail.ts';

test('activation-trail tracks recency across hotkeys, modes, swatches, controls, and scripts', () => {
  clearActivationTrail();

  recordActivation({ kind: 'mode', id: 'dataindex', family: 'dataindex', label: '@dataindex', spw: '^mode @dataindex' });
  recordActivation({ kind: 'swatch', id: 'swatch-4', family: 'dataindex', label: 'color 4', spw: '@color[4]' });
  recordActivation({ kind: 'hotkey', id: 'selection:all', family: 'selection', label: 'Select All', spw: '@selection · all' });
  recordActivation({ kind: 'control', id: 'spw:spw-parse-run', family: 'spw', label: 'Run', spw: '@spw · !run' });
  // Re-activating swatch-4 lifts it to front without duplicating.
  recordActivation({ kind: 'swatch', id: 'swatch-4', family: 'dataindex', label: 'color 4', spw: '@color[4]' });

  const trail = getActivationTrail();
  assert.equal(trail.length, 4);
  assert.equal(trail[0].id, 'swatch-4');
  assert.equal(getLastActivation('hotkey')?.id, 'selection:all');

  const snap = getActivationSnapshot();
  assert.equal(snap.lastFamily, 'spw');
  assert.equal(snap.lastMode, 'dataindex');
  assert.equal(snap.lastSwatch, 4);
  assert.equal(snap.lastControlId, 'swatch-4');
});

test('activation-trail caps trail length to bounded window', () => {
  clearActivationTrail();
  for (let i = 0; i < 20; i += 1) {
    recordActivation({ kind: 'hotkey', id: `fam:k${i}`, family: 'fam', label: `k${i}`, spw: `@fam · k${i}` });
  }
  assert.equal(getActivationTrail().length, 14);
  assert.equal(getActivationTrail()[0].id, 'fam:k19');
});
