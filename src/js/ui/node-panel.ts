// The node tool's panel answers each press: a line at its foot says what the
// press did, the motion card says whether the simulation is warm, still or
// paused, and this browser's card whether the canvas is saved; both are read
// again while the panel is open.
import { getSpwashiSimulation } from "../spwashi/simulation-state";
import { saveStatus } from "./save-state";

let paused = false;
let watching: ReturnType<typeof setInterval> | undefined;

export function sayInNodePanel(text: string): void {
  const said = document.querySelector<HTMLOutputElement>('[data-role=node-said]');
  if (said) said.textContent = text;
}

export function setMotionPaused(value: boolean): void {
  paused = value;
  syncMotionState();
}

export const isMotionPaused = (): boolean => paused;

/** The motion card's state, and its play button's face. */
export function syncMotionState(): void {
  const simulation = getSpwashiSimulation();
  const state = document.querySelector<HTMLElement>('[data-role=motion-state]');
  const play = document.querySelector<HTMLButtonElement>('#controls button.play');
  const alpha = simulation?.alpha() ?? 0;
  const warm = alpha > (simulation?.alphaMin() ?? 0.001);
  if (state) state.textContent = paused ? 'paused' : warm ? `heat ${alpha.toFixed(2)}` : 'still';
  const saved = document.querySelector<HTMLElement>('[data-role=save-state]');
  if (saved) saved.textContent = saveStatus();
  if (play) {
    play.textContent = paused ? 'play' : 'pause';
    play.setAttribute('aria-pressed', String(!paused));
  }
}

/** While the node tool is open, its motion state follows the simulation. */
export function watchNodePanel(): void {
  if (watching) return;
  const sync = () => {
    if (document.body.dataset.mode === 'node') syncMotionState();
  };
  watching = setInterval(sync, 400);
  sync();
}
