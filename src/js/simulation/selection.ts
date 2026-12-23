import type { FactshiftSimulationNode } from "../../ts/types/global";
import { renderSpwSelectionContext } from "../../ts/spw/session-context";
import { replaceSpwashiSelectedNodes } from "../spwashi/editor-state";
import {
  reheatSimulationForInteraction,
  restoreSimulationAfterInteraction,
  warmForSelection,
} from "./forces";
import { selectNodesInRect } from "./nodes/data/selectors/multiple";
import { getNodeCollection } from "./nodes/management/collection";
import { writtenOrder } from "./written-order";
import { tickSpwashi } from "../spwashi/simulation-state";

// ── selection state ──────────────────────────────────────────────

const selectionState = {
  ids: new Set<NonNullable<FactshiftSimulationNode["id"]>>(),
  nodes: [] as FactshiftSimulationNode[],
  rectElement: null as SVGRectElement | null,
  rectStart: { x: 0, y: 0 },
  dragging: false,
  dragOrigin: { x: 0, y: 0 },
};

function selectedNodeIds(
  nodes: FactshiftSimulationNode[],
): Set<NonNullable<FactshiftSimulationNode["id"]>> {
  const ids = new Set<NonNullable<FactshiftSimulationNode["id"]>>();
  for (const node of nodes) {
    if (node.id !== undefined && node.id !== null && node.id !== '') {
      ids.add(node.id);
    }
  }
  return ids;
}

// Who follows the selection: the node tool's select card says it in words.
const selectionListeners = new Set<(nodes: FactshiftSimulationNode[]) => void>();
const MAX_SELECTION_HISTORY = 12;
const selectionHistory: FactshiftSimulationNode[][] = [];
let restoringHistory = false;

/** Follow the selection: called with the nodes selected, in the order they were chosen. */
export function onSelectionChange(listener: (nodes: FactshiftSimulationNode[]) => void): () => void {
  selectionListeners.add(listener);
  return () => selectionListeners.delete(listener);
}

// A pick is drawn at once, also while nothing on the canvas moves.
let picked = 0;
function drawPick(): void {
  cancelAnimationFrame(picked);
  picked = requestAnimationFrame(() => tickSpwashi());
}

function replaceSelection(nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  const previous = selectionState.nodes;
  const changed = nodes.length !== previous.length || nodes.some((node, index) => node !== previous[index]);
  if (changed && !restoringHistory && previous.length > 0 && nodes.length > 0) {
    selectionHistory.push([...previous]);
    if (selectionHistory.length > MAX_SELECTION_HISTORY) selectionHistory.shift();
  }
  selectionState.nodes = nodes;
  if (changed && !selectionState.dragging) warmForSelection();
  if (changed) drawPick();
  replaceSpwashiSelectedNodes([...nodes]);
  renderSpwSelectionContext(nodes);
  for (const listener of selectionListeners) listener(nodes);
  return nodes;
}

export function canUndoSelection(): boolean {
  return selectionHistory.length > 0;
}

export function undoSelection(): FactshiftSimulationNode[] | null {
  const onCanvas = new Set(getNodeCollection());
  while (selectionHistory.length > 0) {
    const prev = selectionHistory.pop()!.filter(node => onCanvas.has(node));
    if (prev.length > 0) {
      restoringHistory = true;
      try {
        setSelection(prev);
      } finally {
        restoringHistory = false;
      }
      return prev;
    }
  }
  return null;
}

/** Cycle selection along canvas nodes relative to the active anchor, in the order the line is written. */
export function stepSelection(by: -1 | 1): FactshiftSimulationNode | null {
  const all = writtenOrder(getNodeCollection());
  if (!all.length) return null;
  const anchor = selectionState.nodes[0];
  const currentIdx = anchor ? all.indexOf(anchor) : -1;
  const nextIdx = currentIdx < 0
    ? (by > 0 ? 0 : all.length - 1)
    : (currentIdx + by + all.length) % all.length;
  const next = all[nextIdx];
  if (!next) return null;
  restoringHistory = true;
  try {
    setSelection([next]);
  } finally {
    restoringHistory = false;
  }
  return next;
}

export function reconcileSelection(
  nodes: FactshiftSimulationNode[] = getNodeCollection(),
): FactshiftSimulationNode[] {
  const liveNodes: FactshiftSimulationNode[] = [];
  const liveIds = new Set<NonNullable<FactshiftSimulationNode["id"]>>();

  for (const node of nodes) {
    const nodeId = node.id;
    const selected = nodeId !== undefined && nodeId !== null && selectionState.ids.has(nodeId);
    node.selected = selected;
    if (selected) {
      liveNodes.push(node);
      liveIds.add(nodeId);
    }
  }

  for (const id of Array.from(selectionState.ids)) {
    if (!liveIds.has(id)) {
      selectionState.ids.delete(id);
    }
  }

  return replaceSelection(liveNodes);
}

export function getSelectedNodes(): FactshiftSimulationNode[] {
  return selectionState.nodes;
}

export function clearSelection(): void {
  for (const node of selectionState.nodes) {
    node.selected = false;
  }
  selectionState.ids.clear();
  selectionHistory.length = 0;
  replaceSelection([]);
}

export function setSelection(nodes: FactshiftSimulationNode[]): void {
  for (const node of selectionState.nodes) {
    node.selected = false;
  }
  selectionState.ids = selectedNodeIds(nodes);
  const nextNodes = nodes.filter((node, index) => {
    const nodeId = node.id;
    if (nodeId === undefined || nodeId === null || nodeId === '') {
      return nodes.indexOf(node) === index;
    }
    return nodes.findIndex(candidate => candidate.id === nodeId) === index;
  });
  for (const node of nodes) {
    node.selected = true;
  }
  replaceSelection(nextNodes);
}

export function isNodeSelected(node: FactshiftSimulationNode): boolean {
  if (node.id !== undefined && node.id !== null) {
    return selectionState.ids.has(node.id);
  }
  return selectionState.nodes.includes(node);
}

export function toggleNodeSelection(node: FactshiftSimulationNode): void {
  const nodeId = node.id;
  if (nodeId !== undefined && nodeId !== null && nodeId !== '') {
    if (selectionState.ids.has(nodeId)) {
      selectionState.ids.delete(nodeId);
      node.selected = false;
      replaceSelection(selectionState.nodes.filter(n => n.id !== nodeId));
      return;
    }

    selectionState.ids.add(nodeId);
    node.selected = true;
    replaceSelection([...selectionState.nodes, node]);
    return;
  }

  if (selectionState.nodes.includes(node)) {
    selectionState.nodes = selectionState.nodes.filter(n => n !== node);
    node.selected = false;
  } else {
    selectionState.nodes.push(node);
    node.selected = true;
  }
  replaceSelection([...selectionState.nodes]);
}

// ── rectangle selection ──────────────────────────────────────────

function stageContent(svg: SVGSVGElement): SVGGraphicsElement {
  return svg.querySelector<SVGGElement>('.simulation-content') ?? svg;
}

export function createSelectionRect(svg: SVGSVGElement): SVGRectElement {
  const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  rect.classList.add("selection-rect");
  stageContent(svg).appendChild(rect);
  selectionState.rectElement = rect;
  return rect;
}

export function removeSelectionRect(): void {
  selectionState.rectElement?.remove();
  selectionState.rectElement = null;
}

function projectPoint(x: number, y: number, inverse: DOMMatrix | undefined): { x: number; y: number } {
  if (!inverse) return { x, y };
  const projected = new DOMPoint(x, y).matrixTransform(inverse);
  return { x: projected.x, y: projected.y };
}

export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } {
  // The stage's content may be zoomed and panned (pinch.ts): read its own CTM.
  return projectPoint(clientX, clientY, stageContent(svg).getScreenCTM()?.inverse());
}

function rectBounds(svg: SVGSVGElement, e: MouseEvent) {
  // Both corners use the current inverse, even if the camera moves during a drag.
  const inverse = stageContent(svg).getScreenCTM()?.inverse();
  const start = selectionState.rectStart;
  const from = projectPoint(start.x, start.y, inverse);
  const to = projectPoint(e.clientX, e.clientY, inverse);
  return {
    x: Math.min(from.x, to.x),
    y: Math.min(from.y, to.y),
    width: Math.abs(from.x - to.x),
    height: Math.abs(from.y - to.y),
  };
}

export function beginRectSelection(svg: SVGSVGElement, e: MouseEvent): void {
  selectionState.rectStart = { x: e.clientX, y: e.clientY };
  createSelectionRect(svg);
  updateRectSelection(svg, e);
}

export function updateRectSelection(svg: SVGSVGElement, e: MouseEvent): void {
  const rect = selectionState.rectElement;
  if (!rect) return;

  const { x, y, width, height } = rectBounds(svg, e);
  rect.setAttribute("x", String(x));
  rect.setAttribute("y", String(y));
  rect.setAttribute("width", String(width));
  rect.setAttribute("height", String(height));
}

export function finishRectSelection(svg: SVGSVGElement, e: MouseEvent): boolean {
  if (!selectionState.rectElement) return false;
  removeSelectionRect();

  // Ignore tiny accidental drags at any magnification.
  const { x, y } = selectionState.rectStart;
  if (Math.abs(e.clientX - x) < 4 && Math.abs(e.clientY - y) < 4) {
    if (!e.shiftKey) clearSelection();
    return false;
  }

  const hits = selectNodesInRect(rectBounds(svg, e));

  if (e.shiftKey) {
    // additive selection
    const combined = new Set(selectionState.nodes);
    for (const n of hits) combined.add(n);
    setSelection(Array.from(combined));
  } else {
    setSelection(hits);
  }
  return true;
}

// ── group drag ───────────────────────────────────────────────────

export function beginGroupDrag(e: MouseEvent, svg: SVGSVGElement): void {
  const pt = svgPoint(svg, e.clientX, e.clientY);
  reheatSimulationForInteraction();
  selectionState.dragging = true;
  selectionState.dragOrigin.x = pt.x;
  selectionState.dragOrigin.y = pt.y;

  // pin all selected nodes at their current positions
  for (const node of selectionState.nodes) {
    node.fx = node.x;
    node.fy = node.y;
  }
}

let groupDragVx = 0, groupDragVy = 0;

export function updateGroupDrag(e: MouseEvent, svg: SVGSVGElement): void {
  if (!selectionState.dragging) return;

  const pt = svgPoint(svg, e.clientX, e.clientY);
  const dx = pt.x - selectionState.dragOrigin.x;
  const dy = pt.y - selectionState.dragOrigin.y;
  selectionState.dragOrigin.x = pt.x;
  selectionState.dragOrigin.y = pt.y;

  // EMA velocity tracking
  groupDragVx = 0.3 * dx + 0.7 * groupDragVx;
  groupDragVy = 0.3 * dy + 0.7 * groupDragVy;

  for (const node of selectionState.nodes) {
    node.fx = (node.fx ?? node.x ?? 0) + dx;
    node.fy = (node.fy ?? node.y ?? 0) + dy;
    node.x = node.fx;
    node.y = node.fy;
  }
}

export function endGroupDrag(e?: MouseEvent): void {
  if (!selectionState.dragging) return;
  selectionState.dragging = false;
  restoreSimulationAfterInteraction();

  if (!e?.shiftKey) {
    // Release and apply momentum; a node a hand or a word's pin placed keeps its place, moved with the group.
    for (const node of selectionState.nodes) {
      if (node.placed || node.wordPin) continue;
      node.fx = undefined;
      node.fy = undefined;
      node.vx = groupDragVx;
      node.vy = groupDragVy;
    }
  }

  groupDragVx = 0;
  groupDragVy = 0;
  tickSpwashi();
}

export function isGroupDragging(): boolean {
  return selectionState.dragging;
}

// ── hit test: is a point inside any selected node? ───────────────

export function hitTestSelected(svg: SVGSVGElement, e: MouseEvent): boolean {
  const pt = svgPoint(svg, e.clientX, e.clientY);
  for (const node of selectionState.nodes) {
    const nx = node.x ?? 0;
    const ny = node.y ?? 0;
    const r = node.r ?? 5;
    const dx = pt.x - nx;
    const dy = pt.y - ny;
    if (dx * dx + dy * dy <= r * r) {
      return true;
    }
  }
  return false;
}
