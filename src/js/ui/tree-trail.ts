// Where a reader is in the line's tree, as a row of places to go: the file's
// frame, the held line, each body down to the one framed, then the bodies it
// holds. The hand can already walk a tree by flicks on a body (body-gestures.ts);
// this says where the walk has got to and gives it to a tap and to the keys,
// Shift with an arrow. Shown only when there is a tree to walk.
import type { FactshiftRegion } from "../../ts/types/global";
import { ensureSpwashiInterface } from "../spwashi/interface";
import { resetStageView, zoomToBox } from "../simulation/pinch";
import { setDocumentMode } from "../modes";
import { bodyPathOf, depthOfPath } from "../modes/spw/brace-folds";
import { enclosingBody, framedRegionId, onFramedRegion, onTreeRedrawn } from "../modes/spw/tree-place";
import { lawOf } from "../modes/spw/body-gestures";
import { getHeldLine } from "../modes/spw/held-line";
import type { QuestSnippet } from "../modes/spw/quest-snippet";

let fileFrame = "";
let lastHeld = "";
let fileLines = new Set<string>();
let questSnippet: QuestSnippet | undefined;

/** The file now loaded, by its #> frame and its lines. The trail names it only while one of them is held. */
export function setTrailFile(frame: string, lines: string[], snippet?: QuestSnippet): void {
  fileFrame = frame;
  fileLines = new Set(lines);
  questSnippet = snippet;
  render();
}

/** A line of the file was edited where it stands; it is still the file's. */
export function trailLineEdited(before: string, line: string): void {
  if (fileLines.delete(before)) fileLines.add(line);
}

const bodies = (): FactshiftRegion[] =>
  (ensureSpwashiInterface().regions ?? []).filter(region => region.fold && region.id.startsWith("anatomy") && !region.empty);

const pathOf = (region: FactshiftRegion): string => bodyPathOf(region.id) ?? "";
const labelOf = (region: FactshiftRegion): string => `${region.fold?.word ?? ""}{…}`;

function crumb(text: string, title: string, act: () => void, current = false): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.title = title;
  if (current) button.setAttribute("aria-current", "location");
  button.addEventListener("click", act);
  return button;
}

function render(): void {
  const box = document.getElementById("held-expressions");
  if (!box) return;
  let nav = box.querySelector<HTMLElement>("#tree-trail");
  if (!nav) {
    const drawer = box.querySelector<HTMLElement>(".held-drawer") ?? box;
    nav = document.createElement("nav");
    nav.id = "tree-trail";
    nav.setAttribute("aria-label", "Where you are in this line");
    drawer.prepend(nav);
  }
  const all = bodies();
  const framed = all.find(region => region.id === framedRegionId());
  const here = framed ? pathOf(framed) : "";
  const chain = framed ? all.filter(region => here === pathOf(region) || here.startsWith(`${pathOf(region)}:`)).sort((a, b) => depthOfPath(pathOf(a)) - depthOfPath(pathOf(b))) : [];
  const byId = new Map(all.map(region => [region.id, region]));
  const inside = all.filter(region => enclosingBody(region, byId) === framed);
  const places: HTMLElement[] = [];
  const inThread = fileLines.has(getHeldLine());
  const inFile = Boolean(fileFrame) && inThread;
  if (inFile) places.push(crumb(`#>${fileFrame}`, "The file's lines", () => setDocumentMode("spw", false, true)));
  places.push(crumb("line", "The whole line", () => resetStageView(), !framed));
  for (const region of chain) places.push(crumb(labelOf(region), lawOf(region) || "Frame this body", () => zoomToBox(region), region === framed));
  const worth = Boolean(inFile || (inThread && questSnippet) || chain.length || inside.length > 1 || all.some(region => depthOfPath(pathOf(region)) > 0));
  nav.hidden = !worth;
  const row = document.createElement("span");
  row.className = "tree-trail-inside";
  for (const region of inside) row.append(crumb(labelOf(region), lawOf(region) || "In one level", () => zoomToBox(region)));
  nav.replaceChildren(...places.flatMap((place, index) => (index ? [Object.assign(document.createElement("span"), { textContent: "›", ariaHidden: "true" }), place] : [place])), ...(inside.length ? [row] : []));
  if (inThread && questSnippet) {
    const exercise = nav.appendChild(document.createElement("p"));
    exercise.className = "tree-trail-exercise";
    exercise.append(questSnippet.exercise, " ");
    const back = exercise.appendChild(document.createElement("a"));
    back.href = `https://spw.quest/?example=${encodeURIComponent(questSnippet.id)}#try`;
    back.textContent = "Back to the example on spw.quest";
  }
}

/**
 * The framed body is part of the address (?body=anatomy:part1), so a reload,
 * a shared link, and the way back up from an entered page (whose ?in= keeps
 * the parent's whole address) land on the body that was framed. The entry is
 * replaced, not pushed: framing is a look, not a step of history.
 */
function writeBodyAddress(): void {
  const id = framedRegionId();
  const path = id ? bodyPathOf(id) : null;
  const url = new URL(window.location.href);
  if (path) url.searchParams.set("body", path);
  else url.searchParams.delete("body");
  if (url.href !== window.location.href) history.replaceState(history.state, "", url);
}

export function initTreeTrail(): void {
  onFramedRegion(render);
  onFramedRegion(writeBodyAddress);
  // The body the address names, framed once the line it belongs to is first drawn.
  let addressed = new URLSearchParams(window.location.search).get("body") ?? "";
  onTreeRedrawn(() => {
    if (addressed) {
      const target = bodies().find(region => pathOf(region) === addressed);
      addressed = "";
      lastHeld = getHeldLine();
      if (target) return zoomToBox(target);
    }
    // Stepping to another line keeps the camera on the same place in it, if the
    // new line has one, and otherwise shows the whole line, never a stale box.
    const held = getHeldLine();
    const moved = held !== lastHeld;
    lastHeld = held;
    const id = framedRegionId();
    if (!moved || !id) return;
    const same = bodies().find(region => region.id === id);
    if (same) zoomToBox(same);
    else resetStageView();
  });
  render();
}
