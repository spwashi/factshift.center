// The node tool's select and arrange cards, and the undo at its foot.
//
//   select   all · none · opposite · neighbors · region
//            The line under the card's name says what is chosen, in words,
//            in the order it was chosen. Neighbors adds every node one tie
//            away; region adds the region around the selection, one region
//            wider each press (selection-grow.ts).
//   arrange  stay · let go                   where they stand
//            together · row · column · ring  a figure, pinned (arrange.ts)
//            They act on the selection, else on every node, as a pinch
//            resizes what is under it, else the selection, else everything.
//
// Every press says what it did in the foot line, and undo puts back the last
// selection, arrangement or step of a feel, then the one before. The tool's primed act is the
// last press again (tool-primed.ts), so → on the lens after region keeps
// widening, and after neighbors keeps reaching.
import type { FactshiftSimulationNode } from "../../ts/types/global";
import { axisSpan, reflectNodes, scaleNodes, type ReflectionAxis } from "../../ts/simulation/reflection";
import { arrange, inLineOrder, keepPlaces, putBack, type Figure } from "../simulation/arrange";
import { getAllLinks } from "../simulation/edges/data/select";
import { getAllNodes } from "../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, onSelectionChange, setSelection } from "../simulation/selection";
import { widerRegion, withNeighbors } from "../simulation/selection-grow";
import { getSpwashiSimulation, getSpwashiSimulationState } from "../spwashi/simulation-state";
import { ensureSpwashiInterface } from "../spwashi/interface";
import { framedRegionId } from "../modes/spw/tree-place";
import { layoutScale } from "../modes/spw/reading";
import { arrangeStatus, spanStatus } from "./arrange-status";
import { nodeToolPlace } from "./tool-altitude";
import { yieldToFlow } from "./flow-yield";
import { refreshKeystrokeStates } from "./keystroke-states";
import { followNodePanel, isMotionPaused, sayInNodePanel } from "./node-panel";
import { offerTakeBack } from "./tool-undo";

type Undo = { name: string; undo: () => string };
const undos: Undo[] = [];
const KEEP_UNDOS = 24;

const FIGURES: Record<Figure, string> = { together: "together", row: "a row", column: "a column", ring: "a ring" };
const UNDO_NAMES: Record<string, string> = { "a row": "row", "a column": "column", "a ring": "ring" };

const nameOf = (node: FactshiftSimulationNode) => String(node.name ?? node.identity ?? node.id ?? "·");

/** Names in words: "seed, water", or "seed, water, rain and 3 more". */
function names(nodes: FactshiftSimulationNode[], most = 4): string {
  const all = nodes.map(nameOf);
  return all.length <= most ? all.join(", ") : `${all.slice(0, most - 1).join(", ")} and ${all.length - most + 1} more`;
}

const render = () => getSpwashiSimulationState().internalTicker?.();
const pinned = (node: FactshiftSimulationNode) => node.fx != null || Boolean(node.placed);

/** What arrange acts on: the selection, else every node. */
const object = () => [...(getSelectedNodes().length ? getSelectedNodes() : getAllNodes())];

/** Warm the field a little, so loose nodes make room or go home; a paused field stays paused. */
function warm(alpha: number): void {
  if (isMotionPaused()) return;
  const simulation = getSpwashiSimulation();
  simulation.alpha(Math.max(simulation.alpha(), alpha)).restart();
}

const panel = () => document.querySelector<HTMLElement>("#node-panel");

function framedTitle(): string {
  const id = framedRegionId();
  if (!id) return "";
  return (ensureSpwashiInterface().regions ?? []).find(region => region.id === id)?.title || "framed";
}
const button = (action: string) => panel()?.querySelector<HTMLButtonElement>(`[data-action="${action}"]`) ?? null;

function remember(name: string, undo: () => string): void {
  undos.push({ name, undo });
  if (undos.length > KEEP_UNDOS) undos.shift();
}

/** A press on another card that the foot's undo takes back: a feel's step (physics-params.ts). */
export function rememberNodeAct(name: string, undo: () => string): void {
  remember(name, undo);
  syncSoon();
}

/** Choose these nodes; undo chooses again what was chosen before. */
function choose(nodes: FactshiftSimulationNode[], said: string, name: string): void {
  const before = [...getSelectedNodes()];
  setSelection(nodes);
  render();
  refreshKeystrokeStates();
  remember(name, () => {
    // By id, so a redraw between the press and its undo (a layout's step) still finds them.
    const onCanvas = new Map(getAllNodes().map(node => [node.id, node]));
    const again = before.flatMap((node): FactshiftSimulationNode[] => {
      const now = onCanvas.get(node.id);
      return now ? [now] : [];
    });
    setSelection(again);
    render();
    refreshKeystrokeStates();
    return again.length ? `selected again: ${names(again)}` : "none selected again";
  });
  sayInNodePanel(said);
}

const SELECT: Record<string, () => void> = {
  "select-all": () => {
    const all = getAllNodes();
    if (!all.length) return sayInNodePanel("the canvas is empty");
    choose(all, `all: ${names(all)}`, "all");
  },
  "select-none": () => {
    const before = getSelectedNodes();
    if (!before.length) return sayInNodePanel("nothing was selected");
    choose([], `none; was ${names(before)}`, "none");
  },
  "select-opposite": () => {
    const chosen = new Set(getSelectedNodes());
    const rest = getAllNodes().filter(node => !chosen.has(node));
    choose(rest, rest.length ? `opposite: ${names(rest)}` : "opposite: none", "opposite");
  },
  "select-neighbors": () => {
    const before = getSelectedNodes();
    const grown = withNeighbors(before);
    if (grown.length === before.length) return sayInNodePanel(`no ties reach past ${names(before)}`);
    choose(grown, `with neighbors: ${names(grown.slice(before.length))}`, "neighbors");
  },
  "select-region": () => {
    const wider = widerRegion(getSelectedNodes());
    if (!wider) return sayInNodePanel("nothing wider to add");
    choose(wider.nodes, `${wider.name}: ${names(wider.nodes)}`, "region");
  },
};

function stay(): void {
  const nodes = object();
  const kept = keepPlaces(nodes);
  for (const node of nodes) {
    node.placed = true;
    node.fx = node.x;
    node.fy = node.y;
  }
  render();
  remember("stay", () => {
    putBack(kept);
    return `${names(nodes)} as they were`;
  });
  sayInNodePanel(`${names(nodes)} stay where they stand`);
}

function letGo(): void {
  const nodes = object().filter(pinned);
  if (!nodes.length) return sayInNodePanel("none of them were staying");
  const kept = keepPlaces(nodes);
  for (const node of nodes) {
    node.placed = false;
    node.fx = undefined;
    node.fy = undefined;
  }
  warm(0.3);
  remember("let go", () => {
    putBack(kept);
    return `${names(nodes)} back where they stood`;
  });
  sayInNodePanel(`${names(nodes)} let go`);
}

function lay(figure: Figure): void {
  const nodes = inLineOrder(object());
  if (nodes.length < 2) return sayInNodePanel("a figure takes two nodes or more");
  const kept = keepPlaces(nodes);
  arrange(nodes, figure, () => warm(0.08));
  remember(FIGURES[figure], () => {
    putBack(kept, () => warm(0.08));
    return `${FIGURES[figure]} undone: ${names(nodes)} back where they stood`;
  });
  sayInNodePanel(`${FIGURES[figure]}: ${names(nodes)}`);
}

/** Reflect the selection around its own bounds, preserving its pins and the written line. */
function flip(axis: ReflectionAxis): boolean {
  const nodes = object();
  const kept = keepPlaces(nodes);
  const velocities = nodes.map(node => ({ vx: node.vx, vy: node.vy }));
  const result = reflectNodes(nodes, axis);
  if (result === 'too-few') {
    sayInNodePanel("a reflection takes two nodes or more");
    return false;
  }
  if (result === 'unplaced') {
    sayInNodePanel("the nodes are still finding their places");
    return false;
  }
  if (result === 'aligned') {
    sayInNodePanel(axis === 'y' ? "already on the same level" : "already on the same vertical line");
    return false;
  }
  const name = axis === 'y' ? 'flip top to bottom' : 'flip left to right';
  render();
  warm(0.08);
  remember(name, () => {
    putBack(kept, () => {
      nodes.forEach((node, index) => Object.assign(node, velocities[index]));
      warm(0.08);
    });
    return `${name} undone: ${names(nodes)} back where they stood`;
  });
  sayInNodePanel(`${name}: ${names(nodes)}`);
  return true;
}

const SPREAD = 1.25;

/** Scale the same set out from, or in toward, its own middle. Pins stay pins. */
function scale(factor: number): boolean {
  const nodes = object();
  const kept = keepPlaces(nodes);
  const result = scaleNodes(nodes, factor);
  if (result === 'too-few') {
    sayInNodePanel("a scale takes two nodes or more");
    return false;
  }
  if (result === 'unplaced') {
    sayInNodePanel("the nodes are still finding their places");
    return false;
  }
  if (result === 'aligned') {
    sayInNodePanel("already in one place");
    return false;
  }
  const name = factor > 1 ? 'larger' : 'smaller';
  render();
  warm(0.08);
  remember(name, () => {
    putBack(kept, () => warm(0.08));
    return `${name} undone: ${names(nodes)} back where they stood`;
  });
  sayInNodePanel(`${name}: ${names(nodes)}`);
  return true;
}

const ARRANGE: Record<string, () => void | boolean> = {
  "arrange-stay": stay,
  "arrange-let-go": letGo,
  "arrange-together": () => lay("together"),
  "arrange-row": () => lay("row"),
  "arrange-column": () => lay("column"),
  "arrange-ring": () => lay("ring"),
  "arrange-flip-vertical": () => flip('y'),
  "arrange-flip-horizontal": () => flip('x'),
  "arrange-larger": () => scale(SPREAD),
  "arrange-smaller": () => scale(1 / SPREAD),
};

function undo(): string {
  const last = undos.pop();
  const said = last ? last.undo() : "nothing to undo";
  sayInNodePanel(said);
  return said;
}

// A swipe ← on the node tile is the same undo (tool-undo.ts).
offerTakeBack("node", () => {
  const last = undos[undos.length - 1];
  return last ? { name: last.name, act: undo } : null;
});

/** The cards' words and which acts can act now. */
function syncSelectArrange(): void {
  const all = getAllNodes();
  const chosen = getSelectedNodes();
  const nodes = object();
  const root = panel();
  if (!root) return;
  const set = (role: string, text: string) => {
    const element = root.querySelector<HTMLElement>(`[data-role="${role}"]`);
    if (element && element.textContent !== text) element.textContent = text;
  };
  const place = nodeToolPlace({ nodes: all.length, selected: chosen.length, frame: framedTitle() });
  root.dataset.altitude = place.kind;
  set("node-altitude", place.expr);
  set("select-state", all.length ? `selection[${chosen.length}]` : "selection[]");
  set("node-selection", chosen.length ? names(chosen, 6) : "selection[]");
  set("arrange-state", !all.length ? "arrange[]" : `arrange[${nodes.length}]`);
  const placedOk = nodes.length > 1 && nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y));
  const acts = [
    ...(nodes.some(node => !(node.placed && node.fx != null)) ? ["stay"] : []),
    ...(nodes.some(pinned) ? ["let go"] : []),
    ...(nodes.length > 1 ? ["figure"] : []),
    ...(placedOk ? ["scale", "symmetry"] : []),
  ];
  set("arrange-next", arrangeStatus(place.expr, layoutScale(), acts));
  const places = placedOk ? nodes.map(node => ({ x: node.x as number, y: node.y as number })) : [];
  const vertical = Math.round(axisSpan(places, 'y'));
  const horizontal = Math.round(axisSpan(places, 'x'));
  set("arrange-span", placedOk ? spanStatus(vertical, horizontal) : "");
  const span = root.querySelector<HTMLOutputElement>('[data-role="arrange-span"]');
  if (span && placedOk) span.setAttribute('aria-label', `Vertical span ${vertical}; horizontal span ${horizontal}, in canvas units`);
  else span?.removeAttribute('aria-label');
  const able: Record<string, boolean> = {
    "select-all": all.length > 0 && chosen.length < all.length,
    "select-none": chosen.length > 0,
    "select-opposite": all.length > 0,
    "select-neighbors": chosen.length > 0 && getAllLinks().length > 0,
    "select-region": chosen.length > 0 && widerRegion(chosen) !== null,
    "arrange-stay": nodes.some(node => !(node.placed && node.fx != null)),
    "arrange-let-go": nodes.some(pinned),
    "arrange-together": nodes.length > 1,
    "arrange-row": nodes.length > 1,
    "arrange-column": nodes.length > 1,
    "arrange-ring": nodes.length > 1,
    "arrange-flip-vertical": placedOk,
    "arrange-flip-horizontal": placedOk,
    "arrange-larger": placedOk,
    "arrange-smaller": placedOk,
    "node-undo": undos.length > 0,
  };
  for (const [action, can] of Object.entries(able)) {
    const control = button(action);
    if (control && control.disabled === can) control.disabled = !can;
  }
  // Undo names what it puts back: the selection or arrangement before the last.
  const back = button("node-undo");
  const last = undos[undos.length - 1];
  const face = last ? `undo ${UNDO_NAMES[last.name] ?? last.name}` : "undo";
  if (back && back.textContent !== face) back.textContent = face;
  if (back) back.title = last ? `Put back what was before ${last.name}` : "nothing to undo";
}

let queued = false;
function syncSoon(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    syncSelectArrange();
  });
}

let started = false;

export function initNodeSelectArrange(): void {
  const root = panel();
  if (!root || started) return;
  started = true;
  root.addEventListener("click", (event) => {
    const action = (event.target as Element | null)?.closest<HTMLButtonElement>("button[data-action]")?.dataset.action ?? "";
    const act: (() => void | boolean | string) | null = action in SELECT
      ? SELECT[action]
      : action in ARRANGE ? ARRANGE[action] : action === "node-undo" ? undo : null;
    if (!act) return;
    const changed = act();
    syncSelectArrange();
    if (changed === false) return;
    const receipt = root.querySelector<HTMLOutputElement>("[data-role=node-said]")?.textContent?.trim() ?? "";
    if (action in ARRANGE) {
      yieldToFlow({
        consequence: "stage-handoff",
        receipt: receipt ? `@node · ${receipt}` : `@node · ${action}`,
        holdOpen: event.shiftKey,
      });
    } else if (action in SELECT) {
      yieldToFlow({
        consequence: "stage-handoff",
        receipt: receipt ? `@node · ${receipt}` : `@node · ${action}`,
        holdOpen: event.shiftKey,
        iterative: true,
      });
    }
  });
  onSelectionChange(syncSoon);
  followNodePanel(syncSelectArrange);
  syncSelectArrange();
}
