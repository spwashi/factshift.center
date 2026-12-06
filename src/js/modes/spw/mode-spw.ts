import {CharacterCursor} from "../../vendor/spw/core/node/cursor.mjs";
import {parse}           from "../../vendor/spw/parser/parse.mjs";
import {NODE_MANAGER}    from "../../simulation/nodes/nodes";
import {initFocalSquare}                    from "../../ui/focal-point";
import {setDocumentMode}                    from "../index";
import {
  initSpwParseField,
  processSpwInput,
} from "./process-spw-input";
import { showSpwPrint } from "./line-format";
import {
  clearWorkbenchRuntimeProjection,
  renderWorkbenchRuntime,
  syncWorkbenchRuntimeProjection,
} from "./workbench-runtime";
import {initPageImage}                      from "../../ui/page-image";
import {mapNodes, pushNode}                 from "../../simulation/nodes/data/operate";
import {getDocumentDataIndex}               from "../dataindex/util";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";
import { getSelectedNodes } from "../../simulation/selection";
import {
  getSpwashiPerspectiveMap,
  getSpwashiOperatorPriming,
  setSpwashiEditor,
  setSpwashiPerspectiveMap,
} from "../../spwashi/editor-state";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { setSpwashiItem } from "../../spwashi/storage";
import {
  prepareSessionRegisters,
  rememberSessionParts,
  settleSessionRegisters,
  renderSpwSelectionContext,
} from "../../../ts/spw/session-context";
import { formatEvictionSummary } from "../../../ts/spw/register-memory";
import {
  clearSpwPrime,
  primeSpwPrompt,
  syncSpwPrimeUi,
} from "./prime";
import { loadSpwText } from "./spw-talk";
import type { FactshiftSimulationNode } from "../../../ts/types/global";
import type { SpwInputResult } from "./types";
import { setHeldLine } from "./held-line";
import { lastProjectedRefCount } from "./line-anatomy";
import { initSpwOperatorField } from "./operator-field";
import { submitDomainNovelty } from "../../ui/domain-enhancements";
import { applyCanvasSettingsSource, isSettingsSource } from "../../ui/canvas-settings";
import { recordRun } from "../../ui/effect-ledger";

// Whether a run shows the runtime's trace on the canvas in place of the line.
const TRACE_KEY = 'factshift.spw-trace';
let traceShown = (() => {
  try {
    return localStorage.getItem(TRACE_KEY) === '1';
  } catch {
    return false;
  }
})();
// A run always holds its line on the canvas; steps show what it did beside
// the line, in the window (workbench-steps.ts), never in its place.
const isRuntimeTraceShown = (): boolean => false;

// What run draws, as a two-way switch that names both: the line itself, or
// the steps the runtime took to read it (its stages and registers as nodes).
function initRuntimeTraceToggle(): void {
  const choices = [...document.querySelectorAll<HTMLButtonElement>('[data-action="spw-trace"]')];
  if (!choices.length) return;
  const show = () => choices.forEach(choice => choice.setAttribute('aria-pressed', String((choice.dataset.trace === 'on') === traceShown)));
  show();
  choices.forEach(choice => {
    choice.onclick = () => {
      traceShown = choice.dataset.trace === 'on';
      show();
      try {
        localStorage.setItem(TRACE_KEY, traceShown ? '1' : '0');
      } catch {
        // A private window keeps nothing; the choice holds for this visit.
      }
      setSpwPromptStatus(traceShown ? 'steps show beside the line' : 'the line alone');
    };
  });
}

type SpwToken = FactshiftSimulationNode & {
  identity: string
};

type PerspectiveEntry = {
  identities: Set<string>
  tokenObj: Record<string, SpwToken>
};

type PerspectiveMap = Map<number, PerspectiveEntry>;

function getSpwPromptStatus(): HTMLOutputElement | null {
  return document.querySelector<HTMLOutputElement>('#spw-prompt-status');
}

function setSpwPromptStatus(text: string): void {
  const output = getSpwPromptStatus();
  if (!output) {
    return;
  }
  output.textContent = text;
}

function defaultSpwPromptStatus(): void {
  setSpwPromptStatus('');
}

function getPerspectiveMap(): PerspectiveMap {
  const perspectiveMap = getSpwashiPerspectiveMap() as PerspectiveMap | undefined;
  if (perspectiveMap) {
    return perspectiveMap;
  }

  return setSpwashiPerspectiveMap(new Map()) as PerspectiveMap;
}

const parseSpw = (text: string): SpwToken[] => {
  const tokens: SpwToken[] = [];
  const generator = parse(text, {asGenerator: true});
  for (const value of generator) {
    if (CharacterCursor.isCharacterCursor(value)) {
      tokens.push(value.getToken() as SpwToken);
    }
  }

  const perspective = getDocumentDataIndex();
  const tokenObj: Record<string, SpwToken> = {};
  tokens.forEach(token => {
    tokenObj[token.identity] = tokenObj[token.identity] || token;
  });
  const newIdentities = appendIdentities(perspective, Object.keys(tokenObj), tokenObj);
  return newIdentities.map(identity => tokenObj[identity]);
}

function appendIdentities(
  perspective: number,
  identities: string[],
  tokenObj: Record<string, SpwToken>,
): string[] {
  const perspectiveMap = getPerspectiveMap();
  if (!perspectiveMap.has(perspective)) {
    perspectiveMap.set(perspective, {
      identities: new Set(),
      tokenObj:   {},
    });
  }
  const perspectiveDict = perspectiveMap.get(perspective);
  if (!perspectiveDict) {
    return [];
  }
  const newIdentities = identities.filter(identity => !perspectiveDict.identities.has(identity));
  newIdentities.forEach(identity => {
    perspectiveDict.identities.add(identity);
  });
  Object.assign(perspectiveDict.tokenObj, tokenObj);
  return newIdentities;
}

function getTokenObj(identities: string[]): Record<string, SpwToken> {
  return Object.fromEntries(
    identities.map(identity => [identity, {identity} as SpwToken]),
  );
}

function initSpwPrimeControls(): void {
  const primeButtons = document.querySelectorAll<HTMLButtonElement>('[data-spw-prime]');
  primeButtons.forEach(button => {
    button.onclick = () => {
      const primeId = button.dataset.spwPrime;
      if (
        primeId !== 'collapse'
        && primeId !== 'observe'
        && primeId !== 'resonate'
        && primeId !== 'couple'
      ) {
        return;
      }

      primeSpwPrompt(primeId);
    };
  });

  // Clear empties the prompt (and any prime held from the keyboard).
  const clearButton = document.querySelector<HTMLButtonElement>('[data-action=clear-spw-prompt]');
  const field = document.querySelector<HTMLTextAreaElement>('#spw-parse-field');
  if (clearButton && field) {
    clearButton.onclick = () => {
      field.value = '';
      setSpwashiItem('parameters.spw-parse-field', '');
      clearSpwPrime();
      field.dispatchEvent(new Event('input'));
      showSpwPrint();
    };
  }
}

export function initializeSpwParseField(): void {
  initPageImage();
  setSpwashiPerspectiveMap(new Map());
  const perspective             = getDocumentDataIndex();
  const identities = mapNodes(
    (node: FactshiftSimulationNode) => node.identity,
  ).filter((identity): identity is string => typeof identity === 'string');
  appendIdentities(perspective, identities, getTokenObj(identities));

  const editorElement = initSpwParseField();
  if (
    !(editorElement instanceof HTMLInputElement)
    && !(editorElement instanceof HTMLTextAreaElement)
  ) {
    return;
  }
  setSpwashiEditor(editorElement);
  const spwInput = editorElement;
  initSpwPrimeControls();
  const button = document.querySelector<HTMLButtonElement>('#parse-spw');
  if (!button) {
    acknowledgeSpwashiLonging('wondering about button');
    return;
  }
  syncSpwPrimeUi();
  renderSpwSelectionContext(getSelectedNodes());
  defaultSpwPromptStatus();
  initRuntimeTraceToggle();
  // A run sets the mode its line names (none for most, which closes the
  // window); an operator's run keeps the window open for the next key.
  const runPrompt = (keepOpen = false): void => {
    const rawTrimmed = spwInput.value.trim();
    const novelty = isRuntimeTraceShown()
      ? null
      : submitDomainNovelty(rawTrimmed, m => m.sourceKind === 'url');
    if (novelty) {
      spwInput.value = novelty.line;
      setSpwPromptStatus(novelty.summary);
      showSpwPrint();
      return;
    }
    const spwashi = ensureSpwashiInterface();
    const {
      nextDocumentMode,
      runtimeSource,
      valueStrings,
    } = processSpwInput(spwInput.value) as SpwInputResult;
    if (!(keepOpen && !nextDocumentMode)) setDocumentMode(nextDocumentMode, false);
    spwInput.value    = valueStrings.join('\n');
    const textToParse = runtimeSource;
    setSpwashiItem('parameters.spw-parse-field', textToParse);

    const trimmedSource = textToParse.trim();
    const workbench = spwashi.workbench;
    if (!trimmedSource) {
      defaultSpwPromptStatus();
      showSpwPrint();
      return;
    }

    // A run holds the line on the canvas, as ?spw= does (held-line.ts): its
    // anatomy is what it means there, and canvas edits write back to it. The
    // workbench still reads it, and the status says how. The runtime's own
    // trace (its stages and registers as nodes) is the trace toggle's.
    if (!isRuntimeTraceShown()) {
      const lines = trimmedSource.split('\n').map(line => line.trim()).filter(Boolean);
      const settingsReceipt = isSettingsSource(trimmedSource)
        ? applyCanvasSettingsSource(trimmedSource, { persist: true })
        : null;
      clearWorkbenchRuntimeProjection();
      if (lines.length > 1) {
        loadSpwText(trimmedSource, 'input');
      } else {
        setHeldLine(lines[0]);
      }
      let status = settingsReceipt ? settingsReceipt.receipt : 'on the canvas';
      if (!settingsReceipt && lastProjectedRefCount > 0) {
        status += ` · ${lastProjectedRefCount} ref${lastProjectedRefCount === 1 ? '' : 's'}`;
      }
      if (workbench) {
        const registers = prepareSessionRegisters(getSelectedNodes(), getSpwashiOperatorPriming());
        const run = workbench.runSession(trimmedSource, { registers });
        if (workbench.contours) {
          const table = workbench.contours.partTableOf(trimmedSource);
          const staleBefore = workbench.staleParts ? workbench.staleParts(trimmedSource).length : 0;
          if (table.parts.length) {
            const found = table.parts.flatMap(ref => table.compile(ref.key));
            if (found.length) rememberSessionParts(found, { source: 'factshift.run' });
          }
          if (staleBefore > 0) status += ` · refreshed ${staleBefore} stale`;
        }
        const trimmed = formatEvictionSummary(settleSessionRegisters());
        recordRun(run, traceShown);
        renderWorkbenchRuntime(run);
        // A clean run says nothing more; issues and budget evictions are noted concisely.
        if (!run.result.success && !settingsReceipt) {
          status += ` · ${run.result.issues.length} issue${run.result.issues.length === 1 ? '' : 's'}`;
        }
        if (trimmed) status += ` · ${trimmed}`;
      }
      if (lines.length > 1) status += ` · ${lines.length} lines in thread`;
      setSpwPromptStatus(status);
      return;
    }

    setSpwPromptStatus('running…');

    if (workbench) {
      const registers = prepareSessionRegisters(getSelectedNodes(), getSpwashiOperatorPriming());
      const run = workbench.runSession(trimmedSource, { registers });
      const trimmed = formatEvictionSummary(settleSessionRegisters());
      recordRun(run, traceShown);
      renderWorkbenchRuntime(run);

      if (run.result.success) {
        syncWorkbenchRuntimeProjection(run);
        reinitSpwashi();
        initFocalSquare();
        setSpwPromptStatus(
          (() => {
            const registerCount = Object.keys(run.result.runtime.registers.entries).length;
            const events = run.events.length;
            const base = `steps · ${registerCount} register${registerCount === 1 ? '' : 's'} · ${events} event${events === 1 ? '' : 's'}`;
            return trimmed ? `${base} · ${trimmed}` : base;
          })(),
        );
        showSpwPrint();
        return;
      }

      setSpwPromptStatus(
        `${run.result.issues.length} issue${run.result.issues.length === 1 ? '' : 's'} · drawn the older way`,
      );
    }

    const parsed   = parseSpw(trimmedSource);
    const newNodes = JSON.parse(JSON.stringify(parsed)) as FactshiftSimulationNode[];
    newNodes.forEach(NODE_MANAGER.processNode);
    pushNode(...newNodes);
    reinitSpwashi();
    setSpwPromptStatus(
      `drawn the older way · ${newNodes.length} node${newNodes.length === 1 ? '' : 's'}`,
    );

    initFocalSquare();
    showSpwPrint();
  };
  // With steps chosen the window stays open after a run, so its steps can be read.
  button.onclick = () => runPrompt(traceShown);
  // Actualizing an operator writes its line into the prompt and runs it, so it is
  // held on the canvas as any run is; the status keeps the * receipt in front.
  initSpwOperatorField(spwInput, (line, receipt) => {
    spwInput.value = line;
    runPrompt(true);
    setSpwPromptStatus(`${receipt} · ${getSpwPromptStatus()?.textContent || 'on the canvas'}`);
  });
}
