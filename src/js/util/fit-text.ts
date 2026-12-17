// Text said in the room it has. A cut at a character count ends a word where
// the count runs out (seedlings_of_the_…, (atlas_of_the_bac…), so a still
// shows that there was more and not what it was. Here a cut keeps what
// tells one name from another:
//
//   a phrase           keeps its beginning, cut after its last whole word
//                      (the reader keeps losing…);
//   a joined name      keeps its head and its tail, each cut at a joint
//                      (_ - . / :), since names that share a start differ at
//                      their ends (seedlings…northern_meadow);
//   a pair             keeps both of its ends and says less inside them
//                      ((atlas…backyard), [careful…observation]);
//   one plain word     is cut at the count, as before.
//
// How much room there is comes from where the text is drawn: charsAcross
// reads an element's own font, and fitInPlace says a text again whenever the
// room it was given changes (a resize, a panel opening).

export const FOLD = "…";

const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}", "<": ">", '"': '"', "`": "`" };
const JOINT = /[_\-./:]/;
// A phrase cut after a whole word keeps at least this much of its room, or it
// is cut at the count instead: a space that leaves "a…" is no help.
const KEEP = 2 / 3;

/** A phrase cut after its last whole word that leaves most of the room used. */
function headCut(text: string, chars: number): string {
  const room = chars - FOLD.length;
  const head = text.slice(0, room);
  const space = head.search(/\s\S*$/);
  const kept = space >= room * KEEP ? head.slice(0, space) : head;
  return `${kept.replace(/[\s,;:.]+$/, "")}${FOLD}`;
}

/** The pieces of a joined name, its joints kept as their own pieces: seedlings, _, of, … */
const piecesOf = (text: string): string[] => text.split(/([_\-./:])/).filter(Boolean);

/** As many of `pieces` as fit in `room`, from the front, without a joint at the end. */
function fromFront(pieces: string[], room: number): string {
  let said = "";
  for (const piece of pieces) {
    if (said.length + piece.length > room) break;
    said += piece;
  }
  return said.replace(/[_\-./:]+$/, "");
}

/** As many of `pieces` as fit in `room`, from the back, without a joint at the start. */
function fromBack(pieces: string[], room: number): string {
  let said = "";
  for (let i = pieces.length - 1; i >= 0; i -= 1) {
    if (said.length + pieces[i].length > room) break;
    said = pieces[i] + said;
  }
  return said.replace(/^[_\-./:]+/, "");
}

/** A joined name, its head and its tail kept at joints: seedlings…northern_meadow. */
function middleCut(text: string, chars: number): string {
  const room = chars - FOLD.length;
  const pieces = piecesOf(text);
  let head = fromFront(pieces, Math.ceil(room * 0.55));
  let tail = fromBack(pieces, room - head.length);
  if (tail.length < (room - head.length) * 0.5) {
    // Its last word is longer than its share: that word first (with what
    // follows it, an extension or a number), the head in what is left.
    let at = pieces.length - 1;
    while (at > 0 && (pieces[at].length <= 3 || JOINT.test(pieces[at]))) at -= 1;
    const last = pieces.slice(at).join("");
    tail = last.length <= room - 3 ? last : text.slice(text.length - (room - head.length));
    head = fromFront(pieces, room - tail.length) || text.slice(0, room - tail.length);
  }
  // Room the joints left over goes back to the head, a whole piece at a time.
  head = fromFront(pieces, room - tail.length) || head;
  return `${head}${FOLD}${tail}`;
}

/**
 * At most `chars` characters of `text`, cut where the cut says the most.
 * Text that fits is returned as it is; a cut ends in or holds one ellipsis.
 */
export function clip(text: string, chars: number): string {
  if (text.length <= chars) return text;
  if (chars <= FOLD.length) return chars > 0 ? FOLD : "";
  const close = PAIRS[text[0]];
  if (close && text.length > 2 && text.endsWith(close) && chars >= 4) {
    return `${text[0]}${clip(text.slice(1, -1), chars - 2)}${close}`;
  }
  if (/\s/.test(text.trim())) return headCut(text, chars);
  if (JOINT.test(text.slice(1, -1)) && chars >= 7) return middleCut(text, chars);
  return `${text.slice(0, chars - FOLD.length)}${FOLD}`;
}

/** How many characters of a face `charPx` wide fit across `px`. */
export const charsIn = (px: number, charPx: number): number =>
  charPx > 0 && px > 0 ? Math.floor(px / charPx) : 0;

let measure: CanvasRenderingContext2D | null = null;
// Spw's own characters and plain letters, so a proportional face is measured
// by what it draws, not by its narrowest letter.
const SAMPLE = "garden[care]{seed, water}(atlas) ~#?!";

/** How wide one character of `el`'s font is drawn, in pixels. */
export function charWidthOf(el: Element): number {
  const style = getComputedStyle(el);
  measure ??= document.createElement("canvas").getContext("2d");
  if (!measure) return parseFloat(style.fontSize) * 0.6 || 8;
  measure.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const spacing = parseFloat(style.letterSpacing) || 0;
  return measure.measureText(SAMPLE).width / SAMPLE.length + spacing;
}

/** How many characters of `el`'s font fit across `px` (its own width when not given). */
export function charsAcross(el: HTMLElement, px?: number): number {
  if (px !== undefined) return charsIn(px, charWidthOf(el));
  const style = getComputedStyle(el);
  const pad = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  return charsIn(el.clientWidth - pad, charWidthOf(el));
}

type Fit = { el: HTMLElement; say: (chars: number) => string; least: number };
const placed = new Set<Fit>();
let wired = false;

function sayFit(fit: Fit): void {
  if (!fit.el.isConnected) return void placed.delete(fit);
  const width = fit.el.clientWidth;
  // Not laid out yet (hidden, or not in the page): keep what it says.
  if (!width) return;
  const text = fit.say(Math.max(fit.least, charsAcross(fit.el)));
  if (fit.el.textContent !== text) fit.el.textContent = text;
}

/**
 * Say `el`'s text in the room it is drawn in, once it is laid out, and again
 * whenever the window changes size. `say` is given the characters that fit,
 * never fewer than `least`.
 */
export function fitInPlace(el: HTMLElement, say: (chars: number) => string, least = 12): void {
  // A row redrawn without a resize (stepping through held lines, the drawer
  // toggled) leaves its old fit behind; let it go before taking the new one.
  placed.forEach(old => { if (!old.el.isConnected) placed.delete(old); });
  const fit = { el, say, least };
  placed.add(fit);
  if (!wired && typeof window !== "undefined") {
    wired = true;
    let frame = 0;
    window.addEventListener("resize", () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => placed.forEach(sayFit));
    });
  }
  requestAnimationFrame(() => sayFit(fit));
}
