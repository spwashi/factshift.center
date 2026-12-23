import { elbowRoom } from "../attr/paper";
import md5 from "md5";
import {getNextUrlSearchParams} from "../../../util/next-url";
import {getDocumentDataIndex}   from "../../../modes/dataindex/util";
import {
  getSpwashiNodeParameters,
  getSpwashiParameters,
  getSpwashiValues,
} from "../../../spwashi/parameters";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type NodeRule = {
  condition: (node: FactshiftSimulationNode) => boolean
  patch: Partial<FactshiftSimulationNode>
};

function getLastKind(node: FactshiftSimulationNode): string | undefined {
  return node.kind?.trim().split(' + ').reverse()[0];
}

function getFirstKind(node: FactshiftSimulationNode): string | undefined {
  return node.kind?.split(' + ')[0];
}

function isOperator(node: FactshiftSimulationNode): boolean {
  return node.kind?.split(' + ').includes('operator') ?? false;
}

export function getIdentityPath(
  hash: string | undefined,
  title: string | undefined = undefined,
  urlParams = new URLSearchParams(),
): string {
  let href = `/identity/${hash ?? ''}`;
  if (title) {
    urlParams.set('title', title);
  }
  if (urlParams.size) {
    href += '?' + urlParams?.toString();
  }
  return href;
}

export function setNodeHash(node: FactshiftSimulationNode): string | undefined {
  if (node.md5) {
    return node.md5;
  }
  if (!node.identity) {
    return undefined;
  }

  node.md5 = md5(node.identity);
  return node.md5;
}

function applyNodePatch(
  node: FactshiftSimulationNode,
  patch: Partial<FactshiftSimulationNode>,
): void {
  Object.assign(node, patch);
}

export function processNode(
  node: FactshiftSimulationNode,
  i = 0,
): FactshiftSimulationNode {
  const parameters = getSpwashiParameters();
  const values = getSpwashiValues();
  const nodeParameters = getSpwashiNodeParameters();
  const width = parameters.width ?? window.innerWidth;
  const height = parameters.height ?? window.innerHeight;

  node.getUrl = () => {
    const urlParams = getNextUrlSearchParams();
    urlParams.set('superpower', 'hyperlink');
    const hash = node.md5;
    const url  = getIdentityPath(hash, node.identity, urlParams);
    node.url   = url;
    return url;
  };

  if (node.processed) return node;
  node.processed = Date.now();

  if (node.head) {
    const { head, body, tail } = node as Record<string, unknown>;
    delete node.head;
    delete node.body;
    delete node.tail;
    node.parts = { head, body, tail } as FactshiftSimulationNode['parts'];
  }

  const fx = values.fx?.[i] ?? node.fx ?? undefined;
  const fy = values.fy?.[i] ?? node.fy ?? undefined;
  const r = values.r?.[i] ?? node.r ?? nodeParameters.radiusMultiplier ?? undefined;
  const fontSize = values.text?.fontSize?.[i] ?? node.text?.fontSize ?? undefined;

  node.colorindex      = node.colorindex || getDocumentDataIndex();
  node.fx              = node.fx !== undefined ? node.fx :  fx;
  node.fy              = node.fy !== undefined ? node.fy :  fy;
  node.r               = node.r || r;
  node.collisionRadius = elbowRoom({ ...node, r: node.r ?? r });
  node.text            = node.text || {};
  node.text.fontSize   = fontSize;
  node.image           = node.image || {};
  node.image.r         = 100;
  node.image.offsetX   = 0;
  node.image.offsetY   = 0;
  setNodeHash(node);
  const urlParams = getNextUrlSearchParams();
  node.url        = getIdentityPath(node.md5, node.identity, urlParams)

  const edgeLeft   = 50;
  const edgeRight  = width - 50;
  const edgeBottom = height - 50;
  const quantY     = [50, 50 + edgeBottom / 4, 50 + edgeBottom / 2, 50 + 3 * edgeBottom / 4, edgeBottom];
  const quantX     = [50, 50 + edgeRight / 4, 50 + edgeRight / 2, 50 + 3 * edgeRight / 4, edgeRight];

  const close_container_0 = 'conceptual.close';
  const open_container_0  = 'conceptual.open';
  const close_container_1 = 'essential.close';
  const open_container_1  = 'essential.open';
  const open_container_2  = 'structural.open';
  const close_container_2 = 'structural.close';
  const open_container_3  = 'locational.open';
  const close_container_3 = 'locational.close';

  void quantX;

  const rules: NodeRule[] = [
    { condition: currentNode => getFirstKind(currentNode) === 'container', patch: { text: { fontSize: 10 }, fx: width / 2, y: 0 } },

    { condition: currentNode => getLastKind(currentNode) === 'nominal', patch: { fx: undefined, r: 30 } },

    { condition: currentNode => getLastKind(currentNode) === 'phrasal', patch: { fx: undefined } },

    { condition: currentNode => getLastKind(currentNode) === 'binding', patch: { fx: 100, r: 5 } },

    { condition: currentNode => getLastKind(currentNode) === 'ordinal', patch: { r: 5 } },
    { condition: currentNode => getLastKind(currentNode) === close_container_0 && isOperator(currentNode), patch: { r: 10, fx: edgeRight, fy: quantY[0] } },
    { condition: currentNode => getLastKind(currentNode) === close_container_1 && isOperator(currentNode), patch: { r: 10, fx: edgeRight, fy: quantY[1] } },
    { condition: currentNode => getLastKind(currentNode) === close_container_2 && isOperator(currentNode), patch: { r: 10, fx: edgeRight, fy: quantY[2] } },
    { condition: currentNode => getLastKind(currentNode) === close_container_3 && isOperator(currentNode), patch: { r: 10, fx: edgeRight, fy: quantY[3] } },
    { condition: currentNode => getLastKind(currentNode) === open_container_0 && isOperator(currentNode), patch: { r: 10, fx: edgeLeft, fy: quantY[0] } },
    { condition: currentNode => getLastKind(currentNode) === open_container_1 && isOperator(currentNode), patch: { r: 10, fx: edgeLeft, fy: quantY[1] } },
    { condition: currentNode => getLastKind(currentNode) === open_container_2 && isOperator(currentNode), patch: { r: 10, fx: edgeLeft, fy: quantY[2] } },
    { condition: currentNode => getLastKind(currentNode) === open_container_3 && isOperator(currentNode), patch: { r: 10, fx: edgeLeft, fy: quantY[3] } },
  ];

  rules.forEach(({ condition, patch }) => {
    if (condition(node)) {
      applyNodePatch(node, patch);
    }
  });
  return node;
}
