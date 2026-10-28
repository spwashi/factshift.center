import { removeAllNodes, removeAllLinks } from "../../simulation/nodes/data/set";
import { duplicateNode } from "../../modes/direct/mode-direct";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getAllLinks } from "../../simulation/edges/data/select";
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
import { resetInterface } from "./handlers/reset-interface";
import { toggleMainMenu } from "./handlers/toggle-main-menu";
import { isForceEnabled, toggleForce } from "../../simulation/active-forces";
import { isFocalPointHome, teachFocalGestures } from "../../ui/focal-point";
import { gestureProgress } from "../../ui/gesture-found";
import { getSpwashiKeystrokeRevealOrder, setSpwashiKeystrokeRevealOrder } from "../../spwashi/ui";
import { initHotkeyButtons } from "../../ui/hotkey-buttons";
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

/** Level 1 of the menu, opened and closed from its own row. */
function toggleAllOptions(): void {
  setSpwashiKeystrokeRevealOrder(getSpwashiKeystrokeRevealOrder() > 0 ? 0 : 1);
  initHotkeyButtons();
}

/** A shortcut that empties what this browser kept asks first. */
function askFirst(question: string, act: () => void): () => void {
  return () => {
    if (window.confirm(question)) act();
  };
}

// A row names where a press leads, as a noun or an end state, and is listed
// only while it has something to act on. Level 0 is factshift.com's five;
// level 1 waits behind "all options" and is always on the keyboard.
const hasNodes = () => getAllNodes().length > 0;
const forceRow = (name: Parameters<typeof toggleForce>[0], noun: string) => () => (isForceEnabled(name) ? `${noun} off` : `${noun} on`);

export const initialKeyStrokeOptions: FactshiftKeystrokeOption[] = [
  // ── forces (bonk: kinetic dimension) ──
  { revealOrder: 1, shortcut: 'l', categories: ['forces'], title: forceRow('link', 'link force'),          callback: () => toggleForce('link') },
  { revealOrder: 1, shortcut: 'c', categories: ['forces'], title: forceRow('collide', 'collision'),         callback: () => toggleForce('collide') },
  { revealOrder: 1, shortcut: 'h', categories: ['forces'], title: forceRow('charge', 'charge'),             callback: () => toggleForce('charge') },
  { revealOrder: 1, shortcut: 'n', categories: ['forces'], title: forceRow('center', 'centering'),          callback: () => toggleForce('center') },
  { revealOrder: 1, shortcut: 'b', categories: ['forces'], title: forceRow('boundingBox', 'bounding box'),  callback: () => toggleForce('boundingBox') },
  { revealOrder: 1, shortcut: ';', categories: ['forces'], title: () => `velocity decay ${nextVelocityDecay()}`, callback: bonkVelocityDecay },

  // ── nodes: creation ↔ entropy symmetry (boon ↔ bane) ──
  { revealOrder: 0, shortcut: 'ArrowUp',   categories: ['nodes'], shortcutName: '↑', title: 'more nodes',  callback: moreNodes },
  { revealOrder: 1, shortcut: 'ArrowDown', categories: ['nodes'], shortcutName: '↓', title: 'fewer nodes', when: hasNodes, callback: lessNodes },
  { revealOrder: 0, shortcut: 's',          categories: ['nodes'], title: 'saved nodes', when: hasNodes, callback: saveActiveNodes },

  // ── position: potential ↔ materialized symmetry (~ ↔ *) ──
  { revealOrder: 1, shortcut: ',', categories: ['position'], title: 'loose positions', when: hasNodes, callback: clearFixedPositions },
  { revealOrder: 1, shortcut: '.', categories: ['position'], title: 'fixed positions', when: hasNodes, callback: fixPositions },

  // ── interface: signal dimension (honk) — container pairs [ ] ──
  { revealOrder: 0, shortcut: '[', categories: ['interface'], title: 'mode menu', callback: toggleMainMenu },
  { revealOrder: 0, shortcut: ']', categories: ['interface'], title: 'handle home', when: () => !isFocalPointHome(), callback: toggleFocalPoint },
  // Keyboard only: listed, it would only close the menu it is listed in.
  { revealOrder: 1, shortcut: '/', categories: ['interface'], title: 'shortcuts', when: () => false, callback: toggleHotkeyMenu },
  // Found by playing: tap, hold and swipe the mark and the nodes; the count is this browser's.
  { revealOrder: 1, categories: ['interface'], title: 'gestures', state: () => { const { found, total } = gestureProgress(); return `${found}/${total} found`; }, callback: teachFocalGestures },

  // ── data: structure dimension (bone) ──
  { revealOrder: 1, shortcut: 'k', categories: ['data'], title: 'empty canvas',     when: hasNodes, callback: clearActiveNodes },
  { revealOrder: 1, shortcut: '-', categories: ['data'], title: 'empty node cache', callback: askFirst('Clear the nodes this browser saved?', clearCachedNodes) },
  { revealOrder: 1, shortcut: '\\', categories: ['data'], title: 'fresh interface',  callback: askFirst('Reset the interface and clear what this browser stored?', resetInterface) },

  // ── transport (yoink: absorption dimension, boof) ──
  { revealOrder: 0, shortcut: 'y', categories: ['transport'], title: 'yoink', when: hasNodes, callback: handleYoink },

  // ── the rest: one row opens level 1, and closes it again ──
  { revealOrder: 0, categories: ['this'], title: () => (getSpwashiKeystrokeRevealOrder() > 0 ? 'fewer options' : 'all options'), callback: toggleAllOptions },
];
