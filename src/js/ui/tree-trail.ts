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
import { framedRegionId, onFramedRegion } from "../modes/spw/tree-place";
import { lawOf } from "../modes/spw/body-gestures";
import { getHeldLine } from "../modes/spw/held-line";

let fileFrame = "";
let fileLines = new Set<string>();

/** The file now loaded, by its #> frame and its lines. The trail names it only while one of them is held. */
export function setTrailFile(frame: string, lines: string[]): void {
  fileFrame = frame;
  fileLines = new Set(lines);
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
    nav = document.createElement("nav");
    nav.id = "tree-trail";
    nav.setAttribute("aria-label", "Where you are in this line");
    box.prepend(nav);
  }
  const all = bodies();
  const framed = all.find(region => region.id === framedRegionId());
  const here = framed ? pathOf(framed) : "";
  const chain = framed ? all.filter(region => here === pathOf(region) || here.startsWith(`${pathOf(region)}:`)).sort((a, b) => depthOfPath(pathOf(a)) - depthOfPath(pathOf(b))) : [];
  const depth = framed ? depthOfPath(here) + 1 : 0;
  const inside = all.filter(region => depthOfPath(pathOf(region)) === depth && (!framed || pathOf(region).startsWith(`${here}:`)));
  const places: HTMLElement[] = [];
  const inFile = Boolean(fileFrame) && fileLines.has(getHeldLine());
  if (inFile) places.push(crumb(`#>${fileFrame}`, "The file's lines", () => setDocumentMode("spw", false, true)));
  places.push(crumb("line", "The whole line", () => resetStageView(), !framed));
  for (const region of chain) places.push(crumb(labelOf(region), lawOf(region) || "Frame this body", () => zoomToBox(region), region === framed));
  const worth = inFile || chain.length || inside.length > 1 || all.some(region => depthOfPath(pathOf(region)) > 0);
  nav.hidden = !worth;
  const row = document.createElement("span");
  row.className = "tree-trail-inside";
  for (const region of inside.slice(0, 6)) row.append(crumb(labelOf(region), lawOf(region) || "In one level", () => zoomToBox(region)));
  nav.replaceChildren(...places.flatMap((place, index) => (index ? [Object.assign(document.createElement("span"), { textContent: "›", ariaHidden: "true" }), place] : [place])), ...(inside.length ? [row] : []));
}

export function initTreeTrail(): void {
  onFramedRegion(render);
  render();
}
