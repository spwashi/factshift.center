// Entering a node opens a page with the node assumed as the frame. The page
// holds the node's own expression as its line: a part as it is written
// (software, or software{code} when it has a body), a word with its mode and
// body (home{software.art.practice}), a scene's, a concept's or a mode's
// inside. A [ ] opens a space to wonder about (creator, 2026-12-17), so it can
// be entered too, open or closed: spwashi[ enters an empty page, and what is
// written there fills the mode and closes it in the parent line. The
// parent line waits in the address (frame-address.ts), and the corner box
// leads back up.
//
// Saving writes the page's line back into the parent line, in the node's
// place: what was added inside the node becomes part of the parent line
// (home{software{code}.art.practice}). Going up without saving leaves the
// parent as it was.
import { editLine, readLineSlots, segmentsOf, writeLineSlots } from './line-anatomy';
import { openFormOf } from './open-forms';
import { getHeldLine } from './held-line';
import { framedBy } from './frame-address';
import { showHeldExpressions } from '../../ui/held-expressions';
import { isAttentionTitle, pushInto } from '../../ui/attention-stage';
import type { FactshiftSimulationNode } from '../../../ts/types/global';

const PLACEHOLDER = '·';
const ENTERABLE = /^(word|mode|scene|concept|part\d+)$/;
// The parent's own place and history stay with the parent.
// A framed ?body= names a place in this page's line, not the entered node's; the parent keeps it in ?in=.
const NOT_CARRIED = new Set(['spw', 'frame', 'in', 'title', 'body']);

export const canEnter = (node: FactshiftSimulationNode): boolean =>
  String(node.id ?? '').startsWith('anatomy:') && ENTERABLE.test(segmentsOf(node.id).at(-1) ?? '');

/** The expression at a node's place in a line. */
function expressionAt(line: string, segments: string[]): string {
  let found = '';
  editLine(line, segments, (target, slots, parts) => {
    const part = /^part(\d+)$/.exec(target);
    if (part) found = parts[Number(part[1])] ?? '';
    else if (target === 'word') found = writeLineSlots({ ...slots, charge: '', scene: '', concept: '' });
    else if (target === 'scene' || target === 'concept' || target === 'mode') found = slots[target];
  });
  return found;
}

/** The line with a node's place holding a new expression. */
function withExpressionAt(line: string, segments: string[], expression: string): string {
  return editLine(line, segments, (target, slots, parts) => {
    const part = /^part(\d+)$/.exec(target);
    if (part) {
      parts[Number(part[1])] = expression;
    } else if (target === 'word') {
      const inner = readLineSlots(expression);
      slots.word = inner.word;
      slots.mode = inner.mode;
      slots.body = inner.body;
      if (inner.scene) slots.scene = inner.scene;
      if (inner.concept) slots.concept = inner.concept;
      if (inner.charge) slots.charge = inner.charge;
    } else if (target === 'scene' || target === 'concept' || target === 'mode') {
      slots[target] = expression;
    }
  });
}

/**
 * A word's [ ] as a place to enter, or null when its word writes none. In the
 * frame reading the mode is the word's frame, not a node of its own, so the
 * word's card offers it (runtime-card.ts); read as particles it is its own node.
 */
export function modeOf(node: FactshiftSimulationNode): FactshiftSimulationNode | null {
  const id = String(node.id ?? '');
  const segments = segmentsOf(id);
  if (!id.startsWith('anatomy:') || segments.at(-1) !== 'word') return null;
  const line = getHeldLine();
  const at = [...segments.slice(0, -1), 'mode'];
  const mode = expressionAt(line, at);
  // A written [ ] can be entered even empty (spwashi[]); an open [ at the
  // line's own level holds nothing yet, and is still there to enter.
  let written = false;
  editLine(line, at, (_target, slots) => { written = Boolean(slots.order?.includes('mode')); });
  const open = segments.length === 1 && openFormOf(line)?.slot === 'mode';
  if (!mode && !written && !open) return null;
  return { id: `anatomy:${at.join(':')}`, name: `[${mode || '…'}${open ? '' : ']'}` } as FactshiftSimulationNode;
}

/** Go into a node: a page of its own, the node as its frame. */
export function enterNode(node: FactshiftSimulationNode): void {
  const segments = segmentsOf(node.id);
  const here = new URL(window.location.href);
  const next = new URL(window.location.href);
  next.search = '';
  const expression = expressionAt(getHeldLine(), segments) || PLACEHOLDER;
  next.searchParams.set('spw', expression);
  here.searchParams.forEach((value, key) => {
    if (!NOT_CARRIED.has(key)) next.searchParams.set(key, value);
  });
  next.searchParams.set('frame', segments.join(':'));
  next.searchParams.set('in', here.searchParams.toString());
  const go = () => window.location.assign(next.toString());
  // Entering attention.productions is a shot of its own: the iris closes on the node first (attention-stage.ts).
  if (isAttentionTitle(expression)) pushInto(String(node.id ?? ''), go);
  else go();
}

/**
 * Write this page's line into its parent line, in the entered node's place,
 * and keep the new parent in the address. Returns the parent line as it now
 * reads, or null on a page that was not entered (or with nothing to write).
 */
export function saveIntoFrame(): string | null {
  const framed = framedBy();
  const line = getHeldLine();
  if (!framed || !line || line === PLACEHOLDER) return null;
  const parentLine = framed.parent.get('spw') ?? '';
  const next = withExpressionAt(parentLine, framed.segments, line);
  framed.parent.set('spw', next);
  const url = new URL(window.location.href);
  url.searchParams.set('in', framed.parent.toString());
  history.replaceState(history.state, '', url);
  // The corner box's way up now leads to the parent as saved.
  showHeldExpressions([line]);
  return next;
}

/** The parent line's word, for saying where a save went. */
export function frameParentName(): string {
  const parent = framedBy()?.parent.get('spw') ?? '';
  return readLineSlots(parent).word || parent;
}
