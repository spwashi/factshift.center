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
  assert.equal(left.plane, 'where · menu:[…] · families');
  assert.equal(left.stops.length, 2);
  assert.equal(left.stops[0].action.kind, 'select-hotkey-row');

  const right = resolveEdgeScrub(snap, 'right');
  assert.equal(right.plane, 'how · [selection] · verbs');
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
  assert.equal(left.plane, 'where · @modes · tools');
  assert.equal(left.anchorIndex, 1);

  const right = resolveEdgeScrub(snap, 'right');
  assert.equal(right.plane, 'how · @color · swatches');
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
  assert.equal(afterSwatch.plane, 'how · @color · recent swatch');

  // What was done last is how you act, so the trail rides the right edge; with no place to go, the left offers refresh.
  const trailSnapshot = {
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    recentActivations: [
      { kind: 'hotkey', id: 'forces:freeze', family: 'forces', label: 'Freeze', spw: '!freeze', at: 10 },
    ],
  };
  const rightTrail = resolveEdgeScrub(trailSnapshot, 'right');
  assert.equal(rightTrail.plane, 'how · ^recent · activations');
  assert.equal(rightTrail.stops[0].action.kind, 'activate-entry');
  const leftEmpty = resolveEdgeScrub(trailSnapshot, 'left');
  assert.equal(leftEmpty.plane, 'where · canvas · refresh');
  assert.equal(leftEmpty.stops[0].action.kind, 'refresh');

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
  assert.equal(afterHotkey.plane, 'how · [forces] · siblings');
  assert.equal(afterHotkey.stops.length, 2);
});

test('the document, its tree and its thread are places, so they ride the left edge', () => {
  const docLeft = resolveEdgeScrub({
    activeMenu: 'none',
    openMode: '',
    modeOrder: baseModes,
    spwTreeItems: [
      { path: '/.spw/index.spw', label: 'index.spw', kind: 'file', active: true },
      { path: '/.spw/caches', label: 'caches', kind: 'dir' },
    ],
    bodyRegions: [{ id: 'anatomy:1', label: 'garden' }],
    docThread: [{ index: 0, label: 'seed{water}', active: true }],
  }, 'left');
  assert.equal(docLeft.plane, 'where · .spw · tree & thread');
  assert.equal(docLeft.stops[0].action.kind, 'open-spw-node');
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

test('the left edge is always where and the right always how, whatever is open', () => {
  const snapshots = [
    { activeMenu: 'none', openMode: '', modeOrder: baseModes },
    { activeMenu: 'none', openMode: '', modeOrder: baseModes, selectedCount: 2, selectedLabels: ['a', 'b'], canConceptBack: true },
    { activeMenu: 'mode', openMode: 'spw', modeOrder: baseModes, openModeControls: [{ id: 'walk', label: 'walk', spw: '~walk' }] },
    { activeMenu: 'hotkey', openMode: '', modeOrder: baseModes, hotkeyRows: [{ family: 'forces', label: 'forces' }], activeHotkeyMembers: [] },
  ];
  for (const snapshot of snapshots) {
    assert.match(resolveEdgeScrub(snapshot, 'left').plane, /^where · /);
    assert.match(resolveEdgeScrub(snapshot, 'right').plane, /^how · /);
  }
  // A selection is a place; the concept history is a place; neither rides the right.
  const sel = resolveEdgeScrub(snapshots[1], 'left');
  assert.equal(sel.plane, 'where · @sel[2] · focus');
  assert.ok(!resolveEdgeScrub(snapshots[1], 'right').stops.some((stop) => stop.action.kind === 'cycle-selection' || stop.action.kind === 'concept-step'));
});
