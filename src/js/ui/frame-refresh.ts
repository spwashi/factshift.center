// Contextual frame interactions across four surfaces/orientations:
//   1. active menu (`[...]` hotkey menu or `@modes` column)
//   2. node selection cardinality (`none` vs `single` vs `multi`)
//   3. navigational orientation (`document` vs `conceptual`)
//   4. the top of the frame, the header or the stage's top band (`pull to refresh`)
//
// `frame-context.ts` owns the pure resolution tree so the frame compass, side
// pull bands, and Node unit tests agree on every direction (`← → ↑ ↓`).
import { bodyPathOf, depthOfPath, foldsAway, setStratum, stratumOf } from "../modes/spw/brace-folds";
import { redrawHeldLine } from "../modes/spw/held-line";
import { attachGestures, gestureKinds, SWIPE_COMMIT, type GestureMap } from './gestures';
import { referenceHoldMs } from './reference-timing';
import { handOff, handOn } from './hand-on';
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
  focusHotkeyRow,
  hotkeyContextInfo,
  hotkeyFamilyMembers,
  stepHotkeyMenuFocus,
  triggerHotkeyOption,
  turnHotkeyContextRow,
} from './hotkey-buttons';
import {
  resolveEdgeScrub,
  scrubIndexForDelta,
  type EdgeScrubSnapshot,
  type ScrubPlan,
  type ScrubSide,
  type ScrubStop,
} from './edge-scrub';
import { getActivationSnapshot } from './activation-trail';
import { isToolOpen, pressControlAt, railCards, stepToCard } from './tool-steps';
import { scopePlaces } from '../modes/mapfilter/places';
import { reinitSpwashi } from '../spwashi/simulation-state';
import { getLastTool, syncFocalActions } from './focal-actions';
import { nodeLandmark, regionLandmark, sayNearHandle } from './handle-said';
import { refreshKeystrokeStates } from './keystroke-states';
import { setDocumentMode } from '../modes';
import { getDocumentDataIndex } from '../modes/dataindex/util';
import { getSpwashiModeOrder } from '../spwashi/navigation';
import { ensureSpwashiInterface } from '../spwashi/interface';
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
import { swallowsTap } from './gesture-claim';
import { framedBy } from '../modes/spw/frame-address';
import { canStepThread, holdThreadIndex, openSpwTreePath, stepThread, threadLines, threadPlace } from '../modes/spw/spw-talk';
import { classifySpwInput, getCurrentSpwDir, getCurrentSpwPath, getSpwNode, listSpwChildren } from '../modes/spw/spw-tree';
import { interpretLine } from '../modes/spw/spw-interpret';
import { framedBodyState, walkBodies } from '../modes/spw/body-gestures';
import { framedRegionId } from '../modes/spw/tree-place';
import type { FactshiftSimulationNode } from '../../ts/types/global';

// A refresh arms after a short pull down from the top of the frame: an installed
// canvas has no reload of the browser's, and a button in the header drew the eye
// away from the canvas, so the pull is how a page is refreshed. The note says
// "release to refresh" (and "unsaved changes" when there are some) before the
// hand lets go; pulling back up puts it away.
const PULL = 64;
const STEP_LAND = 56;
/** Outer strip that starts a vertical scrub. Wide enough for a thumb, inside the 72px shoulder that steps sideways. */
const SIDE_BAND = 44;
const STEP_BAND = 72;
const CLAIM = 12;
/** How far below the stage's top edge a pull to refresh may start, between the side rails. */
const TOP_BAND = 32;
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
  sayNearHandle(`@${next}`, { at: document.querySelector(`[data-mode-panel="${next}"]`), kind: 'mode' });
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
      if (next) sayNearHandle(`← ${nodeLabel(next)}`, { at: nodeLandmark(next.id), kind: 'part' });
      return;
    }
    case 'sel:next-node': {
      const next = stepSelection(1);
      if (next) sayNearHandle(`→ ${nodeLabel(next)}`, { at: nodeLandmark(next.id), kind: 'part' });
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
  // The words hold still for the whole pull: where it lands. The armed style
  // says that letting go would land, so the text never rewrites under the finger.
  const unsaved = isRefresh && saveStatus() === 'unsaved changes' ? ' · unsaved' : '';
  const text = `${dir === 'up' ? '↑' : '↓'} ${isRefresh ? 'refresh' : intent.label}${unsaved}`;
  if (note.textContent !== text) note.textContent = text;
  note.dataset.dir = dir;
  note.style.setProperty('--pull', `${Math.min(abs, threshold * 1.25) / 2}px`);
  note.dataset.shown = '';
  note.toggleAttribute('data-armed', armed);
}

const SCRUB_STEP_PX = 32;
let scrubRail: HTMLElement | null = null;
/**
 * The pointer an edge scrub or a top pull has claimed. The frame's own swipe
 * declines it, so one touch makes one gesture: at the very edge the touch lands
 * on <html>, where the frame's swipe would otherwise also act on release
 * (closing the tool, clearing the selection, or refreshing).
 */
let claimedPointer: number | null = null;
export const frameOwnsPointer = (id: number) => id === claimedPointer;

function buildEdgeScrubSnapshot(): EdgeScrubSnapshot {
  const activeMenu = currentActiveMenu();
  const openMode = document.body.dataset.mode || '';
  const modeOrder = getSpwashiModeOrder();
  const activation = getActivationSnapshot();

  const hotkeyRows = activeMenu === 'hotkey'
    ? Array.from(document.querySelectorAll<HTMLElement>('#keystroke-options li[data-row]')).map(li => {
        const family = li.dataset.row || '';
        const verbBtn = li.querySelector<HTMLElement>('button[data-part="verb"]');
        const spwTag = verbBtn?.querySelector<HTMLElement>('.keystroke-spw')?.textContent?.trim();
        const isActive = Boolean(
          li.hasAttribute('data-open') ||
          li.contains(document.activeElement) ||
          (activation.lastFamily && activation.lastFamily === family),
        );
        return { family, label: family, spw: spwTag, active: isActive };
      })
    : undefined;

  const hotkeyInfo = activeMenu === 'hotkey' ? hotkeyContextInfo() : undefined;
  const activeHotkeyFamily = hotkeyInfo?.rowName || activation.lastFamily || '';
  const activeHotkeyMembers = activeHotkeyFamily ? hotkeyFamilyMembers(activeHotkeyFamily) : undefined;
  const lastFamilyMembers = activation.lastFamily ? hotkeyFamilyMembers(activation.lastFamily) : undefined;

  // The open tool, as the nub steps it: its cards and the hand's place in them,
  // and, for map and filter, the lines the next cast or keep reaches.
  const toolOpen = Boolean(openMode) && isToolOpen();
  const toolCards = toolOpen ? railCards() : undefined;
  const selectedIds = new Set(getSelectedNodes().map(node => String(node.id ?? '')));
  const places = toolOpen && (openMode === 'map' || openMode === 'filter')
    ? scopePlaces()
        .filter(place => place.line.trim())
        .map(place => {
          const id = String(place.node.id ?? '');
          return { id, line: place.line, selected: selectedIds.has(id) };
        })
    : undefined;

  const currentColor = getDocumentDataIndex();
  const swatches = Array.from(document.querySelectorAll<HTMLButtonElement>('#colors button[data-dataindex]'))
    .map(btn => {
      const color = Number.parseInt(String(btn.dataset.dataindex ?? '').split('-').reverse()[0] ?? '', 10);
      const count = Number.parseInt(btn.dataset.count ?? btn.textContent ?? '0', 10) || 0;
      return Number.isNaN(color) ? null : { color, count, active: color === currentColor };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Every line and every body, each with its own index: the rail windows them
  // around where the hand is (edge-scrub.ts), so line 30 of 40 is on it.
  const docThread = threadLines().map((row, index) => ({
    index,
    label: row.line,
    file: row.file,
    active: row.active,
  }));

  const currentRegionId = framedRegionId();
  // The bodies the trail and the body walk name: drawn by their parts, not empty.
  // A scene or an empty slot is not a body to stop at.
  const bodyRegions = (ensureSpwashiInterface().regions ?? [])
    .filter(r => r.id.startsWith('anatomy') && r.fold && !r.empty)
    .map(r => {
      const path = bodyPathOf(r.id) ?? '';
      const word = String(r.fold?.word ?? '');
      return {
        id: r.id,
        label: String(r.fold?.word || r.title),
        active: r.id === currentRegionId,
        depth: depthOfPath(path),
        stratum: stratumOf(path, word),
        question: !foldsAway(word),
      };
    });

  const currentSpwFile = getCurrentSpwPath();
  const currentSpwNode = getSpwNode(currentSpwFile);
  const heldSpwFrame = docThread.find(row => row.active)?.file;
  const spwDocumentActive = Boolean(currentSpwNode?.kind === 'file' && heldSpwFrame
    && (heldSpwFrame === currentSpwNode.path || currentSpwNode.frames.includes(heldSpwFrame)));
  const children = listSpwChildren(getCurrentSpwDir());
  const linkedPaths = new Set(currentSpwNode?.refs ?? []);
  const linkedDocs = Array.from(linkedPaths)
    .map(path => getSpwNode(path))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const treeNodes = [
    ...children.filter(item => item.path === currentSpwFile),
    ...linkedDocs,
    ...children.filter(item => item.path !== currentSpwFile),
  ].filter((item, index, all) => all.findIndex(candidate => candidate.path === item.path) === index)
    .slice(0, 12);
  const spwTreeItems = treeNodes.map(item => ({
    path: item.path,
    label: item.name,
    kind: item.kind,
    active: item.path === currentSpwFile,
    relation: linkedPaths.has(item.path) ? '~ref' as const : undefined,
    cue: item.frames[0] ? `#>${item.frames[0]}` : undefined,
    impact: item.kind === 'dir' ? undefined : (() => {
      const expressions = classifySpwInput(item.source, item.path).expressions;
      const effects = expressions.flatMap(expression => {
        const reading = interpretLine(expression);
        if (!reading || reading.kind === 'line') return [];
        const setting = /^sets ([^\s]+) to (.+)$/.exec(reading.says);
        if (setting) return [`${setting[1]}=${setting[2]}`];
        return [reading.says.replace(/^the command |^takes up the superpower /, '')];
      });
      return effects.length ? `read · Run ${effects.slice(0, 2).join(', ')}` : 'read';
    })(),
  }));

  const selected = getSelectedNodes();
  const selectedLabels = selected.slice(0, 12).map(n => nodeLabel(n));

  return {
    activeMenu,
    openMode,
    modeOrder,
    hotkeyRows,
    activeHotkeyFamily,
    activeHotkeyMembers,
    toolOpen,
    toolCards,
    places,
    swatches,
    activeSwatch: currentColor,
    lastSwatch: activation.lastSwatch,
    lastFamily: activation.lastFamily,
    lastFamilyMembers,
    lastMode: activation.lastMode,
    lastControlId: activation.lastControlId,
    recentActivations: activation.recentActivations,
    docThread,
    spwDocumentActive,
    bodyRegions,
    spwTreeItems,
    selectedLabels,
    selectedCount: selected.length,
    canConceptBack: canStepConcept(-1),
    canConceptForward: canStepConcept(1),
    conceptBackLabel: conceptStepName(-1),
    conceptForwardLabel: conceptStepName(1),
  };
}

function renderScrubRail(plan: ScrubPlan | null, targetIndex: number, pointerY = 0): void {
  if (!plan || plan.stops.length === 0) {
    if (scrubRail) {
      delete scrubRail.dataset.shown;
      delete scrubRail.dataset.armed;
    }
    return;
  }
  if (!scrubRail?.isConnected) {
    scrubRail = document.body.appendChild(document.createElement('aside'));
    scrubRail.id = 'frame-scrub';
    scrubRail.setAttribute('aria-hidden', 'true');
  }
  scrubRail.dataset.side = plan.side;
  scrubRail.dataset.shown = '';
  const armed = targetIndex >= 0 && Boolean(plan.stops[targetIndex]);
  scrubRail.toggleAttribute('data-armed', armed);
  scrubRail.style.setProperty('--scrub-y', `${Math.round(Math.max(88, Math.min(window.innerHeight - 120, pointerY || window.innerHeight * 0.5)))}px`);

  const focus = armed ? targetIndex : plan.anchorIndex;
  const maxShown = 7;
  const half = Math.floor(maxShown / 2);
  let startIdx = Math.max(0, focus - half);
  let endIdx = Math.min(plan.stops.length, startIdx + maxShown);
  if (endIdx - startIdx < maxShown) startIdx = Math.max(0, endIdx - maxShown);

  scrubRail.replaceChildren();
  const head = scrubRail.appendChild(document.createElement('div'));
  head.className = 'frame-scrub-head';
  const planeEl = head.appendChild(document.createElement('span'));
  planeEl.className = 'frame-scrub-plane';
  planeEl.textContent = plan.plane;
  const countEl = head.appendChild(document.createElement('span'));
  countEl.className = 'frame-scrub-count';
  countEl.textContent = armed ? `${targetIndex + 1}/${plan.stops.length}` : 'cancel · return';

  const list = scrubRail.appendChild(document.createElement('ol'));
  list.className = 'frame-scrub-stops';
  for (let i = startIdx; i < endIdx; i += 1) {
    const stop = plan.stops[i];
    const item = list.appendChild(document.createElement('li'));
    if (i === targetIndex) item.setAttribute('data-active', '');
    if (stop.current) item.setAttribute('data-current', '');
    const spw = item.appendChild(document.createElement('code'));
    spw.textContent = stop.spw;
    const label = item.appendChild(document.createElement('span'));
    label.textContent = stop.label;
    if (stop.badge) {
      const badge = item.appendChild(document.createElement('em'));
      badge.textContent = stop.badge;
    }
  }
}

function executeScrubStop(stop: ScrubStop): void {
  const { action } = stop;
  switch (action.kind) {
    case 'select-hotkey-row':
      if (focusHotkeyRow(action.family)) sayNearHandle(`[${action.family}]`);
      return;
    case 'select-hotkey-verb':
      if (triggerHotkeyOption(action.family, action.key)) sayNearHandle(`${stop.spw} · ${stop.label}`);
      return;
    case 'select-mode':
      setDocumentMode(action.mode, false, true);
      sayNearHandle(`^mode @${action.mode}`, { at: document.querySelector(`[data-mode-panel="${action.mode}"]`), kind: 'mode' });
      return;
    case 'select-swatch': {
      const btn = document.querySelector<HTMLButtonElement>(`#colors button[data-dataindex$="-${action.color}"]`)
        ?? document.querySelector<HTMLButtonElement>(`#colors button[data-dataindex="${action.color}"]`);
      if (btn) {
        btn.click();
        sayNearHandle(`@color[${action.color}]`);
      }
      return;
    }
    case 'step-card':
      // The nub's own step (tool-steps.ts marks the card and says its line).
      if (document.body.dataset.mode === action.mode) stepToCard(action.index);
      return;
    case 'press-control':
      // Pressed and left stepped, as a tap would; a field is stepped, not pressed.
      if (document.body.dataset.mode === action.mode) pressControlAt(action.card, action.index);
      return;
    case 'focus-place': {
      const node = getAllNodes().find(each => String(each.id ?? '') === action.id);
      if (!node) return;
      // A place already in the selection is looked at; a place outside it becomes
      // the whole scope, and shows at once rather than at the next redraw.
      if (!getSelectedNodes().includes(node)) {
        setSelection([node]);
        reinitSpwashi();
      }
      fitSelectedNodes([node]);
      sayNearHandle(`${stop.spw} · @${document.body.dataset.mode || 'map'}`);
      return;
    }
    case 'activate-entry': {
      const entry = action.entry;
      if (entry.kind === 'hotkey') {
        const [family, ...rest] = entry.id.split(':');
        if (family && rest.length) {
          if (triggerHotkeyOption(family, rest.join(':'))) sayNearHandle(entry.spw);
          return;
        }
      }
      if (entry.kind === 'mode') {
        setDocumentMode(entry.id, false, true);
        sayNearHandle(entry.spw);
        return;
      }
      if (entry.kind === 'swatch') {
        const color = Number.parseInt(entry.id.replace(/^\D+/, ''), 10);
        const btn = document.querySelector<HTMLButtonElement>(`#colors button[data-dataindex$="-${color}"]`);
        if (btn) {
          btn.click();
          sayNearHandle(entry.spw);
          return;
        }
      }
      if (entry.kind === 'control') {
        const [mode, ...rest] = entry.id.split(':');
        const ctrlId = rest.join(':');
        const panel = document.querySelector<HTMLElement>(`[data-mode-panel="${CSS.escape(mode)}"]`);
        const btn = panel?.querySelector<HTMLButtonElement>(`#${CSS.escape(ctrlId)}`)
          ?? (panel ? Array.from(panel.querySelectorAll<HTMLButtonElement>('button')).find(b => b.dataset.colorAct === ctrlId || b.textContent?.trim().startsWith(ctrlId)) : null);
        if (btn) {
          btn.click();
          sayNearHandle(entry.spw);
          return;
        }
      }
      setDocumentMode('spw', false, true);
      sayNearHandle(entry.spw);
      return;
    }
    case 'jump-thread':
      holdThreadIndex(action.index);
      return;
    case 'jump-body': {
      const region = (ensureSpwashiInterface().regions ?? []).find(r => r.id === action.regionId);
      if (region) {
        zoomToBox(region, 40);
        sayNearHandle(`{${region.fold?.word || region.title || stop.label}}`, { at: regionLandmark(region.id), kind: 'body' });
      }
      return;
    }
    case 'frame-stage':
      resetStageView();
      sayNearHandle('the whole stage');
      return;
    case 'set-stratum': {
      const region = (ensureSpwashiInterface().regions ?? []).find(r => r.id === action.regionId);
      const path = region ? bodyPathOf(region.id) : null;
      const word = String(region?.fold?.word ?? '');
      if (!region || !path) return;
      if (!setStratum(path, word, action.stratum)) {
        sayNearHandle(`${word}{…} stays open: a question closes when the line answers it`);
        return;
      }
      redrawHeldLine();
      sayNearHandle(`{${word || stop.label}} · ${['as written', 'by its parts', 'as particles'][action.stratum]}`, { at: regionLandmark(region.id), kind: 'body' });
      return;
    }
    case 'open-spw-node':
      void openSpwTreePath(action.path);
      return;
    case 'cycle-selection': {
      const selected = getSelectedNodes();
      const node = selected[action.index];
      if (node) {
        fitSelectedNodes([node]);
        sayNearHandle(`@sel[${action.index}] · ${nodeLabel(node)}`, { at: nodeLandmark(node.id), kind: 'part' });
      }
      return;
    }
    case 'concept-step':
      stepConcept(action.delta);
      return;
    case 'refresh':
      executeFrameAction({ id: 'frame:refresh', label: 'refresh', available: true });
      return;
  }
}

function initSidePull(): void {
  let start: { id: number; x: number; y: number; pull: boolean; title: boolean; side: ScrubSide | null; mouse: boolean } | null = null;
  let pulling: 'down' | 'up' | null = null;
  let pullIntent: FrameDirectionIntent | null = null;
  let pullBadge = '';
  let scrubPlan: ScrubPlan | null = null;
  let scrubTarget = -1;
  let scrubDeparted = false;
  // -1 back (rightward), +1 forward (leftward), 0 not a sideways step.
  let across: -1 | 1 | 0 = 0;

  let frameTimer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(frameTimer);
    claimedPointer = null;
    if (document.body.dataset.handOn === 'frame') handOff();
    if (pulling) show(null);
    if (scrubPlan) renderScrubRail(null, -1);
    if (across) showStepCue(across, null);
    start = null;
    pulling = null;
    pullIntent = null;
    pullBadge = '';
    scrubPlan = null;
    scrubTarget = -1;
    scrubDeparted = false;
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
    const target = event.target as Element | null;
    const stage = document.body.getBoundingClientRect();
    const side: ScrubSide | null = event.clientX <= stage.left + SIDE_BAND
      ? 'left'
      : event.clientX >= stage.right - SIDE_BAND
        ? 'right'
        : null;
    const isMouse = event.pointerType === 'mouse';
    if (isMouse && (!side || event.altKey || event.button !== 0)) return;
    // The top of the frame pulls down to refresh: anywhere in the header but its
    // controls, or a band along the stage's top edge between the side rails.
    const onControl = Boolean(target?.closest('button, a[href], input, select, textarea, form, [contenteditable]'));
    const inHeader = event.clientY < stage.top && Boolean(target?.closest('header[data-region="header"]'));
    if (onControl || target?.closest('nav, #held-expressions, #gesture-map, #verb-ring')) return;
    if (inHeader && isMouse) return;
    const inTopBand = !side && event.clientY >= stage.top && event.clientY <= stage.top + TOP_BAND
      && Boolean(target?.closest('svg')) && !target?.closest('g.node-group, .region-resize');
    const title = !isMouse && !onControl && (inHeader || inTopBand);
    let pull = false;
    if (title) {
      pull = true;
    } else {
      if (side) {
        if (target?.closest('g.node-group, .region-resize, input, textarea')) return;
        pull = true;
      } else {
        if (!target?.closest('svg') || target.closest('g.node-group, .region-resize, button, input, textarea')) return;
        const interior = event.clientX > stage.left + STEP_BAND && event.clientX < stage.right - STEP_BAND;
        if (interior && (target.closest('g.region-group, line, #stage-mark') || ensureSpwashiInterface().parameters.canpan)) return;
      }
    }
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, pull, title: Boolean(title), side, mouse: isMouse };
    claimedPointer = pull ? event.pointerId : null;
    if (!title && side) frameTimer = setTimeout(() => handOn('frame', { x: event.clientX, y: event.clientY }), referenceHoldMs());
    pulling = null;
    pullIntent = null;
    scrubPlan = null;
    scrubTarget = -1;
    scrubDeparted = false;
    across = 0;
  }, true);

  window.addEventListener('click', (event) => {
    // Only the hand's own click after a gesture is swallowed; a press the
    // scrub makes itself (a control, a swatch) is not a trusted event and passes.
    if (!event.isTrusted || performance.now() > swallowUntil) return;
    swallowUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  window.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.hypot(dx, dy) > 8) clearTimeout(frameTimer);
    if (!pulling && !across && !scrubPlan) {
      if (start.pull && !start.title && start.side && Math.abs(dy) > CLAIM && Math.abs(dy) > Math.abs(dx) * 1.5) {
        scrubPlan = resolveEdgeScrub(buildEdgeScrubSnapshot(), start.side);
      } else if (start.pull && start.title && dy > CLAIM && dy > Math.abs(dx) * 2) {
        pulling = 'down';
        pullIntent = { id: 'frame:refresh', label: 'refresh', available: true };
        pullBadge = '';
      } else if (!start.title && !start.mouse && Math.abs(dx) > CLAIM && Math.abs(dx) > Math.abs(dy) * 2) {
        across = dx > 0 ? -1 : 1;
      } else if (Math.abs(dx) > CLAIM || Math.abs(dy) > CLAIM) {
        stop();
        return;
      } else {
        return;
      }
    }
    if (scrubPlan) {
      scrubTarget = scrubIndexForDelta(scrubPlan.anchorIndex, scrubPlan.stops.length, dy, SCRUB_STEP_PX);
      if (scrubTarget >= 0) scrubDeparted = true;
      renderScrubRail(scrubPlan, scrubTarget, event.clientY);
      return;
    }
    if (across) {
      across = dx > CLAIM ? -1 : dx < -CLAIM ? 1 : across;
      const resolved = resolveCurrentFrame();
      const dir: FrameDirection = across < 0 ? 'right' : 'left';
      const intent = resolved.actions[dir];
      showStepCue(across, Math.abs(dx), { label: intent.label });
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
    const runScrubStop = scrubPlan && scrubTarget >= 0 ? scrubPlan.stops[scrubTarget] ?? null : null;
    const dx = event.clientX - start.x;
    const horizontalDir: FrameDirection | null = across ? (across < 0 ? 'right' : 'left') : null;
    const resolved = horizontalDir ? resolveCurrentFrame() : null;
    const sideCrossed = Boolean(across && Math.abs(dx) >= STEP_LAND);
    const runSide = horizontalDir && sideCrossed && resolved?.actions[horizontalDir].available
      ? resolved.actions[horizontalDir]
      : null;
    // A wobble that never crossed its line leaves the tap. A scrub that left
    // home eats it even when the finger comes back.
    if (swallowsTap({
      pullCrossed: Boolean(pulling && pulled >= threshold),
      sideCrossed,
      scrubDeparted,
    })) swallowUntil = performance.now() + CLICK_WINDOW_MS;
    stop();
    if (runScrubStop) executeScrubStop(runScrubStop);
    else if (runSide) executeFrameAction(runSide);
    else if (runPull) executeFrameAction(runPull);
  }, true);

  window.addEventListener('blur', stop);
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
    showStepCue(by, Math.abs(event.clientX - startX), { label: intent.label });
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
    // The bare frame flicks at the gesture's own line. The side rails land at
    // STEP_LAND, further along, so a brush of the rail does not change the line.
    const threshold = intent.id === 'frame:refresh' ? PULL : SWIPE_COMMIT;
    show(delta, intent, resolved.badge, dir, threshold);
  };
}

export function initFrameRefresh(): void {
  initSidePull();
  const frame = document.documentElement;
  const map: GestureMap = {
    surface: 'frame',
    holdMs: referenceHoldMs,
    surfaceLabel: () => resolveCurrentFrame().surfaceLabel,
    accept: (event) => {
      if (event.target !== frame) return false;
      if (event instanceof PointerEvent && event.pointerId === claimedPointer) return false;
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
