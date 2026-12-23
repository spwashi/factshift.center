// Which words here wear a picture, and what a hand does with one: gives it,
// takes it off, makes it larger. The book is memory/picture-book.ts, kept in
// this browser; a picture with no word yet is kept on its node alone.
import { keep, keyOf, mentionOf, readBook, without, worn, writeBook, type Book, type Kept, type Said } from "../../../../ts/memory/picture-book";
import { pictureOf, printSize, SIDES, type Picture } from "../../../../ts/simulation/view/picture";
import { isLooseWord, lookOf, roleOf } from "../../../../ts/simulation/view/slip";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";
import { getNodeCollection } from "../management/collection";

const KEY = "factshift.pictures";
let kept: Book | null = null;

function bookNow(): Book {
  if (kept) return kept;
  try {
    kept = readBook(localStorage.getItem(KEY));
  } catch {
    kept = new Map();
  }
  return kept;
}

/** Keep a book: false when this browser would not take it, and it holds only while the page is open. */
function keepBook(next: Book): boolean {
  kept = next;
  try {
    localStorage.setItem(KEY, writeBook(next));
    return true;
  } catch {
    return false;
  }
}

const WORDS = new Set(["word", "part", "scene", "concept"]);
/** A word a picture can be kept by: one a line or a person wrote. */
export const isWord = (node: FactshiftSimulationNode): boolean =>
  Boolean(keyOf(node.name)) && node.form !== "literal" && lookOf(node) === "slip" && (WORDS.has(roleOf(node.kind)) || isLooseWord(node));

const placeIn = (node: FactshiftSimulationNode): number => node.span?.start ?? Infinity;
/** The words among these nodes, in the order they are read; the ones no line holds come last. */
const wordsOf = (nodes: readonly FactshiftSimulationNode[]): Said[] =>
  nodes.filter(isWord)
    .map(node => ({ id: String(node.id), name: String(node.name), loose: !roleOf(node.kind), at: placeIn(node) }))
    .sort((a, b) => Number(a.loose) - Number(b.loose) || (a.at === b.at ? 0 : a.at - b.at));

const looseNow = (inHand?: FactshiftSimulationNode): FactshiftSimulationNode[] =>
  getNodeCollection().filter(node => node !== inHand && !roleOf(node.kind));

/** What each word of a line being laid out wears, by its id. `inHand`: a loose word on its way into the line. */
export function wornIn(line: readonly FactshiftSimulationNode[], inHand?: FactshiftSimulationNode): ReadonlyMap<string, Picture> {
  return worn(bookNow().size ? wordsOf([...line, ...looseNow(inHand)]) : [], bookNow());
}

/** Give each loose word on the table the picture it wears. A line's words were given theirs as it was laid out. */
export function dressLoose(): void {
  const book = bookNow();
  const nodes = getNodeCollection();
  const wearers = worn(book.size ? wordsOf(nodes) : [], book);
  for (const node of nodes) {
    if (!isLooseWord(node)) continue;
    const picture = wearers.get(String(node.id));
    if (picture) node.image = { ...node.image, href: picture.href, ratio: picture.ratio, side: picture.side };
    else if (node.image?.href) node.image = { ...node.image, href: null, side: undefined };
  }
}

/** The word a picture given to this node goes on: itself, or the word it is a mark of. Null for what says none. */
export function wearerOf(node: FactshiftSimulationNode): FactshiftSimulationNode | null {
  const on = node.rides ? getNodeCollection().find(each => String(each.id) === String(node.rides!.on)) : node;
  return on && (isWord(on) || !on.kind) ? on : null;
}

/** What came of keeping one: a word whose picture was let go to make room, or why it will not last. */
export type Outcome = { kept: true; dropped: string[] } | { kept: false; why: "full" | "closed" };

/** Keep a picture on a word. The caller lays the line out again. */
export function givePicture(node: FactshiftSimulationNode, picture: Picture & { href: string }): Outcome {
  if (!isWord(node)) {
    node.image = { ...node.image, ...picture };
    return { kept: true, dropped: [] };
  }
  const words = wordsOf(getNodeCollection());
  const entry: Kept = { ...picture, at: mentionOf(words, String(node.id)), since: Date.now() };
  const next = keep(bookNow(), String(node.name), entry, words.map(word => word.name));
  if (!next) return { kept: false, why: "full" };
  return keepBook(next.book) ? { kept: true, dropped: next.dropped } : { kept: false, why: "closed" };
}

/** Take a word's picture off it. */
export function takePictureOff(node: FactshiftSimulationNode): void {
  if (isWord(node)) keepBook(without(bookNow(), String(node.name)));
  node.image = { ...node.image, href: null, side: undefined };
}

/** A word written differently on the canvas takes its picture with it, unless the new word has one of its own. */
export function renamePicture(node: FactshiftSimulationNode, to: string): void {
  const book = bookNow();
  const entry = pictureOf(node) && isWord(node) ? book.get(keyOf(node.name)) : undefined;
  if (entry && keyOf(to) && !book.has(keyOf(to))) keepBook(new Map(without(book, String(node.name))).set(keyOf(to), entry));
}

/** A picture nothing said yet, when its node is given a word: it is kept by the word from then on. */
export function namePicture(node: FactshiftSimulationNode, was: string): void {
  const picture = pictureOf(node);
  if (picture && !isLooseWord({ ...node, name: was }) && isLooseWord(node)) givePicture(node, picture);
}

/** How tall a node's picture is drawn, or null when it has none. */
export const pictureSide = (node: FactshiftSimulationNode): number | null => {
  const picture = pictureOf(node);
  return picture ? picture.side ?? Math.max(printSize(picture, node.r).h, SIDES[0]) : null;
};

/** Draw a node's picture this tall, for as long as a hand is on it. */
export function sizePicture(node: FactshiftSimulationNode, side: number): void {
  node.image = { ...node.image, side: Math.round(Math.max(SIDES[0], Math.min(SIDES[1], side))) };
}

/** Keep the size a hand gave a word's picture. True when a line has to make room for it. */
export function keepPictureSize(node: FactshiftSimulationNode): boolean {
  const entry = isWord(node) ? bookNow().get(keyOf(node.name)) : undefined;
  if (!entry || !node.image?.side) return false;
  keepBook(new Map(bookNow()).set(keyOf(node.name), { ...entry, side: node.image.side, since: Date.now() }));
  return Boolean(roleOf(node.kind));
}
