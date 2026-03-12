import {CharacterCursor} from "../../vendor/spw/core/node/cursor.mjs";
import {parse}           from "../../vendor/spw/parser/parse.mjs";
import {NODE_MANAGER}    from "../../simulation/nodes/nodes";
import {initFocalSquare}                    from "../../ui/focal-point";
import {setDocumentMode}                    from "../index";
import {initSpwParseField, processSpwInput} from "./process-spw-input";
import {
  renderWorkbenchRuntime,
  syncWorkbenchRuntimeProjection,
} from "./workbench-runtime";
import {initPageImage}                      from "../../ui/page-image";
import {mapNodes, pushNode}                 from "../../simulation/nodes/data/operate";
import {getDocumentDataIndex}               from "../dataindex/util";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";
import {
  getSpwashiPerspectiveMap,
  setSpwashiEditor,
  setSpwashiPerspectiveMap,
} from "../../spwashi/editor-state";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { setSpwashiItem } from "../../spwashi/storage";
import type { FactshiftSimulationNode } from "../../../ts/types/global";
import type { SpwInputResult } from "./types";

type SpwToken = FactshiftSimulationNode & {
  identity: string
};

type PerspectiveEntry = {
  identities: Set<string>
  tokenObj: Record<string, SpwToken>
};

type PerspectiveMap = Map<number, PerspectiveEntry>;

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
  const button = document.querySelector<HTMLButtonElement>('#parse-spw');
  if (!button) {
    acknowledgeSpwashiLonging('wondering about button');
    return;
  }
  button.onclick = () => {
    const spwashi = ensureSpwashiInterface();
    const {
      nextDocumentMode,
      liveStrings,
      valueStrings,
    } = processSpwInput(spwInput.value) as SpwInputResult;
    setDocumentMode(nextDocumentMode, false);
    spwInput.value    = valueStrings.join('\n');
    const textToParse = liveStrings
      .filter((line): line is string => typeof line === 'string')
      .join('\n');
    setSpwashiItem('parameters.spw-parse-field', textToParse);

    const trimmedSource = textToParse.trim();
    const workbench = spwashi.workbench;

    if (workbench && trimmedSource) {
      const run = workbench.runSession(trimmedSource);
      renderWorkbenchRuntime(run);

      if (run.result.success) {
        syncWorkbenchRuntimeProjection(run);
        reinitSpwashi();
        initFocalSquare();
        document.querySelector<HTMLElement>('#focal-square')?.focus();
        return;
      }
    }

    if (trimmedSource) {
      const parsed   = parseSpw(trimmedSource);
      const newNodes = JSON.parse(JSON.stringify(parsed)) as FactshiftSimulationNode[];
      newNodes.forEach(NODE_MANAGER.processNode);
      pushNode(...newNodes);
      reinitSpwashi();
    }

    initFocalSquare();
    document.querySelector<HTMLElement>('#focal-square')?.focus();
  }
}
