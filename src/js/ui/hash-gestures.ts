// The hash (#title-md5) is the page's identity: the title's md5, which also
// keys the page's kept frames. It takes swipes, each answered by a toast
// beside it, and a hold shows its compass:
//
//   tap          open its page (the link it always was)
//   ← →          the later or the earlier line this browser held
//   ↑            copy a link to this page
//   ↓            keep this page as a frame (stage/frame.ts)
//
// The lines held are kept in this browser, the most recent last.
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { registerGestureKinds } from './gesture-found';
import { getHeldLine, onHeldLine, setHeldLine } from '../modes/spw/held-line';
import { listFrames, loadFrame, saveFrame } from '../../ts/stage/frame';

const KEY = 'factshift.lines';
const LIMIT = 16;
const SHOW_MS = 2400;

let lines: string[] = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(kept) ? kept.filter((each): each is string => typeof each === 'string').slice(-LIMIT) : [];
  } catch {
    return [];
  }
})();
let at = lines.length - 1;
let stepping = false;

function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // A private window keeps nothing; the lines hold for this visit.
  }
}

let toast: HTMLOutputElement | null = null;
let hide: ReturnType<typeof setTimeout> | undefined;

/** A short note beside the hash: what a swipe on it did. */
function say(text: string): void {
  if (!toast?.isConnected) {
    toast = document.body.appendChild(document.createElement('output'));
    toast.id = 'hash-said';
    toast.setAttribute('aria-live', 'polite');
  }
  const hash = document.querySelector('#title-md5')?.getBoundingClientRect();
  if (hash) {
    // Above the hash, held on screen.
    toast.style.setProperty('--hash-x', `${Math.min(Math.max(hash.left + hash.width / 2, 120), innerWidth - 120)}px`);
    toast.style.setProperty('--hash-y', `${Math.max(hash.top - 6, 40)}px`);
  }
  toast.textContent = text;
  toast.dataset.shown = '';
  clearTimeout(hide);
  hide = setTimeout(() => {
    if (toast) delete toast.dataset.shown;
  }, SHOW_MS);
}

const short = (line: string) => (line.length > 34 ? `${line.slice(0, 33)}…` : line);
const hashText = () => document.querySelector('#title-md5')?.textContent?.trim() || 'this page';

/** Step through the lines this browser held: -1 the earlier, +1 the later (the hash's ← →, the frame's). */
export function stepLines(by: number): void {
  if (!lines.length) {
    say('no lines held yet');
    return;
  }
  const to = at + by;
  if (to < 0 || to >= lines.length) {
    say(to < 0 ? 'the earliest line kept' : 'the latest line kept');
    return;
  }
  at = to;
  stepping = true;
  setHeldLine(lines[at]);
  stepping = false;
  say(`${by < 0 ? '←' : '→'} ${short(lines[at])} · ${at + 1} of ${lines.length}`);
}

export function initHashGestures(): void {
  const hash = document.querySelector<HTMLElement>('#title-md5');
  if (!hash || hash.dataset.gestures) return;
  hash.dataset.gestures = '';

  // Every line held is kept, once, the most recent last; stepping does not reorder them.
  const held = getHeldLine();
  if (held && lines[lines.length - 1] !== held) {
    lines = [...lines.filter(each => each !== held), held].slice(-LIMIT);
    at = lines.length - 1;
    keep();
  }
  onHeldLine(line => {
    if (stepping || !line) return;
    lines = [...lines.filter(each => each !== line), line].slice(-LIMIT);
    at = lines.length - 1;
    keep();
  });

  const map: GestureMap = {
    surface: 'hash',
    tap: () => 'its page',
    swipe: {
      right: { name: () => (at > 0 ? 'earlier line' : ''), act: () => stepLines(-1) },
      left: { name: () => (at < lines.length - 1 ? 'later line' : ''), act: () => stepLines(1) },
      up: {
        name: () => 'copy link',
        act: () => {
          const link = window.location.href;
          navigator.clipboard?.writeText(link)
            .then(() => say(`link copied · ${hashText()}`))
            .catch(() => say('copy refused; the address bar has the link'));
        },
      },
      down: {
        name: () => 'keep frame',
        act: () => {
          saveFrame(`kept ${new Date().toISOString()}`);
          const count = listFrames().length;
          say(`kept · ${count} frame${count === 1 ? '' : 's'} under ${hashText()}`);
        },
      },
    },
  };
  attachGestures(hash, map);
  registerGestureKinds(gestureKinds(map));
}

/** Whether there is an earlier (-1) or a later (+1) line to step to. */
export const canStepLines = (by: number): boolean => (by < 0 ? at > 0 : at < lines.length - 1);

/** The line a step would land on, unshortened; empty when the step has nowhere to go. */
export function peekLine(by: number): string {
  const to = at + by;
  return to >= 0 && to < lines.length ? lines[to] : "";
}

// The frames kept under this page's hash (↓ on the hash, # on a node), stepped
// through in the order they were kept, each restored whole (stage/frame.ts).
let frameAt = -1;
export const keptFrameCount = (): number => listFrames().length;

export function stepKeptFrames(): void {
  const names = listFrames();
  if (!names.length) {
    say(`no frames kept under ${hashText()}`);
    return;
  }
  frameAt = (frameAt + 1) % names.length;
  loadFrame(names[frameAt]);
  const name = names[frameAt].startsWith('kept ') ? 'kept' : names[frameAt];
  say(`↑ ${short(name)} · frame ${frameAt + 1} of ${names.length}`);
}
