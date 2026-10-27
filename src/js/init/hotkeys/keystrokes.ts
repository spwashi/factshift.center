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
import { toggleForce } from "../../simulation/active-forces";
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

/** A shortcut that empties what this browser kept asks first. */
function askFirst(question: string, act: () => void): () => void {
  return () => {
    if (window.confirm(question)) act();
  };
}

export const initialKeyStrokeOptions: FactshiftKeystrokeOption[] = [
  // ── forces (bonk: kinetic dimension) ──
  { revealOrder: 0, shortcut: 'l', categories: ['forces'], title: 'Toggle Link Force',        callback: () => toggleForce('link') },
  { revealOrder: 0, shortcut: 'c', categories: ['forces'], title: 'Toggle Collide Force',     callback: () => toggleForce('collide') },
  { revealOrder: 0, shortcut: 'h', categories: ['forces'], title: 'Toggle Charge Force',      callback: () => toggleForce('charge') },
  { revealOrder: 0, shortcut: 'n', categories: ['forces'], title: 'Toggle Center Force',      callback: () => toggleForce('center') },
  { revealOrder: 0, shortcut: 'b', categories: ['forces'], title: 'Toggle Bounding Box',      callback: () => toggleForce('boundingBox') },
  { revealOrder: 1, shortcut: ';', categories: ['forces'], title: 'Bonk Velocity Decay',      callback: bonkVelocityDecay },

  // ── nodes: creation ↔ entropy symmetry (boon ↔ bane) ──
  { revealOrder: 0, shortcut: 'ArrowUp',   categories: ['nodes'], shortcutName: '↑', title: 'More Nodes',    callback: moreNodes },
  { revealOrder: 0, shortcut: 'ArrowDown', categories: ['nodes'], shortcutName: '↓', title: 'Fewer Nodes',   callback: lessNodes },
  { revealOrder: 0, shortcut: 's',          categories: ['nodes'], title: 'Save Nodes',                       callback: saveActiveNodes },

  // ── position: potential ↔ materialized symmetry (~ ↔ *) ──
  { revealOrder: 1, shortcut: ',', categories: ['position'], title: 'Unfix Position',  callback: clearFixedPositions },
  { revealOrder: 1, shortcut: '.', categories: ['position'], title: 'Fix Position',    callback: fixPositions },

  // ── interface: signal dimension (honk) — container pairs [ ] ──
  { revealOrder: 0, shortcut: '[', categories: ['interface'], title: 'Open or close the mode menu', callback: toggleMainMenu },
  { revealOrder: 0, shortcut: ']', categories: ['interface'], title: 'Move to the focal mark', callback: toggleFocalPoint },
  { revealOrder: 1, shortcut: '/', categories: ['interface'], title: 'Open or close shortcuts', callback: toggleHotkeyMenu },

  // ── data: structure dimension (bone) ──
  { revealOrder: 1, shortcut: 'k', categories: ['data'], title: 'Clear Nodes',       callback: clearActiveNodes },
  { revealOrder: 1, shortcut: '-', categories: ['data'], title: 'Clear Node Cache',   callback: askFirst('Clear the nodes this browser saved?', clearCachedNodes) },
  { revealOrder: 1, shortcut: '\\', categories: ['data'], title: 'Reset Interface',   callback: askFirst('Reset the interface and clear what this browser stored?', resetInterface) },

  // ── transport (yoink: absorption dimension, boof) ──
  { revealOrder: 0, shortcut: 'y', categories: ['transport'], title: 'Yoink', callback: handleYoink },
];
