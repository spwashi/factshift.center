// The hash (#title-md5) is the page's identity: the title's md5, which also
// keys the page's kept frames. It takes swipes, each answered by a toast
// beside it, and a hold shows its compass:
//
//   tap          open its page (the link it always was)
//   ← →          the later or the earlier line this browser held
//   ↑            copy a link to the line this stage is holding
//   ↓            keep this page as a frame (stage/frame.ts)
//
// The lines held are one cursor in this browser (document-place.ts), in the order first held.
// ← → step that cursor. They do not rewrite a line. The note leaves on --ephemeral-hold.
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { registerGestureKinds } from './gesture-found';
import { currentStageHref, getHeldLine, onHeldLine, setHeldLine } from '../modes/spw/held-line';
import { listFrames, loadFrame, saveFrame } from '../../ts/stage/frame';
import { canStepDocument, documentPlace, isKept, peekDocument, rememberLine, stepDocument, visitLine } from './document-place';
import { summarize } from '../modes/spw/line-summary';
import { expire } from './ephemeral';
import { landmarkAnswers } from './handle-said';
import { isConceptMove } from './concept-history';

// Stepping restores a held line. That restoration must not move the line to
// the end of the document cursor (document-place.ts).
let stepping = false;

let toast: HTMLOutputElement | null = null;
let hide: ReturnType<typeof setTimeout> | undefined;

/**
 * A short note beside the hash: what a swipe on it did. Given a kind, the
 * hash itself answers once that kind is taught (handle-said.ts), and the words
 * stay in the live region. A refusal or an edge has no kind: it always speaks.
 */
function say(text: string, kind?: string): void {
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
  toast.toggleAttribute('data-quiet', Boolean(kind) && landmarkAnswers({ at: document.querySelector('#title-md5'), kind: kind! }));
  toast.dataset.shown = '';
  clearTimeout(hide);
  hide = expire(() => {
    if (toast) delete toast.dataset.shown;
  });
}

/**
 * A step through history or a file can hold a line this list does not keep.
 * The list's cursor then waits on the line it last held, and ← → start there:
 * the hash names that line and its place, so earlier has a visible start.
 */
function showAnchor(): void {
  const hash = document.querySelector<HTMLElement>('#title-md5');
  if (!hash) return;
  const held = getHeldLine();
  const place = documentPlace();
  if (held && place.count && !isKept(held)) hash.dataset.anchor = `at ${summarize(place.line, 24)} · ${place.at + 1} of ${place.count}`;
  else delete hash.dataset.anchor;
}

const short = (line: string) => (line.length > 34 ? `${line.slice(0, 33)}…` : line);
const hashText = () => document.querySelector('#title-md5')?.textContent?.trim() || 'this page';

function copyStage(): void {
  const link = currentStageHref();
  navigator.clipboard?.writeText(link)
    .then(() => say(`stage copied · ${hashText()}`, 'hash-copy'))
    .catch(() => say('copy refused; the address bar has the link'));
}

/** Step through the lines this browser held: -1 the earlier, +1 the later (the hash's ← →, the frame's). A step asks the document cursor and does not rewrite a line. */
export function stepLines(by: number): void {
  const step = stepDocument(by);
  if (!step.place.count) {
    say('no lines held yet');
    return;
  }
  if (!step.landed) {
    say(step.edge === 'earliest' ? 'the earliest line kept' : 'the latest line kept');
    return;
  }
  stepping = true;
  setHeldLine(step.place.line);
  stepping = false;
  showAnchor();
  say(`${by < 0 ? '←' : '→'} ${short(step.place.line)} · ${step.place.at + 1} of ${step.place.count}`, 'hash-step');
}

export function initHashGestures(): void {
  const hash = document.querySelector<HTMLElement>('#title-md5');
  if (!hash || hash.dataset.gestures) return;
  hash.dataset.gestures = '';

  // Every line held is kept, once, in the order first held. Stepping does not reorder them.
  const held = getHeldLine();
  if (held && documentPlace().line !== held) rememberLine(held);
  onHeldLine((line, before, how) => {
    if (stepping) return;
    // A step back in history or along a file only moves the cursor, so ← here keeps going the same way.
    if (line && how.step) visitLine(line);
    // An edit inside one concept takes the place of the line it edits.
    else if (line) rememberLine(line, before && !isConceptMove(before, line) ? before : '');
    showAnchor();
  });

  const drawer = document.querySelector<HTMLDetailsElement>('[data-role=saved-frames]');
  const scrub = drawer?.querySelector<HTMLInputElement>('[data-role=frame-scrub]');
  const choice = drawer?.querySelector<HTMLOutputElement>('[data-role=frame-choice]');
  const restore = drawer?.querySelector<HTMLButtonElement>('[data-action=restore-frame]');
  let frames: string[] = [];
  let picked = '';
  const showChoice = () => {
    if (!scrub || !choice || !restore) return;
    picked = frames[Number(scrub.value) - 1] ?? '';
    const label = picked.startsWith('kept ') && Number.isFinite(Date.parse(picked.slice(5)))
      ? new Date(picked.slice(5)).toLocaleString() : picked;
    choice.textContent = picked ? `Frame ${scrub.value} of ${frames.length} · ${label}` : 'No frames kept yet';
    scrub.setAttribute('aria-valuetext', choice.textContent);
    restore.disabled = !picked;
  };
  const refreshFrames = (preferred = picked) => {
    if (!scrub) return;
    frames = listFrames();
    scrub.max = String(Math.max(1, frames.length));
    const index = frames.indexOf(preferred);
    scrub.value = String(index < 0 ? scrub.max : index + 1);
    scrub.disabled = frames.length < 2;
    showChoice();
  };
  const keepFrame = () => {
    const name = `kept ${new Date().toISOString()}`;
    saveFrame(name);
    say(`Frame kept under ${hashText()}`, 'hash-keep');
  };
  window.addEventListener('factshift-frame-saved', event => {
    picked = (event as CustomEvent<string>).detail;
    if (drawer?.open) refreshFrames(picked);
  });
  drawer?.addEventListener('toggle', () => { if (drawer.open) refreshFrames(); });
  onHeldLine(() => { if (drawer?.open) refreshFrames(); });
  scrub?.addEventListener('input', showChoice);
  drawer?.querySelector('[data-action=keep-frame]')?.addEventListener('click', keepFrame);
  restore?.addEventListener('click', () => {
    if (picked && loadFrame(picked)) say(`Restored frame ${scrub?.value} of ${frames.length}`);
    else refreshFrames();
  });

  const map: GestureMap = {
    surface: 'hash',
    tap: () => 'its page',
    swipe: {
      right: { name: () => (canStepDocument(-1) ? 'earlier line' : ''), act: () => stepLines(-1) },
      left: { name: () => (canStepDocument(1) ? 'later line' : ''), act: () => stepLines(1) },
      up: {
        name: () => 'copy stage',
        act: () => { copyStage(); },
      },
      down: {
        name: () => 'keep frame',
        act: keepFrame,
      },
    },
  };
  attachGestures(hash, map);
  registerGestureKinds(gestureKinds(map));
}

/** Whether there is an earlier (-1) or a later (+1) line to step to. */
export const canStepLines = (by: number): boolean => canStepDocument(by);

/** The line a step would land on, unshortened; empty when the step has nowhere to go. */
export function peekLine(by: number): string {
  return peekDocument(by);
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
  say(`↑ ${short(name)} · frame ${frameAt + 1} of ${names.length}`, 'hash-frame');
}
