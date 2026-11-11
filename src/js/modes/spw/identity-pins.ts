// A pin that belongs to a word and not to a node. A node's own pin (its
// placed, fx and fy) lasts while the same role and name are drawn from one
// line to the next. A word pinned here holds its place on the stage across
// every line that says it, in any slot, through a fold, through entering a
// node, and across visits, so stepping a thread compares lines around a fixed
// point. Where the held line does not say the word, a faint mark stands in
// its place, since an absence is part of the comparison.
//
// Places are shares of the stage, so a pin survives a phone turning. The first
// node to say a pinned word takes the pin; the others stay in their seats and
// the resonance tie already draws them together.
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const KEY = "factshift.pins";
const LIMIT = 12;

export interface IdentityPin {
  word: string;
  x: number;
  y: number;
}

let pins: IdentityPin[] = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(kept)
      ? kept.filter((each): each is IdentityPin => typeof each?.word === "string" && typeof each?.x === "number" && typeof each?.y === "number").slice(-LIMIT)
      : [];
  } catch {
    return [];
  }
})();

function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(pins));
  } catch {
    // A private window keeps nothing. The pins hold for this visit.
  }
}

/** A node's word with its marks and braces taken off: ~water, (water) and <water> are one identity. */
export const identityOf = (name: unknown): string =>
  String(name ?? "").replace(/^[~?!@*^#&=%$.>:]+/, "").replace(/^[[(<{]|[\])>}]$/g, "").trim();

export const pinnedWords = (): readonly IdentityPin[] => pins;
export const isWordPinned = (word: string): boolean => pins.some(each => each.word === word);

export function pinWord(word: string, x: number, y: number, width: number, height: number): void {
  if (!word) return;
  pins = [...pins.filter(each => each.word !== word), { word, x: x / width, y: y / height }].slice(-LIMIT);
  keep();
}

export function unpinWord(word: string): void {
  pins = pins.filter(each => each.word !== word);
  keep();
}

export function clearPins(): void {
  pins = [];
  keep();
}

const saysWord = (line: string, word: string): boolean =>
  new RegExp(`(^|[^\\p{L}\\p{N}_-])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}_-])`, "u").test(line);

/** Seat the pinned words among a line's nodes, and return a faint mark for each word this line does not say. */
export function applyPins(nodes: FactshiftSimulationNode[], width: number, height: number, kind: string, line: string): FactshiftSimulationNode[] {
  const absent: FactshiftSimulationNode[] = [];
  for (const pin of pins) {
    const x = pin.x * width;
    const y = pin.y * height;
    const node = nodes.find(each => identityOf(each.name) === pin.word);
    if (node) {
      Object.assign(node, { x, y, fx: x, fy: y, placed: true, wordPin: true });
      continue;
    }
    // A word put away in a folded body is still said; only a line without it is an absence.
    if (saysWord(line, pin.word)) continue;
    absent.push({ id: `pin:${pin.word}`, identity: `pin:${pin.word}`, name: pin.word, kind: `${kind} + absent`, r: 7, charge: 0, colorindex: 9, x, y, fx: x, fy: y, placed: true, wordPin: true, absent: true } as FactshiftSimulationNode);
  }
  return absent;
}
