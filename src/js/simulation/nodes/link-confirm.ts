// How a drop becomes a tie. The reflex panel's motion card cycles it.
//   now     letting go writes the link
//   prime   letting go holds the tie (~); ! writes it
//   gather  letting go collects on the node; ! links them on its color,
//           ^ writes them into the held line's body
//   react   letting go of one free node on another reacts their names:
//           where a free hand meets (reactions.ts) the two become one node
//           named by the product; where none does, both stay as they were
// A pending tie is a stance, not a page: the address stays.
import { appendLinks, getLinkCollection } from "../edges/management/index";
import { getAllNodes } from "./data/selectors/multiple";
import { editLine, joinParts, partsOf, readsWhole, separatorOf } from "../../modes/spw/line-slots";
import { getHeldLine, setHeldLine } from "../../modes/spw/held-line";
import { reinitSpwashi, tickSpwashi } from "../../spwashi/simulation-state";
import { sayNearHandle } from "../../ui/handle-said";
import { removeNodeEdges } from "../edges/data/set";
import { removeNodeFromCollection } from "./management/mutation";
import { react, reactionSaid } from "../../../ts/simulation/reactions";
import type { FactshiftSimulationLink, FactshiftSimulationNode } from "../../../ts/types/global";

export type TieMode = "now" | "prime" | "gather" | "react";

const ORDER: TieMode[] = ["now", "prime", "gather", "react"];
const KEY = "factshift.tie";

const readMode = (): TieMode => {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === "prime" || stored === "gather" || stored === "now" || stored === "react") return stored;
  } catch {
    // This visit keeps the choice.
  }
  return "now";
};

let mode: TieMode = readMode();

type Pending =
  | { kind: "prime"; sourceIds: string[]; targetId: string }
  | { kind: "gather"; hostId: string; memberIds: string[] };

let pending: Pending | null = null;

export const getTieMode = (): TieMode => mode;

export function cycleTieMode(): TieMode {
  mode = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // This visit keeps the choice.
  }
  return mode;
}

const idOf = (node: FactshiftSimulationNode): string => String(node.id ?? "");

const endId = (end: unknown): string => String(typeof end === "object" && end ? (end as FactshiftSimulationNode).id : end);

const nodeById = (id: string): FactshiftSimulationNode | undefined => getAllNodes().find(node => idOf(node) === id);

const bare = (node: FactshiftSimulationNode): string => String(node.name ?? "").replace(/^[~?!*.^#@&=%$]+/, "") || String(node.name ?? "");

/** prime while a drop is held, gather while nodes sit on a host, else nothing. */
export function tieOf(id: unknown): "prime" | "gather" | null {
  if (!pending) return null;
  const key = String(id ?? "");
  if (pending.kind === "prime") return pending.sourceIds.includes(key) || pending.targetId === key ? "prime" : null;
  return pending.hostId === key || pending.memberIds.includes(key) ? "gather" : null;
}

const drawn = (source: FactshiftSimulationNode, target: FactshiftSimulationNode): boolean => getLinkCollection().some(link => {
  if (link.kind !== "drawn") return false;
  const s = endId(link.source);
  const t = endId(link.target);
  const a = idOf(source);
  const b = idOf(target);
  return (s === a && t === b) || (s === b && t === a);
});

const asDrawn = (source: FactshiftSimulationNode, target: FactshiftSimulationNode): FactshiftSimulationLink => ({
  source,
  target,
  strength: 0.12,
  kind: "drawn",
  colorindex: source.colorindex ?? 0,
} as FactshiftSimulationLink);

/**
 * Hold the drop instead of writing it, when the tie mode says so.
 * False means the caller writes the link now.
 */
export function offerTie(sources: FactshiftSimulationNode[], target: FactshiftSimulationNode): boolean {
  if (mode === "now") return false;
  const from = sources.filter(source => idOf(source) && idOf(source) !== idOf(target));
  if (!from.length) return true;
  if (mode === "react") return reactDrop(from, target);
  if (mode === "prime") {
    pending = { kind: "prime", sourceIds: from.map(idOf), targetId: idOf(target) };
    sayNearHandle(`~ ${from.map(bare).join(" · ")}`);
  } else {
    const prior = pending?.kind === "gather" && pending.hostId === idOf(target) ? pending.memberIds : [];
    const memberIds = [...new Set([...prior, ...from.map(idOf)])];
    pending = { kind: "gather", hostId: idOf(target), memberIds };
    sayNearHandle(`~ ${memberIds.length}`);
  }
  tickSpwashi();
  return true;
}

/** A node the line or a reading draws is not free to react: its name is a place in that text. */
const isFree = (node: FactshiftSimulationNode): boolean => !/^(anatomy|reading):/.test(idOf(node)) && Boolean(String(node.name ?? "").trim());

/**
 * One free node let go on another: their names react. The target takes the
 * product as its name and the dropped node is gone, with its links. Nothing
 * else changes, and nothing is linked when no reaction forms.
 */
function reactDrop(sources: FactshiftSimulationNode[], target: FactshiftSimulationNode): boolean {
  const [source] = sources;
  if (sources.length !== 1 || !isFree(source) || !isFree(target)) {
    sayNearHandle("react takes one free node onto another");
    return true;
  }
  const a = String(source.name).trim();
  const b = String(target.name).trim();
  const reaction = react(a, b);
  sayNearHandle(reactionSaid(a, b, reaction));
  if (reaction.product === null) return true;
  target.name = reaction.product;
  removeNodeFromCollection(source);
  removeNodeEdges(source);
  reinitSpwashi();
  return true;
}

/** ! writes the held tie. A gather takes the host's color, so the ties pull. */
export function actPending(): boolean {
  if (!pending) return false;
  const held = pending;
  pending = null;
  if (held.kind === "prime") {
    const target = nodeById(held.targetId);
    const sources = held.sourceIds.map(nodeById).filter((node): node is FactshiftSimulationNode => Boolean(node));
    if (target && sources.length) {
      appendLinks(...sources.filter(source => !drawn(source, target)).map(source => asDrawn(source, target)));
      sayNearHandle(`! ${sources.length}`);
      reinitSpwashi();
    }
    return true;
  }
  const host = nodeById(held.hostId);
  const members = held.memberIds.map(nodeById).filter((node): node is FactshiftSimulationNode => Boolean(node));
  if (host && members.length) {
    for (const member of members) member.colorindex = host.colorindex;
    appendLinks(...members.filter(member => !drawn(member, host)).map(member => asDrawn(member, host)));
    sayNearHandle(`! ${members.length}`);
    reinitSpwashi();
  }
  return true;
}

/** ^ writes a gather into the held line's body. The page stays. */
export function liftPending(host?: FactshiftSimulationNode): boolean {
  if (!pending || pending.kind !== "gather") return false;
  const members = pending.memberIds.map(nodeById).filter((node): node is FactshiftSimulationNode => Boolean(node));
  const names = [...new Set(members.map(bare).filter(Boolean))];
  if (!names.length) return false;
  const line = getHeldLine();
  const next = line && readsWhole(line)
    ? editLine(line, [], (_target, slots) => {
      const have = slots.body ? partsOf(slots.body) : [];
      const add = names.filter(name => name !== slots.word && !have.includes(name));
      if (!add.length) return;
      slots.body = joinParts([...have, ...add], separatorOf(slots.body) || ".");
    })
    : `${bare(host ?? members[0])}{${names.join(".")}}`;
  if (!next || next === line) {
    sayNearHandle("^");
    return true;
  }
  pending = null;
  setHeldLine(next);
  sayNearHandle(`^ ${next}`);
  return true;
}
