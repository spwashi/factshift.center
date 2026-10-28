import { getDocumentDataIndex } from "../../../modes/dataindex/util";
import {
  getSpwashiNodeParameters,
  getSpwashiParameters,
} from "../../../spwashi/parameters";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";
import { nextNodeName } from "./names";

type NodeOverride = Partial<FactshiftSimulationNode> & {
  id?: string | number;
};

function createDefaultNode(i: number): FactshiftSimulationNode {
  const parameters = getSpwashiParameters();
  const nodeParameters = getSpwashiNodeParameters();

  return {
    image: {},
    callbacks: {},
    charge: 0,
    parts: {},
    private: {},
    text: { fontSize: 14 },
    r: 1 * (nodeParameters.radiusMultiplier ?? 30),
    z: 0,
    x: parameters.startPos?.x ?? window.innerWidth / 2,
    y: parameters.startPos?.y ?? window.innerHeight / 2,
    colorindex: getDocumentDataIndex(),
    idx: i,
  };
}

/** Derive mass from radius: area-proportional (πr²), normalized so r=20 → mass≈1 */
export function deriveMass(r: number): number {
  return (r * r) / 400;
}

function ensureValidDimensions(node: FactshiftSimulationNode): void {
  node.r = Math.max(node.r ?? 1, 1);
  node.mass ??= deriveMass(node.r);
  node.spin ??= 0;
  node.angle ??= 0;

  node.image ??= {};
  node.image.r = Number.isNaN(node.image.r) ? node.r : Math.max(10, node.image.r ?? node.r);
  node.image.offsetX = !Number.isNaN(node.image.offsetX) ? node.image.offsetX : 0;
  node.image.offsetY = !Number.isNaN(node.image.offsetY)
    ? node.image.offsetY
    : node.r;
}

export function normalize(
  node: FactshiftSimulationNode,
  i: number,
  override: NodeOverride = {},
  isMutable = true,
): FactshiftSimulationNode {
  const defaults = createDefaultNode(i);
  const targetNode = (isMutable ? node : { ...node }) as FactshiftSimulationNode;

  // Defaults fill what a node leaves out. They used to overwrite it, so every
  // reinit undid a grown radius, a stepped colour, and a projection's own
  // sizes, charges and click handlers.
  const fillable = targetNode as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(defaults)) {
    if (fillable[key] === undefined) fillable[key] = value;
  }
  Object.assign(targetNode, override, {
    // A node with no name of its own is named from the names word (names.ts).
    name: node.name || node.identity || nextNodeName(),
  });

  ensureValidDimensions(targetNode);

  return targetNode;
}
