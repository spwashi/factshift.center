// Pure cognitive-affordance policy for when a tool window or overlay menu
// should step out of the way so its consequence on the canvas can sustain
// attentional flow. Free of DOM imports so Node unit tests verify every rule.

import type { ActiveMenu } from "./frame-context";

export type ConsequenceClass =
  /** Read, preview, or inspection with zero runtime mutation: stay put. */
  | 'inspect'
  /** Committed stage transform whose visible consequence now holds attention. */
  | 'stage-handoff'
  /** Direct pointer contact with the stage while a menu or tool window is open. */
  | 'stage-touch'
  /** Destructive / scoped clear: stay open so the blast-radius receipt is read. */
  | 'guarded-clear';

export type StageTargetKind = 'background' | 'node';

export interface FlowYieldInput {
  consequence: ConsequenceClass;
  activeMenu: ActiveMenu;
  openMode: string;
  /** User explicitly held Shift (or requested stay) for rapid batch iteration. */
  holdOpen?: boolean;
  /** Viewport or pointer geometry where open chrome occludes the stage consequence. */
  occludesStage?: boolean;
  /** Exploratory / repeatable tweak (e.g. select-neighbors, desktop swatch browse). */
  iterative?: boolean;
  /** For `stage-touch`, whether the user touched empty stage background or a node. */
  stageTarget?: StageTargetKind;
}

export interface FlowYieldDecision {
  closeMenu: boolean;
  closeTool: boolean;
  rememberTool: string | null;
  surfaceReceiptOnHandle: boolean;
  reason: string;
}

const STAY = (reason: string): FlowYieldDecision => ({
  closeMenu: false,
  closeTool: false,
  rememberTool: null,
  surfaceReceiptOnHandle: false,
  reason,
});

/**
 * Decide whether menus and open tool panels should yield back to canvas flow.
 *
 * Principle: a tool window exists to establish a consequence on stage. Once a
 * committed consequence is visible on the canvas (or the hand reaches directly
 * for the stage), chrome yields immediately, remembers `lastTool` for one-tap
 * recall, and hands a terse receipt to the handle.
 */
export function resolveFlowYield(input: FlowYieldInput): FlowYieldDecision {
  const hasMenu = input.activeMenu !== 'none';
  const hasTool = Boolean(input.openMode);

  if (input.consequence === 'inspect') {
    return STAY('inspect keeps current surface');
  }

  if (input.consequence === 'guarded-clear') {
    return STAY('guarded clear keeps blast-radius receipt visible');
  }

  if (input.consequence === 'stage-touch') {
    const closeMenu = hasMenu;
    // Touching empty canvas background or touching an occluded stage always
    // clears the open tool. Clicking a node on a wide fine-pointer screen
    // keeps the tool open so the user can target nodes for @color/@map/@filter.
    const closeTool = hasTool && (input.stageTarget !== 'node' || Boolean(input.occludesStage));
    return {
      closeMenu,
      closeTool,
      rememberTool: closeTool ? input.openMode : null,
      surfaceReceiptOnHandle: false,
      reason: closeTool
        ? 'stage touch yields tool to canvas'
        : closeMenu
          ? 'stage touch dismisses overlay menu'
          : 'node pick keeps non-occluding tool open',
    };
  }

  // stage-handoff
  if (input.holdOpen) {
    return {
      closeMenu: hasMenu,
      closeTool: false,
      rememberTool: null,
      surfaceReceiptOnHandle: false,
      reason: 'hold-open keeps tool for chained turns',
    };
  }

  if (input.iterative && !input.occludesStage) {
    return {
      closeMenu: hasMenu,
      closeTool: false,
      rememberTool: null,
      surfaceReceiptOnHandle: false,
      reason: 'iterative tweak stays open while stage remains clear',
    };
  }

  const closeTool = hasTool;
  return {
    closeMenu: hasMenu,
    closeTool,
    rememberTool: closeTool ? input.openMode : null,
    surfaceReceiptOnHandle: closeTool || hasMenu,
    reason: closeTool
      ? 'committed consequence yields tool to stage flow'
      : hasMenu
        ? 'committed consequence closes overlay menu'
        : 'already at ground stage',
  };
}

export type EscapeStep =
  | 'blur-input'
  | 'close-menu'
  | 'clear-selection'
  | 'close-tool'
  | 'clear-focus'
  | 'none';

export interface EscapeStepInput {
  isTextInput: boolean;
  activeMenu: ActiveMenu;
  selectedCount: number;
  openMode: string;
  hasFocusedNode?: boolean;
}

/**
 * Resolve Escape from innermost context outward (mirrors right-brace discharge):
 * text field → overlay menu ([...] or @modes) → selection → open tool → node focus.
 */
export function resolveEscapeStep(input: EscapeStepInput): EscapeStep {
  if (input.isTextInput) return 'blur-input';
  if (input.activeMenu !== 'none') return 'close-menu';
  if (input.selectedCount > 0) return 'clear-selection';
  if (input.openMode) return 'close-tool';
  if (input.hasFocusedNode) return 'clear-focus';
  return 'none';
}
