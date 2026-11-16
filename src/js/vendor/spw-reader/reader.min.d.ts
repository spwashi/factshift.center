// Types for the workbench's reader build (reader.min.js beside this file),
// copied from spw-seed's line/ and canonical/slot-hash.ts at the revision in
// release.json. Only what the canvas uses is typed; the bundle exports more.

export type SlotKey = 'word' | 'mode' | 'body' | 'scene' | 'concept';
export type PairKey = Exclude<SlotKey, 'word'>;
export type JoinMark = '~' | '^' | '&' | '@';
export type BondName = 'potential' | 'ascension' | 'subject' | 'perspective';
export type Separator = ';' | ',' | '~>' | '.' | '';

/** One slot as written. For a pair, start/end include the braces and inner is the trimmed text between them. */
export interface SlotSpan {
  text: string;
  start: number;
  end: number;
  innerStart: number;
  innerEnd: number;
}

export interface LinePart {
  text: string;
  start: number;
  end: number;
  reading: SlotReading;
}

export interface LineCompound {
  mark: JoinMark;
  bond: BondName;
  spaced: boolean;
  at: number;
  left: SlotReading;
  right: SlotReading;
}

export interface SlotReading {
  source: string;
  start: number;
  end: number;
  charge: string[];
  chargeSpan?: { start: number; end: number };
  lead: Array<'scene' | 'concept'>;
  word: SlotSpan;
  slots: Partial<Record<PairKey, SlotSpan>>;
  order: SlotKey[];
  parts: LinePart[];
  separator: Separator;
  compound?: LineCompound;
  rest: string;
  restStart: number;
  whole: boolean;
}

export interface LineChange {
  charge?: string | null;
  slots?: Partial<Record<SlotKey, string | null>>;
  parts?: readonly string[];
}

export interface SlotHash {
  seed: string;
  order: SlotKey[];
  components: Record<SlotKey, string | null>;
  unit: Record<SlotKey, number | null>;
  vector: number[];
}

/**
 * The workbench's parse, the one spw-workbench/parser resolves to. Only the
 * fields the canvas reads are typed; the result carries more (ast, gaps,
 * events, dialect). The runtime's own parse result fits the same shape.
 */
export interface ParseResult {
  success: boolean;
  tokens: readonly ParseToken[];
  errors: readonly unknown[];
  warnings: readonly unknown[];
  duration: number;
  lexProfile?: string;
}

/** A token as the reader yields it; the canvas reads its type, value and span. */
export interface ParseToken {
  type: string;
  value: string;
  span: { start: { offset: number; line: number; column: number }; end: { offset: number; line: number; column: number } };
}

/**
 * How much of the grammar's trace a parse keeps. 'trace' is the default; under
 * 'none' or 'diagnostics' the reader builds no rule events at all (workbench
 * bcf0da18), and the tree, tokens, errors and warnings are the same.
 */
export interface ParseOptions {
  eventPolicy?: 'trace' | 'diagnostics' | 'none';
}

export function parse(source: string, options?: ParseOptions): ParseResult;

export function readLine(text: string): SlotReading;
export function readAt(text: string, path: ReadonlyArray<'a' | 'b' | number>): SlotReading | null;
export function writeLine(reading: SlotReading, change?: LineChange): string;
export function writeAt(text: string, path: ReadonlyArray<'a' | 'b' | number>, change: LineChange): string;
export function joinParts(parts: readonly string[], separator: Separator): string;
export function slotHash(input: SlotReading | string, options?: { seed?: string; length?: number }): SlotHash;

export const SLOT_KEYS: readonly SlotKey[];
export const SLOT_NAMES: Readonly<Record<SlotKey, { pair: string | null; reader: string; site: string }>>;
export const BONDS: Readonly<Record<JoinMark, BondName>>;
