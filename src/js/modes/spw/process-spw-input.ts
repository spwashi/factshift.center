import { initLineReading } from "./line-reading";
import { initLinePaint } from "./line-paint";
import { initLineEdit } from "./line-edit";
import { showSpwPrint } from "./line-format";
import { getHeldLine } from "./held-line";
import { arrowRead } from "./line-place";
import { loadSpwText, openSpwTreePath, readArrowState, refreshArrowHint, stepThread } from "./spw-talk";
import { classifySpwInput } from "./spw-tree";
import { submitDomainNovelty } from "../../ui/domain-enhancements";
import { sayNearHandle } from "../../ui/handle-said";
import {initPageImage, setPageImage} from "../../ui/page-image";
import {focusFocalSquare} from "../../ui/focal-point";
import {processLine}                 from "./process-line";
import {processNode}                 from "../../simulation/nodes/data/process";
import {getNodeCollection}          from "../../simulation/nodes/management/collection";
import {NODE_MANAGER}                from "../../simulation/nodes/nodes";
import {forEachNode}                 from "../../simulation/nodes/data/operate";
import {acknowledgeSpwashiLonging}   from "../../spwashi/callbacks";
import { setSelection } from "../../simulation/selection";
import {reinitSpwashi}               from "../../spwashi/simulation-state";
import {getSpwashiItem}              from "../../spwashi/storage";
import {
  clearSpwPrime,
  primeSpwPromptByShortcut,
  syncSpwPrimeUi,
} from "./prime";
import type {FactshiftSimulationNode} from "../../../ts/types/global";
import type {SpwInputResult, SpwSideEffects} from "./types";

const hinted = new WeakSet<EventTarget>();

function getSpwParseField(): HTMLInputElement | HTMLTextAreaElement | null {
  return document.querySelector<HTMLInputElement | HTMLTextAreaElement>('#spw-parse-field');
}

function getSpwParseButton(): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>('#parse-spw');
}

export function focusSpwParseField(selectAll = false): void {
  const spwInput = getSpwParseField();
  if (!spwInput) {
    return;
  }

  spwInput.closest<HTMLElement>(".spw-line")?.setAttribute("data-editing", "");
  spwInput.focus({ preventScroll: true });

  if (selectAll) {
    spwInput.select();
    return;
  }

  const caret = spwInput.value.length;
  spwInput.setSelectionRange(caret, caret);
}

export function initSpwParseField(): HTMLInputElement | HTMLTextAreaElement | undefined {
  const held = getHeldLine();
  const value = held || getSpwashiItem('parameters.spw-parse-field');
  const spwInput = getSpwParseField();
  if (!spwInput) {
    acknowledgeSpwashiLonging('wondering about spw input');
    return;
  }
  spwInput.value = typeof value === 'string' ? value : '';
  // The line at rest is its print, laid out by its slots (line-format.ts), on
  // a coarse pointer, where focusing the field would raise a keyboard; a tap
  // on the print opens the painted editor. A fine pointer always shows the
  // editor (spw-mode.scss). Focus by any way (Tab, a label) opens it too.
  const print = document.querySelector<HTMLElement>("#spw-print");
  if (print && !print.dataset.wired) {
    print.dataset.wired = "";
    const edit = () => focusSpwParseField();
    print.addEventListener("click", edit);
    print.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        edit();
      }
    });
    spwInput.addEventListener("focus", () => {
      spwInput.closest<HTMLElement>(".spw-line")?.setAttribute("data-editing", "");
    });
    spwInput.addEventListener("blur", () => {
      requestAnimationFrame(() => {
        const line = spwInput.closest(".spw-line");
        // The edit bar keeps the line open while one of its buttons is pressed.
        if (line?.contains(document.activeElement) || line?.parentElement?.querySelector(".spw-edit")?.contains(document.activeElement)) return;
        showSpwPrint();
      });
    });
  }
  showSpwPrint();
  spwInput.spellcheck = false;
  spwInput.autocomplete = 'off';
  spwInput.setAttribute('autocapitalize', 'off');
  spwInput.setAttribute('autocorrect', 'off');
  // Enter makes a new line here (a prompt may hold several); run is the
  // button, or Cmd/Ctrl+Enter. The keyboard's key says so, not "go".
  spwInput.setAttribute('enterkeyhint', 'enter');
  spwInput.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter Escape');
  spwInput.title = 'Spw prompt';
  spwInput.setAttribute(
    'placeholder',
    'home',
  );
  initLineReading(spwInput);
  if (spwInput instanceof HTMLTextAreaElement) {
    initLinePaint(spwInput);
    initLineEdit(spwInput);
  }
  syncSpwPrimeUi();
  // Keep the paste handler idempotent across repeated editor initialization.
  spwInput.onpaste = (event: ClipboardEvent) => {
    const items = event.clipboardData?.items;
    if (items) {
      for (const item of items) {
        if (item.type.indexOf('image') === 0) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const fileReader = new FileReader();
          fileReader.onload = fileLoadedEvent => {
            const srcData = fileLoadedEvent.target?.result;
            if (typeof srcData === 'string') {
              setPageImage(srcData);
              initPageImage();
            }
          };
          fileReader.readAsDataURL(blob);
          return;
        }
      }
    }
    const text = event.clipboardData?.getData('text/plain')?.trim();
    if (!text) return;
    const novelty = submitDomainNovelty(text, m => m.sourceKind === 'url');
    if (novelty) {
      event.preventDefault();
      spwInput.value = novelty.line;
      return;
    }
    const classified = classifySpwInput(text);
    if (classified.kind === 'spw-url') {
      event.preventDefault();
      try {
        const parsed = new URL(text);
        const inlineSpw = parsed.searchParams.get('spw');
        if (inlineSpw) {
          const loaded = loadSpwText(inlineSpw, 'url');
          if (loaded > 0) {
            spwInput.value = getHeldLine();
            sayNearHandle('~paste[url] · spw param');
          }
          return;
        }
      } catch { /* fall through to crawler */ }
      void openSpwTreePath(text);
      return;
    }
    // Keep pasted documents in the editor until the reader chooses Run.
    // Native paste retains the selection, whitespace, and undo history.

  };
  spwInput.onkeydown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.shiftKey) {
      if (primeSpwPromptByShortcut(event.key)) {
        event.preventDefault();
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        clearSpwPrime();
        return;
      }
    }

    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      getSpwParseButton()?.click();
      return;
    }

    // ↑ ↓ walk the thread only at an edge, while the prompt still says what
    // is held (line-place.ts). Anywhere else they move the caret. The hint
    // names which of the two this press will do.
    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      const up = event.key === 'ArrowUp';
      if (arrowRead({ ...readArrowState(), key: up ? 'up' : 'down' }) === 'lines' && stepThread(up ? -1 : 1)) {
        event.preventDefault();
        spwInput.value = getHeldLine();
        spwInput.dispatchEvent(new Event('input', { bubbles: true }));
        const caret = up ? 0 : spwInput.value.length;
        spwInput.setSelectionRange(caret, caret);
        return;
      }
    }

    if (
      event.key === 'Escape'
      && !event.metaKey
      && !event.ctrlKey
      && !event.altKey
    ) {
      event.preventDefault();
      focusFocalSquare();
    }
  };
  if (!hinted.has(spwInput)) {
    hinted.add(spwInput);
    const paint = () => refreshArrowHint();
    spwInput.addEventListener('keyup', paint);
    spwInput.addEventListener('input', paint);
    spwInput.addEventListener('click', paint);
    spwInput.addEventListener('select', paint);
  }
  return spwInput;
}


export function processSpwInput(inputValue: string | string[]): SpwInputResult {
  const sideEffects: SpwSideEffects = {
    physicsChange: false,
    nextDocumentMode: '',

    liveStrings:  [],
    valueStrings: [],

    nodesSelected: [],
    nodesAdded:    [],
    nodesImpacted: [],
    nodesIgnored:  [],

    handleNode: () => {
    },
  };

  const nodeIdCacheObj: Record<string, FactshiftSimulationNode> = {};
  forEachNode((node: FactshiftSimulationNode) => {
    node.stroke   = undefined;
    node.selected = false;

    if (node.id !== undefined) {
      nodeIdCacheObj[String(node.id)] = node;
    }
  });
  const textLines = Array.isArray(inputValue) ? inputValue : inputValue.split('\n');

  // Track brace depth across physical lines so interior lines of a multi-line
  // Spw block (e.g. `name = "garden"`, `size = 10`, `home`) are never
  // intercepted and stripped by legacy single-line canvas command handlers.
  let braceDepth = 0;
  let quote: string | null = null;
  textLines.forEach(line => {
    const insideBlock = braceDepth > 0 || quote !== null;
    for (let at = 0; at < line.length; at += 1) {
      const ch = line[at];
      const next = line[at + 1] ?? '';
      if (quote) {
        if (ch === '\\') at += 1;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === '/' && next === '/') break;
      if (ch === '"' || ch === '`') quote = ch;
      else if (ch === '{' || ch === '[' || ch === '(') braceDepth += 1;
      else if ((ch === '}' || ch === ']' || ch === ')') && braceDepth > 0) braceDepth -= 1;
    }
    if (insideBlock || braceDepth > 0) {
      sideEffects.valueStrings.push(line);
      sideEffects.liveStrings.push(line);
      return;
    }
    processLine(line, sideEffects);
  });

  const selectedNodes: FactshiftSimulationNode[] = [];
  sideEffects.nodesSelected.forEach(node => {
    node.selected    = true;
    node.stroke      = 'var(--accent-color-main)';
    node.strokeWidth = 10;
    selectedNodes.push(node);
  });
  setSelection(selectedNodes);
  const activeNodeCount = getNodeCollection().length;
  sideEffects.nodesAdded.forEach((node, index) => {
    NODE_MANAGER.normalize(node, activeNodeCount + index);
    processNode(node);
  });
  sideEffects.nodesIgnored.forEach(node => {
    node.stroke      = 'gray';
    node.strokeWidth = 5;
  });
  sideEffects.nodesImpacted.forEach(node => {
    sideEffects.handleNode(node);
  });

  if (sideEffects.physicsChange) {
    reinitSpwashi();
  }

  return {
    nextDocumentMode: sideEffects.nextDocumentMode,
    runtimeSource: sideEffects.liveStrings
      .filter((line): line is string => typeof line === 'string')
      .join('\n'),
    liveStrings:      sideEffects.liveStrings,
    valueStrings:     sideEffects.valueStrings,
  };
}
