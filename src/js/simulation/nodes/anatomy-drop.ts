// A node of the held line, let go inside one of its expression's containers,
// changes the line: into the definition { } it becomes a part; into the scene
// ( ) or the concept < > it joins that slot; along an ordered definition
// (a.b.c) it takes the slot its drop point falls in. A drop elsewhere is
// only physics.
import { editLine, isOrdinal, partsOf, readLineSlots, segmentsOf, separatorOf } from "../../modes/spw/line-anatomy";
import { getHeldLine, setHeldLine } from "../../modes/spw/held-line";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";

type Role = "definition" | "scene" | "concept";

const roleOfNode = (head: string): Role | null =>
  /^part\d+$/.test(head) ? "definition" : head === "scene" ? "scene" : head === "concept" ? "concept" : null;

export function regionAt(x: number, y: number): { path: string; role: Role; region: FactshiftRegion } | null {
  const regions = (ensureSpwashiInterface().regions ?? []) as FactshiftRegion[];
  const holding = regions
    .filter(region => region.id.startsWith("anatomy") && x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height)
    .sort((a, b) => a.width * a.height - b.width * b.height)[0];
  if (!holding) return null;
  const match = /^(.*):(definition|scene-region|concept-region)$/.exec(holding.id);
  if (!match) return null;
  return { path: match[1], role: match[2].replace("-region", "") as Role, region: holding };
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
    // Along an ordered definition, the row is cut into one slot per part
    // (line-anatomy.ts lays them out the same way), and the dragged part
    // takes the slot its drop point falls in. The others keep their order:
    // their places in the physics lag, so they are not read.
    const index = Number(/^part(\d+)$/.exec(head)?.[1]);
    next = editLine(line, [...parent, ""], (_target, slots, parts) => {
      if (!isOrdinal(separatorOf(slots.body)) || parts.some(part => /[[{<]/.test(part))) return;
      const { x, width } = into.region;
      const slot = Math.max(0, Math.min(parts.length - 1, Math.floor((at.x - x) / width * parts.length)));
      if (slot === index || !(index in parts)) return;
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
