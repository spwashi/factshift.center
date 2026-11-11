// How a hand feels on the canvas: plain, as it has been, or lively, where a
// throw flies, a selection draws in, what follows trails, a node leans into its
// speed, and a release can land on a stage mark. One switch, so the two can be
// compared; this browser keeps the choice. What drag, throw and hold mean is
// the same either way. Reduced motion is always plain.
const KEY = 'factshift.hand';

let lively = (() => {
  try {
    return localStorage.getItem(KEY) === 'lively';
  } catch {
    return false;
  }
})();

function paint(): void {
  if (lively) document.body.dataset.hand = 'lively';
  else delete document.body.dataset.hand;
}

const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');

export const isHandLively = (): boolean => lively && !reduced?.matches;

export const handWord = (): string => (lively ? 'lively' : 'plain');

export function toggleHand(): boolean {
  lively = !lively;
  try {
    if (lively) localStorage.setItem(KEY, 'lively');
    else localStorage.removeItem(KEY);
  } catch {
    // A private window keeps nothing; the choice holds for this visit.
  }
  paint();
  return lively;
}

export function initHandFeel(): void {
  paint();
}
