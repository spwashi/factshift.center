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
//   depth         how many levels of bodies a line draws by their parts: all,
//                 two or one. A body past them reads as written, a card, until
//                 a hand opens it or the line is entered there, where it is
//                 the top again (brace-folds.ts, frame-page.ts).
//   references    how a written @name or ~#anchor reads: drawn, a line to what
//                 it names; near, a line that draws it near; hidden, none
//                 (references.ts).
import { isLayoutMode, isLayoutScale, type LayoutMode, type LayoutScale } from '../../../ts/simulation/layout-profile';
import { DEPTHS, reachOf, type DepthWord } from '../../../ts/simulation/depth-reach';
import { REFERENCE_READINGS, type ReferenceReading } from '../../../ts/simulation/references';
import {
  isContrastMode,
  isPaletteMode,
  type ContrastMode,
  type PaletteMode,
} from '../../../ts/simulation/expression-palette';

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

const initialLayout = (): LayoutMode => {
  const raw = read('layout');
  return isLayoutMode(raw) ? raw : 'auto';
};

const initialPalette = (): PaletteMode => {
  const raw = read('palette');
  return isPaletteMode(raw) ? raw : 'operator';
};

const initialContrast = (): ContrastMode => {
  const raw = read('contrast');
  return isContrastMode(raw) ? raw : 'auto';
};

const initialReferences = (): ReferenceReading => {
  const raw = read('references');
  return (REFERENCE_READINGS as readonly string[]).includes(raw) ? (raw as ReferenceReading) : 'drawn';
};

const initialScale = (): LayoutScale => {
  const raw = read('scale');
  return isLayoutScale(raw) ? raw : 'room';
};

export const BOX_CUES = ['auto', 'tint', 'line', 'both'] as const;
type BoxCue = typeof BOX_CUES[number];
const savedCue = read('boxCue');

const choices = {
  boxCue: BOX_CUES.find(cue => cue === savedCue) ?? 'auto',
  labels: read('labels') !== 'hidden',
  particles: read('particles') === 'on',
  nested: Number(read('nested')) || 1,
  depth: reachOf(read('depth')),
  references: initialReferences(),
  layout: initialLayout(),
  scale: initialScale(),
  palette: initialPalette(),
  contrast: initialContrast(),
};

/** Container labels show on the page through one attribute (region-rects.scss). */
function paintLabels(): void {
  if (choices.labels) delete document.body.dataset.containerLabels;
  else document.body.dataset.containerLabels = 'hidden';
}

export const containerLabelsShown = (): boolean => choices.labels;

export function setContainerLabels(shown: boolean): boolean {
  choices.labels = shown;
  write('labels', choices.labels ? '' : 'hidden');
  paintLabels();
  return choices.labels;
}

export function toggleContainerLabels(): boolean {
  return setContainerLabels(!choices.labels);
}

export const particlesOn = (): boolean => choices.particles;

/** The particle reading shows on the page through one attribute too (statement-forms.scss). */
function paintParticles(): void {
  if (choices.particles) document.body.dataset.particles = 'on';
  else delete document.body.dataset.particles;
}

export function setParticles(on: boolean): boolean {
  choices.particles = on;
  write('particles', choices.particles ? 'on' : '');
  paintParticles();
  return choices.particles;
}

/** Turn the particle reading on or off; the caller draws the held line again. */
export function toggleParticles(): boolean {
  return setParticles(!choices.particles);
}

// Nested forces, in plain words: each step is the share a body inside a body
// keeps of its parent's strength.
const NESTED = [
  { share: 1, word: 'alike' },
  { share: 0.6, word: 'softer' },
  { share: 0.3, word: 'faint' },
] as const;

export type NestedChoiceWord = (typeof NESTED)[number]['word'];

const nestedAt = (): number => Math.max(0, NESTED.findIndex(step => step.share === choices.nested));

/** The share of strength a body at `depth` keeps: 1 at the top, the step's share for each level in. */
export const depthShare = (depth: number): number => choices.nested ** Math.max(0, depth);

/** The current nested-force word. */
export const nestedWord = (): NestedChoiceWord => NESTED[nestedAt()].word;

/** The word a press of the row leads to. */
export const nextNestedWord = (): string => NESTED[(nestedAt() + 1) % NESTED.length].word;

export function setNestedWord(word: NestedChoiceWord): NestedChoiceWord {
  const found = NESTED.find(step => step.word === word) ?? NESTED[0];
  choices.nested = found.share;
  write('nested', found.share === 1 ? '' : String(found.share));
  return found.word;
}

export function stepNested(): string {
  const next = NESTED[(nestedAt() + 1) % NESTED.length];
  return setNestedWord(next.word);
}

// Depth, in plain words: how many levels of bodies are drawn by their parts (depth-reach.ts).
const depthAt = (): number => Math.max(0, DEPTHS.findIndex(step => step.reach === choices.depth));

/** How many levels of bodies are drawn by their parts: a body this deep or deeper reads as written (brace-folds.ts). */
export const depthReach = (): number => choices.depth;

/** The current depth, in words: all, two or one. */
export const depthWord = (): DepthWord => DEPTHS[depthAt()].word;

export function setDepthWord(word: DepthWord): DepthWord {
  choices.depth = reachOf(word);
  write('depth', word === 'all' ? '' : word);
  return depthWord();
}

/** Turn to the next depth (all, two, one, then all); the caller draws the held line again. */
export const stepDepth = (): DepthWord => setDepthWord(DEPTHS[(depthAt() + 1) % DEPTHS.length].word);

/** How a written reference reads: drawn, near or hidden. */
export const referencesWord = (): ReferenceReading => choices.references;

export function setReferencesWord(word: ReferenceReading): ReferenceReading {
  choices.references = (REFERENCE_READINGS as readonly string[]).includes(word) ? word : 'drawn';
  write('references', choices.references === 'drawn' ? '' : choices.references);
  return choices.references;
}

/** Turn to the next reading of references (drawn, near, hidden, then drawn); the caller draws again. */
export const stepReferences = (): ReferenceReading =>
  setReferencesWord(REFERENCE_READINGS[(REFERENCE_READINGS.indexOf(choices.references) + 1) % REFERENCE_READINGS.length]);

/** Held-line positioning mode: auto adapts to viewport and expression shape. */
export const layoutMode = (): LayoutMode => choices.layout;

export function setLayoutMode(next: LayoutMode): LayoutMode {
  choices.layout = isLayoutMode(next) ? next : 'auto';
  write('layout', choices.layout === 'auto' ? '' : choices.layout);
  if (choices.layout === 'auto') delete document.body.dataset.layout;
  else document.body.dataset.layout = choices.layout;
  return choices.layout;
}

/** Preferred scale of the layout metaphors. `room` is the measure. */
export const layoutScale = (): LayoutScale => choices.scale;

export function setLayoutScale(next: LayoutScale): LayoutScale {
  choices.scale = isLayoutScale(next) ? next : 'room';
  write('scale', choices.scale === 'room' ? '' : choices.scale);
  if (choices.scale === 'room') delete document.body.dataset.scale;
  else document.body.dataset.scale = choices.scale;
  return choices.scale;
}

/** Expression color scheme: canonical operator colors, uniform role colors, or slotHash resonance. */
export const paletteMode = (): PaletteMode => choices.palette;

export function setPaletteMode(next: PaletteMode): PaletteMode {
  choices.palette = isPaletteMode(next) ? next : 'operator';
  write('palette', choices.palette === 'operator' ? '' : choices.palette);
  document.body.dataset.palette = choices.palette;
  return choices.palette;
}

/** Stroke and contrast boost: auto follows `prefers-contrast: more`. */
export const contrastMode = (): ContrastMode => choices.contrast;

function paintContrast(): void {
  if (choices.contrast === 'auto') delete document.body.dataset.contrast;
  else document.body.dataset.contrast = choices.contrast;
}

export function setContrastMode(next: ContrastMode): ContrastMode {
  choices.contrast = isContrastMode(next) ? next : 'auto';
  write('contrast', choices.contrast === 'auto' ? '' : choices.contrast);
  paintContrast();
  return choices.contrast;
}

export const boxCue = (): BoxCue => choices.boxCue;

export function setBoxCue(next: BoxCue): void {
  choices.boxCue = next;
  write('boxCue', next === 'auto' ? '' : next);
  document.body.dataset.boxCue = next;
}

/** Apply what this browser kept, once the page is there. */
export function initReading(): void {
  document.body.dataset.boxCue = choices.boxCue;
  paintLabels();
  paintParticles();
  document.body.dataset.palette = choices.palette;
  if (choices.layout !== 'auto') document.body.dataset.layout = choices.layout;
  if (choices.scale !== 'room') document.body.dataset.scale = choices.scale;
  paintContrast();
}
