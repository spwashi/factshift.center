// A selected node opens its actions after the rename gesture has had time to
// land. The source disclosure reads the held line at the node's authored
// offset. It also shows evidence already available from the visit's run.
import { ensureSpwashiInterface } from '../../spwashi/interface';
import { getSelectedNodes, setSelection } from '../../simulation/selection';
import { getNodeCollection, NODE_MANAGER, replaceNodeCollection } from '../../simulation/nodes/nodes';
import { replaceLinkCollection } from '../../simulation/edges/management';
import { reinitSpwashi } from '../../spwashi/simulation-state';
import { standBeside, zoomToBox } from '../../simulation/camera';
import { shapeOf } from '../../simulation/nodes/ui/paper';
import { isLooseWord, lookOf } from '../../../ts/simulation/view/slip';
import { extentOf } from '../../simulation/extent';
import { renameNode } from '../../simulation/editable-node';
import { sayNearHandle, nodeLandmark } from '../../ui/handle-said';
import { recordEffect } from '../../ui/effect-ledger';
import { getHeldLine } from './held-line';
import { ANATOMY_KIND, editLine, segmentsOf, writeLineSlots } from './line-anatomy';
import { trailingMarksOf } from './line-slots';
import { canEnter, enterNode, modeOf } from './frame-page';
import { OPERATORS } from './operators';
import { WONDER_MARKS, wonderAt } from './wonder';
import { getCurrentSpwPath, getSpwNode } from './spw-tree';
import { identityOf } from './identity-pins';
import { extractReferences, resolveReferenceNode, type ExtractedReference } from '../../../ts/simulation/references';
import { partColorIndex } from '../../../ts/simulation/expression-palette';
import { RELATION_COLORINDEX, type Relation } from '../../simulation/edges/relations';
import { paletteMode } from './reading';
import type { NormalizationFocus, ONFNode } from '@spwashi/spw-seed';
import type { ExpansionSlot } from '../../../ts/memory/contour-memory';
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
  FactshiftWorkbenchRun,
} from '../../../ts/types/global';

const OPEN_AFTER_MS = 340;

let card: HTMLElement | null = null;
let pending: ReturnType<typeof setTimeout> | undefined;

const quote = (text: string, max = 40) => JSON.stringify(text.length > max ? `${text.slice(0, max - 1)}…` : text);

function activeSourceFor(line: string): string {
  const path = getCurrentSpwPath();
  const doc = path ? getSpwNode(path)?.source : '';
  if (doc && doc.trim()) return doc;
  const latest = ensureSpwashiInterface().workbench?.getLatestRun()?.source;
  if (latest && latest.trim() && latest.includes(line)) return latest;
  return line;
}

const roleOf = (node: FactshiftSimulationNode) => String(node.kind ?? '').split(' + ')[1] ?? '';

const FRAME_FROM: Record<string, string> = { around: '{ }', scope: '( )', capsule: '< >', ref: '@', defer: '~' };
const CONTAINERS = new Set(['around', 'scope', 'capsule']);
const UNMAPPED: Record<Extract<NormalizationFocus, { status: 'unmapped' }>['reason'], string> = {
  'incomplete-structure': 'The reader could only recover part of this structure.',
  'preparation-changed-text': 'Preparation changed the text, so this offset cannot be followed.',
  'outside-source': 'The offset is outside the held line.',
  'no-source-node': 'The reader found no construct at this offset.',
  'no-onf-argument': 'This construct has no surviving argument.',
};

function describeOnf(onf: ONFNode | undefined): string {
  if (!onf) return '';
  const reg = onf.frames.reg ?? '';
  const value = onf.frames.value;
  const args = onf.args.length;
  return [
    reg,
    FRAME_FROM[reg] ?? (onf.sigil === '_' ? '' : onf.sigil),
    typeof value === 'string' ? quote(value) : value === undefined ? '' : describeValue(value),
    CONTAINERS.has(reg) ? `· ${args} argument${args === 1 ? '' : 's'}` : '',
  ].filter(Boolean).join(' ');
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

type TraceRow = [string, string | HTMLElement];

function authoredSpan(node: FactshiftSimulationNode, line: string) {
  const span = node.span;
  if (!span || span.start < 0 || span.end <= span.start || span.end > line.length) return null;
  // Nodes projected from a binding or another frame can have an unrelated range.
  const bare = String(node.name ?? '').replace(/^[<([]|[>)\]]$/g, '');
  if (!bare || !line.slice(span.start, span.end).includes(bare)) return null;
  return span;
}

function markedSource(line: string, { start, end }: { start: number; end: number }): HTMLElement {
  const code = document.createElement('code');
  const mark = document.createElement('mark');
  mark.textContent = line.slice(start, Math.min(start + 36, end)) + (end - start > 36 ? '…' : '');
  const left = Math.max(0, start - 12);
  const right = Math.min(line.length, end + 12);
  code.append(left ? '…' : '', line.slice(left, start), mark, line.slice(end, right), right < line.length ? '…' : '');
  code.title = end - start > 1 ? `Columns ${start + 1}–${end}` : `Column ${end}`;
  return code;
}

function traceRows(
  node: FactshiftSimulationNode,
  line: string,
  source: string,
  partKey: string | null,
  refs: Array<{ ref: ExtractedReference; target: FactshiftSimulationNode | null }>,
): TraceRow[] {
  const rows: TraceRow[] = [];
  const workbench = ensureSpwashiInterface().workbench;
  const span = authoredSpan(node, line);
  if (span) {
    rows.push(['written', markedSource(line, span)]);
    const data = workbench?.inspectSource(line, span.start)?.data;
    const focus = data?.focus;
    if (focus?.source) {
      const { start, end } = focus.source.span;
      const columns = end.offset - start.offset > 1 ? `columns ${start.offset + 1}–${end.offset}` : `column ${end.offset}`;
      rows.push(['parse', `${focus.source.node} · ${columns}`]);
    }
    if (focus?.status === 'mapped') {
      for (const { path } of focus.onf) {
        const frame = path.reduce<ONFNode | undefined>((parent, index) => parent?.args[index], data?.onf);
        const address = path.map(index => `args[${index}]`).join('.') || 'root';
        rows.push(['normalize', `${describeOnf(frame)} · ${address}`]);
      }
    } else if (focus?.status === 'unmapped') {
      rows.push(['normalize', UNMAPPED[focus.reason]]);
    }
  } else {
    rows.push(['written', 'No source range for this node.']);
  }

  const run = workbench?.getLatestRun();
  if (run?.source === line) {
    if (run.result.success) {
      rows.push(['line result', describeValue(run.result.runtime.value)]);
      const bare = String(node.name ?? '').replace(/^[<(]|[>)]$/g, '');
      const register = bare && registerFor(bare, run);
      if (register) rows.push(['register', register]);
    } else {
      for (const issue of run.result.issues.slice(0, 3)) rows.push([issue.stage, issue.message]);
    }
  }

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
  return rows;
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
  const box = extentOf([target]);
  if (box) zoomToBox(box, 60);
  reinitSpwashi();
  sayNearHandle(`${ref.raw} → ${target.name ?? target.id}`, { at: nodeLandmark(target.id), kind: 'part' });
}

function onOutside(event: PointerEvent): void {
  if (card && !card.contains(event.target as Node)) closeRuntimeCard();
}

export function closeRuntimeCard(): void {
  clearTimeout(pending);
  document.removeEventListener('pointerdown', onOutside, true);
  for (const close of closers) close();
  closers.clear();
  card?.remove();
  card = null;
}

export const isHeldLineNode = (node: FactshiftSimulationNode): boolean =>
  String(node.kind ?? '').startsWith(ANATOMY_KIND);

/** Beside its node, wherever that has got to; at the tap when the node is no longer drawn. */
function positionCard(element: HTMLElement, node: FactshiftSimulationNode, at: { x: number; y: number }): void {
  const group = nodeLandmark(node.id);
  const paper = group && shapeOf(group)?.getBoundingClientRect();
  standBeside(element, paper?.width ? paper : { ...at, width: 0, height: 0 });
}

/**
 * A tapped ^, . or ? wonders into the expression it marks: the parser's
 * reading of it, in a line (wonder.ts). Empty for any other node.
 */
function wonderOf(node: FactshiftSimulationNode, line: string): string {
  const mark = String(node.name ?? '');
  const role = roleOf(node);
  if ((role !== 'before' && role !== 'after') || !WONDER_MARKS.has(mark)) return '';
  // A seated mark's place is two segments under its expression's (word:after0).
  const parent = segmentsOf(node.id).slice(0, -2);
  let expression = '';
  editLine(line, [...parent, ''], (_target, slots) => {
    expression = writeLineSlots({ ...slots, rest: trailingMarksOf(slots) });
  });
  return wonderAt(expression, mark, OPERATORS.find(op => op.sigil === mark)?.name ?? '');
}

/** What else a node's card offers, told by what offers it (ui/picture-in.ts). */
type Offer = (node: FactshiftSimulationNode, add: (text: string, title: string, act: () => void) => void) => void;
const offers = new Set<Offer>();
export const offerOnCard = (offer: Offer): void => void offers.add(offer);

function addOffers(node: FactshiftSimulationNode, actions: HTMLElement): void {
  for (const offer of offers) offer(node, (text, title, act) => {
    const button = actions.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = text;
    button.title = title;
    button.addEventListener('click', () => {
      closeRuntimeCard();
      act();
    });
  });
}

/** A part of the card that is used while it stays open, told by what offers it (ui/dress.ts); `close` is called as it goes. */
type Section = (node: FactshiftSimulationNode) => { element: HTMLElement; close?: () => void } | null;
const sections = new Set<Section>();
const closers = new Set<() => void>();
export const sectionOnCard = (section: Section): void => void sections.add(section);

function addSections(node: FactshiftSimulationNode, to: HTMLElement): void {
  for (const section of sections) {
    const made = section(node);
    if (!made) continue;
    to.append(made.element);
    if (made.close) closers.add(made.close);
  }
}

/** A word or a picture on the table that no line holds. */
const isLoose = (node: FactshiftSimulationNode): boolean => !node.kind && lookOf(node) === 'slip';

export function openRuntimeCard(node: FactshiftSimulationNode, at: { x: number; y: number }): void {
  const line = getHeldLine();
  const loose = isLoose(node);
  if (!loose && (!line || !isHeldLineNode(node))) return;
  closeRuntimeCard();
  const element = document.body.appendChild(document.createElement('div'));
  card = element;
  card.id = 'runtime-card';
  card.setAttribute('role', 'status');
  const head = card.appendChild(document.createElement('header'));
  const rename = head.appendChild(document.createElement('button'));
  rename.type = 'button';
  rename.className = 'rename';
  const isUnnamed = loose && !isLooseWord(node);
  rename.textContent = isUnnamed ? 'write its word' : `${node.name ?? node.id}`;
  rename.title = isUnnamed ? 'Write the word this is a picture of' : String(node.name ?? node.id ?? '');
  rename.setAttribute('aria-label', 'rename');
  rename.addEventListener('click', () => renameNode(node));
  const role = head.appendChild(document.createElement('small'));
  // A ( )'s part of speech is open and a < > is not labeled (line-anatomy.ts):
  // each shows as its braces.
  role.textContent = loose ? 'on the table' : ({ scene: '( )', concept: '< >' } as Record<string, string>)[roleOf(node)] ?? roleOf(node);

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  const stand = () => {
    positionCard(element, node, at);
    setTimeout(() => {
      if (card === element) document.addEventListener('pointerdown', onOutside, true);
    }, 0);
  };
  if (loose) {
    addOffers(node, actions);
    card.appendChild(actions);
    addSections(node, card);
    stand();
    return;
  }

  const wondered = wonderOf(node, line);
  if (wondered) {
    const said = card.appendChild(document.createElement('p'));
    said.className = 'wonder';
    said.textContent = wondered;
  }

  const source = activeSourceFor(line);
  const partKey = matchingPartKey(node, source);
  const allNodes = getNodeCollection();
  const refs = extractReferences(String(node.name ?? '')).map(ref => ({
    ref,
    target: resolveReferenceNode(ref, allNodes, String(node.id ?? '')),
  }));
  if (canEnter(node)) {
    const enter = actions.appendChild(document.createElement('button'));
    enter.type = 'button';
    enter.textContent = '>';
    enter.title = `Enter ${node.name ?? node.id}`;
    enter.setAttribute('aria-label', String(node.name ?? node.id ?? ''));
    enter.addEventListener('click', () => enterNode(node));
  }

  // A word's [ ] is drawn as its frame; the card is where to step into it.
  const mode = modeOf(node);
  if (mode) {
    const into = actions.appendChild(document.createElement('button'));
    into.type = 'button';
    into.textContent = `> ${mode.name}`;
    into.title = `Enter ${mode.name}`;
    into.setAttribute('aria-label', `enter ${mode.name}`);
    into.addEventListener('click', () => enterNode(mode));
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

  addOffers(node, actions);
  if (actions.childElementCount) card.appendChild(actions);
  addSections(node, card);

  const fold = card.appendChild(document.createElement('details'));
  fold.appendChild(document.createElement('summary')).textContent = 'Source trace';
  fold.addEventListener('toggle', () => {
    if (card !== element) return;
    if (getHeldLine() !== line) {
      closeRuntimeCard();
      return;
    }
    if (fold.open && fold.childElementCount === 1) {
      const rows = traceRows(node, line, source, partKey, refs);
      const list = fold.appendChild(document.createElement('dl'));
      for (const [term, detail] of rows) {
        list.appendChild(document.createElement('dt')).textContent = term;
        list.appendChild(document.createElement('dd')).append(detail);
      }
    }
    positionCard(element, node, at);
  });
  stand();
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
