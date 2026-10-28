// A node's verbs, around the node. Hold a node and its verbs open in a ring,
// each always in the same direction, so a hand learns them: up grows, down
// shrinks, left links, right steps the color, up-right raises, down-right
// spins, down-left removes, up-left selects. Slide toward one and let go to
// act; let go in the middle and the ring stays, to be tapped; tap anywhere
// else and it closes.

export type NodeVerb = 'grow' | 'z' | 'colorindex' | 'spin' | 'shrink' | 'prune' | 'hyperlink' | 'select';

export const NODE_VERBS: ReadonlyArray<{ verb: NodeVerb; label: string; angle: number }> = Object.freeze([
  { verb: 'grow', label: 'grow', angle: -90 },
  { verb: 'z', label: 'raise', angle: -45 },
  { verb: 'colorindex', label: 'color', angle: 0 },
  { verb: 'spin', label: 'spin', angle: 45 },
  { verb: 'shrink', label: 'shrink', angle: 90 },
  { verb: 'prune', label: 'remove', angle: 135 },
  { verb: 'hyperlink', label: 'link', angle: 180 },
  { verb: 'select', label: 'select', angle: -135 },
]);

const RADIUS = 88;
const DEAD_ZONE = 22;
const EDGE = 8;

let ring: HTMLElement | null = null;
let center = { x: 0, y: 0 };
let lit: NodeVerb | '' = '';
let choose: ((verb: NodeVerb) => void) | null = null;

/** The verb a point lands on: the nearest direction, past the middle. */
export function verbAt(dx: number, dy: number): NodeVerb | '' {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return '';
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  let best: NodeVerb | '' = '';
  let bestGap = Infinity;
  for (const { verb, angle: at } of NODE_VERBS) {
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

export function openVerbRing(name: string, at: { x: number; y: number }, onChoose: (verb: NodeVerb) => void, described = name): void {
  closeVerbRing();
  const reach = RADIUS + 30;
  center = {
    x: Math.min(Math.max(at.x, reach + EDGE), window.innerWidth - reach - EDGE),
    y: Math.min(Math.max(at.y, reach + EDGE), window.innerHeight - reach - EDGE),
  };
  choose = onChoose;
  lit = '';
  ring = document.body.appendChild(document.createElement('div'));
  ring.id = 'verb-ring';
  ring.setAttribute('role', 'group');
  ring.setAttribute('aria-label', `Verbs for ${described}`);
  ring.style.left = `${center.x}px`;
  ring.style.top = `${center.y}px`;
  const label = ring.appendChild(document.createElement('span'));
  label.className = 'verb-ring-name';
  label.textContent = name;
  for (const { verb, label: word, angle } of NODE_VERBS) {
    const button = ring.appendChild(document.createElement('button'));
    button.type = 'button';
    button.dataset.verb = verb;
    button.textContent = word;
    const radians = (angle * Math.PI) / 180;
    button.style.left = `${Math.cos(radians) * RADIUS}px`;
    button.style.top = `${Math.sin(radians) * RADIUS}px`;
    button.addEventListener('click', () => {
      const act = choose;
      closeVerbRing();
      act?.(verb);
    });
  }
  setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
}

/** Follow the finger: light the verb it points toward. */
export function trackVerbRing(clientX: number, clientY: number): NodeVerb | '' {
  if (!ring) return '';
  lit = verbAt(clientX - center.x, clientY - center.y);
  for (const button of ring.querySelectorAll<HTMLElement>('button')) {
    button.toggleAttribute('data-lit', button.dataset.verb === lit);
  }
  return lit;
}

/** Let go: the lit verb, closing the ring; or nothing, leaving it open to tap. */
export function releaseVerbRing(): NodeVerb | '' {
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
}
