// The node tool's panel answers each press: a line at its foot says what the
// press did, the motion card says whether the simulation is warm, still or
// paused, and this browser's card whether the canvas is saved; both are read
// again while the panel is open, and so is whatever follows the panel (the
// select and arrange cards, node-select-arrange.ts).
import { getSpwashiSimulation } from "../spwashi/simulation-state";
import { saveStatus } from "./save-state";

let paused = false;
let watching: ReturnType<typeof setInterval> | undefined;
const followers = new Set<() => void>();

/** Read again with the motion state, while the node tool is open. */
export function followNodePanel(read: () => void): void {
  followers.add(read);
}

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
  if (state) state.textContent = paused ? 'paused' : warm ? `%heat[${alpha.toFixed(2)}]` : 'still';
  const saved = document.querySelector<HTMLElement>('[data-role=save-state]');
  if (saved) saved.textContent = saveStatus();
  if (play) {
    play.textContent = paused ? 'play' : 'pause';
    play.setAttribute('aria-pressed', String(!paused));
  }
  for (const read of followers) read();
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

/** Jump straight to a card without closing the others or running its actions. */
export function initNodeJumps(): void {
  const panel = document.querySelector<HTMLElement>("#node-panel");
  if (!panel || panel.querySelector("#node-jumps")) return;
  const bar = document.createElement("nav");
  bar.id = "node-jumps";
  bar.setAttribute("aria-label", "Node sections");
  const cards = Array.from(panel.querySelectorAll<HTMLDetailsElement>("details.card[data-group]"));
  for (const card of cards) {
    const summary = card.querySelector("summary");
    if (!summary) continue;
    card.id ||= "node-card-" + card.dataset.group;
    const jump = bar.appendChild(document.createElement("button"));
    jump.type = "button";
    jump.textContent = summary.firstChild?.textContent?.trim() || card.dataset.group || "";
    jump.setAttribute("aria-controls", card.id);
    jump.setAttribute("aria-expanded", String(card.open));
    card.addEventListener("toggle", () => {
      jump.setAttribute("aria-expanded", String(card.open));
    });
    jump.onclick = () => {
      card.open = true;
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: "start", inline: "nearest" });
    };
  }
  const altitude = panel.querySelector(".node-altitude");
  if (altitude?.parentElement === panel) altitude.after(bar);
  else panel.prepend(bar);
  panel.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const from = event.target;
    if (!(from instanceof HTMLElement) || !from.matches("button, summary")) return;
    const { key } = event;
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key)) return;
    const card = from.closest<HTMLDetailsElement>("details.card");
    const group = from.closest(".action-group, #node-jumps");
    const vertical = key === "ArrowUp" || key === "ArrowDown";
    const next = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
    event.preventDefault();
    const feel = from.closest(".node-feel");
    if (feel && vertical) {
      const rows = Array.from(panel.querySelectorAll(".node-feel"));
      const row = rows[rows.indexOf(feel) + next];
      (row?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ??
        row?.querySelector<HTMLButtonElement>("button:enabled") ??
        card?.querySelector("summary"))?.focus();
    } else if (card && vertical) {
      const at = cards.indexOf(card);
      const dest = cards[at + next]?.querySelector("summary");
      (dest ?? (next < 0 ? bar.querySelector("button") : null))?.focus();
    } else if (group) {
      const row = Array.from(group.querySelectorAll<HTMLButtonElement>("button:enabled"));
      const at = row.findIndex(button => button === from);
      const index = key === "Home" ? 0 : key === "End" ? row.length - 1 : (at + next + row.length) % row.length;
      row[index]?.focus();
    } else if (card && from.matches("summary.card-header")) {
      if (key === "Home" || key === "End") cards[key === "Home" ? 0 : cards.length - 1]?.querySelector("summary")?.focus();
      else card.open = next > 0;
    }
  });
}
