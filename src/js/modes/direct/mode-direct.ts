import {NODE_MANAGER}          from "../../simulation/nodes/nodes";
import { frameParentName, saveIntoFrame } from "../spw/frame-page";
import {removeAllNodes}        from "../../simulation/nodes/data/set";
import {forEachNode, pushNode} from "../../simulation/nodes/data/operate";
import {processNode}           from "../../simulation/nodes/data/process";
import {seatLooseNodes}        from "../../simulation/nodes/data/generate";
import {getAllNodes}           from "../../simulation/nodes/data/selectors/multiple";
import {filterNodeCollection}  from "../../simulation/nodes/management/mutation";
import {removeObsoleteEdges}   from "../../simulation/edges/data/set";
import {isCanvasNode}          from "../../simulation/asked";
import {
  assignSpwashiNodeInputSurface,
  readSpwashiNodeInputs,
} from "../../spwashi/node-input";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { setSelection } from "../../simulation/selection";
import { yieldToFlow } from "../../ui/flow-yield";
import { refreshKeystrokeStates } from "../../ui/keystroke-states";
import { sayInNodePanel } from "../../ui/node-panel";
import { markSaved } from "../../ui/save-state";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";
import { getSpwashiItem, setSpwashiItem } from "../../spwashi/storage";
import { pressedTwice } from "../../ui/press-twice";
import { recordEffect } from "../../ui/effect-ledger";
import type {
  FactshiftNodeInputSurface,
  FactshiftSimulationNode,
} from "../../../ts/types/global";

type ParsedNodeInput = ReturnType<FactshiftNodeInputSurface["read"]>;

type DuplicatedNode = Pick<
  FactshiftSimulationNode,
  "identity" | "name" | "x" | "y" | "fx" | "fy" | "r" | "id" | "md5" | "colorindex"
> & {
  image?: FactshiftSimulationNode["image"]
};

function emptyNodeInput(): ParsedNodeInput {
  return {
    nodes: [],
    links: [],
  };
}

function getNodesInputElement(): HTMLTextAreaElement | null {
  return document.querySelector<HTMLTextAreaElement>('#nodes-input');
}

function getRequiredButton(
  selector: string,
  label: string,
): HTMLButtonElement | null {
  const button = document.querySelector<HTMLButtonElement>(selector);
  if (!button) {
    acknowledgeSpwashiLonging(`wondering about ${label}`);
    return null;
  }

  return button;
}

function bindNodeInputButton(
  selector: string,
  label: string,
  handler: (event: MouseEvent) => void,
): boolean {
  const button = getRequiredButton(selector, label);
  if (!button) {
    return false;
  }

  button.onclick = handler;
  return true;
}

export function duplicateNode(node: FactshiftSimulationNode): DuplicatedNode {
  return {
    identity: node.identity,
    name: node.name,
    x: node.x,
    y: node.y,
    fx: node.fx ?? undefined,
    fy: node.fy ?? undefined,
    r: node.r,
    id: node.id,
    image: node.image?.href ? node.image : undefined,
    md5: node.md5,
    colorindex: node.colorindex,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function processRawInputAsJson(input: string): ParsedNodeInput | null {
  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch (_error) {
    return null;
  }

  if (Array.isArray(data)) {
    return {
      nodes: data as FactshiftSimulationNode[],
      links: [],
    };
  }

  if (isRecord(data)) {
    if (Array.isArray(data.nodes)) {
      return {
        nodes: data.nodes as FactshiftSimulationNode[],
        links: Array.isArray(data.links) ? data.links : [],
      };
    }

    console.error('not nodes');
    return emptyNodeInput();
  }

  return emptyNodeInput();
}

/** Words, as new nodes: "seed sprout root", or "seed, sprout root". */
function wordsAsNodes(input: string): ParsedNodeInput {
  const names = input.split(/[\s,]+/).map(word => word.trim()).filter(Boolean);
  const stamp = Date.now();
  // Their own ids, so the selection holds them as they arrive.
  return { nodes: names.map((name, index) => ({ id: `named-${stamp}-${index}`, name, identity: name })), links: [] };
}

/** What this browser saved of the canvas (save writes it). */
function savedNodes(): FactshiftSimulationNode[] {
  return (getSpwashiItem<DuplicatedNode[]>('parameters.nodes-input') || []) as FactshiftSimulationNode[];
}

/**
 * The node tool's names card and what this browser keeps. The field takes
 * names (or nodes as JSON); add puts them on the canvas, selected, and
 * replace swaps the canvas for them, asking first when it holds nodes. Save
 * keeps the canvas in this browser and load brings it back; empty clears the
 * canvas and what was saved of it, asking first. The panel stays open, and
 * its foot says what each press did (node-panel.ts).
 */
export function initializeDirectMode(): void {
  assignSpwashiNodeInputSurface({
    // The field is for names; what is saved stays in storage.
    refresh() {},
    read() {
      const input = getNodesInputElement()?.value?.trim();
      if (!input) return emptyNodeInput();
      return processRawInputAsJson(input) ?? wordsAsNodes(input);
    }
  });

  // What was saved comes back when the page opens.
  pushNode(...savedNodes().filter(NODE_MANAGER.filterNode));
  forEachNode((node: FactshiftSimulationNode, index: number) => {
    processNode(node, index);
  });
  reinitSpwashi();

  const nodesInput = getNodesInputElement();
  if (!nodesInput) {
    acknowledgeSpwashiLonging('wondering about nodes input');
    return;
  }

  // Enter adds (Shift+Enter holds the panel open for chaining).
  nodesInput.onkeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    readNodeInputs(true, event.shiftKey);
  };

  const readNodeInputs = (append = true, holdOpen = false): void => {
    const nodes = readSpwashiNodeInputs().nodes;
    if (!nodes.length) {
      sayInNodePanel('type names first');
      nodesInput.focus({ preventScroll: true });
      return;
    }
    const held = getAllNodes().length;
    if (!append && held && !window.confirm(`Replace the ${held} nodes on the canvas?`)) return;
    if (!append) {
      removeAllNodes();
    }
    const base = getAllNodes().length;
    const added = nodes.map((node, index) => processNode(node, base + index));
    const unplaced = added.filter(node => node.x == null || node.y == null);
    if (unplaced.length) seatLooseNodes(unplaced);
    pushNode(...added);
    reinitSpwashi();
    setSelection(added);
    refreshKeystrokeStates();
    nodesInput.value = '';
    const names = added.map(node => String(node.name ?? '')).filter(Boolean);
    const summary = `${append ? 'added' : 'replaced with'} ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''}`;
    sayInNodePanel(summary);
    yieldToFlow({
      consequence: 'stage-handoff',
      receipt: `@node · ${summary}`,
      holdOpen,
    });
  };

  if (!bindNodeInputButton(
    '#controls button.read-nodes',
    'load nodes button',
    () => {
      const onCanvas = new Set(getAllNodes().map(node => String(node.id)));
      const missing = savedNodes().filter(node => !onCanvas.has(String(node.id)));
      if (!missing.length) {
        sayInNodePanel(savedNodes().length ? 'every node this page keeps is here' : 'this page keeps no nodes yet');
        return;
      }
      pushNode(...missing);
      reinitSpwashi();
      sayInNodePanel(`brought back ${missing.length} missing ${missing.length === 1 ? "node" : "nodes"}`);
      recordEffect('node', `brought back ${missing.length} kept ${missing.length === 1 ? "node" : "nodes"}`);
    },
  )) {
    return;
  }

  if (!bindNodeInputButton(
    '#node-input-container button.add',
    'add nodes button',
    (event) => readNodeInputs(true, event.shiftKey),
  )) {
    return;
  }

  if (!bindNodeInputButton(
    '#node-input-container button.replace',
    'replace nodes button',
    (event) => readNodeInputs(false, event.shiftKey),
  )) {
    return;
  }

  if (!bindNodeInputButton(
    '#controls button.save-nodes',
    'save nodes button',
    () => {
      const nodes = getAllNodes();
      nodes.map(NODE_MANAGER.cacheNode);
      setSpwashiItem(
        'parameters.nodes-input',
        nodes.map(duplicateNode),
      );
      markSaved();
      // On a page entered from a node, the line is written into its parent too.
      const saved = `kept ${nodes.length} ${nodes.length === 1 ? "node" : "nodes"} for this page`;
      sayInNodePanel(saveIntoFrame() ? `${saved} · updated parent ${frameParentName()}` : saved);
      recordEffect('node', saved);
    },
  )) {
    return;
  }

  bindNodeInputButton(
    '#controls button.clear-saved-nodes',
    'empty nodes button',
    (event) => {
      // The canvas's own nodes: the held line's parts are the line, and stay.
      const nodes = getAllNodes().filter(isCanvasNode);
      if (!nodes.length && !savedNodes().length) {
        sayInNodePanel('nothing to empty: the canvas and what this page keeps are empty');
        return;
      }
      // The second press empties; the first says what it would take.
      const button = event.currentTarget as HTMLButtonElement;
      if (!pressedTwice(button, `empty ${nodes.length}? press again`)) {
        sayInNodePanel(`a second press empties the canvas of ${nodes.length} ${nodes.length === 1 ? 'node' : 'nodes'} and forgets what this page keeps of them`);
        return;
      }
      // Each emptied node is cached bare, so a name added again starts fresh.
      nodes.forEach(node => {
        const id = node.id;
        for (const prop in node) {
          delete node[prop];
        }
        node.id = id;
        NODE_MANAGER.cacheNode(node);
      });
      // Out of the collection with their ties, as the filter's keep does:
      // a tie left to a gone node is a string the forces cannot move.
      const next = filterNodeCollection(node => !isCanvasNode(node));
      removeObsoleteEdges(next);
      setSpwashiItem('parameters.nodes-input', []);
      reinitSpwashi();
      sayInNodePanel('emptied the canvas and forgot the nodes this page kept');
      recordEffect('node', `emptied ${nodes.length} ${nodes.length === 1 ? 'node' : 'nodes'} and forgot what this page kept`);
    },
  );
}
