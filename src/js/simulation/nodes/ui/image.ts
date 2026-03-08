import type { BaseType, Selection } from "d3";

import { getNodeStrokeColor } from "../attr/colors";
import {
  createImageDragBehavior,
  handleImageNodeError,
  handleImageNodeClick,
} from "../handling/image";
import { getSpwashiNodeImageHref } from "../../../spwashi/simulation-state";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type NodeGroupSelection = Selection<SVGGElement, FactshiftSimulationNode, BaseType, unknown>;

function getImageRadius(node: FactshiftSimulationNode): number {
  return node.image?.r ?? node.r ?? 0;
}

function getImageOffsetX(node: FactshiftSimulationNode): number {
  return node.image?.offsetX ?? 0;
}

function getImageOffsetY(node: FactshiftSimulationNode): number {
  return node.image?.offsetY ?? node.r ?? 0;
}

function getImageHref(node: FactshiftSimulationNode): string | null {
  return getSpwashiNodeImageHref(node) ?? null;
}

// Main function to create an image node with interactions
export function makeImage(g: NodeGroupSelection) {
  const rect = g.append('rect')
      .attr('width', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0)
      .attr('height', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0)
      .attr('x', d => (d.x ?? 0) + getImageOffsetX(d) - getImageRadius(d) / 2)
      .attr('y', d => (d.y ?? 0) + getImageOffsetY(d) - getImageRadius(d) / 2);

  g.append('image')
      .attr('href', getImageHref)
      .attr('width', getImageRadius)
      .attr('height', getImageRadius)
      .attr('preserveAspectRatio', 'xMidYMin slice')
      .attr('x', d => (d.x ?? 0) + getImageOffsetX(d) - getImageRadius(d) / 2)
      .attr('y', d => (d.y ?? 0) + getImageOffsetY(d) - getImageRadius(d) / 2)
      .attr('stroke', getNodeStrokeColor)
      .attr('stroke-width', 2)
      .call(createImageDragBehavior())
      .on('error', handleImageNodeError)
      .on('click', handleImageNodeClick);

  return g;
}

// Function to update the node's image attributes
export function updateNodeImage(image: NodeGroupSelection) {
  image.select('rect')
      .attr('stroke', 'black')
      .attr('x', d => (d.x ?? 0) + getImageOffsetX(d) - getImageRadius(d) / 2)
      .attr('y', d => (d.y ?? 0) + getImageOffsetY(d) - getImageRadius(d) / 2)
      .attr('width', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0)
      .attr('height', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0);

  image.select('image')
      .attr('href', getImageHref)
      .attr('width', getImageRadius)
      .attr('height', getImageRadius)
      .attr('x', d => (d.x ?? 0) + getImageOffsetX(d) - getImageRadius(d) / 2)
      .attr('y', d => (d.y ?? 0) + getImageOffsetY(d) - getImageRadius(d) / 2);

  return image;
}
