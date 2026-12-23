import { walkBodies } from "../../modes/spw/body-gestures";
import {setDocumentMode}    from "../../modes";
import {initMainMenuToggle} from "../../ui/main-menu-toggle";
import {initHotkeyButtons}  from "../../ui/hotkey-buttons";
import {processPastedText}  from "./handlers/pasted-text";
import {pastePicture} from "../../ui/picture-in";
import {pictureFileIn} from "../../util/picture-file";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { getSpwashiModeOrder } from "../../spwashi/navigation";
import {
  getSpwashiKeystrokeOptions,
  getSpwashiKeystrokeRevealOrder,
  setSpwashiKeystrokeOptions,
  setSpwashiKeystrokeRevealOrder,
} from "../../spwashi/ui";
import {
  getSelectedNodes,
  setSelection,
  clearSelection,
} from "../../simulation/selection";
import { deleteSelectedNodes } from "../../simulation/sketch";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getSpwashiSuperpower, getSpwashiForces } from "../../spwashi/parameters";
import { assignSpwashiState } from "../../spwashi/interface";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { getDocumentMode } from "../../modes";
import { focusNextNode, focusPrevNode, nudgeFocusedNode, activateFocusedNode, clearNodeFocus, foldFocusedNode } from "../../simulation/node-focus";
import { initToolPalette, updateToolPalette } from "../../ui/tool-palette";
import { reorientFocalPoint } from "../../ui/focal-point";
import { refreshKeystrokeStates } from "../../ui/keystroke-states";
import { toggleMainMenu } from "./handlers/toggle-main-menu";
import { toggleHotkeyMenu } from "./handlers/toggle-hotkey-menu";
import { HOTKEY_OPTION, MAIN_MENU_OPTION } from "../../util/toggle-interface-depth";
import { resolveEscapeStep } from "../../ui/flow-yield-policy";
import { setLastTool, syncFocalActions } from "../../ui/focal-actions";
import { sayNearHandle } from "../../ui/handle-said";
import { primeSpwPromptByShortcut } from "../../modes/spw/prime";
import { stepThread, stepThreadToEdge } from "../../modes/spw/spw-talk";
import { canStepConcept, stepConcept } from "../../ui/concept-history";
import type { FactshiftKeystrokeOption } from "../../../ts/types/global";

// ── superpower cycle mirrors the 7D action surface ──
// hyperlink (navigate) → grow (create) → shrink (entropy) →
// prune (structure) → colorindex (signal) → z (depth/narrative)
// The cycle ends with no tool in hand.
const SUPERPOWER_CYCLE = ['hyperlink', 'grow', 'shrink', 'prune', 'colorindex', 'z', 'spin', ''] as const;
let keystrokesInitialized = false;
let initialKeyStrokeOptionsPromise: Promise<void> | null = null;

function updateToolIndicator(name: string): void {
  updateToolPalette(name);
}

function initKeystrokeHandlers(options: FactshiftKeystrokeOption[]): void {
  setSpwashiKeystrokeOptions(options);
}

function refreshKeystrokeUi(): void {
  initToolPalette();
  updateToolIndicator(getSpwashiSuperpower().name);
  initHotkeyButtons();
}

function loadInitialKeystrokeOptions(): Promise<void> {
  initialKeyStrokeOptionsPromise ??= import('./keystrokes')
    .then(({initialKeyStrokeOptions}) => {
      setSpwashiKeystrokeOptions(initialKeyStrokeOptions);
      initKeystrokeHandlers(initialKeyStrokeOptions);
      initHotkeyButtons();
    });

  return initialKeyStrokeOptionsPromise;
}

/** Ctrl or Cmd with these zooms the page; the canvas never takes them. */
const BROWSER_ZOOM_KEYS = new Set(['-', '=', '+', '0']);

function isTextInputTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function initKeystrokes() {
  const spwashi = ensureSpwashiInterface();
  initMainMenuToggle();
  setSpwashiKeystrokeRevealOrder(getSpwashiKeystrokeRevealOrder() || 0);

  if (keystrokesInitialized) {
    refreshKeystrokeUi();
    void loadInitialKeystrokeOptions();
    return;
  }

  keystrokesInitialized = true;

  // ── plain key handler (no modifiers, outside text inputs) ──
  function plainKeyHandler(key: string, event: KeyboardEvent): void {
    const activeElement = document.activeElement;
    if (isTextInputTarget(activeElement)) return;

    // Number keys follow the visible menu order.
    const modeOrder = getSpwashiModeOrder();
    const modeIndex = Number(key) - 1;
    if (modeIndex >= 0 && modeIndex < modeOrder.length) {
      event.preventDefault();
      if (!event.repeat) setDocumentMode(modeOrder[modeIndex], true, true);
      return;
    }

    switch (key) {
      // ── navigation ──
      case '/': {
        // open Spw input (h1 editor) — the "?" probe
        event.preventDefault();
        const h1 = document.querySelector<HTMLElement>('h1');
        h1?.click();
        return;
      }
      case '`': {
        // backtick → toggle Spw command mode (quick access)
        event.preventDefault();
        setDocumentMode(getDocumentMode() === 'spw' ? null : 'spw', false, true);
        return;
      }
      case '[': {
        event.preventDefault();
        toggleMainMenu();
        return;
      }
      case ']': {
        event.preventDefault();
        reorientFocalPoint();
        return;
      }
      case '?': {
        event.preventDefault();
        toggleHotkeyMenu();
        return;
      }

      // ── tool cycle: t = forward, T (shift) would reverse ──
      case 't': {
        event.preventDefault();
        const current = getSpwashiSuperpower().name;
        const idx = SUPERPOWER_CYCLE.indexOf(current as typeof SUPERPOWER_CYCLE[number]);
        const next = SUPERPOWER_CYCLE[(idx + 1) % SUPERPOWER_CYCLE.length];
        assignSpwashiState({ superpower: { name: next, intent: 1 } });
        updateToolIndicator(next);
        return;
      }

      // ── charge adjustment: +/- modifies repulsion strength ──
      case '=':
      case '+': {
        event.preventDefault();
        const forces = getSpwashiForces();
        forces.charge = (forces.charge ?? -30) - 10;
        reinitSpwashi();
        return;
      }
      case '-': {
        event.preventDefault();
        const forces = getSpwashiForces();
        forces.charge = Math.min(0, (forces.charge ?? -30) + 10);
        reinitSpwashi();
        return;
      }

      // ── node focus: Tab cycles through simulation nodes ──
      case 'Tab': {
        const spwField = document.querySelector<HTMLTextAreaElement>('#spw-parse-field');
        if (spwField && getDocumentMode() === 'spw') {
          event.preventDefault();
          spwField.focus();
          return;
        }
        // Tab walks the nodes only from the canvas. From a button or a link, or on
        // an empty canvas, it moves focus the way it does on any page.
        const from = document.activeElement;
        const onCanvas = !from || from === document.body || Boolean(from.closest('svg'));
        if (!onCanvas || getAllNodes().length === 0) return;
        event.preventDefault();
        if (event.shiftKey) focusPrevNode();
        else focusNextNode();
        return;
      }

      // ── Enter/Space on focused node → activate superpower ──
      case 'Enter':
      case ' ': {
        if (activateFocusedNode()) {
          event.preventDefault();
          return;
        }
        break;
      }

      // ── arrow keys → nudge focused node or context navigation ──
      case 'ArrowRight':
        if (nudgeFocusedNode(1, 0, event.shiftKey)) { event.preventDefault(); return; }
        if (event.shiftKey) { event.preventDefault(); walkBodies('after'); return; }
        // ← → are back and forward and only that; ↑ ↓ are the lines.
        if (canStepConcept(1)) { event.preventDefault(); stepConcept(1); return; }
        spwashi.callbacks.arrowRight();
        break;
      case 'ArrowLeft':
        if (nudgeFocusedNode(-1, 0, event.shiftKey)) { event.preventDefault(); return; }
        if (event.shiftKey) { event.preventDefault(); walkBodies('before'); return; }
        // ← → are back and forward and only that; ↑ ↓ are the lines.
        if (canStepConcept(-1)) { event.preventDefault(); stepConcept(-1); return; }
        spwashi.callbacks.arrowLeft();
        break;
      case 'ArrowUp':
        if (nudgeFocusedNode(0, -1, event.shiftKey)) { event.preventDefault(); return; }
        if (event.shiftKey) { event.preventDefault(); walkBodies('out'); return; }
        if (stepThread(-1)) { event.preventDefault(); return; }
        spwashi.callbacks.arrowUp();
        break;
      case 'ArrowDown':
        if (nudgeFocusedNode(0, 1, event.shiftKey)) { event.preventDefault(); return; }
        if (event.shiftKey) { event.preventDefault(); walkBodies('in'); return; }
        if (stepThread(1)) { event.preventDefault(); return; }
        spwashi.callbacks.arrowDown();
        break;
      case 'PageUp':
        if (stepThread(-1)) { event.preventDefault(); return; }
        break;
      case 'PageDown':
        if (stepThread(1)) { event.preventDefault(); return; }
        break;
      case 'Home':
        if (stepThreadToEdge(-1)) { event.preventDefault(); return; }
        break;
      case 'End':
        if (stepThreadToEdge(1)) { event.preventDefault(); return; }
        break;
    }
  }

  // ── paste handler ──
  document.addEventListener('paste', (event: ClipboardEvent) => {
    if (isTextInputTarget(event.target)) return;
    const picture = pictureFileIn(event.clipboardData);
    if (picture) {
      event.preventDefault();
      void pastePicture(picture);
      return;
    }
    const clipboardText = event.clipboardData?.getData('text/plain') ?? '';
    return processPastedText(clipboardText);
  });

  // ── main keydown router ──
  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    const key = event.key;

    // ── Escape: discharge from innermost context outward ──
    // text field → overlay menu ([...] or @modes) → selection → open tool → node focus
    if (key === 'Escape') {
      const depth = document.body.dataset.interfaceDepth;
      const activeMenu = depth === HOTKEY_OPTION ? 'hotkey' : depth === MAIN_MENU_OPTION ? 'mode' : 'none';
      const openMode = getDocumentMode() || '';
      const step = resolveEscapeStep({
        isTextInput: isTextInputTarget(document.activeElement),
        activeMenu,
        selectedCount: getSelectedNodes().length,
        openMode,
        hasFocusedNode: true,
      });
      switch (step) {
        case 'blur-input':
          (document.activeElement as HTMLElement).blur();
          break;
        case 'close-menu':
          if (activeMenu === 'hotkey') toggleHotkeyMenu();
          else toggleMainMenu();
          syncFocalActions();
          break;
        case 'clear-selection':
          clearSelection();
          clearNodeFocus();
          break;
        case 'close-tool':
          setLastTool(openMode);
          setDocumentMode(null);
          syncFocalActions();
          sayNearHandle(`~@${openMode} · tucked`);
          break;
        case 'clear-focus':
          clearNodeFocus();
          break;
      }
      return;
    }

    if (isTextInputTarget(event.target) || isTextInputTarget(document.activeElement)) return;
    if (event.altKey && /^[1-9]$/.test(key)) return;

    // ── Shift held: block other handlers (existing behavior) ──
    if (event.shiftKey && !event.metaKey && !event.ctrlKey) {
      if (!isTextInputTarget(document.activeElement) && key !== '?') {
        const primed = primeSpwPromptByShortcut(key);
        if (primed) {
          event.preventDefault();
          setDocumentMode('spw', false, true);
          return;
        }
      }
      // { on a focused word folds its body to its braces as written, or opens it (node-focus.ts).
      if (key === '{' && foldFocusedNode()) {
        event.preventDefault();
        return;
      }
      // Shift+T: reverse cycle superpower
      if (key === 'T' && !isTextInputTarget(document.activeElement)) {
        event.preventDefault();
        const current = getSpwashiSuperpower().name;
        const idx = SUPERPOWER_CYCLE.indexOf(current as typeof SUPERPOWER_CYCLE[number]);
        const prev = SUPERPOWER_CYCLE[(idx - 1 + SUPERPOWER_CYCLE.length) % SUPERPOWER_CYCLE.length];
        assignSpwashiState({ superpower: { name: prev, intent: 1 } });
        updateToolIndicator(prev);
      }
      if (key === '?') {
        plainKeyHandler(key, event);
        return;
      }
      // allow Shift+Arrow through for focused-node pin mode
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(key)) {
        return;
      }
    }

    // ── Ctrl/Cmd: structural integration shortcuts ──
    if (event.metaKey || event.ctrlKey) {
      // The browser's own keys come first: nothing fires from a text field, copy
      // works on a selection, and page zoom is never taken.
      if (isTextInputTarget(document.activeElement)) return;
      if (key === 'c' && String(window.getSelection?.() ?? '').trim()) return;
      if (BROWSER_ZOOM_KEYS.has(key)) return;
      // Ctrl+A: select all
      if (key === 'a') {
        event.preventDefault();
        setSelection(getAllNodes());
        return;
      }
      // registered keystroke options (force toggles, interface toggles, etc.)
      for (const option of getSpwashiKeystrokeOptions()) {
        if (key === option.shortcut && option.callback) {
          event.preventDefault();
          option.callback();
        }
      }
      refreshKeystrokeStates();
      return;
    }

    // ── sketch shortcuts (outside text inputs) ──
    if (!isTextInputTarget(document.activeElement)) {
      if (key === 'Delete' || key === 'Backspace') {
        if (getSelectedNodes().length > 0) {
          event.preventDefault();
          deleteSelectedNodes();
          return;
        }
      }
    }

    plainKeyHandler(key, event);
  });

  refreshKeystrokeUi();
  void loadInitialKeystrokeOptions();
}
