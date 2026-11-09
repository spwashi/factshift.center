import { OPERATORS } from "../../modes/spw/operators";

const OPERATOR_NAME = new Map<string, string>(OPERATORS.map(op => [op.sigil, op.name]));

// A node's verbs, around the node. Hold a node and its verbs open in a ring,
// each always in the same direction, so a hand learns them: up grows, down
// shrinks, left links, right steps the color, up-right raises, down-right
// spins, down-left removes, up-left selects. Slide toward one and let go to
// act; let go in the middle and the ring stays, to be tapped; tap anywhere
// else and it closes. A verb that takes an amount (grow, shrink) takes more
// the farther past the ring the finger goes, and says how much.

export type NodeVerb = 'grow' | 'z' | 'colorindex' | 'spin' | 'shrink' | 'prune' | 'hyperlink' | 'select' | 'link' | 'link-selection'
  // A node of the held line (line-verbs.ts). charge scales by reach; operator
  // and lift are the name's or the concept's own act.
  | 'drop' | 'earlier' | 'later' | 'turn' | 'rename' | 'mark' | 'charge' | 'operator' | 'lift';

export interface RingVerb<V extends string = string> { verb: V; label: string; angle: number }

export const NODE_VERBS: ReadonlyArray<RingVerb<NodeVerb>> = Object.freeze([
  { verb: 'grow', label: 'grow', angle: -90 },
  { verb: 'z', label: 'raise', angle: -45 },
  { verb: 'colorindex', label: 'color', angle: 0 },
  { verb: 'spin', label: 'spin', angle: 45 },
  { verb: 'shrink', label: 'shrink', angle: 90 },
  { verb: 'prune', label: 'remove', angle: 135 },
  // Link: the selection, in a row (circle.ts). Opening a node's page (the
  // hyperlink superpower) is the tool palette's, not the ring's.
  { verb: 'link', label: 'link', angle: 180 },
  { verb: 'select', label: 'select', angle: -135 },
]);

const RADIUS = 88;
const DEAD_ZONE = 22;
const EDGE = 8;

let ring: HTMLElement | null = null;
let center = { x: 0, y: 0 };
let lit = '';
let choose: ((verb: string) => void) | null = null;
let verbs: ReadonlyArray<RingVerb> = NODE_VERBS;
// The ring opens under a finger; the click that ends that touch must not
// land on whatever ring item is under it. Items answer a touch begun after.
let armed = false;

/** The verb a point lands on: the nearest direction, past the middle. */
export function verbAt(dx: number, dy: number, among: ReadonlyArray<RingVerb> = verbs): string {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return '';
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  let best = '';
  let bestGap = Infinity;
  for (const { verb, angle: at } of among) {
    const gap = Math.abs(((angle - at + 540) % 360) - 180);
    if (gap < bestGap) {
      bestGap = gap;
      best = verb;
    }
  }
  return best;
}

function onOutside(event: PointerEvent): void {
  if (ring && !ring.contains(event.target as Node)) closeVerbRing();
}

export function isVerbRingOpen(): boolean {
  return Boolean(ring);
}

export function openVerbRing<V extends string>(
  name: string,
  at: { x: number; y: number },
  onChoose: (verb: V) => void,
  described = name,
  { list = NODE_VERBS as unknown as ReadonlyArray<RingVerb<V>>, onName }: { list?: ReadonlyArray<RingVerb<V>>; onName?: () => void } = {},
): void {
  closeVerbRing();
  const reach = RADIUS + 30;
  center = {
    x: Math.min(Math.max(at.x, reach + EDGE), window.innerWidth - reach - EDGE),
    y: Math.min(Math.max(at.y, reach + EDGE), window.innerHeight - reach - EDGE),
  };
  choose = onChoose as (verb: string) => void;
  verbs = list;
  lit = '';
  armed = false;
  ring = document.body.appendChild(document.createElement('div'));
  ring.id = 'verb-ring';
  ring.addEventListener('pointerdown', () => {
    armed = true;
  }, true);
  ring.setAttribute('role', 'group');
  ring.setAttribute('aria-label', `Verbs for ${described}`);
  ring.style.left = `${center.x}px`;
  ring.style.top = `${center.y}px`;
  // The name at the center. Tapped, it renames the node.
  const label = ring.appendChild(document.createElement(onName ? 'button' : 'span'));
  label.className = 'verb-ring-name';
  label.textContent = name;
  if (onName && label instanceof HTMLButtonElement) {
    label.type = 'button';
    label.title = name;
    label.setAttribute('aria-label', 'rename');
    label.addEventListener('click', () => {
      if (!armed) return;
      closeVerbRing();
      onName();
    });
  }
  for (const { verb, label: word, angle } of verbs) {
    const button = ring.appendChild(document.createElement('button'));
    button.type = 'button';
    button.dataset.verb = verb;
    button.textContent = word;
    button.setAttribute('aria-label', OPERATOR_NAME.get(word) ?? word);
    const radians = (angle * Math.PI) / 180;
    button.style.left = `${Math.cos(radians) * RADIUS}px`;
    button.style.top = `${Math.sin(radians) * RADIUS}px`;
    button.addEventListener('click', () => {
      if (!armed) return;
      const act = choose;
      closeVerbRing();
      act?.(verb);
    });
  }
  setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
}

/** Follow the finger: light the verb it points toward. */
export function trackVerbRing(clientX: number, clientY: number): string {
  if (!ring) return '';
  lit = verbAt(clientX - center.x, clientY - center.y);
  for (const button of ring.querySelectorAll<HTMLElement>('button')) {
    button.toggleAttribute('data-lit', button.dataset.verb === lit);
  }
  return lit;
}

/** How far past the ring the finger reaches, for a verb that takes an amount. */
export function reachPastRing(clientX: number, clientY: number): number {
  return Math.max(0, Math.hypot(clientX - center.x, clientY - center.y) - RADIUS);
}

/** Say on a verb's button the amount it will take ("grow ×1.4"); empty clears. */
export function sayAmount(verb: string, amount: string): void {
  for (const button of ring?.querySelectorAll<HTMLElement>('button[data-verb]') ?? []) {
    const word = verbs.find(each => each.verb === button.dataset.verb)?.label ?? '';
    button.textContent = button.dataset.verb === verb && amount ? `${word} ${amount}` : word;
  }
}

/** Let go: the lit verb, closing the ring; or nothing, leaving it open to tap. */
export function releaseVerbRing(): string {
  const verb = lit;
  if (verb) closeVerbRing();
  return verb;
}

export function closeVerbRing(): void {
  document.removeEventListener('pointerdown', onOutside, true);
  ring?.remove();
  ring = null;
  lit = '';
  choose = null;
  verbs = NODE_VERBS;
}
