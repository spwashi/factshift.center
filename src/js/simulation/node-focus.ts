import { getAllNodes } from "./nodes/data/selectors/multiple";
import { toggleNodeSelection } from "./selection";
import { handleCircleInteraction } from "./nodes/handling/circle";
import { bodyPathOf } from "../modes/spw/brace-folds";
import { foldHeldBody } from "../modes/spw/held-line";
import { ensureSpwashiInterface } from "../spwashi/interface";
import type { FactshiftSimulationNode } from "../../ts/types/global";

// ── node keyboard focus ─────────────────────────────────────────
// Tracks which simulation node has keyboard focus.
// Tab/Shift+Tab cycles through nodes; arrow keys nudge position;
// Enter/Space activates the superpower on the focused node.

let focusedIndex = -1;
const NUDGE_PX = 5;
const IMPULSE_STRENGTH = 15;

// The focused node is the one whose group holds focus now. Once focus has moved
// to a button or a field, Enter, Space and the arrows are theirs again.
function getFocusedNode(): FactshiftSimulationNode | null {
  const active = document.activeElement;
  const group = active instanceof Element ? active.closest('g.node-group') : null;
  if (!group) return null;
  const id = group.getAttribute('data-node-id');
  const nodes = getAllNodes();
  const index = nodes.findIndex(node => String(node.id) === id);
  if (index < 0) return null;
  focusedIndex = index;
  return nodes[index];
}

function applyFocusRing(node: FactshiftSimulationNode | null): void {
  // Remove previous focus ring
  const prev = document.querySelector('g.node-group[data-kb-focus]');
  prev?.removeAttribute('data-kb-focus');

  if (!node) return;

  // Find the SVG group for this node by data-node-id
  const id = node.id;
  if (id == null) return;
  const el = document.querySelector(`g.node-group[data-node-id="${id}"]`);
  if (el) {
    el.setAttribute('data-kb-focus', '');
    (el as SVGGElement).focus({ preventScroll: true });
  }
}

export function focusNextNode(): void {
  const nodes = getAllNodes();
  if (nodes.length === 0) return;
  focusedIndex = (focusedIndex + 1) % nodes.length;
  applyFocusRing(nodes[focusedIndex]);
}

export function focusPrevNode(): void {
  const nodes = getAllNodes();
  if (nodes.length === 0) return;
  focusedIndex = (focusedIndex - 1 + nodes.length) % nodes.length;
  applyFocusRing(nodes[focusedIndex]);
}

/** Nudge the focused node by (dx, dy). pin=false → velocity impulse; pin=true → position pin. */
export function nudgeFocusedNode(dx: number, dy: number, pin = false): boolean {
  const node = getFocusedNode();
  if (!node) return false;

  // A node told to stay moves its pin and stays: a push would let it go
  // unasked, and only let go (node-select-arrange.ts) has an undo for that.
  if (pin || node.fx != null || node.fy != null) {
    node.fx = (node.fx ?? node.x ?? 0) + dx * NUDGE_PX;
    node.fy = (node.fy ?? node.y ?? 0) + dy * NUDGE_PX;
    node.x = node.fx;
    node.y = node.fy;
  } else {
    node.vx = (node.vx ?? 0) + dx * IMPULSE_STRENGTH;
    node.vy = (node.vy ?? 0) + dy * IMPULSE_STRENGTH;
    node.fx = undefined;
    node.fy = undefined;
  }
  return true;
}

/** Activate the superpower on the focused node. Returns true if handled. */
export function activateFocusedNode(): boolean {
  const node = getFocusedNode();
  if (!node) return false;

  // Synthesize a keyboard event for the interaction handler
  const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true });
  handleCircleInteraction(event, node);
  return true;
}

/**
 * { on a focused word, or on a body folded to its braces, folds that body to
 * its braces as written or opens it (brace-folds.ts): the keyboard's way to
 * the tap on a body's title. Returns true if the node holds a body.
 */
export function foldFocusedNode(): boolean {
  const node = getFocusedNode();
  const path = node ? bodyPathOf(String(node.id ?? '')) : null;
  if (path === null) return false;
  const body = (ensureSpwashiInterface().regions ?? []).find(region => region.id === `${path}:definition` && region.fold);
  if (!body?.fold) return false;
  foldHeldBody(path, body.fold.word);
  requestAnimationFrame(() => {
    // The literal and the word trade places as the body folds and opens; focus follows to the word.
    const word = getAllNodes().find(each => String(each.id) === `${path}:word`);
    if (word) applyFocusRing(word);
  });
  return true;
}

/** Clear keyboard focus (e.g. on Escape). */
export function clearNodeFocus(): void {
  focusedIndex = -1;
  applyFocusRing(null);
}
