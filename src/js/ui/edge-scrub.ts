// Pure context resolver for vertical left/right edge scrubbing on
// factshift.center. The left edge is where (places), the right is how (acts). Unlike coarse 4-way edge swipes (frame-context.ts), an
// edge scrub sweeps continuously up and down an edge rail whose stops depend on:
//   - which overlay menu is open ([...] rows on left, row verbs on right; @modes
//     on left, tool swatches/controls/tree on right);
//   - what the person most recently activated in this session (activation-trail.ts);
//   - whether the active canvas is document/Spw-tree oriented, swatch/tool
//     oriented, selection-focused, or conceptual.

import type { ActivationEntry } from "./activation-trail";
import type { ActiveMenu } from "./frame-context";

export type ScrubSide = 'left' | 'right';

export interface ScrubOptionMember {
  family: string;
  key: string;
  label: string;
  spw: string;
  active?: boolean;
}

export interface ScrubControlItem {
  id: string;
  label: string;
  spw: string;
  active?: boolean;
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

export interface ScrubBodyItem {
  id: string;
  label: string;
  active?: boolean;
}

export interface ScrubTreeItem {
  path: string;
  label: string;
  kind: 'dir' | 'file' | 'fragment';
  active?: boolean;
}

export interface EdgeScrubSnapshot {
  activeMenu: ActiveMenu;
  openMode: string;
  modeOrder: string[];
  hotkeyRows?: Array<{ family: string; label: string; spw?: string; active?: boolean }>;
  activeHotkeyFamily?: string;
  activeHotkeyMembers?: ScrubOptionMember[];
  openModeControls?: ScrubControlItem[];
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
  spwTreeItems?: ScrubTreeItem[];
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
  | { kind: 'focus-control'; mode: string; controlId: string }
  | { kind: 'activate-entry'; entry: ActivationEntry }
  | { kind: 'jump-thread'; index: number }
  | { kind: 'jump-body'; regionId: string }
  | { kind: 'open-spw-node'; path: string }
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
      label: `color ${item.color}`,
      spw: `@color[${item.color}] · ${item.count}`,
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

function documentSubstrateStops(s: EdgeScrubSnapshot): ScrubStop[] {
  const stops: ScrubStop[] = [];
  for (const item of s.spwTreeItems ?? []) {
    stops.push({
      id: `tree:${item.path}`,
      label: short(item.label, 24),
      spw: short(item.kind === 'dir' ? `${item.path}/` : item.path, 30),
      badge: item.kind,
      current: Boolean(item.active),
      action: { kind: 'open-spw-node', path: item.path },
    });
  }
  for (const body of s.bodyRegions ?? []) {
    stops.push({
      id: `body:${body.id}`,
      label: short(body.label, 24),
      spw: `{${short(body.label, 20)}}`,
      badge: 'body',
      current: Boolean(body.active),
      action: { kind: 'jump-body', regionId: body.id },
    });
  }
  for (const line of s.docThread ?? []) {
    stops.push({
      id: `thread:${line.index}`,
      label: short(line.label, 24),
      spw: short(line.label, 30),
      badge: `#${line.index + 1}`,
      current: Boolean(line.active),
      action: { kind: 'jump-thread', index: line.index },
    });
  }
  return stops;
}

type RailPlan = Omit<ScrubPlan, 'side'>;

const REFRESH_STOP: ScrubStop = { id: 'refresh', label: 'refresh canvas', spw: '!refresh', badge: 'canvas', current: true, action: { kind: 'refresh' } };

const anchorOf = (stops: ScrubStop[]): number => Math.max(0, stops.findIndex(stop => stop.current));

/**
 * The left rail reads where you are: which row of an open menu, which tool, and,
 * with menus closed, the place in the document (the .spw tree, its bodies and
 * the thread of lines), then the selection, then the concept history.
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

  const substrate = documentSubstrateStops(s);
  if (substrate.length > 0) {
    const tree = (s.spwTreeItems?.length ?? 0) > 0;
    return {
      plane: tree ? '.spw · tree & thread' : '{body} · document',
      badge: tree ? '.spw tree' : 'document',
      anchorIndex: anchorOf(substrate),
      stops: substrate,
    };
  }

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
 * The right rail reads how you act: an open family's verbs, an open tool's
 * swatches and controls, and, with menus closed, what you did last (a swatch,
 * a family's siblings), then the session's activations and the tools.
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

  if (s.activeMenu === 'mode') {
    if (s.openMode === 'dataindex' && (s.swatches?.length ?? 0) > 0) {
      const { stops, anchor } = swatchStops(s.swatches!, s.activeSwatch ?? s.lastSwatch);
      return { plane: '@color · swatches', badge: '@color[0..12]', anchorIndex: anchor, stops };
    }
    const controls = s.openModeControls ?? [];
    if (controls.length > 0) {
      let anchor = controls.findIndex(c => c.active || (s.lastControlId && s.lastControlId.endsWith(`:${c.id}`)));
      if (anchor < 0) anchor = 0;
      return {
        plane: `@${s.openMode} · controls`,
        badge: `@${s.openMode} panel`,
        anchorIndex: anchor,
        stops: controls.map((ctrl, idx) => ({
          id: `ctrl:${s.openMode}:${ctrl.id}`,
          label: short(ctrl.label, 24),
          spw: short(ctrl.spw, 30),
          badge: idx === anchor ? 'primed' : undefined,
          current: idx === anchor,
          action: { kind: 'focus-control', mode: s.openMode, controlId: ctrl.id },
        })),
      };
    }
  }

  if (s.activeMenu === 'none') {
    const newest = s.recentActivations?.[0];
    if ((newest?.kind === 'swatch' || s.lastMode === 'dataindex') && (s.swatches?.length ?? 0) > 0) {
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
