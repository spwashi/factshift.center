// The frame (the margin around the canvas, where a touch lands on the page
// itself) pulls to refresh, and so does the title's box along the top edge,
// so the whole top band is a handle a thumb can find. A swipe down shows
// a note at the top that follows the finger, says "release to refresh" once
// it has come far enough, and reloads the page when let go there; let go
// short of it, or brought back, and nothing happens. The note says when the
// canvas holds changes a refresh would lose.
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { registerGestureKinds } from './gesture-found';
import { saveStatus } from './save-state';

const PULL = 96;

let startY = 0;
// How far the note last said the pull had come: letting go does what it says.
let pulled = 0;
let note: HTMLOutputElement | null = null;

/** The note, at the pull's distance; null puts it away. */
function show(distance: number | null): void {
  if (!note?.isConnected) {
    note = document.body.appendChild(document.createElement('output'));
    note.id = 'frame-refresh';
    note.setAttribute('aria-live', 'polite');
  }
  pulled = distance ?? 0;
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
    // The frame's own touches, and the title's while its editor is closed
    // and the touch begins above the canvas (a tap there still opens it).
    accept: (event) => {
      const target = event.target as Element | null;
      const y = event instanceof PointerEvent ? event.clientY : 0;
      const aboveCanvas = y < document.body.getBoundingClientRect().top;
      const onTitle = Boolean(target?.closest('h1')) && !target?.closest('input, textarea, .h1-form--visible');
      if (target !== frame && !(onTitle && aboveCanvas)) return false;
      startY = y;
      return true;
    },
    swipe: {
      down: {
        name: () => 'refresh',
        track: (event) => show(event ? event.clientY - startY : null),
        act: () => {
          const far = pulled >= PULL;
          show(null);
          if (far) window.location.reload();
        },
      },
    },
  };
  attachGestures(frame, map);
  registerGestureKinds(gestureKinds(map));
}
