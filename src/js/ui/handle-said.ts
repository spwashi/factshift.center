// A short note beside the handle, for a press whose tool has closed behind it
// (a reflex): what it did, for a moment, then gone. It sits past the lens on
// the side the lens opens toward, so it covers neither the handle nor the
// lens, and the page never reflows for it. The hold is ephemeral.ts.
//
// Words are for what nothing on screen shows. When a landmark already shows
// the result (the node that acted, the body the camera framed, the hash), the
// landmark answers: it is lit for the same hold, and the sentence goes to the
// live region only, so a screen reader still hears it. Each kind of landmark
// shows the words beside the handle the first TAUGHT times it answers in this
// browser, and is trusted after that.
import { expire } from './ephemeral';
import { boundDatum } from '../util/bound-datum';

let note: HTMLOutputElement | null = null;
let hide: ReturnType<typeof setTimeout> | undefined;

const TAUGHT = 2;
const TAUGHT_KEY = 'factshift.landmarks-taught';
const lit = new WeakMap<Element, ReturnType<typeof setTimeout>>();

/** What already shows an act's result, and which kind of landmark it is (node, body, hash, mode). */
export interface Landmark {
  at: Element | null | undefined;
  kind: string;
}

/** Whether a kind's words have been shown TAUGHT times in this browser; each call that answers false counts one showing. */
export function taught(kind: string): boolean {
  try {
    const counts = JSON.parse(localStorage.getItem(TAUGHT_KEY) || '{}') as Record<string, number>;
    const seen = counts[kind] ?? 0;
    if (seen >= TAUGHT) return true;
    counts[kind] = seen + 1;
    localStorage.setItem(TAUGHT_KEY, JSON.stringify(counts));
    return false;
  } catch {
    return false;
  }
}

/**
 * Light a landmark for the hold. True when it carries the act alone: it is on
 * screen and its kind has been taught, so the words stay in the live region.
 */
export function landmarkAnswers(landmark: Landmark | undefined): boolean {
  const el = landmark?.at;
  if (!el?.isConnected) return false;
  const box = el.getBoundingClientRect();
  if (!box.width || !box.height || box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) return false;
  el.setAttribute('data-said', landmark!.kind);
  clearTimeout(lit.get(el));
  lit.set(el, expire(() => el.removeAttribute('data-said')));
  return taught(landmark!.kind);
}

/** A node's group on the stage, by its id. */
export const nodeLandmark = (id: unknown): Element | null =>
  id === undefined || id === null ? null : document.querySelector(`g.node-group[data-node-id="${CSS.escape(String(id))}"]`);

/** A region's group on the stage, by its id (regions carry their data, not an attribute). */
export function regionLandmark(id: unknown): Element | null {
  for (const group of document.querySelectorAll('g.region-group')) {
    if (boundDatum<{ id?: unknown }>(group)?.id === id) return group;
  }
  return null;
}

export function sayNearHandle(text: string, landmark?: Landmark): void {
  if (!note?.isConnected) {
    note = document.body.appendChild(document.createElement('output'));
    note.id = 'handle-said';
    note.setAttribute('aria-live', 'polite');
  }
  note.textContent = text;
  note.toggleAttribute('data-quiet', landmarkAnswers(landmark));
  note.dataset.shown = '';
  clearTimeout(hide);
  hide = expire(() => {
    if (note) delete note.dataset.shown;
  });
}
