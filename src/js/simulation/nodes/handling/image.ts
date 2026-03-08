import { drag, type D3DragEvent } from "d3";

import { cacheNode } from "../data/store";
import { getSpwashiSuperpower } from "../../../spwashi/parameters";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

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
      image.r = (image.r ?? node.r ?? 0) + intent;
      break;
    case 'shrink':
      image.r = (image.r ?? node.r ?? 0) - intent;
      break;
    case 'colorindex':
      node.colorindex = (typeof node.colorindex === "number"
        ? node.colorindex
        : Number(node.colorindex) || 1) + intent;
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
}

export function createImageDragBehavior() {
  return drag<SVGImageElement, FactshiftSimulationNode>()
      .on('start', () => {})
      .on('drag', onDrag)
      .on('end', onDragEnd);
}
