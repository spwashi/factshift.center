// What this viewer has found by playing: each surface's gestures, kept in this
// browser only. A surface teaches when it is held, or from the menu's
// gestures row; it never shows its card uninvited.
const FOUND_KEY = "factshift.gestures.found";

const known = new Set<string>();

function read(key: string): Set<string> {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    return new Set(Array.isArray(value) ? value.map(String) : []);
  } catch {
    return new Set();
  }
}

function write(key: string, values: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify([...values]));
  } catch {
    // A private window keeps nothing; the gestures still work.
  }
}

export function registerGestureKinds(kinds: string[]): void {
  kinds.forEach(kind => known.add(kind));
}

export function markGestureFound(kind: string): void {
  const found = read(FOUND_KEY);
  if (found.has(kind)) return;
  found.add(kind);
  write(FOUND_KEY, found);
}

export function gestureProgress(): { found: number; total: number } {
  const found = read(FOUND_KEY);
  return { found: [...known].filter(kind => found.has(kind)).length, total: known.size };
}
