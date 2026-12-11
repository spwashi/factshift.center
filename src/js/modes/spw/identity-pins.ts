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
import type { FactshiftSimulationLink, FactshiftSimulationNode } from "../../../ts/types/global";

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

/** A node's word with its marks and braces taken off: ~water, (water), <water> and (~water) are one identity. */
export const identityOf = (name: unknown): string =>
  String(name ?? "")
    .trim()
    .replace(/^[~?!@*^#&=%$.:]+/, "")
    .replace(/^[[(<{]|[\])>}]$/g, "")
    .replace(/^[~?!@*^#&=%$.>:]+|[~?!@*^#&=%$.>:]+$/g, "")
    .trim();

const SYMBOL_RE = /^[\p{L}\p{N}_][\p{L}\p{N}_.-]*$/u;
const SIDE_MARK_RE = /\b(before|after)\b/;

/** Normalized co-referential symbol key for resonance, or "" for structural/prose/particle nodes. */
export function resonateKeyOf(node: FactshiftSimulationNode): string {
  if (node.particle || node.absent || node.form === "literal") return "";
  if (SIDE_MARK_RE.test(String(node.kind ?? ""))) return "";
  const key = identityOf(node.name).toLowerCase();
  return SYMBOL_RE.test(key) ? key : "";
}

/** Link co-referential symbols across marks and container walls (~atp with atp, <omega> with omega).
 *  A pair is one couple. Three or more close into a cycle, so the first node seen is not the origin. */
export function resonateNodes(nodes: FactshiftSimulationNode[], anatomyKind = "anatomy"): FactshiftSimulationLink[] {
  const byKey = new Map<string, FactshiftSimulationNode[]>();
  for (const node of nodes) {
    const key = resonateKeyOf(node);
    if (!key) continue;
    const group = byKey.get(key);
    if (group) group.push(node);
    else byKey.set(key, [node]);
  }
  const links: FactshiftSimulationLink[] = [];
  for (const echoes of byKey.values()) {
    if (echoes.length < 2) continue;
    for (const node of echoes) {
      node.colorindex = 9;
      if (!String(node.kind ?? "").endsWith(" + resonant")) node.kind = `${node.kind ?? anatomyKind} + resonant`;
    }
    const tie = (source: FactshiftSimulationNode, target: FactshiftSimulationNode) => {
      links.push({
        source: source.id!,
        target: target.id!,
        strength: 0.03,
        colorindex: 9,
        kind: `${anatomyKind} + resonance`,
      });
    };
    for (let index = 1; index < echoes.length; index += 1) tie(echoes[index - 1], echoes[index]);
    if (echoes.length > 2) tie(echoes[echoes.length - 1], echoes[0]);
  }
  return links;
}

/** Single contiguous edit window between `prevLine` and `nextLine`. */
export function editWindowOf(prevLine: string, nextLine: string): { editStart: number; prevEditEnd: number; delta: number } {
  let prefix = 0;
  const minLen = Math.min(prevLine.length, nextLine.length);
  while (prefix < minLen && prevLine.charCodeAt(prefix) === nextLine.charCodeAt(prefix)) prefix++;
  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    prevLine.charCodeAt(prevLine.length - 1 - suffix) === nextLine.charCodeAt(nextLine.length - 1 - suffix)
  ) {
    suffix++;
  }
  return {
    editStart: prefix,
    prevEditEnd: prevLine.length - suffix,
    delta: nextLine.length - prevLine.length,
  };
}

const roleKeyOf = (node: FactshiftSimulationNode): string =>
  `${String(node.kind ?? "").replace(/ \+ resonant$/, "")}|${node.name ?? ""}`;

function transferNodeState(before: FactshiftSimulationNode, node: FactshiftSimulationNode): void {
  if (node.fx == null && typeof before.x === "number") {
    node.x = before.x;
    node.y = before.y;
    if (typeof before.vx === "number") node.vx = before.vx;
    if (typeof before.vy === "number") node.vy = before.vy;
  }
  if (before.placed && !before.wordPin && before.fx != null && before.fy != null) {
    node.placed = true;
    node.fx = before.fx;
    node.fy = before.fy;
    node.x = before.fx;
    node.y = before.fy;
    if (typeof before.vx === "number") node.vx = before.vx;
    if (typeof before.vy === "number") node.vy = before.vy;
  }
  if (typeof before.r === "number" && before.r !== node.r) {
    node.r = before.r;
    node.mass = undefined;
    // The size carries with the shader factor it was given under, so a reading under another shader starts from it.
    node.shaded = before.shaded;
  }
}

/**
 * Carry positions, velocities, sizes, and occurrence-specific hand pins from
 * `prevNodes` to `nextNodes`: first by source span + edit byte offset, then by
 * ordered role|name buckets, then by bare referent across container wall turns.
 */
export function carryAcrossEdit(
  prevNodes: FactshiftSimulationNode[],
  nextNodes: FactshiftSimulationNode[],
  prevLine: string,
  nextLine: string,
): void {
  if (!prevNodes.length || !nextNodes.length) return;
  const usedPrev = new Set<FactshiftSimulationNode>();
  const usedNext = new Set<FactshiftSimulationNode>();

  if (prevLine && nextLine) {
    const { editStart, prevEditEnd, delta } = editWindowOf(prevLine, nextLine);
    for (const before of prevNodes) {
      const span = before.span;
      if (!span) continue;
      const expected = span.end <= editStart
        ? span
        : span.start >= prevEditEnd
          ? { start: span.start + delta, end: span.end + delta }
          : null;
      if (!expected) continue;
      const beforeId = identityOf(before.name) || String(before.name ?? "");
      const match = nextNodes.find(candidate => {
        if (usedNext.has(candidate) || !candidate.span) return false;
        if (candidate.span.start !== expected.start || candidate.span.end !== expected.end) return false;
        const candId = identityOf(candidate.name) || String(candidate.name ?? "");
        return candId === beforeId && Boolean(before.particle) === Boolean(candidate.particle);
      });
      if (match) {
        transferNodeState(before, match);
        usedPrev.add(before);
        usedNext.add(match);
      }
    }
  }

  const byRole = new Map<string, FactshiftSimulationNode[]>();
  for (const before of prevNodes) {
    if (usedPrev.has(before)) continue;
    const key = roleKeyOf(before);
    if (!byRole.has(key)) byRole.set(key, []);
    byRole.get(key)!.push(before);
  }
  for (const node of nextNodes) {
    if (usedNext.has(node)) continue;
    const queue = byRole.get(roleKeyOf(node));
    const before = queue?.shift();
    if (before) {
      transferNodeState(before, node);
      usedPrev.add(before);
      usedNext.add(node);
    }
  }

  const byReferent = new Map<string, FactshiftSimulationNode[]>();
  for (const before of prevNodes) {
    if (usedPrev.has(before)) continue;
    const ref = resonateKeyOf(before);
    if (!ref) continue;
    if (!byReferent.has(ref)) byReferent.set(ref, []);
    byReferent.get(ref)!.push(before);
  }
  for (const node of nextNodes) {
    if (usedNext.has(node)) continue;
    const ref = resonateKeyOf(node);
    if (!ref) continue;
    const before = byReferent.get(ref)?.shift();
    if (before) {
      transferNodeState(before, node);
      usedPrev.add(before);
      usedNext.add(node);
    }
  }
}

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
    const matches = nodes.filter(each => identityOf(each.name) === pin.word);
    if (matches.some(each => each.placed && !each.wordPin && each.fx != null && each.fy != null)) continue;
    const node = matches.find(each => !each.placed) ?? matches[0];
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
