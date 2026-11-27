// The ring's verbs for a node of the held line: its word, a part of its body,
// its scene, its concept, its charge. Each sits where the free node's verb of
// the same role sits, so a hand learns one ring (verb-ring.ts): up and down
// still size it and up-left still selects, while the rest act on the line.
//   down-left   drop it from the line (remove, for a free node)
//   left/right  earlier or later in the body (link and color)
//   up-right    turn its braces to the next empty pair; on the word, mark it (raise)
//   down-right  rename it in place (spin)
// Every act rewrites the line byte for byte through editLine, and the canvas,
// title and address follow (held-line.ts).
import { editLine, segmentsOf } from "../../modes/spw/line-anatomy";
import { flipWordMarks } from "../../modes/spw/line-slots";
import { OPERATORS } from "../../modes/spw/operators";
import { getHeldLine, setHeldLine } from "../../modes/spw/held-line";
import { renameNode } from "../editable-node";
import { sayNearHandle } from "../../ui/handle-said";
import { actOperatorOnce } from "./operator-tap";
import { liftPending } from "./link-confirm";
import { NODE_VERBS, type RingVerb } from "./verb-ring";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

export type LineVerb = "drop" | "earlier" | "later" | "turn" | "rename" | "mark" | "side";

type Role = "word" | "part" | "scene" | "concept" | "charge" | "side";
type Place = { role: Role; index: number; parent: string[] };

/** Where a node sits in the held line, or null for a node the line does not hold. */
function placeOf(node: FactshiftSimulationNode): Place | null {
  if (!getHeldLine() || !String(node.id ?? "").startsWith("anatomy:")) return null;
  const segments = segmentsOf(node.id);
  const head = segments.at(-1) ?? "";
  const part = /^part(\d+)$/.exec(head);
  const parent = segments.slice(0, -1);
  if (part) return { role: "part", index: Number(part[1]), parent };
  if (/^(before|after)\d+$/.test(head)) return { role: "side", index: -1, parent: segments.slice(0, -2) };
  if (head === "word" || head === "scene" || head === "concept" || head === "charge") return { role: head, index: -1, parent };
  return null;
}

// The pairs a value turns through, as the < & > move turns them on spw.quest's pivot.
const TURNS: Array<"body" | "scene" | "concept"> = ["body", "scene", "concept"];
const WALLS = { body: "{ }", scene: "( )", concept: "< >" } as const;

/** Read the place's expression without changing it: its slots and parts. */
function readPlace(parent: string[]): { slots: Record<string, string>; parts: string[] } | null {
  let seen: { slots: Record<string, string>; parts: string[] } | null = null;
  editLine(getHeldLine(), [...parent, ""], (_target, slots, parts) => {
    seen = { slots: { ...(slots as unknown as Record<string, string>) }, parts: [...parts] };
  });
  return seen;
}

/** The pair a value turns to next: the first empty one after its own. */
function turnTarget(place: Place): "body" | "scene" | "concept" | null {
  const read = readPlace(place.parent);
  if (!read) return null;
  const from: "body" | "scene" | "concept" = place.role === "part" ? "body" : (place.role as "scene" | "concept");
  const at = TURNS.indexOf(from);
  for (const step of [1, 2]) {
    const to = TURNS[(at + step) % TURNS.length];
    // A body takes one more part; a scene or a concept only when empty.
    if (to === "body" || !read.slots[to]) return to;
  }
  return null;
}

/** The ring for a node of the held line, or null to keep the free node's ring. */
export function lineVerbsFor(node: FactshiftSimulationNode): ReadonlyArray<RingVerb> | null {
  const place = placeOf(node);
  if (!place) return null;
  const read = readPlace(place.parent);
  if (!read) return null;
  const angleOf = (verb: string) => NODE_VERBS.find(each => each.verb === verb)!.angle;
  const keep = (verb: string) => NODE_VERBS.find(each => each.verb === verb)!;
  // A mark seated beside its name crosses to the other side. It is not renamed as text.
  if (place.role === "side") {
    return [keep("select"), { verb: "side", label: "other side", angle: angleOf("z") }];
  }
  const list: RingVerb[] = [keep("grow"), keep("shrink"), keep("select")];
  list.push({ verb: "rename", label: "rename", angle: angleOf("spin") });
  const lead = (node.mark ?? String(node.name ?? "")).charAt(0);
  const sigil = OPERATORS.some(op => op.sigil === lead) ? lead : "";
  // The name's operator takes the up-right. Otherwise the role does: a word
  // chooses a mark, a concept lifts, a charge scales. A part or a scene turns.
  if (sigil) list.push({ verb: "operator", label: sigil, angle: angleOf("z") });
  else if (place.role === "word") list.push({ verb: "mark", label: "mark", angle: angleOf("z") });
  else if (place.role === "concept") list.push({ verb: "lift", label: "^", angle: angleOf("z") });
  else if (place.role === "charge") list.push({ verb: "charge", label: "charge", angle: angleOf("colorindex") });
  if (place.role === "word") {
    list.push(keep("link"), keep("colorindex"));
    return list;
  }
  list.push({ verb: "drop", label: "drop", angle: angleOf("prune") });
  if (place.role === "part") {
    if (place.index > 0) list.push({ verb: "earlier", label: "earlier", angle: angleOf("link") });
    if (place.index < read.parts.length - 1) list.push({ verb: "later", label: "later", angle: angleOf("colorindex") });
  }
  if (place.role === "part" || place.role === "scene") {
    const to = turnTarget(place);
    if (to && !sigil) list.push({ verb: "turn", label: WALLS[to], angle: angleOf("z") });
    else if (to && sigil) list.push({ verb: "turn", label: WALLS[to], angle: angleOf("colorindex") });
  }
  return list;
}

/** Act a line verb on its node; false when the verb is not a line verb or the node is not the line's. */
export function applyLineVerb(node: FactshiftSimulationNode, verb: string): boolean {
  const place = placeOf(node);
  if (verb === "operator") {
    actOperatorOnce(node);
    return true;
  }
  if (verb === "lift") {
    liftPending(node);
    return true;
  }
  if (!place || !["drop", "earlier", "later", "turn", "rename", "mark", "side"].includes(verb)) return false;
  const line = getHeldLine();
  if (verb === "side") {
    let said = "";
    const next = editLine(line, [...place.parent, ""], (_target, slots) => {
      const flipped = flipWordMarks(slots.word);
      if (flipped === slots.word) return;
      said = `${slots.word} to ${flipped}`;
      slots.word = flipped;
    });
    if (next === line) {
      sayNearHandle("the mark stays on its side");
      return true;
    }
    setHeldLine(next);
    if (said) sayNearHandle(said);
    return true;
  }
  if (verb === "rename") {
    const box = document.querySelector(`g.node-group[data-node-id="${CSS.escape(String(node.id))}"]`)?.getBoundingClientRect();
    renameNode(node, box ? { x: box.left + box.width / 2, y: box.top } : { x: innerWidth / 2, y: innerHeight / 2 });
    return true;
  }
  if (verb === "mark") {
    // The word's mark is the Spw window's: open it at its keys, on the line's own mark.
    void import("../../modes").then(({ setDocumentMode }) => {
      setDocumentMode("spw", false);
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("[data-action=spw-operator-open]")?.click());
    });
    return true;
  }
  const to = verb === "turn" ? turnTarget(place) : null;
  let said = "";
  const next = editLine(line, [...place.parent, ""], (_target, slots, parts) => {
    const value = place.role === "part" ? parts[place.index] ?? ""
      : place.role === "scene" ? slots.scene
      : place.role === "concept" ? slots.concept
      : slots.charge;
    if (!value) return;
    if (verb === "earlier" || verb === "later") {
      const other = place.index + (verb === "earlier" ? -1 : 1);
      if (!(other in parts)) return;
      [parts[place.index], parts[other]] = [parts[other], parts[place.index]];
      said = `${value} ${verb}`;
      return;
    }
    // Drop and turn both take the value out of where it is.
    if (place.role === "part") parts[place.index] = "";
    else if (place.role === "scene") slots.scene = "";
    else if (place.role === "concept") slots.concept = "";
    else slots.charge = "";
    if (verb === "drop") {
      said = `dropped ${value}`;
      return;
    }
    if (to === "body") parts.push(value);
    else if (to === "scene") slots.scene = value;
    else if (to === "concept") slots.concept = value;
    if (to) said = `${value} turned to ${WALLS[to]}`;
  });
  if (next === line) {
    sayNearHandle("the line stays as it is");
    return true;
  }
  setHeldLine(next);
  if (said) sayNearHandle(said);
  return true;
}
