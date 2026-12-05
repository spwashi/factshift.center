// A selection is a set of lines. A slot query is one atom. & ∩, | ∪, \ difference,
// ~ complement. · is the selection already in hand. * is every canvas node.
import { compoundOf, partsOf, readLineSlots } from "../spw/line-slots";

export type Ask = {
  word?: string;
  mode?: string;
  body?: string;
  scene?: string;
  concept?: string;
};

export type Selection =
  | { kind: "all" }
  | { kind: "held" }
  | { kind: "ask"; ask: Ask }
  | { kind: "not"; of: Selection }
  | { kind: "and"; of: Selection[] }
  | { kind: "or"; of: Selection[] }
  | { kind: "diff"; left: Selection; right: Selection };

const SLOT_KEYS = ["word", "mode", "body", "scene", "concept"] as const;
const MARKS = /^[~?!*.^#@&=%$]+/;

export function parseSelection(source: string): Selection | null {
  const text = source.trim();
  if (!text) return null;
  try {
    const reader = createReader(text);
    const selection = reader.parseOr();
    reader.skip();
    return reader.done() ? selection : null;
  } catch {
    return null;
  }
}

export function touchedSlots(selection: Selection): string[] {
  const found = new Set<string>();
  const walk = (node: Selection): void => {
    if (node.kind === "ask") {
      for (const key of SLOT_KEYS) {
        if (node.ask[key] !== undefined) found.add(key);
      }
      return;
    }
    if (node.kind === "not") walk(node.of);
    else if (node.kind === "and" || node.kind === "or") node.of.forEach(walk);
    else if (node.kind === "diff") {
      walk(node.left);
      walk(node.right);
    }
  };
  walk(selection);
  return SLOT_KEYS.filter(key => found.has(key));
}

export function holdsLine(line: string, selection: Selection, held: boolean): boolean {
  if (selection.kind === "all") return true;
  if (selection.kind === "held") return held;
  if (selection.kind === "not") return !holdsLine(line, selection.of, held);
  if (selection.kind === "and") return selection.of.every(each => holdsLine(line, each, held));
  if (selection.kind === "or") return selection.of.some(each => holdsLine(line, each, held));
  if (selection.kind === "diff") {
    return holdsLine(line, selection.left, held) && !holdsLine(line, selection.right, held);
  }
  return askHolds(line, selection.ask);
}

function askHolds(line: string, ask: Ask): boolean {
  const compound = compoundOf(line);
  if (compound) return askHolds(compound.left, ask) || askHolds(compound.right, ask);
  const slots = readLineSlots(line);
  const bare = slots.word.replace(MARKS, "");
  if (ask.word !== undefined && !prefix(bare, ask.word) && !prefix(slots.word, ask.word)) return false;
  if (ask.mode !== undefined && !present(slots.mode, ask.mode)) return false;
  if (ask.scene !== undefined && !present(slots.scene, ask.scene)) return false;
  if (ask.concept !== undefined && !present(slots.concept, ask.concept)) return false;
  if (ask.body !== undefined && !bodyHolds(slots.body, ask.body)) return false;
  return true;
}

function prefix(value: string, wanted: string): boolean {
  // An empty slot asked for ({}, [], (), <>) means the line has one, as * does.
  if (wanted === "*" || wanted === "") return value.trim().length > 0;
  return value.toLowerCase().startsWith(wanted.toLowerCase());
}

function present(value: string, wanted: string): boolean {
  return prefix(value, wanted);
}

function bodyHolds(body: string, wanted: string): boolean {
  if (wanted === "*" || wanted === "") return body.trim().length > 0;
  if (present(body, wanted)) return true;
  return partsOf(body).some(part => present(part, wanted));
}

function createReader(source: string) {
  let i = 0;
  const skip = (): void => {
    while (i < source.length && /\s/.test(source[i])) i += 1;
  };
  const parseOr = (): Selection => {
    let left = parseDiff();
    for (;;) {
      skip();
      if (source[i] !== "|") break;
      i += 1;
      left = { kind: "or", of: [left, parseDiff()] };
    }
    return left;
  };
  const parseDiff = (): Selection => {
    let left = parseAnd();
    for (;;) {
      skip();
      if (source[i] !== "\\") break;
      i += 1;
      left = { kind: "diff", left, right: parseAnd() };
    }
    return left;
  };
  const parseAnd = (): Selection => {
    let left = parseUnary();
    for (;;) {
      skip();
      if (source[i] !== "&") break;
      i += 1;
      left = { kind: "and", of: [left, parseUnary()] };
    }
    return left;
  };
  const parseUnary = (): Selection => {
    skip();
    if (source[i] === "~") {
      i += 1;
      return { kind: "not", of: parseUnary() };
    }
    return parsePrimary();
  };
  const parsePrimary = (): Selection => {
    skip();
    if (i >= source.length) throw new Error("end");
    if (source[i] === "(" && hasAlgebra(source, i + 1, matchClose(source, i, "(", ")"))) {
      const close = matchClose(source, i, "(", ")");
      const inner = parseSelection(source.slice(i + 1, close));
      if (!inner) throw new Error("group");
      i = close + 1;
      return inner;
    }
    if (source[i] === "*" && boundary(source, i + 1)) {
      i += 1;
      return { kind: "all" };
    }
    if ((source[i] === "·" || source[i] === ".") && boundary(source, i + 1)) {
      i += 1;
      return { kind: "held" };
    }
    const ask = readAsk();
    if (!ask) throw new Error("ask");
    return { kind: "ask", ask };
  };
  const readAsk = (): Ask | null => {
    const ask: Ask = {};
    let any = false;
    skip();
    if (i < source.length && !"{<[(".includes(source[i]) && !"|\\&~".includes(source[i])) {
      const word = readWord();
      if (word) {
        ask.word = word;
        any = true;
      }
    }
    for (;;) {
      skip();
      const open = source[i];
      if (open === "{") ask.body = readWrapped("}", "{") || "*";
      else if (open === "<") ask.concept = readWrapped(">", "<") || "*";
      else if (open === "[") ask.mode = readWrapped("]", "[") || "*";
      else if (open === "(") ask.scene = readWrapped(")", "(") || "*";
      else break;
      any = true;
    }
    return any ? ask : null;
  };
  const readWord = (): string => {
    const start = i;
    while (i < source.length && !/\s/.test(source[i]) && !"&|\\~(){}[]<>".includes(source[i])) i += 1;
    return source.slice(start, i);
  };
  const readWrapped = (close: string, open: string): string => {
    const end = matchClose(source, i, open, close);
    const inner = source.slice(i + 1, end).trim();
    i = end + 1;
    return inner;
  };
  return {
    parseOr,
    skip,
    done: () => {
      skip();
      return i === source.length;
    },
  };
}

function boundary(source: string, at: number): boolean {
  return at >= source.length || /[\s&|\\~(){}[\]<>]/.test(source[at]);
}

function hasAlgebra(source: string, from: number, to: number): boolean {
  let depth = 0;
  for (let at = from; at < to; at += 1) {
    const ch = source[at];
    if ("{[<( ".includes(ch) && ch !== " ") {
      if ("{[<(".includes(ch)) depth += 1;
    }
    if ("}])>".includes(ch) && depth) depth -= 1;
    if (!depth && (ch === "&" || ch === "|" || ch === "\\" || ch === "~")) return true;
  }
  return false;
}

function matchClose(source: string, openAt: number, open: string, close: string): number {
  let depth = 0;
  for (let at = openAt; at < source.length; at += 1) {
    if (source[at] === open) depth += 1;
    else if (source[at] === close) {
      depth -= 1;
      if (depth === 0) return at;
    }
  }
  throw new Error("unclosed");
}
