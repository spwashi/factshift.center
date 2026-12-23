// A node that is not part of the held line can be put into it by hand. Let
// go on the line's word, it joins the word's [mode]; let go in a body, it
// joins the body as a part where it was let go, beside the parts either side
// of it; let go in a scene or a concept, it joins that slot. Its region
// lights while it is carried (body[data-line-drag]), and the word reads
// "into" rather than "link". The free node itself is gone: it is a word of the
// line now, drawn by the line's anatomy.
import { editLine, partsOf, segmentsOf } from "../../modes/spw/line-anatomy";
import { getHeldLine, setHeldLine } from "../../modes/spw/held-line";
import { removeNodeEdges } from "../edges/data/set";
import { removeNodeFromCollection } from "./management/mutation";
import { regionAt } from "./anatomy-drop";
import { sayNearHandle } from "../../ui/handle-said";
import { asPart } from "../../../ts/spw/plain-words";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const isAnatomy = (node: FactshiftSimulationNode) => String(node.id ?? "").startsWith("anatomy:");

/** A node's name as a word of a line: trimmed, its spaces and colons (node:0, an unnamed node's) joined. */
export const wordOf = (node: FactshiftSimulationNode) => String(node.name ?? node.identity ?? "").trim().replace(/[\s:]+/g, "_");
/** The same, as one part of a body: a note keeps its words, quoted where they would read as anything else. */
export const partOf = (node: FactshiftSimulationNode) => (/\s/.test(String(node.name ?? "").trim()) && asPart(String(node.name))) || wordOf(node);

/** Whether this node, carried, could join the held line. */
export function isFreeForLine(node: FactshiftSimulationNode): boolean {
  // The line a rule in hand reads is drawn, not free: it does not drop into the rule (line-anatomy.ts).
  return Boolean(getHeldLine()) && !isAnatomy(node) && !String(node.id ?? "").startsWith("reading:") && Boolean(wordOf(node));
}

/** What a node under a carried free node would take it as: "into" for a word of the line. */
export function freeTargetKind(node: FactshiftSimulationNode, under: Element): "into" | null {
  return isFreeForLine(node) && under.getAttribute("data-node-kind") === "anatomy + word" ? "into" : null;
}

/** The node gives way to the word it has become in the line. */
export function settle(node: FactshiftSimulationNode, next: string, said: string): boolean {
  if (next === getHeldLine()) return false;
  removeNodeFromCollection(node);
  removeNodeEdges(node);
  setHeldLine(next);
  sayNearHandle(said);
  return true;
}

/** Let go on a word of the line: the node joins that word's [mode]. */
export function dropFreeOnWord(node: FactshiftSimulationNode, target: FactshiftSimulationNode): boolean {
  if (!isFreeForLine(node) || !isAnatomy(target) || segmentsOf(target.id).at(-1) !== "word") return false;
  const name = wordOf(node);
  const next = editLine(getHeldLine(), [...segmentsOf(target.id).slice(0, -1), ""], (_target, slots) => {
    slots.mode = slots.mode ? `${slots.mode}.${name}` : name;
  });
  return settle(node, next, `${name} into [ ]`);
}

/** Let go in a body, a scene or a concept of the line: the node joins it there. */
export function dropFreeIntoLine(node: FactshiftSimulationNode, at: { x: number; y: number }): boolean {
  if (!isFreeForLine(node)) return false;
  const into = regionAt(at.x, at.y);
  if (!into) return false;
  const name = wordOf(node);
  const parent = segmentsOf(into.path).filter(Boolean);
  let said = "";
  const next = editLine(getHeldLine(), [...parent, ""], (_target, slots, parts) => {
    if (into.role === "definition") {
      // Where it was let go along the body: before the part whose share it fell in.
      const count = partsOf(slots.body).length;
      const { x, width } = into.region;
      const index = Math.max(0, Math.min(count, Math.round(((at.x - x) / Math.max(width, 1)) * count)));
      parts.splice(index, 0, partOf(node));
      said = `${partOf(node)} into { }`;
    } else if (into.role === "scene") {
      slots.scene = slots.scene ? `${slots.scene}.${name}` : name;
      said = `${name} into ( )`;
    } else {
      slots.concept = slots.concept ? `${slots.concept}.${name}` : name;
      said = `${name} into < >`;
    }
  });
  return settle(node, next, said);
}
