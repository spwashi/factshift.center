// With the [...] menu open, the frame (the margin around the canvas, where a
// touch lands on the page itself) pulls to refresh. A swipe down from it shows
// a note at the top that follows the finger, says "release to refresh" once
// it has come far enough, and reloads the page when let go there; let go
// short of it, or brought back, and nothing happens. The note says when the
// canvas holds changes a refresh would lose.
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { registerGestureKinds } from './gesture-found';
import { saveStatus } from './save-state';
import { HOTKEY_OPTION } from '../util/toggle-interface-depth';

const PULL = 96;

let startY = 0;
let note: HTMLOutputElement | null = null;

/** The note, at the pull's distance; null puts it away. */
function show(distance: number | null): void {
  if (!note?.isConnected) {
    note = document.body.appendChild(document.createElement('output'));
    note.id = 'frame-refresh';
    note.setAttribute('aria-live', 'polite');
  }
  if (distance === null) {
    delete note.dataset.shown;
    delete note.dataset.armed;
    return;
  }
  const armed = distance >= PULL;
  const unsaved = saveStatus() === 'unsaved changes' ? ' · unsaved changes' : '';
  note.textContent = `${armed ? 'release to refresh' : 'pull to refresh'}${unsaved}`;
  note.style.setProperty('--pull', `${Math.min(distance, PULL * 1.25) / 2}px`);
  note.dataset.shown = '';
  note.toggleAttribute('data-armed', armed);
}

export function initFrameRefresh(): void {
  const frame = document.documentElement;
  const map: GestureMap = {
    surface: 'frame',
    // The frame's own touches, and only while [...] is open.
    accept: (event) => {
      if (event.target !== frame || document.body.dataset.interfaceDepth !== HOTKEY_OPTION) return false;
      if (event instanceof PointerEvent) startY = event.clientY;
      return true;
    },
    swipe: {
      down: {
        name: () => 'refresh',
        track: (event) => show(event ? event.clientY - startY : null),
        act: (event) => {
          const far = Boolean(event && event.clientY - startY >= PULL);
          show(null);
          if (far) window.location.reload();
        },
      },
    },
  };
  attachGestures(frame, map);
  registerGestureKinds(gestureKinds(map));
}
