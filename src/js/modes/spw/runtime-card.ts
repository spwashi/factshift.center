// A node of the held line, selected alone, says what each of the runtime's
// stages made of it, in the runtime's own terms:
//
//   desugar    what the desugar rewrote, only when it rewrote something
//   parse      the construct its text parsed into, and what holds it (an
//              Identifier in a Body); "inside" when the runtime holds the text
//              within something larger (a dotted name the canvas splits)
//   normalize  the frame it normalizes to: id, around { }, scope ( ),
//              capsule < >, ref @, defer ~, text, and how many arguments a
//              container carries
//   interpret  the value the interpreter gave it
//   register   a register it touched (a perspective's observer), with its role,
//              phase, liminality and provenance
//
// A line that fails says, per stage, what stopped it.
//
// It opens a moment after the tap, so a double-tap's rename never flashes it,
// and closes on a tap anywhere else. Its enter goes into the node: a page
// with the node as its frame (frame-page.ts).
import { ensureSpwashiInterface } from '../../spwashi/interface';
import { getSelectedNodes, setSelection } from '../../simulation/selection';
import { getNodeCollection, NODE_MANAGER, replaceNodeCollection } from '../../simulation/nodes/nodes';
import { replaceLinkCollection } from '../../simulation/edges/management';
import { reinitSpwashi } from '../../spwashi/simulation-state';
import { zoomToBox } from '../../simulation/pinch';
import { renameNode } from '../../simulation/editable-node';
import { sayNearHandle, nodeLandmark } from '../../ui/handle-said';
import { recordEffect } from '../../ui/effect-ledger';
import { getHeldLine } from './held-line';
import { ANATOMY_KIND } from './line-anatomy';
import { canEnter, enterNode } from './frame-page';
import { getCurrentSpwPath, getSpwNode } from './spw-tree';
import { identityOf } from './identity-pins';
import { extractReferences, resolveReferenceNode, type ExtractedReference } from '../../../ts/simulation/references';
import { partColorIndex } from '../../../ts/simulation/expression-palette';
import { RELATION_COLORINDEX, type Relation } from '../../simulation/edges/relations';
import { paletteMode } from './reading';
import type { ExpansionSlot } from '../../../ts/memory/contour-memory';
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
  FactshiftWorkbenchRun,
} from '../../../ts/types/global';

const OPEN_AFTER_MS = 340;

type Construct = { type: string; start: number; end: number; text: string; path: string[]; top: number };
type Onf = { sigil?: string; args?: Onf[]; frames?: { reg?: string; value?: unknown } };

let card: HTMLElement | null = null;
let pending: ReturnType<typeof setTimeout> | undefined;
let cached: { line: string; run: FactshiftWorkbenchRun } | null = null;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const quote = (text: string, max = 40) => JSON.stringify(text.length > max ? `${text.slice(0, max - 1)}…` : text);

function activeSourceFor(line: string): string {
  const path = getCurrentSpwPath();
  const doc = path ? getSpwNode(path)?.source : '';
  if (doc && doc.trim()) return doc;
  const latest = ensureSpwashiInterface().workbench?.getLatestRun()?.source;
  if (latest && latest.trim() && latest.includes(line)) return latest;
  return line;
}

function runOf(line: string): FactshiftWorkbenchRun | null {
  const workbench = ensureSpwashiInterface().workbench;
  if (!workbench) return null;
  // Reuse the visit's real run when it matches this line so cross-run registers show.
  const latest = workbench.getLatestRun();
  if (latest && latest.source.trim() === line.trim()) return latest;
  if (cached?.line === line) return cached.run;
  cached = { line, run: workbench.runSession(line) };
  return cached.run;
}

/** Every construct the parse made, with its source span and the path down to it. */
function constructsOf(ast: unknown, line: string): Construct[] {
  const found = new Map<string, Construct>();
  const walk = (value: unknown, path: string[]): void => {
    if (Array.isArray(value)) {
      value.forEach(each => walk(each, path));
      return;
    }
    if (!isRecord(value)) return;
    let next = path;
    const span = value.span as { start?: { offset?: number }; end?: { offset?: number } } | undefined;
    if (typeof value.type === 'string' && typeof span?.start?.offset === 'number' && typeof span.end?.offset === 'number') {
      const [start, end] = [span.start.offset, span.end.offset];
      next = [...path, value.type];
      const key = `${value.type}:${start}:${end}`;
      if (!found.has(key)) found.set(key, { type: value.type, start, end, text: line.slice(start, end), path: next, top: -1 });
    }
    for (const [key, child] of Object.entries(value)) if (key !== 'span' && key !== 'token') walk(child, next);
  };
  walk(ast, []);
  const all = [...found.values()];
  // The line's own pieces sit two down (Seed › Sequence or Prose › piece); in
  // source order, each is the ONF argument and the value at its index.
  const pieces = all.filter(each => each.path.length === 3).sort((a, b) => a.start - b.start);
  for (const each of all) {
    each.top = pieces.findIndex(piece => piece.start <= each.start && each.end <= piece.end);
  }
  return all;
}

const roleOf = (node: FactshiftSimulationNode) => String(node.kind ?? '').split(' + ')[1] ?? '';
const ROLE_CONSTRUCT: Record<string, string> = { part: 'Body', scene: 'Scope', concept: 'Capsule' };

/** Where a word stands alone in the line: not inside a longer name. */
function standalone(line: string, text: string): number[] {
  const at: number[] = [];
  const edge = (char: string | undefined) => !char || !/[\w-]/.test(char);
  for (let i = line.indexOf(text); i >= 0; i = line.indexOf(text, i + 1)) {
    if (edge(line[i - 1]) && edge(line[i + text.length])) at.push(i);
  }
  return at;
}

/** The construct a node's text parsed into, or, failing that, the smallest one holding it. */
function constructFor(node: FactshiftSimulationNode, constructs: Construct[], line: string): { construct?: Construct; within: boolean } {
  const text = String(node.name ?? '');
  if (!text) return { within: false };
  const prefer = ROLE_CONSTRUCT[roleOf(node)];
  const rank = (each: Construct) => (prefer && each.path.includes(prefer) ? 0 : 1) * 1000 - each.path.length;
  const exact = constructs.filter(each => each.text === text).sort((a, b) => rank(a) - rank(b));
  if (exact.length) return { construct: exact[0], within: false };
  const spots = standalone(line, text);
  const holding = constructs
    .filter(each => spots.some(at => each.start <= at && at + text.length <= each.end))
    .sort((a, b) => rank(a) - rank(b) || (a.end - a.start) - (b.end - b.start));
  return { construct: holding[0], within: Boolean(holding[0]) };
}

// The delimiter or operator each frame comes from, as the line wrote it.
const FRAME_FROM: Record<string, string> = { around: '{ }', scope: '( )', capsule: '< >', ref: '@', defer: '~' };
const CONTAINERS = new Set(['around', 'scope', 'capsule']);

/** A normal form in words: its frame, where the line wrote it, its value, and a container's arguments. */
function describeOnf(onf: Onf | undefined): string {
  const reg = onf?.frames?.reg;
  if (!onf || !reg) return 'none';
  const value = onf.frames?.value;
  const args = onf.args?.length ?? 0;
  return [
    reg,
    FRAME_FROM[reg] ?? (onf.sigil && onf.sigil !== '_' ? onf.sigil : ''),
    value === undefined ? '' : JSON.stringify(value),
    CONTAINERS.has(reg) ? `· ${args ? `${args} argument${args === 1 ? '' : 's'}` : 'no arguments'}` : '',
  ].filter(Boolean).join(' ');
}

// Steps of the parse that every piece passes through, left out of its path.
const PASSING = new Set(['Seed', 'Sequence', 'Expression']);

/** A construct in words: its type and text, then what holds it, innermost first. */
function describeConstruct(construct: Construct, within: boolean): string {
  const holders = construct.path.slice(0, -1).filter(type => !PASSING.has(type)).reverse();
  return [`${within ? 'inside ' : ''}${construct.type} ${quote(construct.text)}`, ...holders.map(type => `in ${type}`)].join(', ');
}

/** The ONF for a construct: its piece's argument, or the argument inside it that carries the same text. */
function onfFor(construct: Construct, onf: Onf | undefined): Onf | undefined {
  const piece = onf?.args?.[construct.top];
  const inner = piece?.args?.find(arg => arg.frames?.value === construct.text);
  return inner ?? piece;
}

function describeValue(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return quote(value);
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return `array(${value.length})`;
  const record = value as Record<string, unknown>;
  if (typeof record.observer === 'string') return `scope(${record.observer})`;
  if ('deferred' in record) return 'deferred';
  if (typeof record.sigil === 'string') {
    const frames = record.frames as { reg?: string } | undefined;
    const args = Array.isArray(record.args) ? record.args.length : 0;
    return `${record.sigil} ${frames?.reg ?? ''} packet, ${args} arg${args === 1 ? '' : 's'}`.trim();
  }
  return `record(${Object.keys(record).length})`;
}

/** A register the node touched: one whose value or address carries its text. */
function registerFor(text: string, run: FactshiftWorkbenchRun): string | null {
  if (!run.result.success) return null;
  for (const [key, entry] of Object.entries(run.result.runtime.registers.entries)) {
    const meta = entry.meta;
    if (meta.descriptor?.accessMode === 'context') continue;
    const carried = JSON.stringify(entry.value ?? null).includes(text) || JSON.stringify(meta.address ?? null).includes(text);
    if (!carried) continue;
    return [
      key,
      meta.descriptor?.name,
      meta.registerRole && `role ${meta.registerRole}`,
      meta.phases?.current && `phase ${meta.phases.current}`,
      meta.liminality ?? 'local',
      meta.provenance?.length ? meta.provenance.join(' › ') : '',
    ].filter(Boolean).join(' · ');
  }
  return null;
}

function matchingPartKey(node: FactshiftSimulationNode, source: string): string | null {
  const workbench = ensureSpwashiInterface().workbench;
  const table = workbench?.contours?.partTableOf(source);
  if (!table?.parts.length) return null;
  const bare = identityOf(node.name).toLowerCase();
  const ident = String(node.identity ?? '').toLowerCase();
  const exact = table.parts.find(part =>
    part.key.toLowerCase() === ident
    || part.key.toLowerCase() === bare
    || part.name.toLowerCase() === bare
    || part.key.toLowerCase().endsWith(`.${bare}`),
  );
  return exact?.key ?? null;
}

/**
 * Where the node is written in the held line, by column (1-based, inclusive),
 * with the text there. Only when that text is the node's own, so a node read
 * from somewhere else (a binding's value, a frame) never names wrong columns.
 */
export function writtenAt(node: Pick<FactshiftSimulationNode, 'name' | 'span'>, line: string): [string, string] | null {
  const span = node.span;
  if (!span || span.end <= span.start || span.end > line.length) return null;
  const text = line.slice(span.start, span.end);
  const bare = String(node.name ?? '').replace(/^[<([]|[>)\]]$/g, '');
  if (!bare || !text.includes(bare)) return null;
  const cols = span.end - span.start > 1 ? `columns ${span.start + 1}–${span.end}` : `column ${span.end}`;
  return ['written', `${cols} · ${quote(text, 24)}`];
}

function rowsFor(node: FactshiftSimulationNode, line: string): {
  rows: Array<[string, string]>;
  refs: Array<{ ref: ExtractedReference; target: FactshiftSimulationNode | null }>;
  partKey: string | null;
  source: string;
} {
  const source = activeSourceFor(line);
  const allNodes = getNodeCollection();
  const refs = extractReferences(String(node.name ?? '')).map(ref => ({
    ref,
    target: resolveReferenceNode(ref, allNodes, String(node.id ?? '')),
  }));
  const workbench = ensureSpwashiInterface().workbench;
  const partKey = matchingPartKey(node, source);
  const run = runOf(line);
  if (!run) return { rows: [['runtime', 'not loaded']], refs, partKey, source };
  if (!run.result.success) {
    return {
      rows: run.result.issues.slice(0, 3).map(issue => [issue.stage, issue.message] as [string, string]),
      refs,
      partKey,
      source,
    };
  }
  const rows: Array<[string, string]> = [];
  const desugar = run.precipitates.find(each => each.stage === 'desugar');
  if (desugar && typeof desugar.input === 'string' && typeof desugar.output === 'string' && desugar.input !== desugar.output) {
    rows.push(['desugar', `${quote(desugar.input, 24)} → ${quote(desugar.output, 24)}`]);
  }
  const runtime = run.result.runtime;
  const { construct, within } = constructFor(node, constructsOf(runtime.ast, line), line);
  if (!construct) {
    rows.push(['parse', 'no piece with this text']);
  } else {
    rows.push(['parse', describeConstruct(construct, within)]);
    rows.push(['normalize', describeOnf(onfFor(construct, runtime.onf as Onf))]);
    const values = Array.isArray(runtime.value) ? runtime.value : [runtime.value];
    rows.push(['interpret', describeValue(construct.top >= 0 ? values[construct.top] : runtime.value)]);
  }
  const bare = String(node.name ?? '').replace(/^[<(]|[>)]$/g, '');
  const register = registerFor(bare, run);
  if (register) rows.push(['register', register]);

  // Non-mutating visit-memory readout (`bank.peek` via `readPart` / `peekRegister`).
  if (partKey && workbench?.readPart) {
    const remembered = workbench.readPart(partKey);
    if (remembered) {
      const stale = Boolean(workbench.staleParts?.(source).some(entry => entry.partKey === partKey));
      const summary = [
        remembered.phase ? `phase ${remembered.phase}` : '',
        remembered.readings.length ? remembered.readings.join(', ') : '',
        remembered.hash ? `#${remembered.hash.slice(0, 8)}` : '',
        stale ? 'stale' : '',
      ].filter(Boolean).join(' · ');
      rows.push(['memory', summary]);
    }
  }
  const peekKey = identityOf(node.name);
  if (peekKey && workbench?.peekRegister) {
    const peeked = workbench.peekRegister(peekKey);
    if (peeked !== undefined) {
      rows.push(['visit', `${peekKey} = ${describeValue(peeked)}`]);
    }
  }
  if (refs.length) {
    const described = refs.slice(0, 3).map(({ ref, target }) => {
      if (target) return `${ref.raw} → ${target.name ?? target.id}`;
      if (ref.kind === 'path' && getSpwNode(ref.target)) return `${ref.raw} (in tree)`;
      return ref.raw;
    }).join(', ');
    rows.push(['refers', described]);
  }
  return { rows, refs, partKey, source };
}

const endId = (end: unknown): string =>
  String(typeof end === 'object' && end !== null ? (end as FactshiftSimulationNode).id ?? '' : end ?? '');

function applyContourExpand(node: FactshiftSimulationNode, source: string, key: string, slot: ExpansionSlot): void {
  const workbench = ensureSpwashiInterface().workbench;
  if (!workbench?.expandContour) return;
  const origin = { x: node.x ?? window.innerWidth / 2, y: node.y ?? window.innerHeight / 2 };
  const result = workbench.expandContour(source, key, slot, origin);
  if (!result || !result.spawnedNodes.length) {
    sayNearHandle(`${key}: nothing to unfold in ${slot}`);
    return;
  }
  const spwashi = ensureSpwashiInterface();
  const palette = paletteMode();
  const existing = getNodeCollection();
  const byId = new Set(existing.map(each => String(each.id ?? '')));
  const anchorId = String(node.id ?? result.parentNode.id);
  const newNodes: FactshiftSimulationNode[] = [];
  result.spawnedNodes.forEach((spawn, index) => {
    const id = String(spawn.id ?? '');
    if (!id || byId.has(id)) return;
    byId.add(id);
    const linkKind = String(result.spawnedLinks[index]?.kind ?? 'contains') as Relation;
    const color = linkKind === 'contains'
      ? partColorIndex(String(spawn.name ?? ''), undefined, palette)
      : (RELATION_COLORINDEX[linkKind] ?? 6);
    newNodes.push(NODE_MANAGER.processNode({
      ...spawn,
      r: 14,
      charge: -70,
      colorindex: color,
      kind: `contour + ${linkKind}`,
    }, existing.length + newNodes.length));
  });
  const newLinks: FactshiftSimulationLink[] = result.spawnedLinks.map(link => {
    const rel = String(link.kind ?? 'contains') as Relation;
    const src = endId(link.source) === String(result.parentNode.id) ? anchorId : endId(link.source);
    const dst = endId(link.target) === String(result.parentNode.id) ? anchorId : endId(link.target);
    return {
      source: src,
      target: dst,
      kind: `contour + ${rel}`,
      colorindex: RELATION_COLORINDEX[rel] ?? 6,
    };
  });
  replaceNodeCollection([...existing, ...newNodes]);
  replaceLinkCollection([...spwashi.links, ...newLinks]);
  reinitSpwashi();
  const note = `unfolded ${key}.${slot} (+${newNodes.length} node${newNodes.length === 1 ? '' : 's'})`;
  recordEffect('contour', note);
  sayNearHandle(note, { at: nodeLandmark(node.id), kind: 'part' });
}

function applyContourReduce(node: FactshiftSimulationNode, source: string, key: string): void {
  const workbench = ensureSpwashiInterface().workbench;
  if (!workbench?.reduceContour) return;
  const origin = { x: node.x ?? window.innerWidth / 2, y: node.y ?? window.innerHeight / 2 };
  const result = workbench.reduceContour(source, key, origin);
  if (!result) return;
  const spwashi = ensureSpwashiInterface();
  const removed = new Set(result.removedNodeIds);
  replaceNodeCollection(getNodeCollection().filter(each => !removed.has(String(each.id ?? ''))));
  replaceLinkCollection(spwashi.links.filter(link => !removed.has(endId(link.source)) && !removed.has(endId(link.target))));
  reinitSpwashi();
  const note = `folded ${result.summary} (−${removed.size})`;
  recordEffect('contour', note);
  sayNearHandle(note, { at: nodeLandmark(node.id), kind: 'part' });
}

function focusReferenceTarget(target: FactshiftSimulationNode, ref: ExtractedReference): void {
  setSelection([target]);
  const x = target.x ?? 0;
  const y = target.y ?? 0;
  const r = Math.max(target.r ?? 24, 24);
  zoomToBox({ x: x - r * 3, y: y - r * 3, width: r * 6, height: r * 6 }, 40);
  reinitSpwashi();
  sayNearHandle(`${ref.raw} → ${target.name ?? target.id}`, { at: nodeLandmark(target.id), kind: 'part' });
}

function onOutside(event: PointerEvent): void {
  if (card && !card.contains(event.target as Node)) closeRuntimeCard();
}

export function closeRuntimeCard(): void {
  clearTimeout(pending);
  document.removeEventListener('pointerdown', onOutside, true);
  card?.remove();
  card = null;
}

export const isHeldLineNode = (node: FactshiftSimulationNode): boolean =>
  String(node.kind ?? '').startsWith(ANATOMY_KIND);

export function openRuntimeCard(node: FactshiftSimulationNode, at: { x: number; y: number }): void {
  const line = getHeldLine();
  if (!line || !isHeldLineNode(node)) return;
  closeRuntimeCard();
  card = document.body.appendChild(document.createElement('div'));
  card.id = 'runtime-card';
  card.setAttribute('role', 'status');
  const head = card.appendChild(document.createElement('header'));
  const rename = head.appendChild(document.createElement('button'));
  rename.type = 'button';
  rename.className = 'rename';
  rename.textContent = `${node.name ?? node.id}`;
  rename.title = String(node.name ?? node.id ?? '');
  rename.setAttribute('aria-label', 'rename');
  rename.addEventListener('click', () => renameNode(node, at));
  const role = head.appendChild(document.createElement('small'));
  // A ( )'s part of speech is open and a < > is not labeled (line-anatomy.ts):
  // each shows as its braces.
  role.textContent = ({ scene: '( )', concept: '< >' } as Record<string, string>)[roleOf(node)] ?? roleOf(node);

  const found = rowsFor(node, line);
  const { refs, partKey, source } = found;
  const written = writtenAt(node, line);
  const rows = written ? [written, ...found.rows] : found.rows;
  const actions = document.createElement('div');
  actions.className = 'card-actions';

  if (canEnter(node)) {
    const enter = actions.appendChild(document.createElement('button'));
    enter.type = 'button';
    enter.textContent = '>';
    enter.title = `Enter ${node.name ?? node.id}`;
    enter.setAttribute('aria-label', String(node.name ?? node.id ?? ''));
    enter.addEventListener('click', () => enterNode(node));
  }

  const resolvedRef = refs.find(entry => entry.target);
  if (resolvedRef?.target) {
    const jump = actions.appendChild(document.createElement('button'));
    jump.type = 'button';
    jump.textContent = `→ ${resolvedRef.target.name ?? resolvedRef.ref.target}`;
    jump.title = `Follow ${resolvedRef.ref.raw}`;
    jump.addEventListener('click', () => {
      closeRuntimeCard();
      focusReferenceTarget(resolvedRef.target!, resolvedRef.ref);
    });
  }

  const workbench = ensureSpwashiInterface().workbench;
  if (partKey && workbench?.contours) {
    const depth = workbench.contours.depthOf(partKey);
    if (depth > 0) {
      const foldBtn = actions.appendChild(document.createElement('button'));
      foldBtn.type = 'button';
      foldBtn.textContent = '− fold';
      foldBtn.title = `Reduce expanded contour for ${partKey}`;
      foldBtn.addEventListener('click', () => {
        closeRuntimeCard();
        applyContourReduce(node, source, partKey);
      });
    } else if (source.includes('\n')) {
      const expandParts = actions.appendChild(document.createElement('button'));
      expandParts.type = 'button';
      expandParts.textContent = '+ contour';
      expandParts.title = `Unfold ${partKey} parts onto the canvas`;
      expandParts.addEventListener('click', () => {
        closeRuntimeCard();
        applyContourExpand(node, source, partKey, 'opened');
      });
      if (refs.length) {
        const expandRefs = actions.appendChild(document.createElement('button'));
        expandRefs.type = 'button';
        expandRefs.textContent = '+ refs';
        expandRefs.title = `Unfold ${partKey}.> references onto the canvas`;
        expandRefs.addEventListener('click', () => {
          closeRuntimeCard();
          applyContourExpand(node, source, partKey, 'concept');
        });
      }
    }
  }

  if (actions.childElementCount) card.appendChild(actions);

  if (rows.length) {
    const fold = card.appendChild(document.createElement('details'));
    const summary = fold.appendChild(document.createElement('summary'));
    summary.textContent = '?';
    const list = fold.appendChild(document.createElement('dl'));
    for (const [term, detail] of rows) {
      list.appendChild(document.createElement('dt')).textContent = term;
      list.appendChild(document.createElement('dd')).textContent = detail;
    }
  }
  const { width, height } = card.getBoundingClientRect();
  const bottomPad = window.innerWidth <= 520 ? 72 : 12;
  card.style.left = `${Math.min(Math.max(at.x - width / 2, 8), Math.max(8, window.innerWidth - width - 8))}px`;
  card.style.top = `${Math.min(Math.max(at.y - height - 14, 8), Math.max(8, window.innerHeight - height - bottomPad))}px`;
  setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
}

/** After a tap: once a double-tap can no longer follow, a node selected alone shows its card. */
export function runtimeCardAfterTap(node: FactshiftSimulationNode, at: { x: number; y: number }): void {
  clearTimeout(pending);
  pending = setTimeout(() => {
    const selected = getSelectedNodes();
    if (selected.length === 1 && selected[0] === node) openRuntimeCard(node, at);
  }, OPEN_AFTER_MS);
}

/** A double-tap renames: no card. */
export function cancelRuntimeCard(): void {
  clearTimeout(pending);
}
