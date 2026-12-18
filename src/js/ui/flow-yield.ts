// DOM adapter for consequence-driven flow yielding (flow-yield-policy.ts).
// Gets menus and tool windows out of the way the moment a stage consequence
// can sustain attentional flow, while keeping one-tap return via `lastTool`
// and continuity via `sayNearHandle`.

import { nodeStay } from "./tool-behavior";
import { setDocumentMode } from "../modes";
import { isSpwashiMinimalismEnabled } from "../spwashi/ui";
import {
  HOTKEY_OPTION,
  MAIN_MENU_OPTION,
  MINIMALISM_OPTION,
  STANDARD_OPTION,
} from "../util/toggle-interface-depth";
import { setLastTool, syncFocalActions } from "./focal-actions";
import type { ActiveMenu } from "./frame-context";
import { inertiaScrubOwnsPointer } from "./frame-refresh";
import { sayNearHandle } from "./handle-said";
import { refreshKeystrokeStates } from "./keystroke-states";
import { recordEffect } from "./effect-ledger";
import {
  resolveFlowYield,
  type ConsequenceClass,
  type FlowYieldDecision,
  type StageTargetKind,
} from "./flow-yield-policy";

export { resolveFlowYield, type ConsequenceClass, type FlowYieldDecision, type StageTargetKind };

const CHROME_SELECTOR = [
  '#mode-container',
  '#keystroke-options',
  '#mode-menu',
  '#mainmenu-shortcuts',
  '#focal-square',
  '#tool-lens',
  '#held-expressions',
  '#header-controls',
  'header',
  'button',
  'input',
  'textarea',
  'select',
  'a',
  '[role="menu"]',
  '[role="dialog"]',
].join(', ');

function activeMenuNow(): ActiveMenu {
  const depth = document.body.dataset.interfaceDepth;
  if (depth === HOTKEY_OPTION) return 'hotkey';
  if (depth === MAIN_MENU_OPTION) return 'mode';
  return 'none';
}

/** True on coarse-pointer screens or when the open tool window covers the stage middle. */
export function isStageOccluded(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(pointer: coarse)').matches) return true;
  const mode = document.body.dataset.mode;
  if (!mode) return false;
  const panel = document.querySelector<HTMLElement>(`[data-mode-panel="${mode}"]`);
  if (!panel) return false;
  const box = panel.getBoundingClientRect();
  if (!box.width || !box.height) return false;
  const vw = document.documentElement.clientWidth || window.innerWidth || 1;
  const vh = document.documentElement.clientHeight || window.innerHeight || 1;
  const areaRatio = (box.width * box.height) / Math.max(1, vw * vh);
  const coversCenter = box.left <= vw * 0.5 && box.right >= vw * 0.5 && box.top <= vh * 0.5 && box.bottom >= vh * 0.5;
  return areaRatio >= 0.34 || coversCenter;
}

export interface YieldOptions {
  consequence: ConsequenceClass;
  receipt?: string;
  holdOpen?: boolean;
  iterative?: boolean;
  stageTarget?: StageTargetKind;
}

/** Apply the flow-yield policy to the live interface, returning the decision taken. */
export function yieldToFlow(options: YieldOptions): FlowYieldDecision {
  const activeMenu = activeMenuNow();
  const openMode = document.body.dataset.mode || '';
  // A receipt is what a tool did: the ledger keeps it, said or not.
  if (options.receipt) recordEffect(openMode, options.receipt.replace(/^@[\w-]+ · /, ''));
  const decision = resolveFlowYield({
    consequence: options.consequence,
    activeMenu,
    openMode,
    holdOpen: options.holdOpen || (openMode === "node" && options.consequence === "stage-handoff" && nodeStay() === "on"),
    iterative: options.iterative,
    stageTarget: options.stageTarget,
    occludesStage: isStageOccluded(),
  });

  if (decision.rememberTool) {
    setLastTool(decision.rememberTool);
  }
  if (decision.closeMenu) {
    document.body.dataset.interfaceDepth = isSpwashiMinimalismEnabled()
      ? MINIMALISM_OPTION
      : STANDARD_OPTION;
    refreshKeystrokeStates();
  }
  if (decision.closeTool) {
    setDocumentMode(null, false);
  }
  if (decision.surfaceReceiptOnHandle && options.receipt) {
    sayNearHandle(options.receipt);
  }
  if (decision.closeMenu || decision.closeTool) {
    syncFocalActions();
  }
  return decision;
}

let stageTouchWired = false;

/**
 * Dismiss open menus or tool windows the instant the hand engages the stage
 * directly, so canvas gestures never need a separate close tap first.
 */
export function initStageTouchYield(): void {
  if (stageTouchWired || typeof document === 'undefined') return;
  stageTouchWired = true;

  document.body.addEventListener('pointerdown', (event: PointerEvent) => {
    // The frame already claimed this press for the open Feel card's rail.
    if (inertiaScrubOwnsPointer(event.pointerId)) return;
    const activeMenu = activeMenuNow();
    const openMode = document.body.dataset.mode || '';
    if (activeMenu === 'none' && !openMode) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(CHROME_SELECTOR)) return;
    // Only yield when pointerdown lands on the simulation stage or bare body.
    if (target !== document.body && !target.closest('#simulation, svg')) return;

    const stageTarget: StageTargetKind = target.closest('g.node-group, circle, .node-hit')
      ? 'node'
      : 'background';
    yieldToFlow({ consequence: 'stage-touch', stageTarget });
  }, true);
}
