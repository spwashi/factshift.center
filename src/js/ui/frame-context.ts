/**
 * Contextual frame navigation resolver for factshift.center.
 *
 * Pure module — no DOM globals — so `frame-refresh.ts`, gesture compasses,
 * edge pull cues, and Node unit tests share one exact decision tree across:
 *   - active menu (`[...]` hotkey menu vs `@modes` column)
 *   - node selection cardinality (`none` vs `single` vs `multi`)
 *   - navigational orientation (`document` vs `conceptual`)
 */

export type ActiveMenu = 'none' | 'hotkey' | 'mode';
export type NavOrientation = 'conceptual' | 'document';
export type FrameContextKind =
  | 'menu:hotkey'
  | 'menu:mode'
  | 'selection:single'
  | 'selection:multi'
  | 'nav:document'
  | 'nav:conceptual';

export type FrameDirection = 'left' | 'right' | 'up' | 'down';

export type FrameActionId =
  | 'noop'
  | 'hotkey:prev-verb'
  | 'hotkey:next-verb'
  | 'hotkey:collapse-row'
  | 'hotkey:next-row'
  | 'hotkey:to-modes'
  | 'hotkey:close'
  | 'mode:prev'
  | 'mode:next'
  | 'mode:close'
  | 'mode:enter'
  | 'sel:prev-node'
  | 'sel:next-node'
  | 'sel:enter'
  | 'sel:expand'
  | 'sel:narrow'
  | 'sel:opposite'
  | 'sel:fit'
  | 'sel:clear'
  | 'doc:prev-line'
  | 'doc:next-line'
  | 'body:back'
  | 'body:forward'
  | 'doc:prev-body'
  | 'doc:next-body'
  | 'doc:up-parent'
  | 'doc:out-body'
  | 'doc:in-body'
  | 'doc:history-prev'
  | 'doc:history-next'
  | 'doc:to-canvas'
  | 'concept:back'
  | 'concept:forward'
  | 'stage:reset-view'
  | 'frame:kept'
  | 'mode:close-open'
  | 'frame:refresh';

export interface FrameContextSnapshot {
  activeMenu: ActiveMenu;
  openMode: string;
  modeOrder: string[];
  /** Hotkey menu `[...]` state when open. */
  hotkeyRowName?: string;
  hotkeyOpenRow?: boolean;
  hotkeyCanTurn?: boolean;
  hotkeyRowCount?: number;
  /** Selection state. */
  canvasNodeCount: number;
  selectedCount: number;
  selectedLabel?: string;
  selectedEnterable?: boolean;
  canExpandSelection?: boolean;
  canNarrowSelection?: boolean;
  /** Document-oriented navigation state. */
  inEnteredFrame: boolean;
  parentName?: string;
  framedBodyName?: string;
  bodyBack?: string;
  bodyForward?: string;
  hasParentBody?: boolean;
  hasInnerBody?: boolean;
  hasDocThread: boolean;
  canDocStepBack?: boolean;
  canDocStepForward?: boolean;
  docBackLabel?: string;
  docForwardLabel?: string;
  canDocHistoryBack?: boolean;
  canDocHistoryForward?: boolean;
  docHistoryBackLabel?: string;
  docHistoryForwardLabel?: string;
  /** Conceptual navigation & stage state. */
  canConceptBack: boolean;
  canConceptForward: boolean;
  conceptBackLabel?: string;
  conceptForwardLabel?: string;
  isStageMoved?: boolean;
  keptFrames: number;
  hasUnsavedChanges?: boolean;
}

export interface FrameDirectionIntent {
  id: FrameActionId;
  /** Empty string tells the gesture recognizer / compass this direction rests quiet. */
  label: string;
  available: boolean;
}

export interface ResolvedFrameContext {
  kind: FrameContextKind;
  orientation: NavOrientation;
  badge: string;
  surfaceLabel: string;
  actions: Record<FrameDirection, FrameDirectionIntent>;
}

const quiet = (): FrameDirectionIntent => ({ id: 'noop', label: '', available: false });
const act = (id: FrameActionId, label: string): FrameDirectionIntent => ({
  id,
  label,
  available: Boolean(label),
});

function short(value: string | undefined, max = 22): string {
  const clean = (value ?? '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function neighborMode(order: string[], current: string, delta: -1 | 1): string {
  if (!order.length) return '';
  const idx = order.indexOf(current);
  const start = idx >= 0 ? idx : (delta > 0 ? -1 : 0);
  return order[(start + delta + order.length) % order.length] ?? '';
}

function isDocumentOriented(s: FrameContextSnapshot): boolean {
  if (s.inEnteredFrame || Boolean(s.framedBodyName)) return true;
  if (s.openMode === 'spw' && (s.hasDocThread || s.canDocHistoryBack || s.canDocHistoryForward || s.hasInnerBody)) {
    return true;
  }
  return false;
}

/** Resolve active menu, selection cardinality, and conceptual vs document navigation into frame gestures. */
export function resolveFrameContext(s: FrameContextSnapshot): ResolvedFrameContext {
  const context = resolveLocalContext(s);
  if (s.activeMenu === 'none') {
    if (s.bodyBack) context.actions.right = act('body:back', `back · ${short(s.bodyBack)}`);
    if (s.bodyForward) context.actions.left = act('body:forward', `forward · ${short(s.bodyForward)}`);
  }
  return context;
}

function resolveLocalContext(s: FrameContextSnapshot): ResolvedFrameContext {
  // 1. Active menu context takes outermost priority so frame swipes steer or dismiss the open overlay.
  if (s.activeMenu === 'hotkey') {
    const row = short(s.hotkeyRowName, 16);
    const hasRows = (s.hotkeyRowCount ?? 0) > 0;
    return {
      kind: 'menu:hotkey',
      orientation: isDocumentOriented(s) ? 'document' : 'conceptual',
      badge: '[...]',
      surfaceLabel: 'frame · [...]',
      actions: {
        right: s.hotkeyCanTurn
          ? act('hotkey:prev-verb', row ? `prev · ${row}` : 'prev verb')
          : s.hotkeyOpenRow
            ? act('hotkey:collapse-row', row ? `collapse · ${row}` : 'collapse row')
            : act('hotkey:to-modes', 'modes'),
        left: s.hotkeyCanTurn
          ? act('hotkey:next-verb', row ? `next · ${row}` : 'next verb')
          : hasRows
            ? act('hotkey:next-row', 'next row')
            : quiet(),
        up: s.hotkeyOpenRow
          ? act('hotkey:collapse-row', row ? `collapse · ${row}` : 'collapse row')
          : act('hotkey:close', 'close menu'),
        down: hasRows
          ? act('hotkey:next-row', 'next row')
          : act('hotkey:close', 'close menu'),
      },
    };
  }

  if (s.activeMenu === 'mode') {
    const prevMode = neighborMode(s.modeOrder, s.openMode, -1);
    const nextMode = neighborMode(s.modeOrder, s.openMode, 1);
    const activeLabel = s.openMode || s.modeOrder[s.modeOrder.length - 1] || 'spw';
    return {
      kind: 'menu:mode',
      orientation: isDocumentOriented(s) ? 'document' : 'conceptual',
      badge: '@modes',
      surfaceLabel: 'frame · @modes',
      actions: {
        right: s.modeOrder.length > 1 ? act('mode:prev', `prev · @${prevMode}`) : quiet(),
        left: s.modeOrder.length > 1 ? act('mode:next', `next · @${nextMode}`) : quiet(),
        up: act('mode:close', 'close modes'),
        down: act('mode:enter', `enter · @${activeLabel}`),
      },
    };
  }

  // 2. Node selection context shapes horizontal traversal & vertical zoom/discharge.
  if (s.selectedCount === 1) {
    const label = short(s.selectedLabel, 18) || 'node';
    const canCycle = s.canvasNodeCount > 1;
    const upAction = s.selectedEnterable
      ? act('sel:enter', `enter · ${label}`)
      : s.canExpandSelection
        ? act('sel:expand', '+neighbors')
        : act('sel:fit', `frame · ${label}`);
    return {
      kind: 'selection:single',
      orientation: isDocumentOriented(s) ? 'document' : 'conceptual',
      badge: '@sel[1]',
      surfaceLabel: `frame · ${label}`,
      actions: {
        right: canCycle ? act('sel:prev-node', 'prev node') : quiet(),
        left: canCycle ? act('sel:next-node', 'next node') : quiet(),
        up: upAction,
        down: act('sel:clear', `clear · ${label}`),
      },
    };
  }

  if (s.selectedCount >= 2) {
    const label = short(s.selectedLabel, 14);
    const rightAction = s.canNarrowSelection
      ? act('sel:narrow', 'narrow sel')
      : label
        ? act('sel:narrow', `only · ${label}`)
        : act('sel:clear', `clear ${s.selectedCount}`);
    const leftAction = s.canExpandSelection
      ? act('sel:expand', '+neighbors')
      : s.canvasNodeCount > s.selectedCount
        ? act('sel:opposite', 'opposite')
        : quiet();
    return {
      kind: 'selection:multi',
      orientation: isDocumentOriented(s) ? 'document' : 'conceptual',
      badge: `@sel[${s.selectedCount}]`,
      surfaceLabel: `frame · ${s.selectedCount} selected`,
      actions: {
        right: rightAction,
        left: leftAction,
        up: act('sel:fit', `fit ${s.selectedCount} nodes`),
        down: act('sel:clear', `clear ${s.selectedCount}`),
      },
    };
  }

  // 3. Document-oriented vs conceptual navigation when menus and selection are quiet.
  if (isDocumentOriented(s)) {
    const conceptualBack = s.canConceptBack ? act('concept:back', s.conceptBackLabel || 'back') : quiet();
    const conceptualForward = s.canConceptForward ? act('concept:forward', s.conceptForwardLabel || 'forward') : quiet();
    const historyPrev = s.canDocHistoryBack ? act('doc:history-prev', s.docHistoryBackLabel || 'earlier line') : quiet();
    const historyNext = s.canDocHistoryForward ? act('doc:history-next', s.docHistoryForwardLabel || 'later line') : quiet();

    // One depth axis, as a scroll moves a page: a swipe up goes in (as ↓ and
    // Shift+↓ do), a swipe down comes out (as ↑ and Shift+↑ do). Coming out
    // runs body → parent body → whole line → the page this one was entered
    // from, and at the root a swipe down refreshes, as the pull from the top
    // does. Up once came out of a framed body and went in on the whole line.
    if (s.framedBodyName) {
      const bodyLabel = short(s.framedBodyName, 16);
      return {
        kind: 'nav:document',
        orientation: 'document',
        badge: '@doc·body',
        surfaceLabel: `frame · @doc (${bodyLabel})`,
        actions: {
          // Across a framed body is its parts, one at a time (body-gestures.ts walkBodies).
          right: s.hasDocThread && s.canDocStepBack
            ? act('doc:prev-line', s.docBackLabel || 'prev line')
            : act('doc:prev-body', `prev part · ${bodyLabel}`),
          left: s.hasDocThread && s.canDocStepForward
            ? act('doc:next-line', s.docForwardLabel || 'next line')
            : act('doc:next-body', `next part · ${bodyLabel}`),
          up: s.hasInnerBody ? act('doc:in-body', 'in · child body') : quiet(),
          down: act('doc:out-body', s.hasParentBody ? 'out · parent body' : 'out · whole line'),
        },
      };
    }

    const prevLine = s.canDocStepBack ? act('doc:prev-line', s.docBackLabel || 'prev line') : quiet();
    const nextLine = s.canDocStepForward ? act('doc:next-line', s.docForwardLabel || 'next line') : quiet();

    const upAction = s.hasInnerBody
      ? act('doc:in-body', 'in · body')
      : s.isStageMoved
        ? act('stage:reset-view', 'reset view')
        : s.keptFrames > 0
          ? act('frame:kept', 'kept frames')
          : quiet();

    const downAction = s.openMode
      ? act('doc:to-canvas', `to canvas`)
      : s.isStageMoved
        ? act('stage:reset-view', 'reset view')
        : s.inEnteredFrame
          ? act('doc:up-parent', `out · ^${short(s.parentName, 16) || 'parent'}`)
          : act('frame:refresh', s.hasUnsavedChanges ? 'refresh · unsaved changes' : 'refresh');

    return {
      kind: 'nav:document',
      orientation: 'document',
      badge: '@doc',
      surfaceLabel: 'frame · @doc',
      actions: {
        right: prevLine.available ? prevLine : historyPrev.available ? historyPrev : conceptualBack,
        left: nextLine.available ? nextLine : historyNext.available ? historyNext : conceptualForward,
        up: upAction,
        down: downAction,
      },
    };
  }

  // 4. Conceptual context (ground canvas and conceptual tools: map, filter, query, story, etc.).
  const upConceptual = s.isStageMoved
    ? act('stage:reset-view', 'reset view')
    : s.keptFrames > 0
      ? act('frame:kept', 'kept frames')
      : s.openMode
        ? act('mode:close-open', `close @${s.openMode}`)
        : quiet();

  return {
    kind: 'nav:conceptual',
    orientation: 'conceptual',
    badge: s.openMode ? `@${s.openMode}` : '@concept',
    surfaceLabel: s.openMode ? `frame · @${s.openMode}` : 'frame · @concept',
    actions: {
      right: s.canConceptBack ? act('concept:back', s.conceptBackLabel || 'back') : s.canvasNodeCount ? act('sel:prev-node', 'previous node') : quiet(),
      left: s.canConceptForward ? act('concept:forward', s.conceptForwardLabel || 'forward') : s.canvasNodeCount ? act('sel:next-node', 'next node') : quiet(),
      up: upConceptual,
      down: s.openMode
        ? act('mode:close-open', `close @${s.openMode}`)
        : act('frame:refresh', s.hasUnsavedChanges ? 'refresh · unsaved changes' : 'refresh'),
    },
  };
}
