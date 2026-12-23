// Where a reader is in the line's tree, as a row of places to go: the file's
// frame, the held line, each body down to the one framed, then the bodies it
// holds. The hand can already walk a tree by flicks on a body (body-gestures.ts);
// this says where the walk has got to and gives it to a tap and to the keys,
// Shift with an arrow. Shown only when there is a tree to walk.
import type { FactshiftRegion } from "../../ts/types/global";
import { getSelectedNodes, onSelectionChange } from "../simulation/selection";
import { ensureSpwashiInterface } from "../spwashi/interface";
import { resetStageView, showWhole, zoomToBox } from "../simulation/camera";
import { extentOf } from "../simulation/extent";
import { getNodeCollection } from "../simulation/nodes/management/collection";
import { setDocumentMode } from "../modes";
import { bodyPathOf } from "../modes/spw/brace-folds";
import { BodyVisits, enclosingBody, framedRegionId, onFramedRegion, onTreeRedrawn } from "../modes/spw/tree-place";
import { lawOf, membersOf, selectBodyMember } from "../modes/spw/body-gestures";
import { getHeldLine } from "../modes/spw/held-line";
import { ANATOMY_KIND, READING_KIND } from "../modes/spw/line-anatomy";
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

/** The held line on the canvas, and under a rule the line it reads. An empty seat is not the line, nor is the mark a pinned word left. */
const drawnLine = () => {
  const kinds = [ANATOMY_KIND, READING_KIND];
  return extentOf(
    getNodeCollection().filter(node => {
      const kind = String(node.kind ?? "").split(" + ");
      return kinds.some(each => kind.includes(each)) && !kind.includes("absent");
    }),
    (ensureSpwashiInterface().regions ?? []).filter(region => !region.empty && kinds.some(each => region.id.startsWith(each))),
  );
};

const pathOf = (region: FactshiftRegion): string => bodyPathOf(region.id) ?? "";
const visits = new BodyVisits();
const labelOf = (region: FactshiftRegion): string => region.fold?.folded
  ? `${region.fold.word}{…}`
  : `${region.fold?.word ?? ""}{${region.fold?.members?.length ?? 0}}`;

export function bodyVisitLabel(by: -1 | 1): string {
  const id = visits.peek(by);
  if (id === undefined) return "";
  if (!id) return "whole line";
  const target = bodies().find(body => body.id === id);
  return target ? labelOf(target) : "";
}

export function stepBodyVisit(by: -1 | 1): void {
  const id = visits.step(by);
  if (id === "") return resetStageView();
  const target = bodies().find(body => body.id === id);
  if (target) zoomToBox(target);
}

function crumb(text: string, title: string, act: () => void, current = false): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.title = title;
  button.setAttribute("aria-label", `${text} · ${title}`);
  if (current) button.setAttribute("aria-current", "location");
  button.addEventListener("click", act);
  return button;
}

function markMembers(): void {
  const selected = new Set(getSelectedNodes().map(node => String(node.id)));
  document.querySelectorAll<HTMLButtonElement>("#tree-trail [data-member]").forEach(button => {
    button.setAttribute("aria-pressed", String(selected.has(button.dataset.member ?? "")));
  });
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
  const byId = new Map(all.map(region => [region.id, region]));
  visits.observe(getHeldLine(), framedRegionId(), new Set(byId.keys()));
  const chain: FactshiftRegion[] = [];
  for (let at = framed; at; at = enclosingBody(at, byId)) chain.unshift(at);
  const inside = all.filter(region => enclosingBody(region, byId) === framed);
  const inThread = fileLines.has(getHeldLine());
  const inFile = Boolean(fileFrame) && inThread;
  nav.hidden = !(inFile || (inThread && questSnippet) || all.length);
  const refocus = nav.contains(document.activeElement);
  const trail = document.createElement("div");
  trail.className = "tree-path";
  const path = document.createElement("div");
  path.className = "tree-steps";
  const back = bodyVisitLabel(-1);
  const next = bodyVisitLabel(1);
  if (back) trail.append(crumb("←", `Back to ${back}`, () => stepBodyVisit(-1)));
  trail.append(path);
  if (next) trail.append(crumb("→", `Forward to ${next}`, () => stepBodyVisit(1)));
  if (inFile) path.append(crumb(`#>${fileFrame}`, "The file's lines", () => setDocumentMode("spw", false, true)));
  path.append(crumb("line", "The whole line", () => resetStageView(), !framed));
  for (const region of chain) {
    const current = region === framed;
    const parent = enclosingBody(region, byId);
    const out = () => parent ? zoomToBox(parent) : resetStageView();
    path.append(crumb(labelOf(region), current ? `Out to ${parent ? labelOf(parent) : "whole line"}` : "Frame this body",
      current ? out : () => zoomToBox(region), current));
  }
  const row = document.createElement("div");
  row.className = "tree-trail-inside";
  const addBody = (region: FactshiftRegion) => row.append(crumb(labelOf(region), lawOf(region) || "Look inside", () => zoomToBox(region)));
  if (framed && !framed.fold?.folded) {
    const children = new Map(inside.map(child => [child.heldBy, child]));
    membersOf(framed).forEach((member, index) => {
      const child = children.get(String(member.id));
      if (child) addBody(child);
      else {
        const leaf = crumb(String(member.caption ?? member.name), `Select item ${index + 1}`, () => selectBodyMember(framed, index));
        leaf.dataset.member = String(member.id);
        row.append(leaf);
      }
    });
    for (const child of inside) if (!framed.fold?.members?.includes(child.heldBy ?? "")) addBody(child);
  } else inside.forEach(addBody);
  nav.replaceChildren(trail);
  if (row.childElementCount) {
    row.prepend(Object.assign(document.createElement("span"), { textContent: "inside" }));
    nav.append(row);
  }
  markMembers();
  path.scrollLeft = path.scrollWidth;
  if (refocus) path.querySelector<HTMLButtonElement>("[aria-current]")?.focus({ preventScroll: true });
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
  onSelectionChange(markMembers);
  onFramedRegion(render);
  onFramedRegion(writeBodyAddress);
  // The body the address names, framed once the line it belongs to is first drawn.
  let addressed = new URLSearchParams(window.location.search).get("body") ?? "";
  onTreeRedrawn(() => {
    showWhole(getHeldLine() ? drawnLine() : null);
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
    if (!id || (!moved && bodies().some(body => body.id === id))) return;
    if (!bodyPathOf(id)) return;
    const same = bodies().find(region => region.id === id);
    if (same) zoomToBox(same);
    else resetStageView();
  });
  render();
}
