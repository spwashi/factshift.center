import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEscapeStep, resolveFlowYield } from '../src/js/ui/flow-yield-policy.ts';

test('committed stage-handoff yields tool window immediately, remembers lastTool, and surfaces receipt', () => {
  const decision = resolveFlowYield({
    consequence: 'stage-handoff',
    activeMenu: 'none',
    openMode: 'map',
  });
  assert.equal(decision.closeMenu, false);
  assert.equal(decision.closeTool, true);
  assert.equal(decision.rememberTool, 'map');
  assert.equal(decision.surfaceReceiptOnHandle, true);
});

test('holding Shift (holdOpen) keeps tool open for chained edits while still dismissing overlay menus', () => {
  const decision = resolveFlowYield({
    consequence: 'stage-handoff',
    activeMenu: 'mode',
    openMode: 'filter',
    holdOpen: true,
  });
  assert.equal(decision.closeMenu, true);
  assert.equal(decision.closeTool, false);
  assert.equal(decision.rememberTool, null);
  assert.equal(decision.surfaceReceiptOnHandle, false);
});

test('iterative tweaks stay open on clear desktop viewports and yield on occluding/coarse screens', () => {
  const desktop = resolveFlowYield({
    consequence: 'stage-handoff',
    activeMenu: 'none',
    openMode: 'color',
    iterative: true,
    occludesStage: false,
  });
  assert.equal(desktop.closeTool, false);

  const mobile = resolveFlowYield({
    consequence: 'stage-handoff',
    activeMenu: 'none',
    openMode: 'color',
    iterative: true,
    occludesStage: true,
  });
  assert.equal(mobile.closeTool, true);
  assert.equal(mobile.rememberTool, 'color');
  assert.equal(mobile.surfaceReceiptOnHandle, true);
});

test('stage-touch clears menus on any canvas touch, yields tools on background touch, and preserves non-occluding tool on desktop node picks', () => {
  const bg = resolveFlowYield({
    consequence: 'stage-touch',
    activeMenu: 'hotkey',
    openMode: 'node',
    stageTarget: 'background',
    occludesStage: false,
  });
  assert.equal(bg.closeMenu, true);
  assert.equal(bg.closeTool, true);
  assert.equal(bg.rememberTool, 'node');
  assert.equal(bg.surfaceReceiptOnHandle, false);

  const nodeDesktop = resolveFlowYield({
    consequence: 'stage-touch',
    activeMenu: 'hotkey',
    openMode: 'color',
    stageTarget: 'node',
    occludesStage: false,
  });
  assert.equal(nodeDesktop.closeMenu, true);
  assert.equal(nodeDesktop.closeTool, false);

  const nodeMobile = resolveFlowYield({
    consequence: 'stage-touch',
    activeMenu: 'none',
    openMode: 'color',
    stageTarget: 'node',
    occludesStage: true,
  });
  assert.equal(nodeMobile.closeTool, true);
  assert.equal(nodeMobile.rememberTool, 'color');
});

test('inspect and guarded-clear never yield unexpectedly', () => {
  for (const consequence of ['inspect', 'guarded-clear']) {
    const decision = resolveFlowYield({
      consequence,
      activeMenu: 'hotkey',
      openMode: 'node',
      occludesStage: true,
    });
    assert.equal(decision.closeMenu, false);
    assert.equal(decision.closeTool, false);
    assert.equal(decision.rememberTool, null);
  }
});

test('resolveEscapeStep discharges innermost context outward: input -> menu ([...] or @modes) -> selection -> tool -> focus', () => {
  assert.equal(resolveEscapeStep({ isTextInput: true, activeMenu: 'hotkey', selectedCount: 2, openMode: 'spw', hasFocusedNode: true }), 'blur-input');
  assert.equal(resolveEscapeStep({ isTextInput: false, activeMenu: 'hotkey', selectedCount: 2, openMode: 'spw', hasFocusedNode: true }), 'close-menu');
  assert.equal(resolveEscapeStep({ isTextInput: false, activeMenu: 'mode', selectedCount: 2, openMode: 'spw', hasFocusedNode: true }), 'close-menu');
  assert.equal(resolveEscapeStep({ isTextInput: false, activeMenu: 'none', selectedCount: 2, openMode: 'spw', hasFocusedNode: true }), 'clear-selection');
  assert.equal(resolveEscapeStep({ isTextInput: false, activeMenu: 'none', selectedCount: 0, openMode: 'map', hasFocusedNode: true }), 'close-tool');
  assert.equal(resolveEscapeStep({ isTextInput: false, activeMenu: 'none', selectedCount: 0, openMode: '', hasFocusedNode: true }), 'clear-focus');
  assert.equal(resolveEscapeStep({ isTextInput: false, activeMenu: 'none', selectedCount: 0, openMode: '', hasFocusedNode: false }), 'none');
});
