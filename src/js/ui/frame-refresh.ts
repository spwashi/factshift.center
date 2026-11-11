// The frame (the margin around the canvas, where a touch lands on the page
// itself) pulls to refresh, and so does the title's box along the top edge,
// so the whole top band is a handle a thumb can find, and so does the
// canvas's empty edge along each side (initSidePull). A swipe down shows
// a note at the top that follows the finger, says "release to refresh" once
// it has come far enough, and reloads the page when let go there; let go
// short of it, or brought back, and nothing happens. The note says when the
// canvas holds changes a refresh would lose.
import { attachGestures, gestureKinds, type GestureMap } from './gestures';
import { handOn } from './hand-on';
import { registerGestureKinds } from './gesture-found';
import { saveStatus } from './save-state';
import { keptFrameCount, stepKeptFrames } from './hash-gestures';
import { canStepConcept, conceptStepName, showStepCue, stepConcept, trackStep } from './concept-history';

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

// Along the sides the frame is a thumb's width at most (20px on a phone), and
// the screen's own edge belongs to the browser (a swipe in from it goes back).
// So a pull down may also start on the canvas's empty edge, a band inside
// each side, or on the title's box above the canvas. It never captures the
// pointer and claims the touch only once it is plainly a pull down (past a
// few pixels, mostly downward), so a tap, a hold or a sideways drag there is
// the canvas's or the title's as before: the title's left edge and its pinch
// stay its own, and the click a pull leaves behind is swallowed.
//
// A sideways step may start further in than a pull down (another session's
// 72px band, 2026-11-06): on a phone the bare page edge is a few pixels and
// the system or the browser takes it (Android's back from either edge, a tab's
// own swipe on iOS), so a thumb needs a band inside. Across it, rightward is
// back and leftward forward, through this visit's concepts (concept-history.ts),
// with the tab at that edge naming where it lands. The lines this browser
// keeps across visits are the hash's. A mouse never starts one: a fine pointer
// has the keyboard's Alt+← → and a trackpad's own swipe for the same steps.
const SIDE_BAND = 28;
const STEP_BAND = 72;
const STEP_LAND = 56;
const CLAIM = 12;
const TITLE_EDGE = 24;
const CLICK_WINDOW_MS = 350;

function initSidePull(): void {
  let start: { id: number; x: number; y: number; pull: boolean; title: boolean } | null = null;
  let pulling = false;
  // -1 back, +1 forward, 0 not a sideways step.
  let across: -1 | 1 | 0 = 0;
  const stop = () => {
    if (pulling) show(null);
    if (across) showStepCue(across, null);
    start = null;
    pulling = false;
    across = 0;
  };
  let swallowUntil = 0;
  // A region's move rides the same touch (d3's drag listens for touchstart), so a single touch that
  // begins in the band on a region is the band's: the region still takes its tap (a click), pinch
  // reads pointer events and is untouched, and a mouse drags regions as before.
  window.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    const target = event.target as Element | null;
    if (!target?.closest('g.region-group') || target.closest('g.node-group, .region-resize, button, input, textarea')) return;
    const stage = document.body.getBoundingClientRect();
    const x = event.touches[0].clientX;
    if (x > stage.left + STEP_BAND && x < stage.right - STEP_BAND) return;
    event.stopPropagation();
  }, { capture: true, passive: true });
  document.addEventListener('pointerdown', (event) => {
    // A second finger is a pinch, never a pull.
    if (start && event.pointerId !== start.id) {
      stop();
      return;
    }
    if (event.pointerType === 'mouse') return;
    const target = event.target as Element | null;
    const stage = document.body.getBoundingClientRect();
    const title = target?.closest('h1');
    let pull = false;
    if (title) {
      // The title's box above the canvas, but not its left edge (title-layout.ts) nor its open editor.
      if (event.clientY >= stage.top || target?.closest('form, input')) return;
      if (event.clientX - title.getBoundingClientRect().left <= TITLE_EDGE) return;
      pull = true;
    } else {
      // The line's regions cover most of the stage, so the band starts on them too; a node, a region's
      // resize corner and the controls keep their own touches.
      if (!target?.closest('svg') || target.closest('g.node-group, .region-resize, button, input, textarea')) return;
      if (event.clientX > stage.left + STEP_BAND && event.clientX < stage.right - STEP_BAND) return;
      // A pull down keeps its narrow band; a sideways step takes the wide one.
      pull = event.clientX <= stage.left + SIDE_BAND || event.clientX >= stage.right - SIDE_BAND;
    }
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, pull, title: Boolean(title) };
    if (!title) handOn('frame', { x: event.clientX, y: event.clientY });
    pulling = false;
    across = 0;
  }, true);
  window.addEventListener('click', (event) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!pulling && !across) {
      if (start.pull && dy > CLAIM && dy > Math.abs(dx) * 2) pulling = true;
      else if (!start.title && Math.abs(dx) > CLAIM && Math.abs(dx) > Math.abs(dy) * 2) across = dx > 0 ? -1 : 1;
      else if (Math.abs(dx) > CLAIM || Math.abs(dy) > CLAIM) {
        start = null;
        return;
      } else return;
    }
    if (across) {
      // Coming back past the start turns the step around, as a swipe taken back.
      across = dx > CLAIM ? -1 : dx < -CLAIM ? 1 : across;
      showStepCue(across, Math.abs(dx));
      return;
    }
    show(dy);
  }, true);
  window.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const far = pulling && pulled >= PULL;
    const step = across && Math.abs(event.clientX - start.x) >= STEP_LAND && canStepConcept(across) ? across : 0;
    if (pulling || across) swallowUntil = performance.now() + CLICK_WINDOW_MS;
    stop();
    if (step) stepConcept(step);
    else if (far) window.location.reload();
  }, true);
  window.addEventListener('pointercancel', (event) => {
    if (start && event.pointerId === start.id) stop();
  }, true);
}

export function initFrameRefresh(): void {
  initSidePull();
  const frame = document.documentElement;
  const map: GestureMap = {
    surface: 'frame',
    // The frame's own touches; the title's box and the canvas's side bands
    // pull without capture (initSidePull), so the title keeps its own gestures.
    accept: (event) => {
      if (event.target !== frame) return false;
      startY = event instanceof PointerEvent ? event.clientY : 0;
      return true;
    },
    swipe: {
      // Across this visit's concepts, back and forward as the browser's own
      // (concept-history.ts), and the frames it kept. The lines this browser
      // keeps across visits are the hash's ← →.
      right: { name: () => conceptStepName(-1), act: () => stepConcept(-1), track: trackStep(-1) },
      left: { name: () => conceptStepName(1), act: () => stepConcept(1), track: trackStep(1) },
      up: { name: () => (keptFrameCount() ? 'kept frames' : ''), act: () => stepKeptFrames() },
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
