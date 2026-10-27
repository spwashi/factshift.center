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
import { bonkVelocityDecay } from "./handlers/bonk-velocity-decay";
import { toggleHotkeyMenu } from "./handlers/toggle-hotkey-menu";
import { moreNodes } from "./handlers/more-nodes";
import { resetInterface } from "./handlers/reset-interface";
import { toggleMainMenu } from "./handlers/toggle-main-menu";
import { isForceEnabled, toggleForce } from "../../simulation/active-forces";
import { getSpwashiForces } from "../../spwashi/parameters";
import { isFocalPointHome, teachFocalGestures } from "../../ui/focal-point";
import { gestureProgress } from "../../ui/gesture-found";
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

/** A shortcut that empties what this browser kept asks first. */
function askFirst(question: string, act: () => void): () => void {
  return () => {
    if (window.confirm(question)) act();
  };
}

export const initialKeyStrokeOptions: FactshiftKeystrokeOption[] = [
  // ── forces (bonk: kinetic dimension) ──
  { revealOrder: 0, shortcut: 'l', categories: ['forces'], title: 'link force',   state: () => isForceEnabled('link'),        callback: () => toggleForce('link') },
  { revealOrder: 0, shortcut: 'c', categories: ['forces'], title: 'collision',    state: () => isForceEnabled('collide'),     callback: () => toggleForce('collide') },
  { revealOrder: 0, shortcut: 'h', categories: ['forces'], title: 'charge',       state: () => isForceEnabled('charge'),      callback: () => toggleForce('charge') },
  { revealOrder: 0, shortcut: 'n', categories: ['forces'], title: 'centering',    state: () => isForceEnabled('center'),      callback: () => toggleForce('center') },
  { revealOrder: 0, shortcut: 'b', categories: ['forces'], title: 'bounding box', state: () => isForceEnabled('boundingBox'), callback: () => toggleForce('boundingBox') },
  { revealOrder: 1, shortcut: ';', categories: ['forces'], title: 'velocity decay', state: () => String(getSpwashiForces().velocityDecay ?? 0.4), callback: bonkVelocityDecay },

  // ── nodes: creation ↔ entropy symmetry (boon ↔ bane) ──
  { revealOrder: 0, shortcut: 'ArrowUp',   categories: ['nodes'], shortcutName: '↑', title: 'more nodes',  state: () => String(getAllNodes().length), callback: moreNodes },
  { revealOrder: 0, shortcut: 'ArrowDown', categories: ['nodes'], shortcutName: '↓', title: 'fewer nodes', callback: lessNodes },
  { revealOrder: 0, shortcut: 's',          categories: ['nodes'], title: 'saved nodes',                      callback: saveActiveNodes },

  // ── position: potential ↔ materialized symmetry (~ ↔ *) ──
  { revealOrder: 1, shortcut: ',', categories: ['position'], title: 'loose positions', callback: clearFixedPositions },
  { revealOrder: 1, shortcut: '.', categories: ['position'], title: 'fixed positions', callback: fixPositions },

  // ── interface: signal dimension (honk) — container pairs [ ] ──
  { revealOrder: 0, shortcut: '[', categories: ['interface'], title: 'mode menu', callback: toggleMainMenu },
  { revealOrder: 0, shortcut: ']', categories: ['interface'], title: 'focal mark', state: () => (isFocalPointHome() ? 'home' : 'moved'), callback: toggleFocalPoint },
  // Found by playing: tap, hold and swipe the mark and the nodes; the count is this browser's.
  { revealOrder: 0, categories: ['interface'], title: 'gestures', state: () => { const { found, total } = gestureProgress(); return `${found}/${total} found`; }, callback: teachFocalGestures },
  { revealOrder: 1, shortcut: '/', categories: ['interface'], title: 'shortcuts', callback: toggleHotkeyMenu },

  // ── data: structure dimension (bone) ──
  { revealOrder: 1, shortcut: 'k', categories: ['data'], title: 'empty canvas',     callback: clearActiveNodes },
  { revealOrder: 1, shortcut: '-', categories: ['data'], title: 'empty node cache', callback: askFirst('Clear the nodes this browser saved?', clearCachedNodes) },
  { revealOrder: 1, shortcut: '\\', categories: ['data'], title: 'fresh interface',  callback: askFirst('Reset the interface and clear what this browser stored?', resetInterface) },

  // ── transport (yoink: absorption dimension, boof) ──
  { revealOrder: 0, shortcut: 'y', categories: ['transport'], title: 'yoink', callback: handleYoink },
];
