import {
  createImageDragBehavior,
  handleImageNodeError,
  handleImageNodeClick,
} from "../handling/image";
import { getSpwashiNodeImageHref } from "../../../spwashi/simulation-state";
import type { NodeGroupSelection } from "./selection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

function getImageRadius(node: FactshiftSimulationNode): number {
  const r = node.image?.r ?? node.r ?? 0;
  return r > 0 ? r : 0;
}

function getImageOffsetX(node: FactshiftSimulationNode): number {
  return node.image?.offsetX ?? 0;
}

function getImageOffsetY(node: FactshiftSimulationNode): number {
  return node.image?.offsetY ?? 0;
}

function getImageCenterX(node: FactshiftSimulationNode): number {
  return (node.x ?? 0) + getImageOffsetX(node);
}

function getImageCenterY(node: FactshiftSimulationNode): number {
  return (node.y ?? 0) + getImageOffsetY(node);
}

function getImageHref(node: FactshiftSimulationNode): string | null {
  return getSpwashiNodeImageHref(node) ?? null;
}

function getClipId(node: FactshiftSimulationNode): string {
  const raw = String(node.id ?? "node").replace(/[^a-zA-Z0-9_-]/g, "_");
  return `node-img-clip-${raw}`;
}

// Main function to create a circularly framed image node
export function makeImage(g: NodeGroupSelection) {
  const clip = g.append('clipPath')
      .attr('id', getClipId);
  clip.append('circle')
      .attr('cx', getImageCenterX)
      .attr('cy', getImageCenterY)
      .attr('r', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0);

  g.append('circle')
      .classed('node-image-backdrop', true)
      .attr('cx', getImageCenterX)
      .attr('cy', getImageCenterY)
      .attr('r', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0);

  g.append('image')
      .attr('href', getImageHref)
      .attr('clip-path', d => getSpwashiNodeImageHref(d) ? `url(#${getClipId(d)})` : null)
      .attr('width', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) * 2 : 0)
      .attr('height', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) * 2 : 0)
      .attr('preserveAspectRatio', 'xMidYMid slice')
      .attr('x', d => getImageCenterX(d) - getImageRadius(d))
      .attr('y', d => getImageCenterY(d) - getImageRadius(d))
      .call(createImageDragBehavior())
      .on('error', handleImageNodeError)
      .on('click', handleImageNodeClick);

  return g;
}

// Function to update the node's image attributes
export function updateNodeImage(image: NodeGroupSelection) {
  image.select('clipPath')
      .attr('id', getClipId)
      .select('circle')
      .attr('cx', getImageCenterX)
      .attr('cy', getImageCenterY)
      .attr('r', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0);

  image.select('circle.node-image-backdrop')
      .attr('cx', getImageCenterX)
      .attr('cy', getImageCenterY)
      .attr('r', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) : 0);

  image.select('image')
      .attr('href', getImageHref)
      .attr('clip-path', d => getSpwashiNodeImageHref(d) ? `url(#${getClipId(d)})` : null)
      .attr('width', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) * 2 : 0)
      .attr('height', d => getSpwashiNodeImageHref(d) ? getImageRadius(d) * 2 : 0)
      .attr('preserveAspectRatio', 'xMidYMid slice')
      .attr('x', d => getImageCenterX(d) - getImageRadius(d))
      .attr('y', d => getImageCenterY(d) - getImageRadius(d));

  return image;
}
