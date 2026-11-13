import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEdgeScrub, scrubIndexForDelta } from '../src/js/ui/edge-scrub.ts';

const baseModes = ['edit', 'dataindex', 'spw', 'draw'];

test('edge-scrub maps [...] menu to families on left and family verbs on right', () => {
  const snap = {
    activeMenu: 'hotkey',
    openMode: '',
    modeOrder: baseModes,
    hotkeyRows: [
      { family: 'selection', label: 'selection', spw: '@selection', active: true },
      { family: 'transport', label: 'transport', spw: '~transport' },
    ],
    activeHotkeyFamily: 'selection',
    activeHotkeyMembers: [
      { family: 'selection', key: 'all', label: 'Select all', spw: '@sel[all]', active: true },
      { family: 'selection', key: 'clear', label: 'Clear', spw: '@sel[none]' },
      { family: 'selection', key: 'invert', label: 'Invert', spw: '@sel[!]' },
    ],
  };

  const left = resolveEdgeScrub(snap, 'left');
  assert.equal(left.plane, 'menu:[…] · families');
  assert.equal(left.stops.length, 2);
  assert.equal(left.stops[0].action.kind, 'select-hotkey-row');

  const right = resolveEdgeScrub(snap, 'right');
  assert.equal(right.plane, '[selection] · verbs');
  assert.equal(right.stops.length, 3);
  assert.equal(right.stops[2].action.kind, 'select-hotkey-verb');
});

test('edge-scrub maps open dataindex mode to modes on left and swatches on right', () => {
  const snap = {
    activeMenu: 'mode',
    openMode: 'dataindex',
    modeOrder: baseModes,
    activeSwatch: 3,
    swatches: [
      { color: 0, count: 2 },
      { color: 3, count: 5, active: true },
      { color: 7, count: 0 },
    ],
  };

  const left = resolveEdgeScrub(snap, 'left');
  assert.equal(left.plane, '@modes · tools');
  assert.equal(left.anchorIndex, 1);

  const right = resolveEdgeScrub(snap, 'right');
  assert.equal(right.plane, '@color · swatches');
  assert.equal(right.anchorIndex, 1);
  assert.equal(right.stops[1].action.kind, 'select-swatch');
});

test('edge-scrub honors recent swatch and recent hotkey activations when menus closed', () => {
  const afterSwatch = resolveEdgeScrub({
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    activeSwatch: 4,
    swatches: [
      { color: 2, count: 1 },
      { color: 4, count: 3, active: true },
    ],
    recentActivations: [
      { kind: 'swatch', id: 'swatch-4', family: 'dataindex', label: 'color 4', spw: '@color[4]', at: 2 },
      { kind: 'mode', id: 'dataindex', family: 'dataindex', label: '@dataindex', spw: '^mode @dataindex', at: 1 },
    ],
  }, 'right');
  assert.equal(afterSwatch.plane, '@color · recent swatch');

  const leftTrail = resolveEdgeScrub({
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    recentActivations: [
      { kind: 'hotkey', id: 'forces:freeze', family: 'forces', label: 'Freeze', spw: '!freeze', at: 10 },
    ],
  }, 'left');
  assert.equal(leftTrail.plane, '^recent · activations');
  assert.equal(leftTrail.stops[0].action.kind, 'activate-entry');

  const afterHotkey = resolveEdgeScrub({
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    lastFamily: 'forces',
    lastFamilyMembers: [
      { family: 'forces', key: 'freeze', label: 'Freeze', spw: '!freeze', active: true },
      { family: 'forces', key: 'thaw', label: 'Thaw', spw: '!thaw' },
    ],
    recentActivations: [
      { kind: 'hotkey', id: 'forces:freeze', family: 'forces', label: 'Freeze', spw: '!freeze', at: 10 },
    ],
  }, 'right');
  assert.equal(afterHotkey.plane, '[forces] · siblings');
  assert.equal(afterHotkey.stops.length, 2);
});

test('edge-scrub falls back to .spw tree & document bodies when no recent tool override leads', () => {
  const docRight = resolveEdgeScrub({
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    spwTreeItems: [
      { path: '/.spw/index.spw', label: 'index.spw', kind: 'file', active: true },
      { path: '/.spw/caches', label: 'caches', kind: 'dir' },
    ],
    bodyRegions: [{ id: 'anatomy:1', label: 'garden' }],
    docThread: [{ index: 0, label: 'seed{water}', active: true }],
  }, 'right');
  assert.equal(docRight.plane, '.spw · tree & thread');
  assert.equal(docRight.stops[0].action.kind, 'open-spw-node');
});

test('scrubIndexForDelta cancels inside deadzone and clamps steps symmetrically', () => {
  assert.equal(scrubIndexForDelta(2, 5, 5, 32), -1);
  assert.equal(scrubIndexForDelta(2, 5, -5, 32), -1);
  assert.equal(scrubIndexForDelta(1, 5, 32, 32), 2);
  assert.equal(scrubIndexForDelta(1, 5, 68, 32), 3);
  assert.equal(scrubIndexForDelta(1, 5, -36, 32), 0);
  assert.equal(scrubIndexForDelta(1, 5, -300, 32), 0);
  assert.equal(scrubIndexForDelta(1, 5, 300, 32), 4);
});
