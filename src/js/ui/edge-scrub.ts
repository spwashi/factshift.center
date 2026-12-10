// Pure context resolver for vertical left/right edge scrubbing on
// factshift.center. The left edge is where (places), the right is how (acts). Unlike coarse 4-way edge swipes (frame-context.ts), an
// edge scrub sweeps continuously up and down an edge rail whose stops depend on:
//   - which overlay menu is open ([...] rows on left, row verbs on right; @modes
//     on left, the open tool's swatches or controls on right);
//   - which tool is open, and where the hand is in it: a tool's cards on the
//     left and the hand's card's controls on the right; the lines a map or a
//     filter would reach on the left; a document's lines on the left and that
//     line's parts on the right;
//   - what the person most recently activated in this session (activation-trail.ts);
//   - whether the active canvas is document/Spw-tree oriented, swatch/tool
//     oriented, selection-focused, or conceptual.
//
// A rail walks one kind of thing, in the order its host supplies: cards, or
// controls, or lines, or bodies, never a run of one kind into another. Tapping
// through (tool-steps.ts, the tree's trail) reaches everything; a scrub is the
// practiced hand's way along the nearest dimension, so each stop keeps room to
// be read. A card or control stop is its mark and name (#select, !all): the
// plane names whose they are and the rail counts them, and the focal lens says
// the whole line once the scrub lands (tool-steps.ts).

import type { ActivationEntry } from "./activation-trail";
import type { ActiveMenu } from "./frame-context";
import { INERTIA_MODES, type InertiaMode } from '../../ts/simulation/inertia-modes.js';

export type ScrubSide = 'left' | 'right';

export interface ScrubOptionMember {
  family: string;
  key: string;
  label: string;
  spw: string;
  active?: boolean;
}

/** One card of the open tool (a tool without cards is one card named for the tool). */
export interface ScrubCardItem {
  name: string;
  /** The hand is in this card. */
  current?: boolean;
  /** Its controls' names, in reading order. */
  controls: string[];
  /** The stepped control's place among `controls`, or -1. */
  currentControl?: number;
}

/** A line a map or a filter would reach: a node on the canvas, or an expression of the held line. */
export interface ScrubPlaceItem {
  id: string;
  line: string;
  selected?: boolean;
}

export interface ScrubSwatchItem {
  color: number;
  count: number;
  active?: boolean;
}

export interface ScrubThreadItem {
  index: number;
  label: string;
  active?: boolean;
}

/** One cell of the document map: a line in its place, under the #> frame it falls in. */
export interface ScrubMapCell {
  index: number;
  line: string;
  frame?: string;
  active?: boolean;
}

export interface ScrubBodyItem {
  id: string;
  label: string;
  active?: boolean;
  /** How deep it sits: the line's own body at 0, a body in one of its parts at 1 (brace-folds.ts depthOfPath). */
  depth?: number;
  /** How it is read: 0 as written, 1 by its parts, 2 as particles. */
  stratum?: 0 | 1 | 2;
  /** A question's body stays open: it is never set as written. */
  question?: boolean;
}

export interface EdgeScrubSnapshot {
  activeMenu: ActiveMenu;
  openMode: string;
  modeOrder: string[];
  hotkeyRows?: Array<{ family: string; label: string; spw?: string; active?: boolean }>;
  activeHotkeyFamily?: string;
  activeHotkeyMembers?: ScrubOptionMember[];
  /** The open tool's panel is shown (with or without the tool column out). */
  toolOpen?: boolean;
  /** The open tool's cards, in the order ↑ ↓ walks them (tool-steps.ts railCards). */
  toolCards?: ScrubCardItem[];
  /** Axis inertia explicitly armed in the open Feel card. */
  inertiaScrub?: InertiaMode;
  /** For map and filter: the lines the next cast or filter reaches. */
  places?: ScrubPlaceItem[];
  swatches?: ScrubSwatchItem[];
  activeSwatch?: number | null;
  lastSwatch?: number | null;
  lastFamily?: string;
  lastFamilyMembers?: ScrubOptionMember[];
  lastMode?: string;
  lastControlId?: string;
  recentActivations?: ActivationEntry[];
  docThread?: ScrubThreadItem[];
  bodyRegions?: ScrubBodyItem[];
  /** Cells of the document map, in file order. Each stop is one occurrence, so identical lines stay apart. */
  documentMap?: ScrubMapCell[];
  selectedLabels?: string[];
  selectedCount?: number;
  canConceptBack?: boolean;
  canConceptForward?: boolean;
  conceptBackLabel?: string;
  conceptForwardLabel?: string;
}

export type ScrubCommitAction =
  | { kind: 'select-hotkey-row'; family: string }
  | { kind: 'select-hotkey-verb'; family: string; key: string }
  | { kind: 'select-mode'; mode: string }
  | { kind: 'select-swatch'; color: number }
  | { kind: 'step-card'; mode: string; index: number }
  | { kind: 'press-control'; mode: string; card: number; index: number }
  | { kind: 'set-inertia'; value: InertiaMode }
  | { kind: 'focus-place'; id: string }
  | { kind: 'activate-entry'; entry: ActivationEntry }
  | { kind: 'jump-thread'; index: number }
  | { kind: 'frame-cell'; index: number }
  | { kind: 'jump-body'; regionId: string }
  | { kind: 'frame-stage' }
  | { kind: 'set-stratum'; regionId: string; stratum: 0 | 1 | 2 }
  | { kind: 'cycle-selection'; index: number }
  | { kind: 'concept-step'; delta: -1 | 1 }
  | { kind: 'refresh' };

export interface ScrubStop {
  id: string;
  label: string;
  spw: string;
  badge?: string;
  current?: boolean;
  action: ScrubCommitAction;
}

export interface ScrubPlan {
  side: ScrubSide;
  plane: string;
  badge: string;
  anchorIndex: number;
  stops: ScrubStop[];
}

const short = (text: string | undefined, max = 26): string => {
  const clean = (text ?? '').trim().replace(/\s+/g, ' ');
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function modeStops(modeOrder: string[], currentMode: string, recentMode: string): ScrubStop[] {
  return modeOrder.map(mode => ({
    id: `mode:${mode}`,
    label: mode,
    spw: `^mode @${mode}`,
    badge: mode === currentMode ? 'open' : mode === recentMode ? 'recent' : undefined,
    current: mode === currentMode,
    action: { kind: 'select-mode', mode },
  }));
}

function memberStops(members: ScrubOptionMember[], anchorKey?: string): { stops: ScrubStop[]; anchor: number } {
  let anchor = 0;
  const stops: ScrubStop[] = members.map((member, index) => {
    if (member.active || (anchorKey && member.key === anchorKey)) anchor = index;
    return {
      id: `verb:${member.family}:${member.key}`,
      label: short(member.label, 24),
      spw: short(member.spw, 30),
      badge: member.active ? 'active' : undefined,
      current: member.active,
      action: { kind: 'select-hotkey-verb', family: member.family, key: member.key },
    };
  });
  return { stops, anchor };
}

function swatchStops(swatches: ScrubSwatchItem[], current: number | null | undefined): { stops: ScrubStop[]; anchor: number } {
  let anchor = 0;
  const stops: ScrubStop[] = swatches.map((item, index) => {
    const isCurrent = item.active || item.color === current;
    if (isCurrent) anchor = index;
    return {
      id: `swatch:${item.color}`,
      label: '',
      spw: `@color[${item.color}]`,
      badge: item.count > 0 ? `${item.count}` : undefined,
      current: isCurrent,
      action: { kind: 'select-swatch', color: item.color },
    };
  });
  return { stops, anchor };
}

function recentStops(s: EdgeScrubSnapshot): ScrubStop[] {
  const stops: ScrubStop[] = [];
  const seen = new Set<string>();
  for (const entry of s.recentActivations ?? []) {
    const dedupe = `${entry.kind}:${entry.id}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    stops.push({
      id: `recent:${dedupe}`,
      label: short(entry.label, 24),
      spw: short(entry.spw, 30),
      badge: entry.kind,
      current: stops.length === 0,
      action: { kind: 'activate-entry', entry },
    });
  }
  for (const mode of s.modeOrder) {
    const key = `mode:${mode}`;
    if (seen.has(key)) continue;
    seen.add(key);
    stops.push({
      id: `mode:${mode}`,
      label: mode,
      spw: `^mode @${mode}`,
      badge: mode === s.openMode ? 'open' : mode === s.lastMode ? 'recent' : 'tool',
      current: stops.length === 0 && (mode === s.openMode || mode === s.lastMode),
      action: { kind: 'select-mode', mode },
    });
  }
  return stops;
}

type RailPlan = Omit<ScrubPlan, 'side'>;

const REFRESH_STOP: ScrubStop = { id: 'refresh', label: 'refresh canvas', spw: '!refresh', badge: 'canvas', current: true, action: { kind: 'refresh' } };

const anchorOf = (stops: ScrubStop[]): number => Math.max(0, stops.findIndex(stop => stop.current));

/** The color tool's id (the color mode was once called dataindex). */
const COLOR_TOOL = 'color';
/** Tools that cast onto, or keep, lines on the canvas: their places are those lines. */
const PLACE_TOOLS = new Set(['map', 'filter']);
/** The most stops a rail holds; past it, a window around where the hand is. */
const RAIL_MAX = 12;

/** `count` indices, at most RAIL_MAX of them, around `at`. */
function windowAround(count: number, at: number): number[] {
  const size = Math.min(count, RAIL_MAX);
  const start = clamp(at - Math.floor(size / 2), 0, count - size);
  return Array.from({ length: size }, (_, offset) => start + offset);
}

/**
 * The document's nearest dimension, one kind at a time. A file of more than
 * one line is the where, even while a body is framed: that line's parts ride
 * the right edge (`linePartsRail`) so a scrub can move through the document
 * and through the line. One line or a framed body still takes the left alone.
 * The .spw tree belongs to its drawer; an edge scrub should not open a repo stub.
 */
/** The document map's cells. Landing frames that occurrence; it does not hold the line. */
function documentMapRail(cells: ScrubMapCell[]): RailPlan {
  const shown = windowAround(cells.length, Math.max(0, cells.findIndex(cell => cell.active))).map(index => cells[index]);
  const stops = shown.map((cell): ScrubStop => {
    const frame = (cell.frame ?? '').trim();
    const line = short(cell.line, frame ? 18 : 34);
    return {
      id: `cell:${cell.index}`,
      label: '',
      spw: frame ? `#>${short(frame, 12)} · ${line}` : line,
      badge: frame ? `#>${short(frame, 10)}` : `#${cell.index + 1}`,
      current: Boolean(cell.active),
      action: { kind: 'frame-cell', index: cell.index },
    };
  });
  return { plane: 'document map · cells', badge: 'document map', anchorIndex: anchorOf(stops), stops };
}

function documentRail(s: EdgeScrubSnapshot): RailPlan | null {
  const cells = s.documentMap ?? [];
  if (cells.length > 0) return documentMapRail(cells);
  const bodies = s.bodyRegions ?? [];
  const thread = s.docThread ?? [];
  // A long file or a wide line keeps the stops around the one the hand is on,
  // as the card and place rails do, so the rail and the corner box agree.
  const around = <T extends { active?: boolean }>(items: T[]): T[] =>
    windowAround(items.length, Math.max(0, items.findIndex(item => item.active))).map(index => items[index]);
  const bodyRail = (): RailPlan => {
    const stops = around(bodies).map((body): ScrubStop => ({
      id: `body:${body.id}`,
      label: '',
      spw: `{${short(body.label, 26)}}`,
      badge: 'body',
      current: Boolean(body.active),
      action: { kind: 'jump-body', regionId: body.id },
    }));
    return { plane: '{body} · bodies', badge: '{body}', anchorIndex: anchorOf(stops), stops };
  };
  const threadRail = (): RailPlan => {
    const stops = around(thread).map((line): ScrubStop => ({
      id: `thread:${line.index}`,
      label: '',
      spw: short(line.label, 34),
      badge: `#${line.index + 1}`,
      current: Boolean(line.active),
      action: { kind: 'jump-thread', index: line.index },
    }));
    return { plane: 'thread · lines', badge: 'thread', anchorIndex: anchorOf(stops), stops };
  };
  if (thread.length > 1) return threadRail();
  // One line held with bodies: the left edge walks its layers, out to the whole stage and in
  // body by body. The line in hand stays in its scope: a scrub lands the camera
  // and never swaps the held line for another document.
  if (bodies.length > 0) return layerRail(bodies);
  if (bodies.some(body => body.active)) return bodyRail();
  if (bodies.length > 0) return bodyRail();
  if (thread.length > 0) return threadRail();
  return null;
}

/**
 * The layers of the one line held, as the left edge walks them: the whole
 * stage at the top, then each body from the outside in (depth, then reading
 * order), so a scrub down goes in, as depth does on the reading plane
 * (compass.ts), and a scrub up comes back out to the stage. Landing frames
 * the layer; the stage stop gives the whole stage back.
 */
export function layerRail(bodies: ScrubBodyItem[]): RailPlan {
  const ordered = bodies
    .map((body, index) => ({ body, index }))
    .sort((a, b) => (a.body.depth ?? 0) - (b.body.depth ?? 0) || a.index - b.index)
    .map(({ body }) => body);
  const framed = ordered.some(body => body.active);
  const stops: ScrubStop[] = [
    { id: 'layer:stage', label: 'the whole stage', spw: '.stage', badge: 'stage', current: !framed, action: { kind: 'frame-stage' } },
    ...ordered.map((body): ScrubStop => ({
      id: `layer:${body.id}`,
      label: '',
      spw: `${'·'.repeat(body.depth ?? 0)}{${short(body.label, 24)}}`,
      badge: `depth ${body.depth ?? 0}`,
      current: Boolean(body.active),
      action: { kind: 'jump-body', regionId: body.id },
    })),
  ];
  return { plane: '{layer} · layers', badge: '{layers}', anchorIndex: anchorOf(stops), stops };
}

/**
 * How the layer in hand is read, as the right edge walks it: as written, by
 * its parts, as particles (brace-folds.ts). The layer is the framed body, else
 * the line's own. A question's body has no "as written": it stays open.
 */
export function strataRail(bodies: ScrubBodyItem[]): RailPlan | null {
  const body = bodies.find(item => item.active) ?? [...bodies].sort((a, b) => (a.depth ?? 0) - (b.depth ?? 0))[0];
  if (!body) return null;
  const names = ['as written', 'by its parts', 'as particles'] as const;
  const stops = ([0, 1, 2] as const)
    .filter(stratum => !(stratum === 0 && body.question))
    .map((stratum): ScrubStop => ({
      id: `stratum:${body.id}:${stratum}`,
      label: names[stratum],
      spw: `{${short(body.label, 18)}} · ${names[stratum]}`,
      badge: `stratum ${stratum}`,
      current: (body.stratum ?? 1) === stratum,
      action: { kind: 'set-stratum', regionId: body.id, stratum },
    }));
  return { plane: `{${short(body.label, 14)}} · strata`, badge: '{strata}', anchorIndex: anchorOf(stops), stops };
}

/**
 * The parts of the line the thread is holding. They take the right edge only
 * when the left edge is that thread, so the two scrubs are the document and
 * the line. One part, or a file of one line, stays on the left.
 */
function linePartsRail(s: EdgeScrubSnapshot): RailPlan | null {
  const bodies = s.bodyRegions ?? [];
  const thread = s.docThread ?? [];
  if (thread.length < 2 || bodies.length < 2) return null;
  const shown = windowAround(bodies.length, Math.max(0, bodies.findIndex(body => body.active))).map(index => bodies[index]);
  const stops = shown.map((body): ScrubStop => ({
    id: `body:${body.id}`,
    label: '',
    spw: `{${short(body.label, 26)}}`,
    badge: 'part',
    current: Boolean(body.active),
    action: { kind: 'jump-body', regionId: body.id },
  }));
  return { plane: '{body} · parts', badge: '{body}', anchorIndex: anchorOf(stops), stops };
}

/**
 * Where a rail starts: at the stop the hand is on, or, with none, just above
 * the first stop (-1), so a scrub down reaches the first stop rather than
 * skipping it. A scrub that ends where it started commits nothing.
 */
const startOf = (stops: ScrubStop[]): number => stops.findIndex(stop => stop.current);

/**
 * An open tool's cards: where the hand is in the tool. A stop is its mark and
 * name (#select); the plane says whose cards they are, and the rail's count
 * says which of how many, so no stop repeats what the head already says.
 */
function toolCardRail(mode: string, cards: ScrubCardItem[]): RailPlan {
  const stops = cards.map((card, index): ScrubStop => ({
    id: `card:${mode}:${index}`,
    label: '',
    spw: `#${short(card.name, 18)}`,
    badge: `${card.controls.length}`,
    current: Boolean(card.current),
    action: { kind: 'step-card', mode, index },
  }));
  return { plane: `@${mode} · cards`, badge: `@${mode}`, anchorIndex: startOf(stops), stops };
}

/** The controls of the card the hand is in (or the tool's first card), in reading order, each its mark and name (!all). */
function cardControlRail(mode: string, cards: ScrubCardItem[]): RailPlan | null {
  const at = Math.max(0, cards.findIndex(card => card.current));
  const card = cards[at];
  if (!card || card.controls.length === 0) return null;
  const many = cards.length > 1;
  const count = card.controls.length;
  const here = card.currentControl ?? -1;
  const stops = windowAround(count, Math.max(0, here)).map((index): ScrubStop => ({
    id: `ctrl:${mode}:${at}:${index}`,
    label: '',
    spw: `!${short(card.controls[index], 24)}`,
    current: index === here,
    action: { kind: 'press-control', mode, card: at, index },
  }));
  return {
    plane: many ? `@${mode}.${card.name} · controls` : `@${mode} · controls`,
    badge: many ? `#${card.name}` : `@${mode}`,
    anchorIndex: startOf(stops),
    stops,
  };
}

/** The lines a map's cast or a filter's keep would reach, the selection's first. */
function placeRail(mode: string, places: ScrubPlaceItem[]): RailPlan | null {
  if (places.length === 0) return null;
  const lead = places.findIndex(place => place.selected);
  const stops = windowAround(places.length, Math.max(0, lead)).map((index): ScrubStop => ({
    id: `place:${places[index].id}`,
    label: '',
    spw: short(places[index].line, 30),
    badge: places[index].selected ? 'selected' : undefined,
    current: index === lead,
    action: { kind: 'focus-place', id: places[index].id },
  }));
  return { plane: `@${mode} · graph nodes`, badge: `@${mode}`, anchorIndex: startOf(stops), stops };
}

/**
 * The left rail reads where you are in strict containment precedence (matching
 * `frame-context.ts`):
 *   1. active overlay menu (`[…]` families or `@modes`)
 *   2. open tool's cards (or `@map`/`@filter` graph nodes)
 *   3. active stage multi-selection (`@sel[n]`)
 *   4. document map cells, else the held expression's layers/bodies or multi-line thread
 *   5. concept history, then canvas refresh
 */
function whereRail(s: EdgeScrubSnapshot): RailPlan {
  if (s.activeMenu === 'hotkey') {
    const rows = s.hotkeyRows ?? [];
    if (rows.length > 0) {
      const anchor = Math.max(0, rows.findIndex(r => r.active || (s.activeHotkeyFamily && r.family === s.activeHotkeyFamily)));
      return {
        plane: 'menu:[…] · families',
        badge: '[…] families',
        anchorIndex: anchor,
        stops: rows.map((row, idx) => ({
          id: `row:${row.family}`,
          label: short(row.label, 22),
          spw: short(row.spw || `@${row.family}`, 28),
          badge: idx === anchor ? 'current' : undefined,
          current: idx === anchor,
          action: { kind: 'select-hotkey-row', family: row.family },
        })),
      };
    }
  }

  if (s.activeMenu === 'mode') {
    const stops = modeStops(s.modeOrder, s.openMode, s.lastMode ?? '');
    return { plane: '@modes · tools', badge: '@modes', anchorIndex: anchorOf(stops), stops };
  }

  if (s.toolOpen && s.openMode) {
    const cards = s.toolCards ?? [];
    if (cards.length > 1) return toolCardRail(s.openMode, cards);
    if (PLACE_TOOLS.has(s.openMode)) {
      const places = placeRail(s.openMode, s.places ?? []);
      if (places) return places;
    }
    // Spw's places are selection/document; any other one-card tool stands among the tools.
    if (s.openMode !== 'spw') {
      const stops = modeStops(s.modeOrder, s.openMode, s.lastMode ?? '');
      return { plane: '@modes · tools', badge: '@modes', anchorIndex: anchorOf(stops), stops };
    }
  }

  // Active stage selection outranks background document lines, matching frame-context.ts.
  if ((s.selectedCount ?? 0) > 1 && (s.selectedLabels?.length ?? 0) > 1) {
    return {
      plane: `@sel[${s.selectedCount}] · focus`,
      badge: `@sel[${s.selectedCount}]`,
      anchorIndex: 0,
      stops: s.selectedLabels!.map((label, index) => ({
        id: `sel:${index}`,
        label: short(label, 24),
        spw: `@sel[${index}] · ${short(label, 18)}`,
        badge: index === 0 ? 'lead' : undefined,
        current: index === 0,
        action: { kind: 'cycle-selection', index },
      })),
    };
  }

  const inDocument = documentRail(s);
  if (inDocument) return inDocument;

  const concept: ScrubStop[] = [];
  if (s.canConceptBack) {
    concept.push({
      id: 'concept:back',
      label: short(s.conceptBackLabel || 'previous concept', 24),
      spw: `< ${short(s.conceptBackLabel || 'prev', 20)}`,
      badge: 'prev',
      action: { kind: 'concept-step', delta: -1 },
    });
  }
  if (s.canConceptForward) {
    concept.push({
      id: 'concept:forward',
      label: short(s.conceptForwardLabel || 'next concept', 24),
      spw: `> ${short(s.conceptForwardLabel || 'next', 20)}`,
      badge: 'next',
      action: { kind: 'concept-step', delta: 1 },
    });
  }
  if (concept.length > 0) {
    concept.push(REFRESH_STOP);
    return { plane: 'concept · frame', badge: 'frame', anchorIndex: concept.length - 1, stops: concept };
  }
  return { plane: 'canvas · refresh', badge: 'canvas', anchorIndex: 0, stops: [REFRESH_STOP] };
}

/**
 * The right rail reads how you act: an open family's verbs; inside an open
 * tool, the swatches (color) or the controls of the card the hand is in; the
 * parts of the line a multi-line document is holding; and, with menus closed,
 * what you did last (a swatch, a family's siblings), then the session's
 * activations and the tools.
 */
function howRail(s: EdgeScrubSnapshot): RailPlan {
  if (s.activeMenu === 'hotkey') {
    const members = s.activeHotkeyMembers ?? [];
    if (members.length > 1) {
      const { stops, anchor } = memberStops(members);
      const fam = short(s.activeHotkeyFamily || members[0]?.family || 'verbs', 14);
      return { plane: `[${fam}] · verbs`, badge: `[${fam}] verbs`, anchorIndex: anchor, stops };
    }
  }

  if (s.activeMenu !== 'hotkey' && s.toolOpen && s.openMode) {
    if (s.openMode === 'node' && s.inertiaScrub !== undefined) {
      const current = s.inertiaScrub;
      return {
        plane: 'axis inertia · held lines',
        badge: 'held lines',
        anchorIndex: INERTIA_MODES.indexOf(current),
        stops: INERTIA_MODES.map((value): ScrubStop => ({
          id: `inertia:${value}`,
          label: '',
          spw: `=inertia[${value}]`,
          current: value === current,
          action: { kind: 'set-inertia', value },
        })),
      };
    }
    if (s.openMode === COLOR_TOOL && (s.swatches?.length ?? 0) > 0) {
      const { stops, anchor } = swatchStops(s.swatches!, s.activeSwatch ?? s.lastSwatch);
      return { plane: '@color · swatches', badge: '@color[0..12]', anchorIndex: anchor, stops };
    }
    const controls = cardControlRail(s.openMode, s.toolCards ?? []);
    if (controls) return controls;
  }

  // A file of lines owns the left edge. Its held line's parts own the right,
  // unless a tool is open and already took this edge.
  const documentIsTheSubject = s.activeMenu === 'none' && (!s.toolOpen || !s.openMode || s.openMode === 'spw');
  if (documentIsTheSubject && (s.documentMap?.length ?? 0) === 0) {
    const parts = linePartsRail(s);
    if (parts) return parts;
    // One line held, nothing else asked: the right edge reads the layer in hand, as the left walks the layers.
    if ((s.docThread?.length ?? 0) <= 1 && (s.bodyRegions?.length ?? 0) > 0) {
      const strata = strataRail(s.bodyRegions!);
      if (strata) return strata;
    }
  }

  if (s.activeMenu === 'none') {
    const newest = s.recentActivations?.[0];
    if ((newest?.kind === 'swatch' || s.lastMode === COLOR_TOOL) && (s.swatches?.length ?? 0) > 0) {
      const { stops, anchor } = swatchStops(s.swatches!, s.activeSwatch ?? s.lastSwatch);
      return { plane: '@color · recent swatch', badge: '@color[…]', anchorIndex: anchor, stops };
    }
    if ((s.lastFamilyMembers?.length ?? 0) > 1) {
      const { stops, anchor } = memberStops(s.lastFamilyMembers!);
      const fam = short(s.lastFamily || newest?.family, 14);
      return {
        plane: newest?.kind === 'hotkey' ? `[${fam}] · siblings` : `[${fam}] · recent`,
        badge: `[${fam}]`,
        anchorIndex: anchor,
        stops,
      };
    }
  }

  const recent = recentStops(s);
  const hasRecent = (s.recentActivations?.length ?? 0) > 0;
  return {
    plane: hasRecent ? '^recent · activations' : '@modes · tools',
    badge: hasRecent ? '^recent' : '@modes',
    anchorIndex: 0,
    stops: recent.length > 0 ? recent : [REFRESH_STOP],
  };
}

/**
 * Resolve the vertical scrub rail for `side`. The two rails read different
 * dimensions, whatever is open: the left is where (a place to go), the right is
 * how (an act to take). Each plane says which it is, so a reader learns the
 * split by its first word.
 */
export function resolveEdgeScrub(s: EdgeScrubSnapshot, side: ScrubSide): ScrubPlan {
  const plan = side === 'left' ? whereRail(s) : howRail(s);
  return { ...plan, side, plane: `${side === 'left' ? 'where' : 'how'} · ${plan.plane}` };
}

/**
 * Convert vertical pointer delta (`deltaY`, positive = down) into a stop index,
 * returning `-1` while inside the cancel deadzone so returning near start
 * cleanly aborts without committing an unintended stop.
 */
export function scrubIndexForDelta(
  anchorIndex: number,
  stopCount: number,
  deltaY: number,
  stepPx = 32,
): number {
  if (stopCount <= 0) return -1;
  const threshold = stepPx * 0.45;
  if (Math.abs(deltaY) < threshold) return -1;
  const signedSteps = deltaY > 0
    ? Math.max(1, Math.round(deltaY / stepPx))
    : -Math.max(1, Math.round(Math.abs(deltaY) / stepPx));
  return clamp(anchorIndex + signedSteps, 0, stopCount - 1);
}
