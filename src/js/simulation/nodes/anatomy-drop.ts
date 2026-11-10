// A node of the held line, let go inside one of its expression's containers,
// changes the line: into the definition { } it becomes a part; into the scene
// ( ) or the concept < > it joins that slot; along an ordered definition
// (a.b.c) it takes the slot its drop point falls in. While the hand is still
// down, leanSeat names that slot and the line stays. A drop elsewhere is
// only physics.
import { editLine, isOrdinal, partsOf, readLineSlots, readsWhole, segmentsOf, separatorOf } from "../../modes/spw/line-anatomy";
import { getHeldLine, setHeldLine } from "../../modes/spw/held-line";
import { isBlockForm } from "../../modes/spw/line-forms";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";

type Role = "definition" | "scene" | "concept";

const roleOfNode = (head: string): Role | null =>
  /^part\d+$/.test(head) ? "definition" : head === "scene" ? "scene" : head === "concept" ? "concept" : null;

export function regionAt(x: number, y: number): { path: string; role: Role; region: FactshiftRegion } | null {
  const regions = (ensureSpwashiInterface().regions ?? []) as FactshiftRegion[];
  // An outline (a binding's name, what a ( ) applies to) is drawn only: never a place to drop into.
  const holding = regions
    .filter(region => region.id.startsWith("anatomy") && !region.outline && x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height)
    .sort((a, b) => a.width * a.height - b.width * b.height)[0];
  if (!holding) return null;
  const match = /^(.*):(definition|scene-region|concept-region)$/.exec(holding.id);
  if (!match) return null;
  return { path: match[1], role: match[2].replace("-region", "") as Role, region: holding };
}

/** The part index a drop along this body would take, or null when it would stay. Seats are where the line was laid out, not where the physics has drifted. */
function nearestSlot(parentPath: string, index: number, at: { x: number; y: number }): number | null {
  const seats = new Map<number, { x: number; y: number }>();
  const pattern = new RegExp(`^${parentPath}:part(\\d+)$`);
  for (const each of ensureSpwashiInterface().nodes ?? []) {
    const seat = pattern.exec(String(each.id ?? ""));
    if (seat && each.anchor) seats.set(Number(seat[1]), each.anchor);
  }
  const nearest = [...seats].sort(([, a], [, b]) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0];
  if (!nearest || nearest[0] === index) return null;
  return nearest[0];
}

/**
 * The node a release would reorder this part onto, while the hand is inside
 * that ordered body. Null when a release would leave the line as it is. A
 * line that reads only in part stays quiet here; the release still writes.
 */
export function leanSeat(node: FactshiftSimulationNode, at: { x: number; y: number }): string | null {
  const line = getHeldLine();
  const segments = segmentsOf(node.id);
  if (!line || !readsWhole(line) || !String(node.id ?? "").startsWith("anatomy:") || !segments.length) return null;
  const head = segments.at(-1)!;
  if (!/^part\d+$/.test(head)) return null;
  const parent = segments.slice(0, -1);
  const parentPath = ["anatomy", ...parent].join(":");
  const into = regionAt(at.x, at.y);
  if (!into || into.path !== parentPath || into.role !== "definition") return null;
  const index = Number(/^part(\d+)$/.exec(head)?.[1]);
  let seat: string | null = null;
  editLine(line, [...parent, ""], (_target, slots, parts) => {
    if (!isOrdinal(separatorOf(slots.body)) || parts.some(isBlockForm)) return;
    const slot = nearestSlot(parentPath, index, at);
    if (slot === null || !(index in parts) || !(slot in parts)) return;
    seat = `${parentPath}:part${slot}`;
  });
  return seat;
}

/** The line, rewritten by this drop; false when the drop was only physics. */
export function dropIntoLine(node: FactshiftSimulationNode, at: { x: number; y: number } = { x: node.x ?? 0, y: node.y ?? 0 }): boolean {
  const line = getHeldLine();
  const segments = segmentsOf(node.id);
  if (!line || !String(node.id ?? "").startsWith("anatomy:") || !segments.length) return false;
  const head = segments.at(-1)!;
  const from = roleOfNode(head);
  if (!from) return false;
  const parent = segments.slice(0, -1);
  const parentPath = ["anatomy", ...parent].join(":");
  const into = regionAt(at.x, at.y);
  if (!into || into.path !== parentPath) return false;

  let next = line;
  if (into.role === from && from === "definition") {
    // Along an ordered definition, the dragged part takes the seat nearest
    // its drop point: a seat is where line-anatomy.ts laid that part out, in
    // a row, in rows that wrap, or down a column, so the order read is the
    // order seen. The others keep their order: their places in the physics
    // lag, so their seats are read, not where they are.
    const index = Number(/^part(\d+)$/.exec(head)?.[1]);
    next = editLine(line, [...parent, ""], (_target, slots, parts) => {
      // A body holding a nested expression reads as text flows; its order is not cut by seats.
      if (!isOrdinal(separatorOf(slots.body)) || parts.some(isBlockForm)) return;
      const slot = nearestSlot(parentPath, index, at);
      if (slot === null || !(index in parts) || !(slot in parts)) return;
      const [moved] = parts.splice(index, 1);
      parts.splice(slot, 0, moved);
    });
  } else if (into.role !== from) {
    next = editLine(line, [...parent, ""], (_target, slots, parts) => {
      let value = "";
      const part = /^part(\d+)$/.exec(head);
      if (part) {
        value = parts[Number(part[1])] ?? "";
        parts[Number(part[1])] = "";
      } else if (from === "scene") {
        value = slots.scene;
        slots.scene = "";
      } else if (from === "concept") {
        value = slots.concept;
        slots.concept = "";
      }
      if (!value) return;
      if (into.role === "definition") parts.push(value);
      else if (into.role === "scene") slots.scene = slots.scene ? `${slots.scene}.${value}` : value;
      else slots.concept = slots.concept ? `${slots.concept}.${value}` : value;
    });
  }
  if (next === line) return false;
  setHeldLine(next);
  return true;
}

/** The plain parts of the line's root definition, for tests and the reading. */
export const rootParts = (line: string): string[] => partsOf(readLineSlots(line).body);
