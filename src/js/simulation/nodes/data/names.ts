// A node that has no name of its own is named from a word and a count from 0:
// node:0, node:1, … The first count no node on the canvas holds is the one
// given, so an emptied canvas starts again at 0. The word is the reader's: the
// [...] menu's "names" row, kept in this browser, or ?names=seed in the
// address for one visit. "letters" names them a, b, … z, aa instead.
// A double-tap renames any node.
import { getNodeCollection } from "../management/collection";

const KEY = "factshift.names";
const DEFAULT_WORD = "node";
// A Spw word: it reads on the canvas, and a line of Spw can use it.
const WORD = /^[A-Za-z_][\w-]*$/;

let visitWord: string | null = null;

function storedWord(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** The word unnamed nodes are named with. */
export function getNameWord(): string {
  const word = visitWord ?? storedWord();
  return word && WORD.test(word) ? word : DEFAULT_WORD;
}

/** Keep a word for this browser; false when it is not a word Spw can use. */
export function setNameWord(word: string): boolean {
  const next = word.trim();
  if (!WORD.test(next)) return false;
  visitWord = null;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // A private window keeps nothing; the word holds for this visit.
    visitWord = next;
  }
  return true;
}

/** ?names=word: this visit's word, kept nowhere. */
export function setVisitNameWord(word: string): void {
  if (WORD.test(word)) visitWord = word;
}

/** a, b, … z, aa, ab, … */
export function letterName(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let name = "";
  do {
    name = String.fromCharCode(97 + (n % 26)) + name;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return name;
}

// Names given in this turn, before their nodes join the canvas: a batch of
// new nodes is named before any of them is added.
let issued = new Set<string>();
let clearing = false;

/** The next free name: the first count from 0 no node holds. */
export function nextNodeName(): string {
  const word = getNameWord();
  const taken = new Set<string>(getNodeCollection().map(node => String(node.name ?? "")));
  for (const name of issued) taken.add(name);
  const nameAt = (n: number) => (word === "letters" ? letterName(n) : `${word}:${n}`);
  let n = 0;
  while (taken.has(nameAt(n))) n++;
  const name = nameAt(n);
  issued.add(name);
  if (!clearing) {
    clearing = true;
    queueMicrotask(() => {
      issued = new Set();
      clearing = false;
    });
  }
  return name;
}
