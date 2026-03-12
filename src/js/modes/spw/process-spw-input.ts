import {initPageImage, setPageImage} from "../../ui/page-image";
import {processLine}                 from "./process-line";
import {processNode}                 from "../../simulation/nodes/data/process";
import {getNodeCollection}          from "../../simulation/nodes/management/collection";
import {NODE_MANAGER}                from "../../simulation/nodes/nodes";
import {forEachNode}                 from "../../simulation/nodes/data/operate";
import {acknowledgeSpwashiLonging}   from "../../spwashi/callbacks";
import {
  replaceSpwashiSelectedNodes,
} from "../../spwashi/editor-state";
import {reinitSpwashi}               from "../../spwashi/simulation-state";
import {getSpwashiItem}              from "../../spwashi/storage";
import type {FactshiftSimulationNode} from "../../../ts/types/global";
import type {SpwInputResult, SpwSideEffects} from "./types";

export function initSpwParseField(): HTMLInputElement | HTMLTextAreaElement | undefined {
  const value = getSpwashiItem('parameters.spw-parse-field');
  const spwInput = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    '#spw-parse-field',
  );
  if (!spwInput) {
    acknowledgeSpwashiLonging('wondering about spw input');
    return;
  }
  spwInput.value = typeof value === 'string' ? value : '';
  // Keep the paste handler idempotent across repeated editor initialization.
  spwInput.onpaste = (event: ClipboardEvent) => {
    const items = event.clipboardData?.items;
    if (!items) {
      return;
    }
    for (const item of items) {
      if (item.type.indexOf('image') === 0) {
        const blob = item.getAsFile();
        if (!blob) {
          continue;
        }
        const fileReader = new FileReader();

        fileReader.onload = fileLoadedEvent => {
          const srcData = fileLoadedEvent.target?.result;
          if (typeof srcData === 'string') {
            setPageImage(srcData);
            initPageImage();
          }
        };
        fileReader.readAsDataURL(blob);
      }
    }
  };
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

  textLines.forEach(line => {
    if (nodeIdCacheObj[line]) {
      sideEffects.nodesIgnored.push(nodeIdCacheObj[line]);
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
  replaceSpwashiSelectedNodes(selectedNodes);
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
