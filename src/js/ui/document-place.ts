// The lines this browser has held, most recent last. A swipe asks this place
// where the document is. Stepping moves the cursor and does not rewrite a line.
// Concept history and kept frames are other times. They do not live here.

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

/** Remember a line the reader held. A step through the list does not call this. */
export function rememberLine(line: string): void {
  if (!line) return;
  lines = [...lines.filter(each => each !== line), line].slice(-LIMIT);
  at = lines.length - 1;
  keep();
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
