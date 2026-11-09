import { drag, type Selection, type BaseType } from "d3";
import { forgetRegion, keepRegion } from "../../modes/spw/region-overrides";
import type { FactshiftRegion } from "../../../ts/types/global";

// The handle in a container's lower right corner that resizes it, and the
// smallest a container may be made.
const HANDLE = 24;
const MIN_W = 80;
const MIN_H = 60;
// Two taps on the corner within this put the container back.
const DOUBLE_TAP_MS = 320;
// A body's title, { } body, folds it to its braces as written and opens it
// again (brace-folds.ts, file-map.ts): a band along its top, at least the
// 24px a pointer target needs, as wide as the title says.
const FOLD_H = 24;
const FOLD_MIN_W = 56;
const foldWidth = (d: FactshiftRegion): number => (d.fold ? Math.max(FOLD_MIN_W, d.title.length * 11 * 0.6 + 16) : 0);
// When each container's corner was last tapped, by the container.
const lastTaps = new Map<string, number>();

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
          .classed('region-empty', d => Boolean(d.empty))
          .classed('region-outline', d => Boolean(d.outline))
          .classed('region-fixed', d => Boolean(d.fixed))
          .classed('region-folded', d => Boolean(d.fold?.folded));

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

        group.append('rect')
          .classed('region-fold-hit', true)
          .attr('x', d => d.x)
          .attr('y', d => d.y)
          .attr('width', foldWidth)
          .attr('height', d => (d.fold ? FOLD_H : 0));

        // Its lower right corner resizes it; let go, a line's container keeps
        // its new size and its parts settle into it (region-overrides.ts).
        // Two taps on the corner (or a double click) put it back.
        let resized = false;
        group.append('rect')
          .classed('region-resize', true)
          .attr('x', d => d.x + d.width - HANDLE)
          .attr('y', d => d.y + d.height - HANDLE)
          .attr('width', HANDLE)
          .attr('height', HANDLE)
          .call(
            drag<SVGRectElement, FactshiftRegion>()
              .on('start', () => {
                resized = false;
              })
              .on('drag', (event, d) => {
                resized = true;
                d.width = Math.max(MIN_W, d.width + event.dx);
                d.height = Math.max(MIN_H, d.height + event.dy);
              })
              .on('end', (_event, d) => {
                if (resized) {
                  lastTaps.delete(d.id);
                  keepRegion(d);
                  return;
                }
                const now = performance.now();
                if (now - (lastTaps.get(d.id) ?? 0) < DOUBLE_TAP_MS) {
                  lastTaps.delete(d.id);
                  forgetRegion(d);
                } else {
                  lastTaps.set(d.id, now);
                }
              })
          );

        // body drag → move region; let go, a line's container keeps its place
        // and its parts follow it.
        let moved = false;
        group.call(
          drag<SVGGElement, FactshiftRegion>()
            // A region the map lays out stays where it is laid.
            .filter((event, d) => !d.fixed && !event.button)
            .on('start', () => {
              moved = false;
            })
            .on('drag', (event, d) => {
              moved = true;
              d.x += event.dx;
              d.y += event.dy;
            })
            .on('end', (_event, d) => {
              if (moved) keepRegion(d);
            })
        );

        return group;
      },
      update => {
        update
          .classed('region-empty', d => Boolean(d.empty))
          .classed('region-outline', d => Boolean(d.outline))
          .classed('region-fixed', d => Boolean(d.fixed))
          .classed('region-folded', d => Boolean(d.fold?.folded));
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

        update.select('.region-fold-hit')
          .attr('x', d => d.x)
          .attr('y', d => d.y)
          .attr('width', foldWidth)
          .attr('height', d => (d.fold ? FOLD_H : 0));

        update.select('.region-resize')
          .attr('x', d => d.x + d.width - HANDLE)
          .attr('y', d => d.y + d.height - HANDLE);

        return update;
      },
      exit => exit.remove()
    );
}
