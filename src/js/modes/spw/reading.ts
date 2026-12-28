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
//   marks         a mark beside its word: letters, the character as written;
//                 figures, its engraved drawing on a tab; words, its plain name
//                 (view/slip.ts), for reading without signs.
//   table         what the line is laid on: plaster, stage, threads, shell or
//                 husk, each with its own ink and light (view/tables.ts).
//   patchwork     the cloth between the table and the line: none; print, every
//                 word on a patch of its own, cut from the cloth of the braces
//                 that hold it; plain, the same patches in one color each;
//                 or pattern, the paper they are cut by, with what each is
//                 cut from written in it
//                 (view/patchwork.ts, view/cloth.ts, simulation/quilt.ts).
//   slips         what a word is written on: film, which the table shows
//                 through, the more solid the more the word weighs; or paper.
//   frame         the canvas's own edge: open, none; box, a wall what is on it
//                 stays inside; mat, a border over it, which what has left the
//                 line lies behind.
//   references    how a written @name or ~#anchor reads: drawn, a line to what
//                 it names; near, a line that draws it near; hidden, none
//                 (references.ts).
import { isLayoutMode, isLayoutScale, type LayoutMode, type LayoutScale } from '../../../ts/simulation/layout-profile';
import { DEPTHS, reachOf, type DepthWord } from '../../../ts/simulation/depth-reach';
import { REFERENCE_READINGS, type ReferenceReading } from '../../../ts/simulation/references';
import { TABLES, type Table } from '../../../ts/simulation/view/tables';
import { LOOK_CHOICES, FRAME_LOOKS, inLook, readLook, SLIP_LOOKS, type FrameLook, type Look, type SlipLook } from '../../../ts/simulation/view/looks';
import { PATCHWORK_LOOKS, type PatchworkLook } from '../../../ts/simulation/view/cloth';
import { LINE_LOOKS, type LineLook } from '../../../ts/simulation/view/rake';
import { FACES, setFace, type Face } from '../../../ts/simulation/view/faces';
import { cutClose, MARK_LOOKS, markLook, setMarkLook, type MarkLook } from '../../../ts/simulation/view/slip';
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
/** ?look=husk.mat: a look for this visit (view/looks.ts). It is drawn, and what this browser keeps stays as it was. */
const asked = readLook(new URLSearchParams(window.location.search).get('look') ?? '');
/** The choice kept under a name, or the first of its words. */
const kept = <T extends string>(name: string, words: readonly T[]): T => words.find(word => word === read(name)) ?? words[0];

const choices = {
  boxCue: BOX_CUES.find(cue => cue === savedCue) ?? 'auto',
  labels: read('labels') !== 'hidden',
  particles: read('particles') === 'on',
  nested: Number(read('nested')) || 1,
  depth: reachOf(read('depth')),
  references: initialReferences(),
  layout: asked.layout ?? initialLayout(),
  scale: initialScale(),
  palette: initialPalette(),
  contrast: initialContrast(),
  table: asked.table ?? kept('table', TABLES),
  type: asked.type ?? kept('type', FACES),
  slips: asked.slips ?? kept('slips', SLIP_LOOKS),
  frame: asked.frame ?? kept('frame', FRAME_LOOKS),
  patchwork: asked.patchwork ?? kept('patchwork', PATCHWORK_LOOKS),
  edges: asked.edges ?? kept('edges', LOOK_CHOICES.edges),
  lines: asked.lines ?? kept('lines', LINE_LOOKS),
};
// The layout makes room for a mark as it is shown, so this one is known before the first line is laid out.
setMarkLook(asked.marks ?? kept('marks', MARK_LOOKS));
cutClose(choices.layout === 'typeset');
setFace(choices.type);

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
  cutClose(choices.layout === 'typeset');
  if (choices.layout === 'auto') delete document.body.dataset.layout;
  else document.body.dataset.layout = choices.layout;
  readdress();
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

/** A drawing's choice on the page: an attribute, or none for the one it starts with. */
function paint(name: 'marks' | 'table' | 'type' | 'slips' | 'frame' | 'patchwork' | 'edges' | 'lines', word: string, first: string): void {
  if (name === 'slips' && (word === 'glass' || word === 'fiber')) {
    const image = document.querySelector('#node-' + word + ' image');
    if (image && !image.hasAttribute('href')) image.setAttribute('href', word === 'glass'
      ? new URL('../../../images/node-glass.webp', import.meta.url).href
      : new URL('../../../images/node-fiber.webp', import.meta.url).href);
  }
  if (word === first) delete document.body.dataset[name];
  else document.body.dataset[name] = word;
}

/** How a mark is shown beside its word; the caller draws the held line again. */
export const marksWord = markLook;
export function setMarksWord(next: MarkLook): MarkLook {
  setMarkLook(MARK_LOOKS.includes(next) ? next : MARK_LOOKS[0]);
  write('marks', markLook() === MARK_LOOKS[0] ? '' : markLook());
  paint('marks', markLook(), MARK_LOOKS[0]);
  readdress();
  return markLook();
}

/** What the line is laid on. */
export const tableWord = (): Table => choices.table;
export function setTableWord(next: Table): Table {
  choices.table = TABLES.includes(next) ? next : TABLES[0];
  write('table', choices.table === TABLES[0] ? '' : choices.table);
  paint('table', choices.table, TABLES[0]);
  readdress();
  return choices.table;
}

/** The face words are set in; the caller draws the held line again. */
export const typeWord = (): Face => choices.type;
export function setTypeWord(next: Face): Face {
  choices.type = setFace(FACES.includes(next) ? next : FACES[0]);
  write('type', choices.type === FACES[0] ? '' : choices.type);
  paint('type', choices.type, FACES[0]);
  readdress();
  return choices.type;
}

/** What a word is written on. */
export const slipsWord = (): SlipLook => choices.slips;
export function setSlipsWord(next: SlipLook): SlipLook {
  choices.slips = SLIP_LOOKS.includes(next) ? next : SLIP_LOOKS[0];
  write('slips', choices.slips === SLIP_LOOKS[0] ? '' : choices.slips);
  paint('slips', choices.slips, SLIP_LOOKS[0]);
  readdress();
  return choices.slips;
}

/** The cloth under the line. */
export const patchworkWord = (): PatchworkLook => choices.patchwork;
export function setPatchworkWord(next: PatchworkLook): PatchworkLook {
  choices.patchwork = PATCHWORK_LOOKS.includes(next) ? next : PATCHWORK_LOOKS[0];
  write('patchwork', choices.patchwork === PATCHWORK_LOOKS[0] ? '' : choices.patchwork);
  paint('patchwork', choices.patchwork, PATCHWORK_LOOKS[0]);
  readdress();
  return choices.patchwork;
}

export const edgesWord = (): Look['edges'] => choices.edges;
export function setEdgesWord(next: Look['edges']): void {
  choices.edges = LOOK_CHOICES.edges.includes(next) ? next : 'ink';
  write('edges', choices.edges === 'ink' ? '' : choices.edges);
  paint('edges', choices.edges, 'ink');
  readdress();
}

/** The lines on the table. */
export const linesWord = (): LineLook => choices.lines;
export function setLinesWord(next: LineLook): LineLook {
  choices.lines = LINE_LOOKS.includes(next) ? next : LINE_LOOKS[0];
  write('lines', choices.lines === LINE_LOOKS[0] ? '' : choices.lines);
  paint('lines', choices.lines, LINE_LOOKS[0]);
  readdress();
  return choices.lines;
}

/** The canvas's edge. */
export const frameWord = (): FrameLook => choices.frame;
export function setFrameWord(next: FrameLook): FrameLook {
  choices.frame = FRAME_LOOKS.includes(next) ? next : FRAME_LOOKS[0];
  write('frame', choices.frame === FRAME_LOOKS[0] ? '' : choices.frame);
  paint('frame', choices.frame, FRAME_LOOKS[0]);
  readdress();
  return choices.frame;
}

/** The look chosen, whole (view/looks.ts). */
export const lookNow = (): Look =>
  ({ table: choices.table, frame: choices.frame, patchwork: choices.patchwork, lines: choices.lines, edges: choices.edges, type: choices.type, layout: choices.layout, slips: choices.slips, marks: markLook() });

/** An address that names a look goes on naming the one drawn. */
function readdress(): void {
  if (new URLSearchParams(window.location.search).has('look')) history.replaceState(history.state, '', inLook(window.location.href, lookNow()));
}

type Trial = Pick<Look, 'table' | 'frame'>;
let trial: Trial | null = null;
/** The edge and the table drawn now: ones tried on, or the ones chosen. */
export const frameShown = (): FrameLook => trial?.frame ?? choices.frame;
export const tableShown = (): Table => trial?.table ?? choices.table;

/**
 * Draw the canvas on a table and in a frame without choosing them, or with null
 * put back the ones chosen. The page's corners keep the room they have, so
 * nothing moves under the hand that is trying them.
 */
export function tryLook(next: Trial | null): void {
  if (!next && !trial) return;
  if (next && !trial) document.body.style.setProperty('--edge', getComputedStyle(document.body).getPropertyValue('--edge'));
  if (!next) document.body.style.removeProperty('--edge');
  trial = next;
  document.body.toggleAttribute('data-trying', Boolean(next));
  paint('table', (next ?? choices).table, TABLES[0]);
  paint('frame', (next ?? choices).frame, FRAME_LOOKS[0]);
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
  paint('marks', markLook(), MARK_LOOKS[0]);
  paint('table', choices.table, TABLES[0]);
  paint('type', choices.type, FACES[0]);
  paint('slips', choices.slips, SLIP_LOOKS[0]);
  paint('frame', choices.frame, FRAME_LOOKS[0]);
  paint('patchwork', choices.patchwork, PATCHWORK_LOOKS[0]);
  paint('lines', choices.lines, LINE_LOOKS[0]);
  paint('edges', choices.edges, 'ink');
  paintContrast();
}
