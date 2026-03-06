// simulation/nodes/ui/circle.js

import {
  createCircleDragBehavior,
  handleCircleInteraction,
} from "../handling/circle";

export { logMainEvent } from "../handling/log";

export function makeCircle(g) {
  return g
      .append('circle')
      .attr('data-colorindex', d => 'spwashi-datum-' + d.colorindex)
      .attr('r', d => d.r || 1)
      .attr('fill', d => d.color || undefined)
      .attr('cx', d => d.x || 0)
      .attr('cy', d => d.y || 0)
      .call(createCircleDragBehavior())
      .on('click', handleCircleInteraction)
      .on('keydown', handleCircleInteraction);
}

export function updateCircle(update) {
  update
      .select('circle')
      .attr('stroke', d => d.stroke)
      .attr('stroke-width', d => d.strokeWidth || 5)
      .attr('fill', d => d.color || undefined)
      .attr('data-colorindex', d => !d.color ? 'spwashi-datum-' + (d.colorindex % 13) : undefined)
      .attr('cx', d => d.x || 0)
      .attr('r', d => d.r || 1)
      .attr('cy', d => d.y || 0);
}
