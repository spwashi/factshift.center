import {NODE_MANAGER}          from "../../simulation/nodes/nodes";
import {setDocumentMode}       from "../index";
import {removeAllNodes}        from "../../simulation/nodes/data/set";
import {forEachNode, pushNode} from "../../simulation/nodes/data/operate";
import {processNode}           from "../../simulation/nodes/data/process";
import {getAllNodes}           from "../../simulation/nodes/data/selectors/multiple";
import {
  assignSpwashiNodeInputSurface,
  readSpwashiNodeInputs,
  refreshSpwashiNodeInputs,
} from "../../spwashi/node-input";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";
import { getSpwashiItem, setSpwashiItem } from "../../spwashi/storage";
import type {
  FactshiftNodeInputSurface,
  FactshiftSimulationNode,
} from "../../../ts/types/global";

type ParsedNodeInput = ReturnType<FactshiftNodeInputSurface["read"]>;

type DuplicatedNode = Pick<
  FactshiftSimulationNode,
  "identity" | "name" | "x" | "y" | "fx" | "fy" | "r" | "id" | "md5" | "colorindex"
> & {
  image?: FactshiftSimulationNode["image"]
};

function emptyNodeInput(): ParsedNodeInput {
  return {
    nodes: [],
    links: [],
  };
}

function getNodesInputElement(): HTMLTextAreaElement | null {
  return document.querySelector<HTMLTextAreaElement>('#nodes-input');
}

function getRequiredButton(
  selector: string,
  label: string,
): HTMLButtonElement | null {
  const button = document.querySelector<HTMLButtonElement>(selector);
  if (!button) {
    acknowledgeSpwashiLonging(`wondering about ${label}`);
    return null;
  }

  return button;
}

function bindNodeInputButton(
  selector: string,
  label: string,
  handler: () => void,
): boolean {
  const button = getRequiredButton(selector, label);
  if (!button) {
    return false;
  }

  button.onclick = handler;
  return true;
}

export function duplicateNode(node: FactshiftSimulationNode): DuplicatedNode {
  return {
    identity: node.identity,
    name: node.name,
    x: node.x,
    y: node.y,
    fx: node.fx ?? undefined,
    fy: node.fy ?? undefined,
    r: node.r,
    id: node.id,
    image: node.image?.href ? node.image : undefined,
    md5: node.md5,
    colorindex: node.colorindex,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function processRawInputAsJson(input: string): ParsedNodeInput | null {
  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch (_error) {
    return null;
  }

  if (Array.isArray(data)) {
    return {
      nodes: data as FactshiftSimulationNode[],
      links: [],
    };
  }

  if (isRecord(data)) {
    if (Array.isArray(data.nodes)) {
      return {
        nodes: data.nodes as FactshiftSimulationNode[],
        links: Array.isArray(data.links) ? data.links : [],
      };
    }

    console.error('not nodes');
    return emptyNodeInput();
  }

  return emptyNodeInput();
}

export function initializeDirectMode(): void {
  assignSpwashiNodeInputSurface({
    refresh() {
      const nodesInputElement = getNodesInputElement();
      if (!nodesInputElement) {
        acknowledgeSpwashiLonging('wondering about nodes input');
        return;
      }
      const nodesInputText = getSpwashiItem<DuplicatedNode[]>('parameters.nodes-input') || [];
      nodesInputElement.value = JSON.stringify(nodesInputText);
    },
    read() {
      const input = getNodesInputElement()?.value;
      if (!input) {
        setSpwashiItem('parameters.nodes-input', null);
        console.log('no input');
        return emptyNodeInput();
      }
      const data = processRawInputAsJson(input);
      if (!data) {
        return emptyNodeInput();
      }
      return data;
    }
  });

  refreshSpwashiNodeInputs();
  pushNode(...readSpwashiNodeInputs().nodes.filter(NODE_MANAGER.filterNode));
  forEachNode((node: FactshiftSimulationNode, index: number) => {
    processNode(node, index);
  });
  reinitSpwashi();

  const nodesInput = getNodesInputElement();
  if (!nodesInput) {
    acknowledgeSpwashiLonging('wondering about nodes input');
    return;
  }

  // select all on focus
  nodesInput.onfocus = () => nodesInput.select();

  const readNodeInputs = (append = true): void => {
    const nodes = readSpwashiNodeInputs().nodes;
    if (!append) {
      removeAllNodes();
      reinitSpwashi();
    }
    pushNode(...nodes);
    reinitSpwashi();
    setDocumentMode('');
  };

  if (!bindNodeInputButton(
    '#controls button.read-nodes',
    'read nodes button',
    () => readNodeInputs(true),
  )) {
    return;
  }

  if (!bindNodeInputButton(
    '#node-input-container button.add',
    'add nodes button',
    () => readNodeInputs(true),
  )) {
    return;
  }

  if (!bindNodeInputButton(
    '#node-input-container button.replace',
    'replace nodes button',
    () => readNodeInputs(false),
  )) {
    return;
  }

  if (!bindNodeInputButton(
    '#controls button.save-nodes',
    'save nodes button',
    () => {
    const nodes = getAllNodes();
      nodes.map(NODE_MANAGER.cacheNode);
      setSpwashiItem(
        'parameters.nodes-input',
        nodes.map(duplicateNode),
      );
      refreshSpwashiNodeInputs();
    },
  )) {
    return;
  }

  bindNodeInputButton(
    '#controls button.clear-saved-nodes',
    'clear saved nodes button',
    () => {
      const nodes = getAllNodes();
      nodes.forEach(node => {
        const id = node.id;
        for (const prop in node) {
          delete node[prop];
        }
        node.id = id;
        NODE_MANAGER.cacheNode(node);
      });
      nodes.length = 0;
      reinitSpwashi();
      setDocumentMode('');
    },
  );
}
