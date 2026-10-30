import { drag, type Selection, type BaseType } from "d3";
import type { FactshiftRegion } from "../../../ts/types/global";

type GroupSelection = Selection<SVGGElement, unknown, BaseType, unknown>;

export function updateRegionRects(
  g: GroupSelection,
  regions: FactshiftRegion[],
): void {
  let regionLayer = g.select<SVGGElement>('.simulation-regions');
  if (regionLayer.empty()) {
    // The frame renderer hands over .simulation-content itself; a search inside
    // it for .simulation-content found nothing, and no region was ever drawn.
    const content = g.classed('simulation-content') ? g : g.select<SVGGElement>('.simulation-content');
    regionLayer = content
      .insert('g', '.simulation-edges')
      .classed('simulation-regions', true)
      .attr('data-layer', 'regions')
      .attr('aria-hidden', 'true') as unknown as Selection<SVGGElement, unknown, BaseType, unknown>;
  }

  regionLayer
    .selectAll<SVGGElement, FactshiftRegion>('g.region-group')
    .data(regions, d => d.id)
    .join(
      enter => {
        const group = enter.append('g')
          .classed('region-group', true)
          .classed('region-empty', d => Boolean(d.empty));

        group.append('rect')
          .attr('x', d => d.x)
          .attr('y', d => d.y)
          .attr('width', d => d.width)
          .attr('height', d => d.height)
          .attr('fill', d => d.fill || 'rgba(100,200,255,0.1)')
          .attr('stroke', d => d.stroke || '#6cf')
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '6 3');

        group.append('text')
          .attr('x', d => d.x + 6)
          .attr('y', d => d.y + 14)
          .attr('fill', '#999')
          .attr('font-size', '11px')
          .attr('font-family', 'monospace')
          .text(d => d.title);

        // body drag → move region
        group.call(
          drag<SVGGElement, FactshiftRegion>()
            .on('drag', (event, d) => {
              d.x += event.dx;
              d.y += event.dy;
            })
        );

        return group;
      },
      update => {
        update.classed('region-empty', d => Boolean(d.empty));
        update.select('rect')
          .attr('x', d => d.x)
          .attr('y', d => d.y)
          .attr('width', d => d.width)
          .attr('height', d => d.height)
          .attr('fill', d => d.fill || 'rgba(100,200,255,0.1)')
          .attr('stroke', d => d.stroke || '#6cf');

        update.select('text')
          .attr('x', d => d.x + 6)
          .attr('y', d => d.y + 14)
          .text(d => d.title);

        return update;
      },
      exit => exit.remove()
    );
}
