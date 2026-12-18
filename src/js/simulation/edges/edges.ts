import { framedRegionId, onFramedRegion } from "../../modes/spw/tree-place";
import { boundDatum } from "../../util/bound-datum";
import { drawEdgeField } from "./edge-field";
import {linkBySpwParts} from "./data/link-spw";
import { RELATION_COLORINDEX, RELATIONS, pullOf, relationOf } from "./relations";
import { openLinkCard } from "./link-card";
import {getLinkCollection, replaceLinkCollection} from "./management";
import { getNodeCollection } from "../nodes/management/collection";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { titleBottom } from "../nodes/ui/text";
import type {
  FactshiftRegion,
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

function getLinkEndpointId(
  node: FactshiftSimulationLink["source"] | FactshiftSimulationLink["target"],
): string {
  if (typeof node === "object" && node !== null) {
    return String(node.id ?? "");
  }
  return String(node ?? "");
}

// A framed body already names the owner on its tab. Also update while
// the simulation is asleep, when a camera move produces no edge ticks.
function bodySpoke(link: FactshiftSimulationLink): boolean {
  const source = getLinkNode(link.source);
  const focused = framedRegionId();
  const readingBody = focused.startsWith("anatomy:") && focused.endsWith(":definition");
  // Even an ancestor's tie to a sibling can cut across the focused body.
  return Boolean(source?.braceRoot || (readingBody && String(source?.id).startsWith("anatomy:")))
    && relationOf(link) === "holds";
}

const spokeSlot = globalThis as { __factshiftSpokes?: () => void };
spokeSlot.__factshiftSpokes?.();
spokeSlot.__factshiftSpokes = onFramedRegion(() => {
  document.querySelectorAll("#simulation line.link, #simulation line.link-hit").forEach(line => {
    const link = boundDatum<FactshiftSimulationLink>(line);
    line.classList.toggle("body-spoke", Boolean(link && bodySpoke(link)));
  });
});

function getLinkKey(link: FactshiftSimulationLink): string {
  return [
    getLinkEndpointId(link.source),
    getLinkEndpointId(link.target),
    String(link.kind ?? ""),
    String(link.colorindex ?? ""),
    String(link.strength ?? 1),
  ].join("|");
}

function dedupeLinks(links: FactshiftSimulationLink[]): FactshiftSimulationLink[] {
  const seen = new Set<string>();
  return links.filter(link => {
    const key = getLinkKey(link);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function init(nodes: FactshiftSimulationNode[]): FactshiftSimulationLink[] {
  return replaceLinkCollection(
    dedupeLinks([
      ...getLinkCollection(),
      ...linkBySpwParts(nodes),
    ]),
  );
}

function update(
  g: Selection<SVGGElement, unknown, null, undefined>,
  links: FactshiftSimulationLink[],
): void {
  const edges = g.select('.simulation-edges');
  // The line drawn: its relation's width and dash (relations.ts), its colour.
  edges
    .selectAll<SVGLineElement, FactshiftSimulationLink>('line.link')
    .data(links, getLinkKey)
    .join(
      enter => enter.append('line').classed('link', true),
      updateSelection => updateSelection,
      exit => exit.remove(),
    )
    .attr('data-relation', d => relationOf(d))
    .classed('selected-tie', d => Boolean(getLinkNode(d.source)?.selected || getLinkNode(d.target)?.selected))
    .style('--tie-width', d => String(pullOf(d).width))
    .attr('stroke-dasharray', d => pullOf(d).dash || null)
    .attr('data-colorindex', d => 'spwashi-stroke-' + d.colorindex)
    .classed('body-spoke', bodySpoke)
    .attr('x1', d => getLinkX(d.source))
    .attr('y1', d => getLinkY(d.source))
    .attr('x2', d => getLinkX(d.target))
    .attr('y2', d => getLinkY(d.target));
  // Over each, a wide line no one sees, to be tapped: a tap names the link.
  edges
    .selectAll<SVGLineElement, FactshiftSimulationLink>('line.link-hit')
    .data(links, getLinkKey)
    .join(
      enter => enter.append('line')
        .classed('link-hit', true)
        .on('click', (event: MouseEvent, d) => openLinkCard(d, { x: event.clientX, y: event.clientY })),
      updateSelection => updateSelection,
      exit => exit.remove(),
    )
    .classed('body-spoke', bodySpoke)
    .attr('x1', d => getLinkX(d.source))
    .attr('y1', d => getLinkY(d.source))
    .attr('x2', d => getLinkX(d.target))
    .attr('y2', d => getLinkY(d.target));
  updateRegionTies(edges as unknown as Selection<SVGGElement, unknown, null, undefined>);
  drawEdgeField(links);
}

/**
 * A word's { } region is tied to it by one line, from the word to the
 * region's nearest edge (line-anatomy.ts sets heldBy), and a ( ) is tied the
 * same way to an outline of the expression it applies to (tie: applies). A
 * tie is drawn, not a force: the parts are held by their slots in the region.
 */
function updateRegionTies(edges: Selection<SVGGElement, unknown, null, undefined>): void {
  const regions = ((ensureSpwashiInterface().regions ?? []) as FactshiftRegion[]).filter(region => region.heldBy && !region.empty);
  const byId = new Map(getNodeCollection().map(node => [String(node.id), node]));
  const ties = regions
    .map(region => ({ region, word: byId.get(String(region.heldBy)) }))
    .filter((tie): tie is { region: FactshiftRegion; word: FactshiftSimulationNode } => Boolean(tie.word));
  const edgeOf = ({ region, word }: { region: FactshiftRegion; word: FactshiftSimulationNode }) => ({
    x: Math.min(Math.max(word.x ?? 0, region.x), region.x + region.width),
    y: Math.min(Math.max(word.y ?? 0, region.y), region.y + region.height),
  });
  // A tie that leaves its word downward starts below the word's title, so
  // the line never strikes through the name it ties (text.ts titleBottom).
  const startOf = (tie: { region: FactshiftRegion; word: FactshiftSimulationNode }) => {
    if (tie.word.braceRoot) return tie.word.y ?? 0;
    const below = (tie.word.y ?? 0) + titleBottom(tie.word);
    return edgeOf(tie).y > below ? below : tie.word.y ?? 0;
  };
  const asLink = ({ region, word }: { region: FactshiftRegion; word: FactshiftSimulationNode }): FactshiftSimulationLink =>
    ({ source: word, target: { name: region.tieName ?? (region.title.split(' ')[0] === '{' ? '{ }' : region.title) } as FactshiftSimulationNode, kind: `anatomy + ${region.tie ?? 'defines'}` });
  for (const [selector, hit] of [['line.region-tie', false], ['line.region-tie-hit', true]] as const) {
    edges
      .selectAll<SVGLineElement, (typeof ties)[number]>(selector)
      .data(ties, tie => tie.region.id)
      .join(enter => {
        const line = enter.append('line').classed(selector.slice(5), true);
        if (hit) line.on('click', (event: MouseEvent, tie) => openLinkCard(asLink(tie), { x: event.clientX, y: event.clientY }));
        return line;
      })
      .attr('data-colorindex', tie => (hit ? null : `spwashi-stroke-${RELATION_COLORINDEX[tie.region.tie ?? 'defines'] ?? 6}`))
      .classed('body-connector', tie => tie.region.id.endsWith(':definition') && (tie.region.tie ?? 'defines') === 'defines')
      .attr('data-relation', tie => (hit ? null : tie.region.tie ?? 'defines'))
      .classed('selected-tie', tie => !hit && Boolean(tie.word.selected))
      .style('--tie-width', tie => hit ? null : String(RELATIONS[tie.region.tie ?? 'defines'].width))
      .attr('stroke-dasharray', tie => (hit ? null : RELATIONS[tie.region.tie ?? 'defines'].dash || null))
      .attr('x1', tie => tie.word.x ?? 0)
      .attr('y1', tie => startOf(tie))
      .attr('x2', tie => edgeOf(tie).x)
      .attr('y2', tie => edgeOf(tie).y);
  }
}

export const EDGE_MANAGER = {
  initLinks:   init,
  updateLinks: update,
};
