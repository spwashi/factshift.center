import { drag, type D3DragEvent } from "d3";

import { cacheNode } from "../data/store";
import { getSpwashiSuperpower } from "../../../spwashi/parameters";
import { sayNearHandle } from "../../../ui/handle-said";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

const MIN_IMAGE_RADIUS = 8;

type ImageDragEvent = D3DragEvent<SVGImageElement, FactshiftSimulationNode, unknown>;

function ensureNodeImage(node: FactshiftSimulationNode): NonNullable<
  FactshiftSimulationNode["image"]
> {
  node.image ??= {};
  node.image.r ??= node.r ?? 0;
  node.image.offsetX ??= 0;
  node.image.offsetY ??= 0;
  return node.image;
}

function onDrag(event: ImageDragEvent, node: FactshiftSimulationNode): void {
  const image = ensureNodeImage(node);
  image.offsetX = (image.offsetX ?? 0) + event.dx;
  image.offsetY = (image.offsetY ?? 0) + event.dy;
}

function onDragEnd(_event: ImageDragEvent, node: FactshiftSimulationNode): void {
  cacheNode(node);
}

export function handleImageNodeClick(
  event: MouseEvent,
  node: FactshiftSimulationNode,
): void {
  if (event.defaultPrevented) return;
  const superpower = getSpwashiSuperpower();
  const image = ensureNodeImage(node);
  let intent = superpower.intent;
  if (event.shiftKey) {
    intent *= -1;
  }

  switch (superpower.name) {
    case 'grow':
      image.r = Math.max(MIN_IMAGE_RADIUS, (image.r ?? node.r ?? 0) + intent);
      break;
    case 'shrink':
      image.r = Math.max(MIN_IMAGE_RADIUS, (image.r ?? node.r ?? 0) - intent);
      break;
    case 'colorindex':
      node.colorindex = (node.colorindex ?? 1) + intent;
      break;
  }
  cacheNode(node);
}

export function handleImageNodeError(
  _event: Event,
  node: FactshiftSimulationNode,
): void {
  const image = ensureNodeImage(node);
  image.href = null;
  image.r = 0;
  cacheNode(node);
  sayNearHandle(`image failed · ${node.name || node.id || "node"}`);
}

export function createImageDragBehavior() {
  return drag<SVGImageElement, FactshiftSimulationNode>()
      .on('start', () => {})
      .on('drag', onDrag)
      .on('end', onDragEnd);
}
