import {
  createCircleDragBehavior,
  handleCircleInteraction,
} from "../handling/circle";
import type { NodeGroupSelection } from "./selection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export function nodeColorKey(node: FactshiftSimulationNode): string | null {
  if (node.color) return null;
  return 'spwashi-datum-' + ((node.colorindex ?? 0) % 13);
}

/**
 * The two shapes a node can be, each taking the same taps and drags: a disc, or
 * the paper a line's word is written on (view/slip.ts). A drag is measured on
 * the layer the nodes lie on, since a node's own group moves with it.
 */
export function makeShapes(shape: NodeGroupSelection) {
  const touched = createCircleDragBehavior().container(function () {
    return (this.closest('g.simulation-nodes') ?? this.parentNode) as SVGGElement;
  });
  shape.append('rect').classed('cast', true);
  shape.append('circle')
      .call(touched)
      .on('click', handleCircleInteraction)
      .on('keydown', handleCircleInteraction);
  shape.append('rect')
      .classed('paper', true)
      .call(touched as never)
      .on('click', handleCircleInteraction as never)
      .on('keydown', handleCircleInteraction as never);
}

export function drawDisc(circle: SVGCircleElement, node: FactshiftSimulationNode): void {
  circle.setAttribute('r', String(node.r ?? 1));
  circle.setAttribute('stroke-width', String(node.strokeWidth ?? 5));
  set(circle, 'stroke', node.stroke);
  set(circle, 'fill', node.color);
  set(circle, 'data-colorindex', nodeColorKey(node));
  set(circle, 'data-selected', node.selected ? '' : null);
}

/** The shadow under a shape: the same outline, moved by the light (aspects/paper.scss), with nothing to blur. */
export function layCast(cast: SVGRectElement, w: number, h: number, round: number, x = -w / 2): void {
  cast.setAttribute('x', String(x));
  cast.setAttribute('y', String(-h / 2));
  cast.setAttribute('width', String(w));
  cast.setAttribute('height', String(h));
  cast.setAttribute('rx', String(round));
}

/** Write an attribute, or take it off when there is nothing to say. */
export function set(element: Element, name: string, value: string | null | undefined): void {
  if (value === null || value === undefined) element.removeAttribute(name);
  else element.setAttribute(name, value);
}
