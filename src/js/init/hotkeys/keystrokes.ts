import { removeAllNodes, removeAllLinks } from "../../simulation/nodes/data/set";
import { referenceTimingWords, stepReferenceTiming } from "../../ui/reference-timing";
import { duplicateNode } from "../../modes/direct/mode-direct";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getAllLinks } from "../../simulation/edges/data/select";
import { relationOf, type Relation } from "../../simulation/edges/relations";
import { setDocumentMode } from "../../modes";
import { toggleFocalPoint } from "./handlers/toggle-focal-point";
import { clearCachedNodes } from "./handlers/clear-cached-nodes";
import { clearFixedPositions } from "./handlers/clear-fixed-positions";
import { fixPositions } from "./handlers/fix-positions";
import { clearActiveNodes } from "./handlers/clear-active-nodes";
import { saveActiveNodes } from "./handlers/save-active-nodes";
import { lessNodes } from "./handlers/less-nodes";
import { bonkVelocityDecay, nextVelocityDecay } from "./handlers/bonk-velocity-decay";
import { toggleHotkeyMenu } from "./handlers/toggle-hotkey-menu";
import { moreNodes } from "./handlers/more-nodes";
import { clearCachedDocuments, resetInterface } from "./handlers/reset-interface";
import { toggleMainMenu } from "./handlers/toggle-main-menu";
import { isForceEnabled, toggleForce } from "../../simulation/active-forces";
import { containerLabelsShown, nextNestedWord, particlesOn, stepNested, toggleContainerLabels, toggleParticles } from "../../modes/spw/reading";
import { foldEveryBody, getHeldLine, redrawHeldLine, someBodyOpen } from "../../modes/spw/held-line";
import { SPW_LINE_LIMIT, stageHref } from "../../modes/spw/stage-address";
import { bodyPathOf, foldsAway, setFold } from "../../modes/spw/brace-folds";
import { isFocalPointHome, isLensShown, teachFocalGestures, toggleLens } from "../../ui/focal-point";
import { clearPins, identityOf, pinWord, pinnedWords, unpinWord } from "../../modes/spw/identity-pins";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { sayNearHandle } from "../../ui/handle-said";
import { showGestureMap } from "../../ui/hand-on";
import { handWord, toggleHand } from "../../simulation/nodes/hand-feel";
import { reheatForThrow, stageMarkNow } from "../../../ts/simulation/forces";
import { markWasMoved, moveMark, nextMark, releaseMark } from "../../../ts/simulation/stage-mark";
import { gestureProgress } from "../../ui/gesture-found";
import { canUndoSelection, clearSelection, getSelectedNodes, setSelection, undoSelection } from "../../simulation/selection";
import { openInSpw } from "../../ui/held-expressions";
import { isStageMoved, resetStageView } from "../../simulation/pinch";
import { applyNodeVerb, armLink, linkEachOther, linkInARow } from "../../simulation/nodes/handling/circle";
import type { NodeVerb } from "../../simulation/nodes/verb-ring";
import { openNameEditor } from "../../simulation/editable-node";
import { selectionAsLine } from "../../simulation/selection-line";
import { saveStatus } from "../../ui/save-state";
import { getNameWord, setNameWord } from "../../simulation/nodes/data/names";
import { refreshKeystrokeStates } from "../../ui/keystroke-states";
import {getSpwashiSimulation, reinitSpwashi} from "../../spwashi/simulation-state";
import type {
  FactshiftKeystrokeOption,
  FactshiftSimulationNode,
} from "../../../ts/types/global";

function handleYoink(): void {
  const nodes = getAllNodes();
  const links = getAllLinks();

  if (nodes.length === 0) {
    return;
  }

  nodes.forEach((node: FactshiftSimulationNode) => {
    node.fx = undefined;
    node.fy = undefined;
  });

  const simulation = getSpwashiSimulation();

  ['center', 'charge', 'link', 'collide'].forEach(force => simulation.force(force, null));

  simulation.force('center', () => {
    let cx = 0, cy = 0;
    const n = nodes.length;

    nodes.forEach((node: FactshiftSimulationNode) => {
      cx += node.x ?? 0;
      cy += node.y ?? 0;
    });

    cx /= n;
    cy /= n;

    nodes.forEach((node: FactshiftSimulationNode) => {
      node.x = (node.x ?? 0) - cx;
      node.y = (node.y ?? 0) - cy;
      if ((node.x ?? 0) < 10 || (node.y ?? 0) < 10) node.r = 10;
    });
  });

  window.navigator.clipboard.writeText(JSON.stringify({ nodes: nodes.map(duplicateNode), links }));

  setTimeout(() => {
    removeAllNodes();
    removeAllLinks();
    reinitSpwashi();
  }, 300);

  setDocumentMode('');
}

// ── Keystroke options organized by Spw symmetry principles ──
//
// Modifier semantics (mirroring operator tenses):
//   Ctrl/Cmd = structural integration (^)
//
// Symmetry pairs (left ↔ right, accumulate ↔ discharge):
//   [ / ]     menu / focal point       (container pair)
//   , / .     unfix / fix              (potential ↔ materialized)
//   ↑ / ↓     more / fewer             (creation ↔ entropy)
//   - / =     clear cache / reset      (negation pair)
//
// Categories map to dimensional concerns:
//   forces    → bonk dimension (kinetic)
//   nodes     → boon/bane dimension (creation/entropy)
//   interface → honk dimension (signal)
//   data      → bone dimension (structure)

// Titles name the thing a shortcut toggles, or the state it leaves behind, as a
// noun or an adjective. A toggle's state() is its indicator: true or false is
// on or off (aria-pressed), and a word or number is shown beside the title.

/** A shortcut that empties what this browser kept asks first; declined, it says so, and the menu reports nothing done. */
function askFirst(question: string, act: () => void): () => 'declined' | void {
  return () => {
    if (!window.confirm(question)) return 'declined';
    act();
  };
}

// The [...] menu is a few rows, each a family of verbs: the row shows one,
// a tap does it, and a swipe across the button (or ← → on the keyboard)
// changes which verb the row shows; the › at the row's right edge opens all
// of them under the row (hotkey-buttons.ts). Rows that share a category sit
// together under it. A verb is named for where it leads, and listed only
// while it has something to act on. Every verb keeps its keyboard shortcut.
const hasNodes = () => getAllNodes().length > 0;
const selection = () => getSelectedNodes();
const hasSelection = () => selection().length > 0;
const selectedCount = () => [`${selection().length} selected`];
const onSelection = (verb: NodeVerb) => () => {
  for (const node of [...selection()]) applyNodeVerb(node, verb);
  reinitSpwashi();
};
/** The selection and every node one link away from it. */
const withNeighbors = (nodes: FactshiftSimulationNode[], relations?: readonly Relation[]) => {
  const selected = new Set(nodes.map(node => String(node.id ?? '')).filter(Boolean));
  const neighbors = new Set<string>();
  const idOf = (end: ReturnType<typeof getAllLinks>[number]['source']) =>
    String((typeof end === 'object' && end !== null ? end.id : end) ?? '');
  for (const link of getAllLinks()) {
    if (relations && !relations.includes(relationOf(link))) continue;
    const s = idOf(link.source);
    const t = idOf(link.target);
    if (selected.has(s) && t && !selected.has(t)) neighbors.add(t);
    if (selected.has(t) && s && !selected.has(s)) neighbors.add(s);
  }
  return [...nodes, ...getAllNodes().filter(node => neighbors.has(String(node.id ?? '')))];
};

const referenceTies = ['refers', 'goes', 'names', 'accesses'] as const;
const sequenceTies = ['follows', 'relays'] as const;
const hasNeighbors = (relations?: readonly Relation[]) =>
  hasSelection() && withNeighbors(selection(), relations).length > selection().length;

function withRepeatedWords(nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  const selected = new Set(nodes);
  const words = new Set(nodes.map(node => identityOf(node.name)).filter(Boolean));
  return [...nodes, ...getAllNodes().filter(node => !selected.has(node) && words.has(identityOf(node.name)))];
}

function selectedBodies(folded: boolean) {
  if (!getHeldLine() || !hasSelection()) return [];
  const paths = new Set(selection().map(node => bodyPathOf(String(node.id ?? ''))));
  return (ensureSpwashiInterface().regions ?? []).flatMap(region => {
    const path = bodyPathOf(region.id);
    const fold = region.fold;
    return path !== null && paths.has(path) && fold?.folded === folded && foldsAway(fold.word)
      ? [{ path, word: fold.word }]
      : [];
  });
}

function foldSelectedBodies(folded: boolean): void {
  const bodies = selectedBodies(!folded);
  for (const { path, word } of bodies) setFold(path, word, folded);
  if (bodies.length) redrawHeldLine();
}

async function copySelectionReference(): Promise<void> {
  const line = selectionAsLine();
  if (!line || line.length > SPW_LINE_LIMIT) return;
  const stage = new URL(window.location.pathname, window.location.origin);
  try {
    await navigator.clipboard.writeText(stageHref(stage.href, line));
    sayNearHandle('selection reference copied');
  } catch {
    sayNearHandle('could not copy the selection reference');
  }
}
/**
 * The parts between the first and last selected in an ordered container
 * (anatomy:part1 … anatomy:part4 selects 1 through 4), for each container the
 * selection touches.
 */
const runBetween = (nodes: FactshiftSimulationNode[]) => {
  const spans = new Map<string, { low: number; high: number }>();
  for (const node of nodes) {
    const match = /^(.*):part(\d+)$/.exec(String(node.id ?? ''));
    if (!match) continue;
    const index = Number(match[2]);
    const span = spans.get(match[1]) ?? { low: index, high: index };
    spans.set(match[1], { low: Math.min(span.low, index), high: Math.max(span.high, index) });
  }
  const run = getAllNodes().filter((node) => {
    const match = /^(.*):part(\d+)$/.exec(String(node.id ?? ''));
    const span = match && spans.get(match[1]);
    return Boolean(span && Number(match![2]) >= span.low && Number(match![2]) <= span.high);
  });
  return [...new Set([...nodes, ...run])];
};
const pinSelection = (pin: boolean) => {
  for (const node of selection()) {
    node.placed = pin;
    node.fx = pin ? node.x : undefined;
    node.fy = pin ? node.y : undefined;
  }
  reinitSpwashi();
};
const pinWords = (pin: boolean) => {
  const { width = window.innerWidth, height = window.innerHeight } = ensureSpwashiInterface().parameters;
  const words = new Set<string>();
  for (const node of selection()) {
    const word = identityOf(node.name);
    if (!word) continue;
    words.add(word);
    if (pin) {
      pinWord(word, node.x ?? 0, node.y ?? 0, width, height);
    } else {
      unpinWord(word);
      node.placed = false;
      node.wordPin = false;
      node.fx = undefined;
      node.fy = undefined;
    }
  }
  redrawHeldLine();
  sayNearHandle(`${[...words].join(', ')} ${pin ? 'held here in every line that says it' : 'let go'}`);
};
const stepStageMark = () => {
  const { width = window.innerWidth, height = window.innerHeight } = ensureSpwashiInterface().parameters;
  const next = nextMark(stageMarkNow(), width, height);
  moveMark(next.x, next.y, width, height, next.name);
  reheatForThrow(getAllNodes());
  sayNearHandle(`the mark · ${next.name}`);
};
/** The names row: a word for new nodes, typed in place; kept in this browser. */
function editNameWord(): void {
  openNameEditor({
    x: window.innerWidth / 2,
    y: window.innerHeight / 3,
    value: getNameWord(),
    label: 'The word new nodes are named with',
    onSettle: (word) => {
      if (word && setNameWord(word)) refreshKeystrokeStates();
    },
  });
}
const forceState = (name: Parameters<typeof toggleForce>[0]) => () => (isForceEnabled(name) ? 'on' : 'off');

export const initialKeyStrokeOptions: FactshiftKeystrokeOption[] = [

  // The chosen nodes are the subject. Related acts sit together in the expanded row.
  { family: 'selection', section: 'Reference', spw: '#>spw', categories: selectedCount, title: 'open as spw line', when: () => Boolean(selectionAsLine()), callback: () => openInSpw(selectionAsLine()) },
  { family: 'selection', section: 'Reference', spw: '~selection', categories: selectedCount, title: 'copy share link', when: () => {
    const length = selectionAsLine().length;
    return length > 0 && length <= SPW_LINE_LIMIT;
  }, callback: copySelectionReference },

  { family: 'selection', section: 'Resonance', spw: '~echoes', categories: selectedCount, title: 'select matching names', when: () => hasSelection() && withRepeatedWords(selection()).length > selection().length, callback: () => setSelection(withRepeatedWords(selection())) },
  { family: 'selection', section: 'Resonance', spw: '@references', categories: selectedCount, title: 'select references', when: () => hasNeighbors(referenceTies), callback: () => setSelection(withNeighbors(selection(), referenceTies)) },
  { family: 'selection', section: 'Resonance', spw: '~>sequence', categories: selectedCount, title: 'select next steps', when: () => hasNeighbors(sequenceTies), callback: () => setSelection(withNeighbors(selection(), sequenceTies)) },
  { family: 'selection', section: 'Resonance', spw: '^+ties', categories: selectedCount, title: 'add neighbors', when: () => hasNeighbors(), callback: () => setSelection(withNeighbors(selection())) },

  { family: 'selection', section: 'Selection', spw: '^span', categories: selectedCount, title: 'select range between', when: () => runBetween(selection()).length > selection().length, callback: () => setSelection(runBetween(selection())) },
  { family: 'selection', section: 'Selection', spw: '^!sel', categories: selectedCount, title: 'invert selection', when: hasSelection, callback: () => setSelection(getAllNodes().filter(node => !node.selected)) },
  { family: 'selection', section: 'Selection', spw: '.sel', categories: selectedCount, title: 'deselect all', when: hasSelection, callback: clearSelection },
  { family: 'selection', section: 'Selection', spw: '@previous', categories: selectedCount, title: 'previous selection', when: () => hasSelection() && canUndoSelection(), callback: () => undoSelection() ? undefined : 'declined' },

  { family: 'selection', section: 'Links', spw: '&to', categories: selectedCount, title: 'link to next tap…', when: () => selection().length === 1, callback: () => armLink(selection()[0]) },
  { family: 'selection', section: 'Links', spw: '&row', categories: selectedCount, title: 'chain selected', when: () => selection().length > 1, callback: () => linkInARow(selection()) },
  { family: 'selection', section: 'Links', spw: '&mesh', categories: selectedCount, title: 'connect all pairs', when: () => selection().length > 2, callback: () => linkEachOther(selection()) },

  { family: 'selection', section: 'Bodies', spw: '^parts', categories: selectedCount, title: 'expand bodies', when: () => selectedBodies(true).length > 0, callback: () => foldSelectedBodies(false) },
  { family: 'selection', section: 'Bodies', spw: '.parts', categories: selectedCount, title: 'collapse bodies', when: () => selectedBodies(false).length > 0, callback: () => foldSelectedBodies(true) },

  { family: 'selection', section: 'Batch', spw: '=pin', categories: selectedCount, title: 'pin in place', when: hasSelection, callback: () => pinSelection(true) },
  { family: 'selection', section: 'Batch', spw: '.loose', categories: selectedCount, title: 'unpin', when: hasSelection, callback: () => pinSelection(false) },
  { family: 'selection', section: 'Batch', spw: '=word', categories: selectedCount, title: 'pin word globally', when: hasSelection, callback: () => pinWords(true) },
  { family: 'selection', section: 'Batch', spw: '.word', categories: selectedCount, title: 'unpin word', when: () => selection().some(node => node.wordPin), callback: () => pinWords(false) },
  { family: 'selection', section: 'Batch', spw: '*grow', categories: selectedCount, title: 'grow (+10%)', when: hasSelection, callback: onSelection('grow') },
  { family: 'selection', section: 'Batch', spw: '%shrink', categories: selectedCount, title: 'shrink (−10%)', when: hasSelection, callback: onSelection('shrink') },
  { family: 'selection', section: 'Batch', spw: '#color', categories: selectedCount, title: 'cycle color', when: hasSelection, callback: onSelection('colorindex') },
  { family: 'selection', section: 'Batch', spw: '^z', categories: selectedCount, title: 'bring forward', when: hasSelection, callback: onSelection('z') },
  { family: 'selection', section: 'Batch', spw: '!prune', categories: selectedCount, title: 'delete selected', when: hasSelection, callback: () => { onSelection('prune')(); clearSelection(); } },

  // ── nodes: creation ↔ entropy symmetry (boon ↔ bane) ──
  // Add and remove are rows of their own; node naming sits under add.
  { family: 'more', spw: '^+node', shortcut: 'ArrowUp',   categories: ['nodes'], shortcutName: '↑', title: 'add nodes',  callback: moreNodes },
  { family: 'fewer', spw: '.-node', shortcut: 'ArrowDown', categories: ['nodes'], shortcutName: '↓', title: 'remove nodes', when: hasNodes, callback: lessNodes },
  // The word new nodes are named with (names.ts): node:0, node:1, …
  { family: 'more', spw: '=name', categories: ['nodes'], title: 'node naming', state: () => `${getNameWord() === 'letters' ? 'a, b' : `${getNameWord()}:0`}…`, callback: editNameWord },

  // ── store: structure dimension (bone) ──
  // Save is a row of its own, never behind a sibling, and there even when the
  // canvas is empty. Clear/reset verbs sit in one clean order: canvas first,
  // then saved storage, then full reset.
  { family: 'save', spw: '=save', shortcut: 's',  categories: ['nodes'], title: 'save canvas', state: saveStatus, callback: saveActiveNodes },
  { family: 'store', spw: '!empty', shortcut: 'k',  categories: ['nodes'], title: 'clear canvas', when: hasNodes, callback: clearActiveNodes },
  { family: 'store', spw: '.pins', categories: ['nodes'], title: 'unpin all words', when: () => pinnedWords().length > 0, callback: () => { clearPins(); redrawHeldLine(); sayNearHandle('all word pins cleared'); } },
  { family: 'store', spw: '!clear', shortcut: '-',  categories: ['nodes'], title: 'clear saved nodes', callback: askFirst('Clear the nodes saved in this browser?', clearCachedNodes) },
  { family: 'store', spw: '!clear-docs', categories: ['nodes'], title: 'clear saved docs', callback: askFirst('Clear saved .spw files, thread history, and recent lines? Saved snapshots and nodes stay.', clearCachedDocuments) },
  { family: 'store', spw: '!reset', shortcut: '\\', categories: ['nodes'], title: 'reset all settings', callback: resetInterface },

  // ── stage and position: potential ↔ materialized (~ ↔ *) ──
  { family: 'transport', spw: '@mark', categories: ['stage'], title: 'spawn point', state: () => stageMarkNow().name, callback: stepStageMark },
  { family: 'transport', spw: '.mark', categories: ['stage'], title: 'reset spawn point', when: markWasMoved, callback: () => { releaseMark(); sayNearHandle(`spawn point · ${stageMarkNow().name}`); reheatForThrow(getAllNodes()); } },
  { family: 'transport', spw: '~loose', shortcut: ',', categories: ['stage'], title: 'unpin all nodes', when: hasNodes, callback: clearFixedPositions },
  { family: 'transport', spw: '=fixed', shortcut: '.', categories: ['stage'], title: 'pin all nodes', when: hasNodes, callback: fixPositions },
  { family: 'transport', spw: '~yoink', shortcut: 'y', categories: ['stage'], title: 'copy JSON & clear', when: hasNodes, callback: handleYoink },

  // ── interface: signal dimension (honk) — container pairs [ ] ──
  { family: 'interface', spw: '.stage', categories: ['stage'], title: 'reset zoom', when: isStageMoved, callback: resetStageView },
  { family: 'interface', spw: '.handle', shortcut: ']', categories: ['stage'], title: 'center handle', when: () => !isFocalPointHome(), callback: toggleFocalPoint },
  { family: 'interface', spw: '@lens', categories: ['stage'], title: 'tool lens', state: () => (isLensShown() ? 'on' : 'off'), callback: () => toggleLens() },
  { family: 'interface', spw: '?gestures', categories: ['stage'], title: 'gesture guide', state: () => { const { found, total } = gestureProgress(); return `${found}/${total}`; }, callback: () => { teachFocalGestures(); showGestureMap(); } },
  { family: 'interface', spw: '%hold', categories: ['stage'], title: 'hold delay', state: () => referenceTimingWords(), callback: () => { stepReferenceTiming(); sayNearHandle(`hold delay · ${referenceTimingWords()}`); } },
  // Keyboard only: listed, it would only close the menu it is listed in.
  { family: 'interface', spw: '?keys', shortcut: '/', categories: ['stage'], title: 'shortcuts', when: () => false, callback: toggleHotkeyMenu },

  // ── reading: how the canvas draws the held line, never what it says (reading.ts) ──
  { family: 'reading', spw: '=labels', categories: ['line'], title: 'box labels', state: () => (containerLabelsShown() ? 'on' : 'off'), callback: toggleContainerLabels },
  { family: 'reading', spw: '=particles', categories: ['line'], title: 'brace view', state: () => (particlesOn() ? 'particles' : 'boxes'), when: () => Boolean(getHeldLine()), callback: () => { toggleParticles(); redrawHeldLine(); } },
  { family: 'reading', spw: '=fold', categories: ['line'], title: () => (someBodyOpen() ? 'collapse bodies' : 'expand bodies'), when: () => Boolean(getHeldLine()), callback: foldEveryBody },

  // ── forces (bonk: kinetic dimension) ──
  { family: 'forces', spw: '%link', shortcut: 'l', categories: ['forces'], title: 'link pull', state: forceState('link'), callback: () => toggleForce('link') },
  { family: 'forces', spw: '%collide', shortcut: 'c', categories: ['forces'], title: 'collision', state: forceState('collide'), callback: () => toggleForce('collide') },
  { family: 'forces', spw: '%charge', shortcut: 'h', categories: ['forces'], title: 'repulsion', state: forceState('charge'), callback: () => toggleForce('charge') },
  { family: 'forces', spw: '%center', shortcut: 'n', categories: ['forces'], title: 'centering', state: forceState('center'), callback: () => toggleForce('center') },
  { family: 'forces', spw: '%box', shortcut: 'b', categories: ['forces'], title: 'stage bounds', state: forceState('boundingBox'), callback: () => toggleForce('boundingBox') },
  { family: 'forces', spw: '%local', categories: ['forces'], title: 'body physics', state: forceState('local'), callback: () => toggleForce('local') },
  { family: 'forces', spw: '~hand', categories: ['forces'], title: 'hand feel', state: () => handWord(), callback: () => { toggleHand(); sayNearHandle(`hand feel · ${handWord()}`); } },
  { family: 'forces', spw: '%nested', categories: ['forces'], title: 'nested scale', state: () => nextNestedWord(), callback: stepNested },
  { family: 'forces', spw: '%decay', shortcut: ';', categories: ['forces'], title: 'friction', state: () => String(nextVelocityDecay()), callback: bonkVelocityDecay },

  // ── the menu: last, a row of its own ──
  { family: 'menu', spw: '#>tools', shortcut: '[', categories: ['tools'], title: 'open tools', callback: toggleMainMenu },
];
