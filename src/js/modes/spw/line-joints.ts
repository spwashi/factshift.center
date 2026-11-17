// The joints of one line: each is a place a meaning can change, and each turn
// keeps every other place. A mark sits in front of the word. A room is a brace
// pair. A seam is how a body holds its parts, or how two lines regard each
// other. Opening a room plants · for the name the hand will type.
import { OPERATORS } from "./operators";
import {
  compoundOf,
  editLine,
  joinParts,
  linePivots,
  lineSpoken,
  partsOf,
  readLineSlots,
  separatorOf,
  type LineSlots,
} from "./line-slots";

const MARKS = /^[~?!*.^#@&=%$]+/;
const DOING = ["?", "~", "!", "*"] as const;
const WALLS = ["concept", "scene", "mode", "body"] as const;
type Wall = (typeof WALLS)[number];

const PAIR: Record<Wall, string> = {
  concept: "< >",
  scene: "( )",
  mode: "[ ]",
  body: "{ }",
};
const JOINS = [".", ",", ";", "~>"] as const;
const BETWEEN = ["~", "^", "&", "@"] as const;

export type Turn = {
  kind: "line" | "enter";
  /** Walls, drop, and the body's join, so a spread or a pinch can find them. */
  move: "mark" | "open" | "walls" | "drop" | "seam" | "between" | "enter";
  line: string;
  says: string;
  receipt: string;
  /** Spoken site-vocabulary paraphrase when `line` is valid Spw. */
  spoken?: string;
  /** Anatomy segment enterNode reads: word, concept, scene, part0. */
  segment?: string;
  /** Operator name to play on the word while this turn is held. */
  play?: string;
};

export type Joint = {
  id: string;
  label: string;
  /** An empty room, offered rather than filled. */
  empty: boolean;
  turns: Turn[];
};

const clip = (text: string, n = 16): string => {
  const clean = text.trim();
  return clean.length > n ? `${clean.slice(0, n - 1)}…` : clean;
};

const bareWord = (word: string): string => (word.startsWith("#>") ? word : word.replace(MARKS, ""));

const operatorOf = (sigil: string) => OPERATORS.find(op => op.sigil === sigil);

const lineTurn = (
  line: string,
  move: Turn["move"],
  says: string,
  play?: string,
): Turn => ({
  kind: "line",
  move,
  line,
  says,
  receipt: `* ${line}`,
  spoken: lineSpoken(line).text,
  play,
});

const enterTurn = (segment: string, value: string): Turn => ({
  kind: "enter",
  move: "enter",
  line: "",
  says: clip(value, 24),
  receipt: `* ${clip(value, 24)}`,
  segment,
});

/** The line with this mark in front of its word, or "" to let one go. */
export function withFrontMark(line: string, sigil: string): string | null {
  const source = line.trim();
  if (!source || source.startsWith("#>")) return null;
  const bare = bareWord(readLineSlots(source).word);
  if (!bare) return null;
  const next = editLine(source, [], (_target, slots) => {
    slots.word = `${sigil}${bare}`;
  });
  return readLineSlots(next).word === `${sigil}${bare}` ? next : null;
}

function withRoom(line: string, wall: Wall, value: string): string | null {
  const next = editLine(line, [], (_target, slots) => {
    slots[wall] = value;
  });
  return readLineSlots(next)[wall] === value ? next : null;
}

function withoutRoom(line: string, wall: Wall): string | null {
  if (!readLineSlots(line)[wall]) return null;
  const next = editLine(line, [], (_target, slots) => {
    slots[wall] = "";
  });
  return next !== line ? next : null;
}

function turned(line: string, from: Wall, to: Wall): string | null {
  const value = readLineSlots(line)[from];
  if (!value || readLineSlots(line)[to]) return null;
  const next = editLine(line, [], (_target, slots) => {
    slots[from] = "";
    slots[to] = value;
  });
  const slots = readLineSlots(next);
  return !slots[from] && slots[to] === value ? next : null;
}

function withSeam(line: string, separator: string): string | null {
  const body = readLineSlots(line).body;
  const parts = body ? partsOf(body) : [];
  if (parts.length < 2 || separatorOf(body) === separator) return null;
  const next = editLine(line, [], (_target, slots) => {
    slots.body = joinParts(parts, separator);
  });
  return separatorOf(readLineSlots(next).body) === separator ? next : null;
}

function withBetween(line: string, sigil: string): string | null {
  const compound = compoundOf(line);
  if (!compound || compound.mark === sigil) return null;
  const gap = compound.spaced ? ` ${sigil} ` : sigil;
  const next = `${compound.left}${gap}${compound.right}`;
  return compoundOf(next)?.mark === sigil ? next : null;
}

function markJoint(line: string, word: string): Joint | null {
  const mark = word.match(MARKS)?.[0] ?? "";
  if (word.startsWith("#>") || !bareWord(word)) return null;
  const offered = mark && !DOING.includes(mark as (typeof DOING)[number]) ? [mark] : [];
  const cycle = [...offered, ...(mark ? [""] : []), ...DOING.filter(sigil => sigil !== mark)];
  const turns = cycle.flatMap(sigil => {
    const next = withFrontMark(line, sigil);
    if (!next) return [];
    return [lineTurn(next, "mark", sigil || "◌", operatorOf(sigil)?.name)];
  });
  for (const pivot of linePivots(line)) {
    if (pivot.kind === "side" && pivot.status === "read" && !turns.some(turn => turn.line === pivot.line)) {
      turns.push(lineTurn(pivot.line, "mark", `${mark || "◌"} side`, operatorOf(mark)?.name));
    }
  }
  if (!turns.length) return null;
  return { id: "mark", label: mark || "◌", empty: !mark, turns };
}

function wordJoint(word: string): Joint | null {
  const bare = bareWord(word);
  if (!bare) return null;
  return { id: "word", label: clip(bare), empty: false, turns: [enterTurn("word", bare)] };
}

function roomTurns(line: string, wall: Wall, value: string, parts: string[]): Turn[] {
  const turns: Turn[] = [];
  if (value && (wall === "concept" || wall === "scene")) turns.push(enterTurn(wall, value));
  if (value && wall === "body" && parts.length === 1) turns.push(enterTurn("part0", parts[0]));
  if (value) {
    for (const to of WALLS) {
      if (to === wall) continue;
      const next = turned(line, wall, to);
      if (next) turns.push(lineTurn(next, "walls", PAIR[to]));
    }
    const dropped = withoutRoom(line, wall);
    if (dropped) turns.push(lineTurn(dropped, "drop", PAIR[wall]));
  } else {
    const opened = withRoom(line, wall, "·");
    if (opened) turns.push(lineTurn(opened, "open", PAIR[wall]));
  }
  return turns;
}

function roomJoint(line: string, wall: Wall, slots: LineSlots, parts: string[]): Joint | null {
  const value = slots[wall];
  const turns = roomTurns(line, wall, value, parts);
  if (!turns.length) return null;
  const label = value ? `${PAIR[wall].slice(0, 1)} ${clip(value)} ${PAIR[wall].slice(-1)}` : PAIR[wall];
  return { id: wall, label, empty: !value, turns };
}

function seamJoint(line: string, body: string): Joint | null {
  const parts = partsOf(body);
  if (parts.length < 2) return null;
  const now = separatorOf(body);
  const turns = JOINS.flatMap(separator => {
    const next = withSeam(line, separator);
    return next ? [lineTurn(next, "seam", separator)] : [];
  });
  if (!turns.length) return null;
  return { id: "seam", label: now || "·", empty: false, turns };
}

function betweenJoint(line: string): Joint | null {
  const compound = compoundOf(line);
  if (!compound) return null;
  const turns = BETWEEN.flatMap(sigil => {
    const next = withBetween(line, sigil);
    return next ? [lineTurn(next, "between", sigil)] : [];
  });
  if (!turns.length) return null;
  return { id: "between", label: compound.mark, empty: false, turns };
}

/** The joints of a line, in the order it writes its slots, then the rooms it has not opened. */
export function jointsOf(line: string): Joint[] {
  const source = line.trim();
  if (!source) return [];
  const compound = compoundOf(source);
  if (compound) {
    const between = betweenJoint(source);
    return between ? [between] : [];
  }
  const slots = readLineSlots(source);
  if (slots.rest) return [];
  const parts = slots.body ? partsOf(slots.body) : [];
  const joints: Joint[] = [];
  const mark = markJoint(source, slots.word);
  if (mark) joints.push(mark);
  const written = new Set(slots.order ?? []);
  const visit = (key: string): void => {
    if (key === "word") {
      const word = wordJoint(slots.word);
      if (word) joints.push(word);
      return;
    }
    if (!WALLS.includes(key as Wall)) return;
    const room = roomJoint(source, key as Wall, slots, parts);
    if (room) joints.push(room);
    if (key === "body" && slots.body) {
      const seam = seamJoint(source, slots.body);
      if (seam) joints.push(seam);
    }
  };
  for (const key of slots.order ?? []) visit(key);
  if (!written.has("word")) visit("word");
  for (const wall of WALLS) {
    if (written.has(wall)) continue;
    const room = roomJoint(source, wall, slots, parts);
    if (room) joints.push(room);
  }
  return joints;
}

/** The first turn of a move a hand asked for (a spread, a pinch), or -1. */
export function turnOf(joint: Joint, move: Turn["move"]): number {
  return joint.turns.findIndex(turn => turn.move === move);
}
