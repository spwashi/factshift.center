import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveFrameContext } from '../src/js/ui/frame-context.ts';

function base(overrides = {}) {
  return {
    activeMenu: 'none',
    openMode: '',
    modeOrder: ['reflex', 'color', 'map', 'filter', 'node', 'query', 'debug', 'story', 'spw'],
    canvasNodeCount: 5,
    selectedCount: 0,
    inEnteredFrame: false,
    hasDocThread: false,
    canConceptBack: true,
    canConceptForward: true,
    conceptBackLabel: 'back · garden[care]',
    conceptForwardLabel: 'forward · atlas',
    keptFrames: 0,
    ...overrides,
  };
}

test('active [...] menu claims frame gestures for verb cycling, row stepping, and closing', () => {
  const turnable = resolveFrameContext(base({
    activeMenu: 'hotkey',
    selectedCount: 2,
    hotkeyRowName: 'selection',
    hotkeyCanTurn: true,
    hotkeyOpenRow: false,
    hotkeyRowCount: 6,
  }));
  assert.equal(turnable.kind, 'menu:hotkey');
  assert.equal(turnable.actions.right.id, 'hotkey:prev-verb');
  assert.equal(turnable.actions.left.id, 'hotkey:next-verb');
  assert.equal(turnable.actions.up.id, 'hotkey:close');
  assert.equal(turnable.actions.down.id, 'hotkey:next-row');

  const openRow = resolveFrameContext(base({
    activeMenu: 'hotkey',
    hotkeyRowName: 'forces',
    hotkeyCanTurn: true,
    hotkeyOpenRow: true,
    hotkeyRowCount: 6,
  }));
  assert.equal(openRow.actions.up.id, 'hotkey:collapse-row');
});

test('active @modes menu steers prev/next mode, enters open mode, or closes', () => {
  const resolved = resolveFrameContext(base({
    activeMenu: 'mode',
    openMode: 'map',
  }));
  assert.equal(resolved.kind, 'menu:mode');
  assert.equal(resolved.actions.right.id, 'mode:prev');
  assert.equal(resolved.actions.right.label, 'prev · @color');
  assert.equal(resolved.actions.left.id, 'mode:next');
  assert.equal(resolved.actions.left.label, 'next · @filter');
  assert.equal(resolved.actions.up.id, 'mode:close');
  assert.equal(resolved.actions.down.id, 'mode:enter');
});

test('single vs multi node selection adapt frame horizontal & vertical actions', () => {
  const singleEnterable = resolveFrameContext(base({
    selectedCount: 1,
    selectedLabel: 'software',
    selectedEnterable: true,
    canExpandSelection: true,
  }));
  assert.equal(singleEnterable.kind, 'selection:single');
  assert.equal(singleEnterable.actions.right.id, 'sel:prev-node');
  assert.equal(singleEnterable.actions.left.id, 'sel:next-node');
  assert.equal(singleEnterable.actions.up.id, 'sel:enter');
  assert.equal(singleEnterable.actions.down.id, 'sel:clear');

  const multi = resolveFrameContext(base({
    selectedCount: 3,
    selectedLabel: 'alpha',
    canExpandSelection: true,
    canNarrowSelection: true,
  }));
  assert.equal(multi.kind, 'selection:multi');
  assert.equal(multi.actions.right.id, 'sel:narrow');
  assert.equal(multi.actions.left.id, 'sel:expand');
  assert.equal(multi.actions.up.id, 'sel:fit');
  assert.equal(multi.actions.down.id, 'sel:clear');

  const multiNoExpand = resolveFrameContext(base({
    selectedCount: 3,
    selectedLabel: 'alpha',
    canExpandSelection: false,
    canNarrowSelection: false,
  }));
  assert.equal(multiNoExpand.actions.left.id, 'sel:opposite');
});

test('document-oriented contexts prioritize thread lines, AST bodies, and parent frame navigation', () => {
  const spwThread = resolveFrameContext(base({
    openMode: 'spw',
    hasDocThread: true,
    canDocStepBack: true,
    canDocStepForward: true,
    docBackLabel: 'prev line · seed',
    docForwardLabel: 'next line · sprout',
    hasInnerBody: true,
  }));
  assert.equal(spwThread.kind, 'nav:document');
  assert.equal(spwThread.orientation, 'document');
  assert.equal(spwThread.actions.right.id, 'doc:prev-line');
  assert.equal(spwThread.actions.left.id, 'doc:next-line');
  // One depth axis: a swipe up goes in, a swipe down comes out, on a line and on a body alike.
  assert.equal(spwThread.actions.up.id, 'doc:in-body');
  assert.equal(spwThread.actions.down.id, 'doc:to-canvas');

  const body = resolveFrameContext(base({
    framedBodyName: 'garden',
    hasParentBody: true,
    hasInnerBody: true,
  }));
  assert.equal(body.kind, 'nav:document');
  assert.equal(body.actions.right.id, 'doc:prev-body');
  assert.equal(body.actions.left.id, 'doc:next-body');
  assert.equal(body.actions.right.label, 'prev part · garden', 'across a body is its parts, and says so');
  assert.equal(body.actions.up.id, 'doc:in-body');
  assert.equal(body.actions.down.id, 'doc:out-body');
  assert.equal(body.actions.down.label, 'out · parent body');
  // A body with nothing inside has nowhere further in.
  assert.equal(resolveFrameContext(base({ framedBodyName: 'garden' })).actions.up.available, false);
  assert.equal(resolveFrameContext(base({ framedBodyName: 'garden' })).actions.down.label, 'out · whole line');

  const entered = resolveFrameContext(base({
    inEnteredFrame: true,
    parentName: 'home',
    hasDocThread: false,
    canDocHistoryBack: true,
    docHistoryBackLabel: 'earlier · home',
  }));
  assert.equal(entered.kind, 'nav:document');
  assert.equal(entered.actions.right.id, 'doc:history-prev');
  // Out past the whole line is the page this one was entered from; a refresh waits at the root.
  assert.equal(entered.actions.down.id, 'doc:up-parent');
  assert.equal(entered.actions.down.label, 'out · ^home');
  assert.notEqual(entered.actions.up.id, 'doc:up-parent');
});

test('conceptual context keeps concept history, kept frames/view reset, and ground refresh or panel close', () => {
  const ground = resolveFrameContext(base({
    keptFrames: 2,
    hasUnsavedChanges: true,
  }));
  assert.equal(ground.kind, 'nav:conceptual');
  assert.equal(ground.orientation, 'conceptual');
  assert.equal(ground.actions.right.id, 'concept:back');
  assert.equal(ground.actions.left.id, 'concept:forward');
  assert.equal(ground.actions.up.id, 'frame:kept');
  assert.equal(ground.actions.down.id, 'frame:refresh');
  assert.equal(ground.actions.down.label, 'refresh · unsaved changes');

  const panelMoved = resolveFrameContext(base({
    openMode: 'map',
    isStageMoved: true,
  }));
  assert.equal(panelMoved.kind, 'nav:conceptual');
  assert.equal(panelMoved.actions.up.id, 'stage:reset-view');
  assert.equal(panelMoved.actions.down.id, 'mode:close-open');
});

test('body visits take horizontal priority on the canvas while menus keep their gestures', () => {
  const state = base({ bodyBack: 'garden{2}', bodyForward: 'seed{2}', selectedCount: 1 });
  const { actions } = resolveFrameContext(state);
  assert.equal(actions.right.id, 'body:back');
  assert.equal(actions.left.id, 'body:forward');
  assert.equal(actions.down.id, 'sel:clear');
  assert.equal(resolveFrameContext({ ...state, activeMenu: 'mode' }).actions.right.id, 'mode:prev');
});
