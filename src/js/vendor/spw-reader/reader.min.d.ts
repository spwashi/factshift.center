// Types for the workbench's reader build (reader.min.js beside this file),
// aligned with spw-seed / spw-lsp reader exports at the revision in release.json.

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

export type PivotKind = 'side' | 'mark' | 'walls' | 'bond' | 'spacing' | 'exchange' | 'attach';

export interface PivotEntry {
  kind: PivotKind;
  fragment: string | null;
  line: string;
  from: Record<string, unknown>;
  to: Record<string, unknown>;
  read: { line: boolean; parser: boolean; spoken: boolean };
  status: 'read' | 'not_read';
}

export interface PivotReadCounts {
  total: number;
  read: number;
  notRead: number;
  byKind: Record<string, { read: number; notRead: number }>;
}

export interface SpokenNames {
  marks: Readonly<Record<string, string>>;
  slots: Readonly<Record<PairKey, string>>;
  joins: Readonly<Record<Separator, string>>;
  bonds: Readonly<Record<JoinMark, BondName>>;
  end: string;
  labeled: string;
  key: string;
  unread: string;
  charge: string;
}

export interface SpokenClause {
  role: 'word' | 'slot' | 'join' | 'mark' | 'bond' | 'key' | 'unread' | 'charge' | 'end';
  says: string;
  start: number;
  end: number;
  depth: number;
  slot?: PairKey;
  through?: number;
  parts?: number;
}

export interface SpokenReading {
  schema: string;
  source: string;
  clauses: SpokenClause[];
  text: string;
  implied: Array<[string, number, number]>;
  unread: number;
  depth: number;
}

export interface NumberFormResult {
  kind?: 'scalar' | 'ratio' | 'range' | 'uncertainty';
  problem?: string;
  value?: number;
  high?: number;
  ratio?: [number, number];
  uncertainty?: number;
  unit?: string;
  text: string;
}

export interface QuantityResult {
  value?: number;
  high?: number;
  unit?: string;
  base?: number;
  highBase?: number;
  text?: string;
  problem?: string;
}

export interface OutlineSymbol {
  name: string;
  detail: string;
  kind: number;
  range: { start: { line: number; character: number }; end: { line: number; character: number } };
  selectionRange: { start: { line: number; character: number }; end: { line: number; character: number } };
  children?: OutlineSymbol[];
}

export interface RoleSpan {
  line: number;
  char: number;
  length: number;
  role: string;
  modifiers: string[];
}

export interface AnchorEntry {
  name: string;
  line: number;
  char: number;
}

/**
 * The workbench's parse, the one spw-workbench/parser resolves to.
 */
/** The sequence fields used by the expression comparison. */
export interface ParsedTerm {
  type: string;
  token?: ParseToken;
  operator?: ParseToken;
  operatorLabel?: ParseToken;
}
export interface ReaderParseResult extends ParseResult {
  ast?: { expression?: {
    expressions?: { type: string; terms?: ParsedTerm[] }[];
    separators?: (ParseToken | null)[];
    trailing?: ParseToken;
  } };
}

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
  kind?: string;
  span: { start: { offset: number; line: number; column: number }; end: { offset: number; line: number; column: number } };
}

export interface ParseOptions {
  eventPolicy?: 'trace' | 'diagnostics' | 'none';
}

export function parse(source: string, options?: ParseOptions): ReaderParseResult;

export function readLine(text: string): SlotReading;
export function readAt(text: string, path: ReadonlyArray<'a' | 'b' | number>): SlotReading | null;
export function writeLine(reading: SlotReading, change?: LineChange): string;
export function writeAt(text: string, path: ReadonlyArray<'a' | 'b' | number>, change: LineChange): string;
export function joinParts(parts: readonly string[], separator: Separator): string;
export function slotHash(input: SlotReading | string, options?: { seed?: string; length?: number }): SlotHash;

export function pivotsOf(line: string, options?: { order?: readonly string[] }, names?: unknown): PivotEntry[];
export function pivotReadCounts(line: string, options?: { order?: readonly string[] }): PivotReadCounts;
export function spokenLine(line: string, options?: { names?: SpokenNames; ends?: 'nested' | 'flat'; counts?: boolean }): SpokenReading;
export function splitMarks(word: string): { before: string[]; name: string; after: string[] };
/** Experimental, positional readings from the workbench's lexer and line tables. */
export type GlyphClass = 'matter' | 'vacuum' | 'act' | 'join' | 'bound' | 'particle';
export type GlyphPosition = 'before' | 'between' | 'pair' | 'alone' | 'gap';
export function glyphsOfClass(glyphClass: GlyphClass): string[];
export function glyphClassAt(glyph: string, position: GlyphPosition): GlyphClass | undefined;
export function scanPairLabels(source: string, options?: { profile?: string; direction?: 'forward' | 'backward' }): unknown;
export function pairLabelsAround(source: string, offset: number): unknown;
export function readFragments(line: string): unknown;
export function isNumberForm(text: string): boolean;
export function readNumberForm(text: string): NumberFormResult;
export function readQuantity(text: string, dimension: string): QuantityResult;
export function anchors(source: string): AnchorEntry[];
export function outline(source: string): OutlineSymbol[];
export function roles(source: string, options?: { path?: string }): RoleSpan[];
export function highlightHtml(source: string, options?: { classPrefix?: string }): string;

export type BiasSign = '+' | '-' | '0';
export interface BiasTarget {
  readonly raw: string;
  readonly sign?: BiasSign;
}
export interface BiasEdge {
  readonly anchor?: string;
  readonly axis: string;
  readonly targets: readonly BiasTarget[];
  readonly sign?: BiasSign;
  readonly valence?: string;
}
export function readBias(node: unknown): BiasEdge | null;

export type PartPhase = 'lex' | 'parse' | 'semantic' | 'pragmatic';
export type PartReading = 'found' | 'opened' | PairKey;
export type PartKind = PairKey | 'field';
export type PartValue = string | number | boolean | null | PartValue[] | { [key: string]: PartValue };
export interface PartRef {
  key: string;
  name: string;
  kind: PartKind;
  line: number;
}
export interface PartMode {
  head: string;
  operator?: string;
  label?: string;
  frame?: string;
  notes: Record<string, PartValue>;
}
export interface PartScene {
  holders: string[];
  anchor: string | null;
  beside: string[];
}
export interface WrittenReference {
  kind: 'path' | 'reference';
  text: string;
  path?: string;
  name?: string;
  line?: number;
}
export interface PartReference extends WrittenReference {
  part?: string;
}
export interface PartSelector<R extends PartReading = PartReading> {
  path: string[];
  reading: R;
  phase: PartPhase;
  text: string;
}
export interface CompiledPart extends PartRef {
  schema: 'spw.partial-compile/1';
  reading: PartReading;
  phase: PartPhase;
  status: 'partial' | 'complete' | string;
  selector: string;
  span: [number, number];
  parts?: PartRef[];
  value?: PartValue;
  hash?: string;
  mode?: PartMode;
  scene?: PartScene;
  refs?: PartReference[];
}
export interface PartTableOptions {
  whole?: boolean;
  path?: string;
}
export interface PartTable {
  readonly parts: PartRef[];
  compile(selector: string | PartSelector): CompiledPart[];
  /** Zero-parse body hash for a part selector or key, or null when missing. */
  hashOf(selectorOrKey: string): string | null;
  at(offset: number): PartRef | null;
  readonly parses: number;
}
export const PARTIAL_COMPILE_SCHEMA: 'spw.partial-compile/1';
export const PART_PHASES: readonly PartPhase[];
export const PART_READINGS: Readonly<Record<PartReading, { suffix: string; phase: PartPhase }>>;
export function parsePartSelector(text: string): PartSelector | null;
export function partSelector(key: string, reading: PartReading): string;
export function partTable(source: string, options?: PartTableOptions): PartTable;
export function compileParts(source: string, selector: string | PartSelector, options?: PartTableOptions): CompiledPart[];
export function writePartValue(value: PartValue): string;
export function formatPartCard(part: CompiledPart): string;

export const SETTINGS_LINE_SCHEMA: 'spw.settings-line/1';
export type SettingWord =
  | {
      kind: 'number';
      range: readonly [number, number];
      says?: string;
      marks?: readonly string[];
      integer?: boolean;
      units?: Readonly<Record<string, number>>;
    }
  | { kind: 'choice'; choices: readonly string[]; says?: string; marks?: readonly string[] }
  | {
      kind: 'quantity';
      dimension: string;
      range?: readonly [number, number];
      says?: string;
      marks?: readonly string[];
    }
  | { kind: 'text'; says?: string; marks?: readonly string[] };
export type SettingsVocabulary = Readonly<Record<string, SettingWord>>;
export interface SettingsTerm {
  mark: string;
  word: string;
  value: string;
  start: number;
  end: number;
}
export type SettingsProblemKind =
  | 'no_line'
  | 'unread'
  | 'unknown_word'
  | 'not_a_number'
  | 'not_a_unit'
  | 'wrong_dimension'
  | 'not_a_derivation'
  | 'unknown_reference'
  | 'cycle'
  | 'not_a_choice'
  | 'clamped'
  | 'repeated'
  | 'other_mark';
export interface SettingsProblem {
  problem: SettingsProblemKind;
  word: string;
  at: number;
  written?: string;
  used?: number | string;
}
export interface SettingsLine {
  schema: 'spw.settings-line/1';
  head: { mark: string; word: string; mode: string } | null;
  terms: SettingsTerm[];
  values: Record<string, number | string>;
  quantities: Record<string, QuantityResult>;
  derivations: Record<string, unknown>;
  written: Record<string, string>;
  problems: SettingsProblem[];
}
export function settingNumber(
  written: string,
  units?: Readonly<Record<string, number>>,
): { value: number } | { problem: 'not_a_number' | 'not_a_unit' };
export function readSettingsTerms(
  source: string,
  start: number,
  end: number,
): { terms: SettingsTerm[]; unread: Array<{ text: string; at: number }> };
export function readSettingsLine(text: string, vocabulary: SettingsVocabulary): SettingsLine;
export function writeSettingsLine(
  head: string,
  values: Readonly<Record<string, number | string>>,
  vocabulary: SettingsVocabulary,
): string;

export const ACT_MARKS: readonly string[];
export const PIVOTS_SCHEMA: string;
export const PIVOT_NAMES: Readonly<Record<string, Readonly<Record<string, string>>>>;
export const SPOKEN_SCHEMA: string;
export const SPOKEN_NAMES: SpokenNames;
export const SPOKEN_NAMES_SITE: SpokenNames;
export const SLOT_KEYS: readonly SlotKey[];
export const SLOT_NAMES: Readonly<Record<SlotKey, { pair: string | null; reader: string; site: string }>>;
export const BONDS: Readonly<Record<JoinMark, BondName>>;
export const SPW_PARSER_BUILD: Readonly<{ package: string; version: string; commit: string; source: string; release?: string; variant?: string; form?: string }>;

// 2026.12.27 reader additions (spw-seed @ 2600f46dc07d).
export interface LineGroupJoin {
  mark: ',' | ';' | '.';
  start: number;
  end: number;
}
export interface LineGroup {
  text: string;
  start: number;
  end: number;
  reading: SlotReading;
}
export interface LineGroupsReading {
  source: string;
  groups: LineGroup[];
  joins: LineGroupJoin[];
  rest: string;
  restStart: number;
  whole: boolean;
}
export function readLineGroups(text: string): LineGroupsReading;

export interface ContainerBoundaryDescriptor {
  delimiter: '<>' | '()' | '{}' | '[]';
  slotKind: 'concept' | 'scene' | 'definition' | 'mode';
  openSide: 'inward';
  closeSide: 'outward';
  adhesion: 'projective_conduit' | 'elastic_sleeve' | 'selective_chamber' | 'rigid_collar';
}
export interface UniformContainer {
  kind: 'capsule' | 'scope' | 'body' | 'frame';
  open: '<' | '(' | '{' | '[';
  close: '>' | ')' | '}' | ']';
  span: { start: { offset: number; line: number; column: number }; end: { offset: number; line: number; column: number } };
  children: unknown[];
  joinSpans: Array<{ value: string; span: { start: { offset: number }; end: { offset: number } } } | undefined>;
  boundary: ContainerBoundaryDescriptor;
  sourceNode: unknown;
}
export interface ShellStack {
  shells: UniformContainer[];
  nucleus?: unknown;
  span: { start: { offset: number }; end: { offset: number } };
}
export interface PairedShellsView {
  peers: ShellStack[];
  joinSpans: Array<{ value: string; span: { start: { offset: number }; end: { offset: number } } } | undefined>;
}
export interface ShellTransformResult {
  kind: 'reverse' | 'permute' | 'fill';
  before: string;
  after: string;
  edit: { start: number; end: number; text: string };
  peerIndex: number;
}
export function asUniformContainer(node: unknown): UniformContainer;
export function readPairedShells(sequence: unknown): PairedShellsView;
export function reverseShells(source: string, sequence: unknown, peerIndex: number): ShellTransformResult | null;
export function fillTypedHole(
  source: string,
  target: { start: number; end: number; peerIndex?: number },
  replacement: string,
): ShellTransformResult | null;
export function ancestryAtOffset(
  root: unknown,
  offset: number,
): { offset: number; chain: unknown[]; leaf: unknown; containers: UniformContainer[]; selectionLadder: Array<{ start: number; end: number; nodeType: string; containerKind?: string }> } | null;
export function extractFileFacts(source: string): { aliases: unknown[]; anchors: unknown[]; citations: unknown[] };
