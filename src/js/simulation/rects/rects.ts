import type { Selection } from "d3";
import type { FactshiftRect } from "../../../ts/types/global";

function update(
  g: Selection<SVGGElement, unknown, null, undefined>,
  rects: FactshiftRect[],
): void {
  g.select('.simulation-rects')
    .selectAll<SVGGElement, FactshiftRect>('g.rect-group')
    .data(rects, d => d.title)
    .join(
      enter => {
        const group = enter.append('g')
          .classed('rect-group', true);

        group.append('rect')
          .attr('width', d => Math.abs(d.width ?? 0))
          .attr('height', d => d.height || 5)
          .attr('x', d => d.x)
          .attr('y', d => d.y)
          .attr('fill', d => d.fill || 'teal')
          .attr('stroke', 'yellow')
          .attr('stroke-width', 1)
          .attr('pointer-events', 'all')
          .on('click', () => {});

        group.append('text')
          .attr('text-anchor', 'start')
          .attr('x', () => 30)
          .attr('y', d => d.y + 15)
          .text(d => d.title);

        return group;
      },
      updateSelection => {
        updateSelection
          .selectAll<SVGRectElement, FactshiftRect>('rect')
          .attr('fill', d => d.fill || 'teal')
          .attr('width', d => Math.abs(d.width || 0))
          .attr('height', d => Math.abs(d.height || 0))
          .attr('y', d => d.y)
          .attr('x', d => d.x);

        updateSelection
          .selectAll<SVGTextElement, FactshiftRect>('text')
          .each(function (d) { if (this.textContent !== d.title) this.textContent = d.title; });

        return updateSelection;
      },
      exit => exit.remove()
    )
}

export const RECT_MANAGER = {
  initRects:   (rects: FactshiftRect[]): FactshiftRect[] => rects,
  updateRects: update
};
