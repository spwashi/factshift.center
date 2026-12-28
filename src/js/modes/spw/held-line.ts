// The line of Spw held on the canvas. It arrives from the address (?spw=),
// and every structural edit on the canvas (a rename, a node moved into a
// container, a reorder, a spawned slot) rewrites it here: the title, the
// heading, the corner box, the address and the anatomy follow. A rule held
// (^node[…]{…}) is a rule in hand: its edits reprogram the canvas, and the
// line it reads is drawn below it (physics-shaders.ts, line-anatomy.ts).
import { projectLineAnatomy } from "./line-anatomy";
import { showHeldExpressions } from "../../ui/held-expressions";
import { setSpwashiItem } from "../../spwashi/storage";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { setTitleText } from "../../ui/h1";
import { writeConceptAddress } from "../../ui/concept-history";
import { regionLandmark, sayNearHandle } from "../../ui/handle-said";
import { bodyPathOf, clearFolds, foldsAway, setFold, toggleFold } from "./brace-folds";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { SPW_LINE_LIMIT, stageHref } from "./stage-address";
import { holdRule } from "./physics-shaders";

function encodeSpw64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

let heldLine = '';
/** The last line the stage was holding, so a stand-in (the map) does not forget it. */
let retainedLine = '';
/** `step`: the line was reached by walking a list (history, a file's lines), not held anew. */
export interface HeldHow { step: boolean }
const listeners = new Set<(line: string, before: string, how: HeldHow) => void>();

export function getHeldLine(): string {
  return heldLine;
}

/** Follow the held line: called with the new line, the one it replaced, and how it came. */
export function onHeldLine(listener: (line: string, before: string, how: HeldHow) => void): void {
  listeners.add(listener);
}

/** The address a copy should hand on: the line in hand, or the one the stage still remembers. */
export function currentStageHref(): string {
  if (window.location.hash.startsWith('#spw64=')) return window.location.href;
  return stageHref(window.location.href, heldLine || retainedLine);
}

/**
 * `leaveFrame`: the line comes from elsewhere (a step through the thread), so
 * an entered page's ?frame= and ?in= stay with the page it was. Kept, a save
 * (frame-page.ts saveIntoFrame) would write the stepped-to line into the
 * entered node's place in its parent. An edit of the entered line keeps them.
 * `retain`: an empty line stands in (the map) and the address keeps the line.
 * `step`: a walk through history or a file's lines reached it (HeldHow).
 */
export function setHeldLine(line: string, { project = true, address = true, title = true, leaveFrame = false, retain = false, step = false } = {}): void {
  const before = heldLine;
  heldLine = line;
  // A rule held, or edited on the canvas, is the visit's rule now (physics-shaders.ts), before anything is drawn.
  if (line !== before) holdRule(line, before);
  if (line) retainedLine = line;
  else if (!retain) retainedLine = '';
  if (line || !retain) setSpwashiItem('parameters.spw-parse-field', line);
  if (title) {
    // The heading's text only: its editor stays in it. The tab's title follows the heading (h1.ts).
    setTitleText(line);
    document.querySelector<HTMLElement>('h1')?.setAttribute('data-expression', '');
  }
  showHeldExpressions(line ? [line] : []);
  if (address) {
    const url = new URL(window.location.href);
    if (line !== before && url.hash.startsWith('#spw64=')) url.hash = '';
    if (line) {
      // Lines past SPW_LINE_LIMIT travel lossless in #spw64= instead of overflowing ?spw=.
      if (line.length > SPW_LINE_LIMIT || line.includes('\n')) {
        url.searchParams.delete('spw');
        url.hash = `#spw64=${encodeSpw64(line)}`;
      } else {
        url.searchParams.set('spw', line);
      }
    } else if (!retain) {
      url.searchParams.delete('spw');
      if (url.hash.startsWith('#spw64=')) url.hash = '';
    }
    const left = leaveFrame && line !== before && url.searchParams.has('frame');
    if (left) {
      url.searchParams.delete('frame');
      url.searchParams.delete('in');
    }
    // Another concept takes a new entry, so back and forward walk between them (concept-history.ts).
    writeConceptAddress(url, before, line);
    // The corner box drew its way up from the address before this write; draw it again without one.
    if (left) showHeldExpressions(line ? [line] : []);
  }
  if (project) {
    projectLineAnatomy(line);
    reinitSpwashi();
  }
  listeners.forEach(listener => listener(line, before, { step }));
}

/**
 * Fold a body of the held line to its braces as written, or draw its parts
 * again. The line stays as it is: only the canvas's reading of it changes
 * (brace-folds.ts). A question's body says why it stays open.
 */
/** Draw the held line again as it stands, after a change in how it is read (reading.ts). */
export function redrawHeldLine(): void {
  if (!heldLine) return;
  projectLineAnatomy(heldLine);
  reinitSpwashi();
}

/** The held line's bodies that are drawn now, each with its fold. */
const drawnBodies = () => (ensureSpwashiInterface().regions ?? []).filter(region => region.fold && region.id.startsWith('anatomy'));

/** Whether some body of the held line could fold: one drawn by its parts that is not a question. */
export const someBodyOpen = (): boolean => drawnBodies().some(region => !region.fold?.folded && foldsAway(region.fold?.word ?? ''));

/** Every body as written, or, when none is left to fold, every body by its parts again. */
export function foldEveryBody(): void {
  if (someBodyOpen()) {
    for (const region of drawnBodies()) {
      const path = bodyPathOf(region.id);
      if (path !== null && region.fold) setFold(path, region.fold.word, true);
    }
  } else {
    clearFolds();
    // What the menu's depth folded opens too, a level at a time (brace-folds.ts).
    for (const region of drawnBodies()) {
      const path = bodyPathOf(region.id);
      if (path !== null && region.fold?.folded) setFold(path, region.fold.word, false);
    }
  }
  redrawHeldLine();
}

export function foldHeldBody(path: string, word: string): void {
  const now = toggleFold(path, word);
  if (now === 'question') {
    sayNearHandle(`${word}{…} stays open: a question closes when the line answers it`);
    return;
  }
  projectLineAnatomy(heldLine);
  reinitSpwashi();
  // The body redrawn is the landmark; drawn on a later frame, the words say it.
  const body = drawnBodies().find(region => bodyPathOf(region.id) === path);
  sayNearHandle(now === 'folded' ? `${word || '·'}{…} as written` : `${word || '·'}{…} drawn by its parts`, { at: body && regionLandmark(body.id), kind: "body" });
}
