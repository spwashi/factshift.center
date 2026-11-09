// How the canvas reads the held line, apart from what the line says. Each
// choice is kept in this browser and changes only the picture: the line, the
// address and the title stay as written.
//
//   container     the containers' labels, a body's tab, a scene's ( ), a
//   labels        set's [ ], shown or hidden. An image model reads an empty
//                 pair of braces as a malformed permutation, and a still may
//                 want the material alone: a body still reads as a well and
//                 a folded one as a card (region-rects.scss), its tab still
//                 folds it where it was, and { still does.
//   particles     each pair of braces drawn as two particles, an opener and
//                 its closer, with the charge of what they hold between them
//                 (particles.ts), and a [ ] mode as an atom bonded to its word
//                 instead of a frame around it: the line as a molecule.
//   nested forces how strongly each depth feels its laws and its pairs: alike
//                 at every depth, or softer by a step for each body inside a
//                 body, so the same figure repeats at a smaller scale.
const KEY = 'factshift.reading.';

function read(name: string): string {
  try {
    return localStorage.getItem(KEY + name) ?? '';
  } catch {
    return '';
  }
}

function write(name: string, value: string): void {
  try {
    if (value) localStorage.setItem(KEY + name, value);
    else localStorage.removeItem(KEY + name);
  } catch {
    // A private window keeps nothing; the choice holds for the visit.
  }
}

const choices = {
  labels: read('labels') !== 'hidden',
  particles: read('particles') === 'on',
  nested: Number(read('nested')) || 1,
};

/** Container labels show on the page through one attribute (region-rects.scss). */
function paintLabels(): void {
  if (choices.labels) delete document.body.dataset.containerLabels;
  else document.body.dataset.containerLabels = 'hidden';
}

export const containerLabelsShown = (): boolean => choices.labels;

export function toggleContainerLabels(): boolean {
  choices.labels = !choices.labels;
  write('labels', choices.labels ? '' : 'hidden');
  paintLabels();
  return choices.labels;
}

export const particlesOn = (): boolean => choices.particles;

/** The particle reading shows on the page through one attribute too (statement-forms.scss). */
function paintParticles(): void {
  if (choices.particles) document.body.dataset.particles = 'on';
  else delete document.body.dataset.particles;
}

/** Turn the particle reading on or off; the caller draws the held line again. */
export function toggleParticles(): boolean {
  choices.particles = !choices.particles;
  write('particles', choices.particles ? 'on' : '');
  paintParticles();
  return choices.particles;
}

// Nested forces, in plain words: each step is the share a body inside a body
// keeps of its parent's strength.
const NESTED = [
  { share: 1, word: 'alike' },
  { share: 0.6, word: 'softer' },
  { share: 0.3, word: 'faint' },
] as const;

const nestedAt = (): number => Math.max(0, NESTED.findIndex(step => step.share === choices.nested));

/** The share of strength a body at `depth` keeps: 1 at the top, the step's share for each level in. */
export const depthShare = (depth: number): number => choices.nested ** Math.max(0, depth);

/** The word a press of the row leads to. */
export const nextNestedWord = (): string => NESTED[(nestedAt() + 1) % NESTED.length].word;

export function stepNested(): string {
  const next = NESTED[(nestedAt() + 1) % NESTED.length];
  choices.nested = next.share;
  write('nested', next.share === 1 ? '' : String(next.share));
  return next.word;
}

/** Apply what this browser kept, once the page is there. */
export function initReading(): void {
  paintLabels();
  paintParticles();
}
