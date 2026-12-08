// Whether a run keeps its stages. The line always stays on the canvas.
// The choice lives on the debug panel, not in the Spw window.
const KEY = "factshift.spw-trace";
let on = false;
try {
  on = localStorage.getItem(KEY) === "1";
} catch {
  on = false;
}
const listeners = new Set<() => void>();

export function traceSteps(): boolean {
  return on;
}

export function setTraceSteps(next: boolean): void {
  on = next;
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // A private window keeps nothing; the choice holds for this visit.
  }
  listeners.forEach(listener => listener());
}

export function onTraceSteps(listener: () => void): void {
  listeners.add(listener);
}
