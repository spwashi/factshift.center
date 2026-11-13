// Contextual frame interactions across four surfaces/orientations:
//   1. active menu (`[...]` hotkey menu or `@modes` column)
//   2. node selection cardinality (`none` vs `single` vs `multi`)
//   3. navigational orientation (`document` vs `conceptual`)
//   4. ground canvas / top title bar (`pull to refresh`)
//
// `frame-context.ts` owns the pure resolution tree so the frame compass, side
// pull bands, and Node unit tests agree on every direction (`← → ↑ ↓`).
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { handOn } from './hand-on';
import { registerGestureKinds } from './gesture-found';
import { saveStatus } from './save-state';
import { canStepLines, keptFrameCount, peekLine, stepKeptFrames, stepLines } from './hash-gestures';
import { canStepConcept, conceptStepName, showStepCue, stepConcept } from './concept-history';
import {
  resolveFrameContext,
  type ActiveMenu,
  type FrameContextSnapshot,
  type FrameDirection,
  type FrameDirectionIntent,
  type ResolvedFrameContext,
} from './frame-context';
import {
  collapseOpenHotkeyRow,
  hotkeyContextInfo,
  stepHotkeyMenuFocus,
  turnHotkeyContextRow,
} from './hotkey-buttons';
import { getLastTool, syncFocalActions } from './focal-actions';
import { sayNearHandle } from './handle-said';
import { refreshKeystrokeStates } from './keystroke-states';
import { setDocumentMode } from '../modes';
import { getSpwashiModeOrder } from '../spwashi/navigation';
import { isSpwashiMinimalismEnabled } from '../spwashi/ui';
import {
  HOTKEY_OPTION,
  MAIN_MENU_OPTION,
  MINIMALISM_OPTION,
  STANDARD_OPTION,
} from '../util/toggle-interface-depth';
import {
  canUndoSelection,
  clearSelection,
  getSelectedNodes,
  setSelection,
  stepSelection,
  undoSelection,
} from '../simulation/selection';
import { getAllNodes } from '../simulation/nodes/data/selectors/multiple';
import { withNeighbors } from '../simulation/selection-grow';
import { isStageMoved, resetStageView, zoomToBox } from '../simulation/pinch';
import { canEnter, enterNode, frameParentName } from '../modes/spw/frame-page';
import { framedBy } from '../modes/spw/frame-address';
import { canStepThread, stepThread, threadPlace } from '../modes/spw/spw-talk';
import { framedBodyState, walkBodies } from '../modes/spw/body-gestures';
import type { FactshiftSimulationNode } from '../../ts/types/global';

const PULL = 96;
const STEP_LAND = 56;
const SIDE_BAND = 28;
const STEP_BAND = 72;
const CLAIM = 12;
const TITLE_EDGE = 24;
const CLICK_WINDOW_MS = 350;

let startY = 0;
let startX = 0;
let pulled = 0;
let pulledDir: 'down' | 'up' = 'down';
let note: HTMLOutputElement | null = null;

function setDepth(depth: string): void {
  document.body.dataset.interfaceDepth = depth;
  refreshKeystrokeStates();
  syncFocalActions();
}

function closeActiveMenus(): void {
  setDepth(isSpwashiMinimalismEnabled() ? MINIMALISM_OPTION : STANDARD_OPTION);
}

function nodeLabel(node: FactshiftSimulationNode | undefined): string {
  return String(node?.name ?? node?.identity ?? node?.id ?? 'node').trim() || 'node';
}

function fitSelectedNodes(nodes: FactshiftSimulationNode[]): void {
  if (!nodes.length) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    const x = node.x ?? 0;
    const y = node.y ?? 0;
    const r = Math.max(node.r ?? 20, 20);
    if (x - r < minX) minX = x - r;
    if (y - r < minY) minY = y - r;
    if (x + r > maxX) maxX = x + r;
    if (y + r > maxY) maxY = y + r;
  }
  if (!Number.isFinite(minX)) return;
  zoomToBox({ x: minX, y: minY, width: Math.max(80, maxX - minX), height: Math.max(80, maxY - minY) }, 48);
}

function currentActiveMenu(): ActiveMenu {
  const depth = document.body.dataset.interfaceDepth;
  if (depth === HOTKEY_OPTION) return 'hotkey';
  if (depth === MAIN_MENU_OPTION) return 'mode';
  return 'none';
}

const shortLine = (line: string): string => (line.length > 26 ? `${line.slice(0, 25)}…` : line);

export function buildFrameSnapshot(): FrameContextSnapshot {
  const activeMenu = currentActiveMenu();
  const openMode = document.body.dataset.mode || '';
  const modeOrder = getSpwashiModeOrder();
  const selected = getSelectedNodes();
  const allNodes = getAllNodes();
  const hotkey = activeMenu === 'hotkey' ? hotkeyContextInfo() : undefined;
  const docThreadBack = canStepThread(-1);
  const docThreadForward = canStepThread(1);
  const docHistBack = canStepLines(-1);
  const docHistForward = canStepLines(1);
  const bodyState = framedBodyState();
  const inEnteredFrame = Boolean(framedBy());

  let canExpandSelection = false;
  if (activeMenu === 'none' && selected.length > 0) {
    canExpandSelection = withNeighbors(selected).length > selected.length;
  }

  return {
    activeMenu,
    openMode,
    modeOrder,
    hotkeyRowName: hotkey?.rowName,
    hotkeyOpenRow: hotkey?.openRow,
    hotkeyCanTurn: hotkey?.canTurn,
    hotkeyRowCount: hotkey?.rowCount,
    canvasNodeCount: allNodes.length,
    selectedCount: selected.length,
    selectedLabel: selected[0] ? nodeLabel(selected[0]) : undefined,
    selectedEnterable: selected.length === 1 ? canEnter(selected[0]) : false,
    canExpandSelection,
    canNarrowSelection: selected.length >= 2 && canUndoSelection(),
    inEnteredFrame,
    parentName: inEnteredFrame ? frameParentName() : undefined,
    framedBodyName: bodyState.name || undefined,
    hasParentBody: bodyState.hasParent,
    hasInnerBody: bodyState.hasInner || (openMode === 'spw' && bodyState.hasBodies),
    hasDocThread: threadPlace().of >= 2,
    canDocStepBack: docThreadBack.can,
    canDocStepForward: docThreadForward.can,
    docBackLabel: docThreadBack.label,
    docForwardLabel: docThreadForward.label,
    canDocHistoryBack: docHistBack,
    canDocHistoryForward: docHistForward,
    docHistoryBackLabel: docHistBack ? `earlier · ${shortLine(peekLine(-1))}` : undefined,
    docHistoryForwardLabel: docHistForward ? `later · ${shortLine(peekLine(1))}` : undefined,
    canConceptBack: canStepConcept(-1),
    canConceptForward: canStepConcept(1),
    conceptBackLabel: conceptStepName(-1) || undefined,
    conceptForwardLabel: conceptStepName(1) || undefined,
    isStageMoved: isStageMoved(),
    keptFrames: keptFrameCount(),
    hasUnsavedChanges: saveStatus() === 'unsaved changes',
  };
}

function resolveCurrentFrame(): ResolvedFrameContext {
  return resolveFrameContext(buildFrameSnapshot());
}

function stepModeMenuBy(delta: -1 | 1): void {
  const order = getSpwashiModeOrder();
  if (!order.length) return;
  const open = document.body.dataset.mode || '';
  const idx = order.indexOf(open);
  const start = idx >= 0 ? idx : (delta > 0 ? -1 : 0);
  const next = order[(start + delta + order.length) % order.length];
  if (!next) return;
  setDocumentMode(next, false, true);
  syncFocalActions();
  sayNearHandle(`@${next}`);
}

export function executeFrameAction(intent: FrameDirectionIntent): void {
  if (!intent.available || intent.id === 'noop') return;
  const selected = getSelectedNodes();

  switch (intent.id) {
    case 'hotkey:prev-verb': {
      const shown = turnHotkeyContextRow(-1);
      if (shown) sayNearHandle(shown);
      return;
    }
    case 'hotkey:next-verb': {
      const shown = turnHotkeyContextRow(1);
      if (shown) sayNearHandle(shown);
      return;
    }
    case 'hotkey:collapse-row':
      collapseOpenHotkeyRow();
      return;
    case 'hotkey:next-row':
      stepHotkeyMenuFocus(1);
      return;
    case 'hotkey:to-modes':
      setDepth(MAIN_MENU_OPTION);
      return;
    case 'hotkey:close':
    case 'mode:close':
      closeActiveMenus();
      return;
    case 'mode:prev':
      stepModeMenuBy(-1);
      return;
    case 'mode:next':
      stepModeMenuBy(1);
      return;
    case 'mode:enter': {
      if (!document.body.dataset.mode) setDocumentMode(getLastTool());
      closeActiveMenus();
      return;
    }
    case 'sel:prev-node': {
      const next = stepSelection(-1);
      if (next) sayNearHandle(`← ${nodeLabel(next)}`);
      return;
    }
    case 'sel:next-node': {
      const next = stepSelection(1);
      if (next) sayNearHandle(`→ ${nodeLabel(next)}`);
      return;
    }
    case 'sel:enter':
      if (selected[0] && canEnter(selected[0])) enterNode(selected[0]);
      return;
    case 'sel:expand': {
      const expanded = withNeighbors(selected);
      if (expanded.length > selected.length) {
        setSelection(expanded);
        refreshKeystrokeStates();
        sayNearHandle(`+${expanded.length - selected.length} neighbors · ${expanded.length} selected`);
      }
      return;
    }
    case 'sel:narrow': {
      if (undoSelection()) {
        refreshKeystrokeStates();
        const now = getSelectedNodes();
        sayNearHandle(`${now.length} selected`);
      } else if (selected.length > 1) {
        setSelection(selected.slice(0, -1));
        refreshKeystrokeStates();
        sayNearHandle(`${selected.length - 1} selected`);
      }
      return;
    }
    case 'sel:opposite': {
      const chosen = new Set(selected);
      const rest = getAllNodes().filter(node => !chosen.has(node));
      setSelection(rest);
      refreshKeystrokeStates();
      sayNearHandle(`opposite · ${rest.length} selected`);
      return;
    }
    case 'sel:fit':
      fitSelectedNodes(selected);
      return;
    case 'sel:clear':
      clearSelection();
      refreshKeystrokeStates();
      sayNearHandle('selection cleared');
      return;
    case 'doc:prev-line':
      stepThread(-1);
      return;
    case 'doc:next-line':
      stepThread(1);
      return;
    case 'doc:prev-body':
      walkBodies('before');
      return;
    case 'doc:next-body':
      walkBodies('after');
      return;
    case 'doc:out-body':
      walkBodies('out');
      return;
    case 'doc:in-body':
      walkBodies('in');
      return;
    case 'doc:up-parent': {
      const framed = framedBy();
      if (framed) {
        window.location.assign(`${window.location.pathname}?${framed.parent}`);
      }
      return;
    }
    case 'doc:history-prev':
      stepLines(-1);
      return;
    case 'doc:history-next':
      stepLines(1);
      return;
    case 'doc:to-canvas':
    case 'mode:close-open':
      setDocumentMode(null);
      syncFocalActions();
      return;
    case 'concept:back':
      stepConcept(-1);
      return;
    case 'concept:forward':
      stepConcept(1);
      return;
    case 'stage:reset-view':
      resetStageView();
      sayNearHandle('whole stage');
      return;
    case 'frame:kept':
      stepKeptFrames();
      return;
    case 'frame:refresh':
      window.location.reload();
      return;
  }
}

/** Vertical pull note for `down` and `up`; `null` puts it away. */
function show(
  distance: number | null,
  intent: FrameDirectionIntent = { id: 'frame:refresh', label: 'refresh', available: true },
  badge = '',
  dir: 'down' | 'up' = 'down',
  threshold = intent.id === 'frame:refresh' ? PULL : STEP_LAND,
): void {
  if (!note?.isConnected) {
    note = document.body.appendChild(document.createElement('output'));
    note.id = 'frame-refresh';
    note.setAttribute('aria-live', 'polite');
  }
  const abs = Math.max(0, Math.abs(distance ?? 0));
  pulled = abs;
  pulledDir = dir;
  if (distance === null || !intent.available) {
    delete note.dataset.shown;
    delete note.dataset.armed;
    delete note.dataset.dir;
    return;
  }
  const armed = abs >= threshold;
  const isRefresh = intent.id === 'frame:refresh';
  const unsaved = isRefresh && saveStatus() === 'unsaved changes' ? ' · unsaved changes' : '';
  const verb = isRefresh
    ? `${armed ? 'release to refresh' : 'pull to refresh'}${unsaved}`
    : `${armed ? 'release' : dir === 'up' ? '↑' : '↓'}: ${intent.label}`;
  note.textContent = badge && !isRefresh ? `${badge} · ${verb}` : verb;
  note.dataset.dir = dir;
  note.style.setProperty('--pull', `${Math.min(abs, threshold * 1.25) / 2}px`);
  note.dataset.shown = '';
  note.toggleAttribute('data-armed', armed);
}

function initSidePull(): void {
  let start: { id: number; x: number; y: number; pull: boolean; title: boolean } | null = null;
  let pulling: 'down' | 'up' | null = null;
  let pullIntent: FrameDirectionIntent | null = null;
  let pullBadge = '';
  // -1 back (rightward), +1 forward (leftward), 0 not a sideways step.
  let across: -1 | 1 | 0 = 0;

  const stop = () => {
    if (pulling) show(null);
    if (across) showStepCue(across, null);
    start = null;
    pulling = null;
    pullIntent = null;
    pullBadge = '';
    across = 0;
  };
  let swallowUntil = 0;

  window.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    const target = event.target as Element | null;
    if (!target?.closest('g.region-group') || target.closest('g.node-group, .region-resize, button, input, textarea')) return;
    const stage = document.body.getBoundingClientRect();
    const x = event.touches[0].clientX;
    if (x > stage.left + STEP_BAND && x < stage.right - STEP_BAND) return;
    event.stopPropagation();
  }, { capture: true, passive: true });

  document.addEventListener('pointerdown', (event) => {
    if (start && event.pointerId !== start.id) {
      stop();
      return;
    }
    if (event.pointerType === 'mouse') return;
    const target = event.target as Element | null;
    const stage = document.body.getBoundingClientRect();
    const title = target?.closest('h1');
    let pull = false;
    if (title) {
      if (event.clientY >= stage.top || target?.closest('form, input')) return;
      if (event.clientX - title.getBoundingClientRect().left <= TITLE_EDGE) return;
      pull = true;
    } else {
      if (!target?.closest('svg') || target.closest('g.node-group, .region-resize, button, input, textarea')) return;
      if (event.clientX > stage.left + STEP_BAND && event.clientX < stage.right - STEP_BAND) return;
      pull = event.clientX <= stage.left + SIDE_BAND || event.clientX >= stage.right - SIDE_BAND;
    }
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, pull, title: Boolean(title) };
    if (!title) handOn('frame', { x: event.clientX, y: event.clientY });
    pulling = null;
    pullIntent = null;
    across = 0;
  }, true);

  window.addEventListener('click', (event) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  window.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!pulling && !across) {
      if (start.pull && dy > CLAIM && dy > Math.abs(dx) * 2) {
        pulling = 'down';
        if (start.title) {
          pullIntent = { id: 'frame:refresh', label: 'refresh', available: true };
          pullBadge = '';
        } else {
          const resolved = resolveCurrentFrame();
          pullIntent = resolved.actions.down;
          pullBadge = resolved.badge;
        }
      } else if (start.pull && !start.title && dy < -CLAIM && Math.abs(dy) > Math.abs(dx) * 2) {
        const resolved = resolveCurrentFrame();
        if (resolved.actions.up.available) {
          pulling = 'up';
          pullIntent = resolved.actions.up;
          pullBadge = resolved.badge;
        } else {
          start = null;
          return;
        }
      } else if (!start.title && Math.abs(dx) > CLAIM && Math.abs(dx) > Math.abs(dy) * 2) {
        across = dx > 0 ? -1 : 1;
      } else if (Math.abs(dx) > CLAIM || Math.abs(dy) > CLAIM) {
        start = null;
        return;
      } else {
        return;
      }
    }
    if (across) {
      across = dx > CLAIM ? -1 : dx < -CLAIM ? 1 : across;
      const resolved = resolveCurrentFrame();
      const dir: FrameDirection = across < 0 ? 'right' : 'left';
      const intent = resolved.actions[dir];
      showStepCue(across, Math.abs(dx), { label: intent.label, context: resolved.badge });
      return;
    }
    if (pulling && pullIntent) {
      show(pulling === 'down' ? Math.max(0, dy) : Math.min(0, dy), pullIntent, pullBadge, pulling);
    }
  }, true);

  window.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const threshold = pullIntent?.id === 'frame:refresh' ? PULL : STEP_LAND;
    const runPull = pulling && pullIntent?.available && pulled >= threshold ? pullIntent : null;
    const dx = event.clientX - start.x;
    const horizontalDir: FrameDirection | null = across ? (across < 0 ? 'right' : 'left') : null;
    const resolved = horizontalDir ? resolveCurrentFrame() : null;
    const runSide = horizontalDir && Math.abs(dx) >= STEP_LAND && resolved?.actions[horizontalDir].available
      ? resolved.actions[horizontalDir]
      : null;

    if (pulling || across) swallowUntil = performance.now() + CLICK_WINDOW_MS;
    stop();
    if (runSide) executeFrameAction(runSide);
    else if (runPull) executeFrameAction(runPull);
  }, true);

  window.addEventListener('pointercancel', (event) => {
    if (start && event.pointerId === start.id) stop();
  }, true);
}

function trackHorizontalFrame(by: -1 | 1): (event: PointerEvent | null) => void {
  const dir: FrameDirection = by < 0 ? 'right' : 'left';
  return (event) => {
    if (!event) {
      showStepCue(by, null);
      return;
    }
    const resolved = resolveCurrentFrame();
    const intent = resolved.actions[dir];
    showStepCue(by, Math.abs(event.clientX - startX), { label: intent.label, context: resolved.badge });
  };
}

function trackVerticalFrame(dir: 'up' | 'down'): (event: PointerEvent | null) => void {
  return (event) => {
    if (!event) {
      show(null);
      return;
    }
    const resolved = resolveCurrentFrame();
    const intent = resolved.actions[dir];
    const delta = dir === 'down' ? Math.max(0, event.clientY - startY) : Math.min(0, event.clientY - startY);
    const threshold = intent.id === 'frame:refresh' ? PULL : 36;
    show(delta, intent, resolved.badge, dir, threshold);
  };
}

export function initFrameRefresh(): void {
  initSidePull();
  const frame = document.documentElement;
  const map: GestureMap = {
    surface: 'frame',
    surfaceLabel: () => resolveCurrentFrame().surfaceLabel,
    accept: (event) => {
      if (event.target !== frame) return false;
      if (event instanceof PointerEvent) {
        startX = event.clientX;
        startY = event.clientY;
      } else {
        startX = 0;
        startY = 0;
      }
      return true;
    },
    swipe: {
      right: {
        name: () => resolveCurrentFrame().actions.right.label,
        track: trackHorizontalFrame(-1),
        act: () => executeFrameAction(resolveCurrentFrame().actions.right),
      },
      left: {
        name: () => resolveCurrentFrame().actions.left.label,
        track: trackHorizontalFrame(1),
        act: () => executeFrameAction(resolveCurrentFrame().actions.left),
      },
      up: {
        name: () => resolveCurrentFrame().actions.up.label,
        track: trackVerticalFrame('up'),
        act: () => {
          const resolved = resolveCurrentFrame();
          const intent = resolved.actions.up;
          show(null);
          if (intent.available) executeFrameAction(intent);
        },
      },
      down: {
        name: () => resolveCurrentFrame().actions.down.label,
        track: trackVerticalFrame('down'),
        act: () => {
          const resolved = resolveCurrentFrame();
          const intent = resolved.actions.down;
          const far = pulledDir === 'down' && pulled >= PULL;
          show(null);
          if (!intent.available) return;
          if (intent.id === 'frame:refresh') {
            if (far) executeFrameAction(intent);
            return;
          }
          executeFrameAction(intent);
        },
      },
    },
  };
  attachGestures(frame, map);
  registerGestureKinds(gestureKinds(map));
}
