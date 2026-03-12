import {linkBySpwParts} from "./data/link-spw";
import {appendLinks}    from "./management/mutation";
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../ts/types/global";
import type { Selection } from "d3";

function getLinkNode(
  node: FactshiftSimulationLink["source"] | FactshiftSimulationLink["target"],
): FactshiftSimulationNode | null {
  return typeof node === "object" && node !== null ? node : null;
}

function getLinkX(node: FactshiftSimulationLink["source"] | FactshiftSimulationLink["target"]): number {
  return getLinkNode(node)?.x ?? 0;
}

function getLinkY(node: FactshiftSimulationLink["source"] | FactshiftSimulationLink["target"]): number {
  return getLinkNode(node)?.y ?? 0;
}

function init(nodes: FactshiftSimulationNode[]): FactshiftSimulationLink[] {
  return appendLinks(...linkBySpwParts(nodes));
}

function update(
  g: Selection<SVGGElement, unknown, null, undefined>,
  links: FactshiftSimulationLink[],
): void {
  g.select('.simulation-edges')
    .selectAll<SVGLineElement, FactshiftSimulationLink>('line')
    .data(links)
    .join(
      enter => enter.append('line')
        .attr('stroke-width', d => (d.strength || 1) * 13)
        .attr('x1', d => getLinkX(d.source))
        .attr('y1', d => getLinkY(d.source))
        .attr('x2', d => getLinkX(d.target))
        .attr('y2', d => getLinkY(d.target)),
      updateSelection => updateSelection
        .attr('x1', d => getLinkX(d.source))
        .attr('stroke-width', d => (d.strength || 1) * 13)
        .attr('data-colorindex', d => 'spwashi-stroke-' + d.colorindex)
        .attr('y1', d => getLinkY(d.source))
        .attr('x2', d => getLinkX(d.target))
        .attr('y2', d => getLinkY(d.target)),
      exit => exit.remove()
    )
}

export const EDGE_MANAGER = {
  initLinks:   init,
  updateLinks: update,
};
