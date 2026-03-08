import type { FactshiftSimulationNode } from "../../../../ts/types/global";

const colors = [
  'var(--node-color-0)',
  'var(--node-color-1)',
  'var(--node-color-2)',
  'var(--node-color-3)',
  'var(--node-color-4)',
  'var(--node-color-5)',
  'var(--node-color-6)',
  'var(--node-color-7)',
  'var(--node-color-8)',
  'var(--node-color-9)',
  'var(--node-color-10)',
  'var(--node-color-11)',
  'var(--node-color-12)',
];

function getNodeColorIndex(node: FactshiftSimulationNode): number {
  const colorindex = typeof node.colorindex === "number"
    ? node.colorindex
    : Number(node.colorindex) || 0;
  return colorindex % colors.length;
}

export const getNodeColor = (node: FactshiftSimulationNode): string =>
  colors[getNodeColorIndex(node)];

export const getNodeText = (node: FactshiftSimulationNode): string => `${node.name}`;

export const getNodeStrokeColor = (node: FactshiftSimulationNode): string =>
  colors[(getNodeColorIndex(node) + 5) % colors.length];
