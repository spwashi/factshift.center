// How long a still hand rests before the canvas or the frame answers it: the
// canvas's ring and the frame's lit edge. A browser preference, shared by
// both, chosen from the [...] menu's hold row or the gesture card.
const choices = { quick: 450, deliberate: 750, slow: 1100 };
export type ReferenceTiming = keyof typeof choices;
const ORDER = Object.keys(choices) as ReferenceTiming[];
let timing: ReferenceTiming = 'deliberate';
try {
  const saved = localStorage.getItem('factshift.reference-timing');
  if (saved && Object.hasOwn(choices, saved)) timing = saved as ReferenceTiming;
} catch { /* The setting still works for this visit. */ }

export const referenceTiming = () => timing;
export const referenceHoldMs = () => choices[timing];
export function setReferenceTiming(value: ReferenceTiming): void {
  timing = value;
  try { localStorage.setItem('factshift.reference-timing', value); } catch { /* Session only. */ }
}

/** The next choice, round from quick to slow: what the menu's hold row steps to. */
export function stepReferenceTiming(): ReferenceTiming {
  setReferenceTiming(ORDER[(ORDER.indexOf(timing) + 1) % ORDER.length]);
  return timing;
}

/** The choice as the menu says it: `%hold[deliberate 750]`. */
export const referenceTimingWords = (value: ReferenceTiming = timing) => `%hold[${value} ${choices[value]}]`;
