import test from 'node:test';
import assert from 'node:assert/strict';
import { canRepeatToolControl } from '../src/js/ui/tool-prime-policy.ts';

test('a shortcut repeats selected canvas operations but never a guarded or unrelated button', () => {
  assert.equal(canRepeatToolControl({ mode: 'color', swatch: true }), true);
  assert.equal(canRepeatToolControl({ mode: 'reflex', reflex: true }), true);
  assert.equal(canRepeatToolControl({ mode: 'node', action: 'select-region' }), true);
  assert.equal(canRepeatToolControl({ mode: 'node', action: 'arrange-ring' }), true);
  assert.equal(canRepeatToolControl({ mode: 'node', action: 'arrange-flip-vertical' }), true);
  assert.equal(canRepeatToolControl({ mode: 'node', action: 'arrange-flip-horizontal' }), true);
  for (const action of ['clear-nodes', 'replace-nodes', 'keep-frame', 'restore-frame']) {
    assert.equal(canRepeatToolControl({ mode: 'node', action }), false, action);
  }
  assert.equal(canRepeatToolControl({ mode: 'debug', guarded: true }), false);
  assert.equal(canRepeatToolControl({ mode: 'reflex', reflex: true, guarded: true }), false);
  assert.equal(canRepeatToolControl({ mode: 'story', action: 'run' }), false);
});
