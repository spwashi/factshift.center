// The lines this browser has held, in the order each was first held, as the
// thread keeps a file's. A swipe asks this place where the document is.
// Stepping, here or through history or a file, moves the cursor and does not
// rewrite or reorder a line. Concept history and kept frames are other times.
// They do not live here.

const KEY = 'factshift.lines';
const LIMIT = 16;

export interface DocumentPlace {
  /** Index in the held lines. -1 when this browser has held none. */
  at: number;
  count: number;
  line: string;
}

let lines: string[] = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(kept) ? kept.filter((each): each is string => typeof each === 'string').slice(-LIMIT) : [];
  } catch {
    return [];
  }
})();
let at = lines.length - 1;

function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // A private window keeps nothing. The lines hold for this visit.
  }
}

export function documentPlace(): DocumentPlace {
  return { at, count: lines.length, line: at >= 0 ? lines[at] ?? '' : '' };
}

/**
 * Remember a line the reader held. A step through a list calls visitLine.
 * A line held before keeps its place and the cursor moves to it, so a step
 * back in history and then ← on the hash keep going back.
 * `edits`: the line this one edits inside its concept (a part added, a slot
 * filled; the caller asks concept-history.ts). It is rewritten where it
 * stands, as the thread rewrites its row and the browser's history its entry,
 * so sixteen lines are sixteen lines, not drafts of one.
 */
export function rememberLine(line: string, edits = ''): void {
  if (!line) return;
  const kept = lines.indexOf(line);
  const edited = edits ? lines.indexOf(edits) : -1;
  if (kept >= 0) {
    at = kept;
    return;
  }
  if (edited >= 0) {
    lines = lines.map((each, index) => (index === edited ? line : each));
    at = edited;
  } else {
    lines = [...lines, line].slice(-LIMIT);
    at = lines.length - 1;
  }
  keep();
}

/** Whether `line` is one of the lines kept here. */
export const isKept = (line: string): boolean => lines.includes(line);

/** A step through history or a file landed on `line`: the cursor moves to it if it is kept, and nothing is added. */
export function visitLine(line: string): void {
  const kept = lines.indexOf(line);
  if (kept >= 0) at = kept;
}

/** Whether a step of `by` (-1 earlier, +1 later) lands on a line. */
export function canStepDocument(by: number): boolean {
  const to = at + by;
  return to >= 0 && to < lines.length;
}

/** The line a step would land on. Empty when the step has nowhere to go. */
export function peekDocument(by: number): string {
  const to = at + by;
  return to >= 0 && to < lines.length ? lines[to] : '';
}

/** Move the cursor. Does not write the held line. */
export function stepDocument(by: number): { landed: boolean; edge: '' | 'earliest' | 'latest'; place: DocumentPlace } {
  if (!lines.length) return { landed: false, edge: '', place: documentPlace() };
  const to = at + by;
  if (to < 0 || to >= lines.length) {
    return { landed: false, edge: to < 0 ? 'earliest' : 'latest', place: documentPlace() };
  }
  at = to;
  return { landed: true, edge: '', place: documentPlace() };
}
