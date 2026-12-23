// How a picture comes to the canvas: pasted, let go from a folder, or picked
// from a word's card. It goes on the word it is given to, which is its caption
// from then on. Given to none, it stands on the table until a word is written
// under it. While one is held over the page, a dashed print shows where it
// would stand and on which word, before it is let go.
import { redrawHeldLine } from "../modes/spw/held-line";
import { isDrawn } from "../../ts/simulation/saved-state";
import { pictureOf, sideFor } from "../../ts/simulation/view/picture";
import { closeRuntimeCard, offerOnCard } from "../modes/spw/runtime-card";
import { onStageView, stageScale } from "../simulation/camera";
import { getNodeCollection } from "../simulation/nodes/management/collection";
import { removeNodeFromCollection } from "../simulation/nodes/management/mutation";
import { givePicture, isWord, takePictureOff, wearerOf, type Outcome } from "../simulation/nodes/data/pictures";
import { seatLooseNodes } from "../simulation/nodes/data/generate";
import { shapeOf } from "../simulation/nodes/ui/paper";
import { getSelectedNodes, setSelection, svgPoint } from "../simulation/selection";
import { quickAddNode } from "../simulation/sketch";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { mayHoldPicture, pictureFileIn, readPicture, wordInFileName } from "../util/picture-file";
import type { FactshiftSimulationNode } from "../../ts/types/global";
import { nodeLandmark, sayNearHandle } from "./handle-said";

const nameOf = (node: FactshiftSimulationNode): string => String(node.name ?? "");
const sayKept = (outcome: Outcome, said: string): void => {
  if (!outcome.kept) sayNearHandle(outcome.why === "full" ? "no room for another picture here: take one off first" : `${said}, until this page closes: this browser would not keep it`);
  else sayNearHandle(outcome.dropped.length ? `${said}. let go of ${outcome.dropped.join(", ")} to make room` : said);
};

/** Draw the canvas again once a picture has come, gone or changed its size. */
export function redrawPictures(nodes: readonly FactshiftSimulationNode[]): void {
  if (nodes.some(isDrawn)) redrawHeldLine();
  else reinitSpwashi();
}

/** Put a picture on words, or on the table where it was let go; with neither, on a free seat. */
export async function bringPicture(file: File, on: readonly FactshiftSimulationNode[], at?: { x: number; y: number }): Promise<void> {
  let picture: Awaited<ReturnType<typeof readPicture>>;
  try {
    picture = await readPicture(file);
  } catch {
    sayNearHandle(`this browser cannot read ${file.name || "that picture"}`);
    return;
  }
  closeRuntimeCard();
  const words = on.map(wearerOf).filter((node): node is FactshiftSimulationNode => Boolean(node));
  if (words.length) {
    const outcomes = words.map(node => givePicture(node, picture));
    redrawPictures(words);
    sayKept(outcomes.find(each => !each.kept) ?? outcomes[0], `a picture on ${words.map(nameOf).join(", ")}`);
    return;
  }
  const said = wordInFileName(file.name);
  const node = quickAddNode(at?.x ?? 0, at?.y ?? 0, said, undefined, picture);
  if (!at) {
    // A free seat, clear of the line.
    seatLooseNodes([node]);
    [node.fx, node.fy] = [node.x, node.y];
  }
  const outcome = said ? givePicture(node, picture) : null;
  setSelection([node]);
  reinitSpwashi();
  if (outcome) sayKept(outcome, `a picture of ${said}`);
  else sayNearHandle("a picture. two taps write its word");
}

/** Take a word's picture off it, or a picture with no word off the table. */
export function letPictureGo(node: FactshiftSimulationNode): void {
  takePictureOff(node);
  if (!isWord(node)) removeNodeFromCollection(node);
  redrawPictures([node]);
}

/** Ask for a picture from this device, for a word. */
export function askForPicture(node: FactshiftSimulationNode): void {
  const input = document.body.appendChild(document.createElement("input"));
  Object.assign(input, { type: "file", accept: "image/*", hidden: true });
  input.addEventListener("cancel", () => input.remove());
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.remove();
    // The line may have been drawn again while the folder was open.
    const now = getNodeCollection().find(each => String(each.id) === String(node.id)) ?? node;
    if (file) void bringPicture(file, [now]);
  });
  input.click();
}

let ghost: HTMLElement | null = null;
const dropGhost = (): void => {
  ghost?.remove();
  ghost = null;
};

/** The word under a point, and the slip it is on. */
function wordAt(target: EventTarget | null): { node: FactshiftSimulationNode; box: DOMRect } | null {
  const group = (target as Element | null)?.closest?.("#simulation g.node-group");
  const id = group?.getAttribute("data-node-id");
  const found = id && getNodeCollection().find(each => String(each.id) === id);
  const node = found ? wearerOf(found) : null;
  const paper = node && shapeOf(nodeLandmark(node.id)!)?.getBoundingClientRect();
  return node && paper ? { node, box: paper } : null;
}

/** Show the print that letting go here would make: round the word it would go on, or under the pointer. */
function showGhost(event: DragEvent): void {
  const word = wordAt(event.target);
  if (!word && !(event.target as Element | null)?.closest?.("#simulation")) return dropGhost();
  ghost ??= Object.assign(document.body.appendChild(document.createElement("div")), { id: "picture-ghost" });
  const side = sideFor(word?.node.r) * stageScale();
  const { x, y, width, height } = word?.box ?? { x: event.clientX, y: event.clientY + side / 2, width: 0, height: 0 };
  const wide = Math.max(side, width) + 12;
  ghost.toggleAttribute("data-on", Boolean(word));
  Object.assign(ghost.style, {
    width: `${Math.round(wide)}px`,
    height: `${Math.round(side + height + 12)}px`,
    left: `${Math.round(x + width / 2 - wide / 2)}px`,
    top: `${Math.round(y - side - 6)}px`,
  });
  ghost.style.setProperty("--foot", `${Math.round(height ? height + 6 : 0)}px`);
}

export function initPicturesIn(): void {
  offerOnCard((node, add) => {
    const word = wearerOf(node);
    if (!word) return;
    const has = Boolean(pictureOf(word));
    const isNamed = isWord(word);
    add(has ? "another picture" : "+ picture", "Pick a picture from this device. Pasting one, or letting a file go on the word, does the same.", () => askForPicture(word));
    if (has) add(isNamed ? "take it off" : "take it away", isNamed ? "Take the picture off the word" : "Take the picture off the table", () => letPictureGo(word));
  });
  document.addEventListener("dragover", event => {
    if (!mayHoldPicture(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer!.dropEffect = "copy";
    showGhost(event);
  });
  document.addEventListener("dragleave", event => {
    if (!event.relatedTarget) dropGhost();
  });
  document.addEventListener("dragend", dropGhost);
  document.addEventListener("drop", event => {
    dropGhost();
    const file = pictureFileIn(event.dataTransfer);
    if (!file) return;
    event.preventDefault();
    const word = wordAt(event.target);
    const svg = document.querySelector<SVGSVGElement>("#simulation");
    void bringPicture(file, word ? [word.node] : [], svg ? svgPoint(svg, event.clientX, event.clientY) : undefined);
  });
  onStageView(dropGhost);
}

/** A pasted picture goes on the words in hand, or on the table. */
export const pastePicture = (file: File): Promise<void> => bringPicture(file, getSelectedNodes());
