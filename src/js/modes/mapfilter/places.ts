// Where a node's line stands. A node made on the canvas is its own line (its
// name). A node of the held line's anatomy stands for the line at its place
// in the held line: anatomy:part1:word is the second part's whole expression,
// slots and all, read from the held line rather than from the node's label.
// A cast on such a node rewrites the held line at that place, byte for byte,
// so the canvas and the line never disagree (TOOLS.md: projection is a slot
// rewrite).
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes } from "../../simulation/selection";
import { isCanvasNode } from "../../simulation/asked";
import { getHeldLine, setHeldLine } from "../spw/held-line";
import { castLine, type Cast } from "./slot-cast";
import { lineAt, pathOfAnatomy, type Path } from "./shape";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

export type Place = {
  node: FactshiftSimulationNode;
  /** The line the node stands for. */
  line: string;
  /** Its place in the held line, when it is one of the held line's expressions. */
  path: Path | null;
  /** A slot's own node (a concept, a scene, a charge): read, never cast. */
  slot: boolean;
};

export const lineOf = (node: FactshiftSimulationNode): string => String(node.name ?? node.identity ?? "");

export function placeOf(node: FactshiftSimulationNode): Place | null {
  const id = String(node.id ?? "");
  if (id.startsWith("anatomy:")) {
    const path = pathOfAnatomy(id);
    if (!path) return { node, line: lineOf(node), path: null, slot: true };
    const at = lineAt(getHeldLine(), path);
    return at ? { node, line: at.text, path, slot: false } : null;
  }
  // The thread map's whole lines (world:) and the workbench's nodes are read elsewhere.
  if (!isCanvasNode(node)) return null;
  return { node, line: lineOf(node), path: null, slot: false };
}

const places = (nodes: FactshiftSimulationNode[], slots = false): Place[] =>
  nodes.map(placeOf).filter((place): place is Place => Boolean(place) && place!.slot === slots);

/** Every line on the canvas: the nodes made there and the held line's expressions. */
export const allPlaces = (): Place[] => places(getAllNodes());

/** The slots' own nodes, for a slot node's likeness. */
export const slotPlaces = (): Place[] => places(getAllNodes(), true);

/** What a cast reaches: the selection's editable lines, or every line when nothing is selected. */
export function scopePlaces(): Place[] {
  const selected = getSelectedNodes();
  return selected.length ? places(selected) : allPlaces();
}

/** Later places first, and deeper before the line that holds them, so each rewrite leaves the rest's places as they were. */
function laterFirst(a: Path, b: Path): number {
  for (let at = 0; at < Math.min(a.length, b.length); at += 1) {
    if (a[at] === b[at]) continue;
    const [x, y] = [a[at], b[at]];
    return typeof x === "number" && typeof y === "number" ? y - x : String(y).localeCompare(String(x));
  }
  return b.length - a.length;
}

let writing = false;
/** Whether the held line is changing by a cast from here. */
export const castingHeld = (): boolean => writing;

/** Set the held line from here (a cast, or its undo): the places stay where they were. */
export function writeHeld(line: string): void {
  writing = true;
  try {
    setHeldLine(line);
  } finally {
    writing = false;
  }
}

/** Cast at these places in the held line; the line is set once. How many places it rewrote. */
export function castHeld(paths: Path[], cast: Cast): number {
  let line = getHeldLine();
  let count = 0;
  for (const path of [...paths].sort(laterFirst)) {
    const at = lineAt(line, path);
    if (!at) continue;
    const next = castLine(at.text, cast);
    if (!next) continue;
    line = line.slice(0, at.reading.start) + next + line.slice(at.reading.end);
    count += 1;
  }
  if (count) writeHeld(line);
  return count;
}
