// What is written on a node, row by row, and the paper it takes (view/slip.ts).
// The layout (line-anatomy.ts) asks before a node exists, the renderer
// (ui/text.ts, ui/paper.ts) and the lines (edges.ts) after, and all three get
// the same answer.
import { clip } from "../../../util/fit-text";
import { titleLines, type Wrap } from "./title-lines";
import { getNodeText } from "./colors";
import { hangOf, isLooseWord, lookOf, markLook, markRuns, paperOf, roleOf, runsOf, tabOf, widestRow, wordRows, type Paper, type Run } from "../../../../ts/simulation/view/slip";
import { figureOf } from "../../../../ts/simulation/view/marks";
import { pictureOf, printOf, wordsHeight } from "../../../../ts/simulation/view/picture";
import type { Cut } from "../../../../ts/simulation/view/faces";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

// The type a line is set in, by role.
export const WORD_TITLE = 20;
export const NESTED_WORD_TITLE = 15;
export const PART_TITLE = 14;
const SLOT_TITLE = 13;
const LOOSE_TITLE = 15;
// Something longer than a word is read as a note.
const NOTE: Wrap = { chars: 28, lines: 6 };

/** How a note wraps to stand in a table this wide, when that is narrower than it would be. */
export function noteWithin(name: string, width: number): Wrap | undefined {
  let { chars } = NOTE;
  while (chars > 10 && paperFor({ name, wrap: { ...NOTE, chars } }).w > width) chars -= 1;
  return chars < NOTE.chars ? { ...NOTE, chars } : undefined;
}
// A mode's label is cut past this many characters, brackets included.
const MODE_CHARS = 24;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** A title's size: its role's, grown or shrunk with how much a shader has it show (physics-shader.ts). */
export function titleSize(node: FactshiftSimulationNode): number {
  const base = roleTitleSize(node);
  return node.salience === undefined ? base : clamp(Math.round(base * Math.sqrt(node.salience)), 9, Math.max(24, base));
}

function roleTitleSize(node: FactshiftSimulationNode): number {
  // A page of type sets its own sizes (modes/spw/line-typeset.ts).
  if (node.set) return node.set;
  if (node.text?.fontSize) return clamp(node.text.fontSize, 10, 22);
  const role = roleOf(node.kind);
  if (role === 'word') return String(node.id ?? '').split(':').length > 2 ? NESTED_WORD_TITLE : WORD_TITLE;
  if (role === 'part' || role === 'literal') return PART_TITLE;
  if (role === 'scene' || role === 'concept') return SLOT_TITLE;
  if (role === 'charge') return 12;
  if (isLooseWord(node)) return LOOSE_TITLE;
  return clamp(Math.round((node.r ?? 14) * 0.8), 11, 16);
}

/** The rows a node's title is drawn in. `whole` says all of it: the node is selected, or titles are being named. */
export function titleRows(node: FactshiftSimulationNode, whole = false): Run[][] {
  const text = getNodeText(node);
  if (!text) return [];
  // A picture nobody has named is not captioned with its number.
  if (node.image?.href && !roleOf(node.kind) && !isLooseWord(node)) return [];
  if (lookOf(node) !== 'slip') return titleLines(text, node.wrap, whole).map(line => [{ text: line }]);
  if (isLooseWord(node)) return noteRows(titleLines(text, node.wrap ?? NOTE, whole));
  const role = roleOf(node.kind);
  // The ( ) and the < > are drawn as tall as the slip (rects/region-rects.ts), so they are not written on it again.
  if (role === 'scene' || role === 'concept') return titleLines(text.replace(/^[(<]([\s\S]*)[)>]$/, '$1'), node.wrap, whole).map(line => [{ text: line }]);
  const plain = (node.caption === undefined || node.caption === node.name) && (!node.form || node.form === 'item');
  if (role === 'word' && plain && !node.frame && figureOf(text)) return [markRuns(text)];
  if (role === 'word' && plain) {
    const mode = !node.frame ? '' : whole ? `[${node.frame}]` : clip(`[${node.frame}]`, MODE_CHARS);
    return wordRows(titleLines(text, node.wrap, whole).join(' '), mode);
  }
  const lines = titleLines(text, node.wrap, whole);
  if (plain) return lines.length === 1 ? [runsOf(lines[0])] : lines.map(line => [{ text: line }]);
  // A field's name stands over its value in another ink, and a mark's mode is said in the mode's.
  const tone = node.form === 'operator' ? 'mode' as const : undefined;
  return lines.map((line, index) => [{ text: line, tone: node.form === 'binding' && !index ? 'lead' as const : tone }]);
}

/** A loose word reads its marks as a part does; a note is only its words. */
const noteRows = (lines: string[]): Run[][] => (lines.length === 1 ? [runsOf(lines[0])] : lines.map(text => [{ text }]));

/** With marks shown as figures, the one printed at the head of a slip whose name starts with a mark (@rain), a little taller than its letters. */
export function headFigure(node: FactshiftSimulationNode, rows: Run[][], size = titleSize(node)): { sigil: string; size: number } | null {
  if (markLook() !== 'figures') return null;
  const first = rows[0]?.[0];
  return first?.tone === 'mark' && lookOf(node) === 'slip' ? { sigil: first.text, size: size * 1.2 } : null;
}

/** What a node's words are set in, when a line is set in the book face (aspects/faces.scss draws the same). */
function cutOf(node: FactshiftSimulationNode): Cut {
  const role = roleOf(node.kind);
  if (role === 'word') return 'title';
  if (role === 'scene' || role === 'concept') return 'italic';
  // A charge is a mark, and a folded body reads as source.
  return role === 'charge' || node.form === 'literal' ? 'mono' : 'text';
}

/** The paper a node is drawn on: a slip as wide as its title, a tab as tall as its word's slip. */
export function paperFor(node: FactshiftSimulationNode, whole = false): Paper {
  if (lookOf(node) === 'tab') return tabOf((node.r ?? 16) * 2, String(node.name ?? ''), titleSize(node));
  const rows = titleRows(node, whole);
  const size = titleSize(node);
  // A loose word is as large as it is said, not as the disc it might have been.
  const paper = paperOf(widestRow(rows, cutOf(node)), Math.max(1, rows.length), size, isLooseWord(node) || node.image?.href ? 0 : node.r);
  const hang = rows.length === 1 ? hangOf(rows[0]) : null;
  if (hang?.before || hang?.after) paper.hang = { before: hang.before * size, after: hang.after * size };
  if (headFigure(node, rows, size)) paper.w += Math.round(size * 1.2);
  const picture = lookOf(node) === 'slip' ? pictureOf(node) : undefined;
  return picture ? printOf(picture, rows.length ? paper : null, size, node.r, Boolean(node.set)) : paper;
}

/**
 * How far off a node keeps its neighbors. A disc keeps a little more than its
 * rim. A slip has been given its room by the layout, so it asks only for its own
 * height, and a tab asks for none: it stands on its word.
 */
export function elbowRoom(node: FactshiftSimulationNode): number {
  const look = lookOf(node);
  if (look === 'tab' && node.rides) return 0;
  if (look === 'disc') return (node.r ?? 0) * 1.3;
  const paper = paperFor(node);
  // A loose print is met anywhere on its sheet.
  return (paper.print && !roleOf(node.kind) ? Math.max(paper.w, paper.h) : wordsHeight(paper)) / 2;
}

// What each node was last drawn on. The lines and the tabs ask on every frame,
// and a title is only measured again when it is drawn again (render/join.ts).
const drawn = new WeakMap<FactshiftSimulationNode, Paper>();
export const keepPaper = (node: FactshiftSimulationNode, paper: Paper): void => void drawn.set(node, paper);
export const paperOn = (node: FactshiftSimulationNode): Paper => drawn.get(node) ?? paperFor(node);
