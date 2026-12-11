// Lines kept to compare against, in this browser: a few expressions set
// aside from the thread (which keeps everything held, newest first), each
// wearing a color of its own, since a kept line is a perspective the canvas
// can be read from (the color tool's rule: a color is a perspective). One of
// them may be the reference the held line is compared with (spw-compare.ts).
// The state is clearable whole or a line at a time, and a private window
// keeps it for the visit only.

const KEY = "factshift.kept";
const LIMIT = 8;
// The palette's colors no anatomy role wears (line-anatomy.ts gives the word
// 4, parts 6, the scene 7, the concept 8, a bond 5), taken in turn: teal,
// slate blue, citron, mauve, umber, oxblood.
const PERSPECTIVES = [3, 12, 10, 9, 11, 2] as const;

export interface KeptLine {
  line: string;
  /** Its perspective: a node color index (--node-color-N). */
  color: number;
}

interface KeptState {
  kept: KeptLine[];
  /** The line the held line is compared with, or "". */
  reference: string;
}

let state: KeptState = (() => {
  try {
    const read = JSON.parse(localStorage.getItem(KEY) || "{}");
    const kept = Array.isArray(read.kept)
      ? read.kept.filter((each: unknown): each is KeptLine => typeof (each as KeptLine)?.line === "string" && typeof (each as KeptLine)?.color === "number")
      : [];
    const reference = typeof read.reference === "string" && kept.some((each: KeptLine) => each.line === read.reference) ? read.reference : "";
    return { kept: kept.slice(-LIMIT), reference };
  } catch {
    return { kept: [], reference: "" };
  }
})();

const listeners = new Set<() => void>();

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // A private window keeps nothing; the kept lines hold for this visit.
  }
  listeners.forEach(listener => listener());
}

export const keptLines = (): readonly KeptLine[] => state.kept;
export const referenceLine = (): string => state.reference;
export const keptOf = (line: string): KeptLine | undefined => state.kept.find(each => each.line === line.trim());
export const perspectiveOf = (color: number): string => `var(--node-color-${color})`;

/** Follow the kept lines and the reference. */
export function onKept(listener: () => void): void {
  listeners.add(listener);
}

/** The next color no kept line wears, else the least recent's. */
function freeColor(): number {
  const used = new Set(state.kept.map(each => each.color));
  return PERSPECTIVES.find(color => !used.has(color)) ?? PERSPECTIVES[state.kept.length % PERSPECTIVES.length];
}

/** What keeping did: whether the line is newly kept, and which kept lines went to make room. */
export interface Keeping {
  kept: KeptLine | null;
  added: boolean;
  letGo: string[];
}

/** Keep a line (once); past the limit the oldest that is not the reference goes, and is named. */
export function keep(raw: string): Keeping {
  const line = raw.trim();
  if (!line) return { kept: null, added: false, letGo: [] };
  const known = keptOf(line);
  if (known) return { kept: known, added: false, letGo: [] };
  const kept = { line, color: freeColor() };
  const lines = [...state.kept, kept];
  const letGo: string[] = [];
  while (lines.length > LIMIT) {
    const at = lines.findIndex(each => each.line !== state.reference);
    letGo.push(...lines.splice(at, 1).map(each => each.line));
  }
  state = { ...state, kept: lines };
  save();
  return { kept, added: true, letGo };
}

/** Keep a line (once). Returns it kept. */
export function keepLine(raw: string): KeptLine | null {
  return keep(raw).kept;
}

/** Let one kept line go; if it was the reference, nothing is compared. */
export function forgetLine(line: string): void {
  state = {
    kept: state.kept.filter(each => each.line !== line),
    reference: state.reference === line ? "" : state.reference,
  };
  save();
}

/** Let every kept line go, and stop comparing. */
export function clearKept(): void {
  state = { kept: [], reference: "" };
  save();
}

/** Compare the held line with this one (kept, if it was not), or with nothing. Says what keeping did. */
export function compareWith(line: string): Keeping {
  const keeping = line ? keep(line) : { kept: null, added: false, letGo: [] };
  state = { ...state, reference: keeping.kept?.line ?? "" };
  save();
  return keeping;
}
