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
import { leave } from "../nodes/riding";
import { paperOn } from "../nodes/attr/paper";
import { clearRuns } from "../../../ts/simulation/view/gaps";
import type { Box } from "../../../ts/simulation/view/framing";
import { engrave, layPaper, tabInside } from "../nodes/ui/paper";
import { layCast, set } from "../nodes/ui/circle";
import { marksBox } from "../rects/region-rects";
import { lookOf, markLook, setMark, tabOf, type Spot } from "../../../ts/simulation/view/slip";
import { figureOf } from "../../../ts/simulation/view/marks";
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
  document.querySelectorAll("#simulation path.link, #simulation line.link-hit").forEach(line => {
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

const pointsOn = (link: FactshiftSimulationLink): boolean => Boolean(pullOf(link).way);

/** The two ends of a line: each at the edge of what it joins, never under it or across its words. */
function endsOf(link: FactshiftSimulationLink): [Spot, Spot] {
  const source = getLinkNode(link.source);
  const target = getLinkNode(link.target);
  const at = (node: FactshiftSimulationNode | null): Spot => ({ x: node?.x ?? 0, y: node?.y ?? 0 });
  if (!source || !target) return [at(source), at(target)];
  const gap = pointsOn(link) ? 5 : 0;
  return [leave(source, at(target), gap), leave(target, at(source), gap)];
}

/** Everything a line may not strike: each word's slip, with the marks that hang off it, and the marks before a list. */
type Barrier = Box & { id: string };
function barriers(): Barrier[] {
  const words = getNodeCollection().flatMap(node => {
    if (lookOf(node) === 'disc') return [];
    const { w, h } = paperOn(node);
    return [{ id: String(node.id), x: (node.x ?? 0) - w / 2, y: (node.y ?? 0) - h / 2, width: w, height: h }];
  });
  const lists = ((ensureSpwashiInterface().regions ?? []) as FactshiftRegion[]).flatMap(region => {
    const marks = marksBox(region);
    return marks ? [{ id: region.id, ...marks }] : [];
  });
  return [...words, ...lists];
}

/** Draw a line between two words in the pieces that strike none of the others, and leave room at its middle for a join's mark. */
function rule(path: SVGPathElement, link: FactshiftSimulationLink, all: readonly Barrier[]): void {
  const [from, to] = endsOf(link);
  const others = besides(all, getLinkEndpointId(link.source), getLinkEndpointId(link.target));
  const mark = markOf(link);
  if (mark) {
    const { w, h } = sealOf(mark, sealType(link));
    others.push({ x: (from.x + to.x - w) / 2, y: (from.y + to.y - h) / 2, width: w, height: h });
  }
  draw(path, from, to, others);
}

/** What stands in the way of a line, its own ends aside: an end's tabs ride it, and its line has already come out past them. */
const besides = (all: readonly Barrier[], ...ends: string[]): Box[] =>
  all.filter(box => !ends.some(end => box.id === end || box.id.startsWith(`${end}:`)));

function draw(path: SVGPathElement, from: Spot, to: Spot, others: readonly Box[]): void {
  const r = (value: number) => Math.round(value * 10) / 10;
  const d = clearRuns(from, to, others).map(([a, b]) => `M${r(a.x)} ${r(a.y)}L${r(b.x)} ${r(b.y)}`).join('');
  if (ways.get(path) === d) return;
  ways.set(path, d);
  path.setAttribute('d', d);
}
const ways = new WeakMap<SVGPathElement, string>();

/** Move a line, if it moved. */
function stretch(line: SVGLineElement, [from, to]: [Spot, Spot]): void {
  const at = [from.x, from.y, to.x, to.y].map(value => Math.round(value * 10) / 10);
  const place = at.join(' ');
  if (places.get(line) === place) return;
  places.set(line, place);
  (['x1', 'y1', 'x2', 'y2'] as const).forEach((name, index) => line.setAttribute(name, String(at[index])));
}
const places = new WeakMap<SVGLineElement, string>();

/** What a line looks like, written again only when that changes: a frame moves a few lines and redresses none. */
interface LineDress { relation: string | null; classes: Record<string, boolean>; color?: string | null; width?: number; dash?: string; points?: boolean }
const dresses = new WeakMap<SVGElement, string>();
function dressLine(line: SVGElement, dress: LineDress): void {
  const key = JSON.stringify(dress);
  if (dresses.get(line) === key) return;
  dresses.set(line, key);
  for (const [name, on] of Object.entries(dress.classes)) line.classList.toggle(name, on);
  set(line, 'data-relation', dress.relation);
  set(line, 'data-colorindex', dress.color);
  set(line, 'stroke-dasharray', dress.dash || null);
  set(line, 'marker-end', dress.points ? 'url(#way-on)' : null);
  if (dress.width === undefined) line.style.removeProperty('--tie-width');
  else line.style.setProperty('--tie-width', String(dress.width));
}

// The mark two expressions are joined by (a@b), worn at the middle of the line between them.
const BOND_MARK: Record<string, string> = { perspective: '@', potential: '~', ascension: '^', subject: '&' };
const SEAL_TYPE = 17;
const markOf = (link: FactshiftSimulationLink): string | undefined => BOND_MARK[String((link as { bond?: string }).bond ?? '')];
/** The size a join's mark is set in: on a page of type, nearly its words' own. */
const sealType = (link: FactshiftSimulationLink): number => Math.max(SEAL_TYPE, Math.round((getLinkNode(link.source)?.set ?? 0) * 0.9));
/** The paper a join's mark takes. */
const sealOf = (mark: string, size: number) => tabOf(Math.round(size * 1.65), mark, size);

function sealBonds(edges: Selection<SVGGElement, unknown, null, undefined>, links: FactshiftSimulationLink[]): void {
  edges
    .selectAll<SVGGElement, FactshiftSimulationLink>('g.link-seal')
    .data(links.filter(markOf), getLinkKey)
    .join(enter => {
      const seal = enter.append('g').classed('link-seal', true)
        .on('click', (event: MouseEvent, d) => openLinkCard(d, { x: event.clientX, y: event.clientY }));
      seal.append('rect').classed('cast', true);
      seal.append('rect').classed('paper', true).attr('rx', 3);
      seal.append('text');
      return seal;
    })
    .each(function (link) {
      const mark = markOf(link)!;
      const [from, to] = endsOf(link);
      this.dataset.mark = figureOf(mark)?.ink ?? '';
      this.setAttribute('transform', `translate(${Math.round((from.x + to.x) / 2)} ${Math.round((from.y + to.y) / 2)})`);
      const type = sealType(link);
      const look = `${mark}${markLook()}${type}`;
      if (this.dataset.drawn === look) return;
      this.dataset.drawn = look;
      const [cast, sheet, text] = this.children as unknown as [SVGRectElement, SVGRectElement, SVGTextElement];
      const engraved = markLook() === 'figures';
      const { text: says, em } = setMark(mark);
      const tab = sealOf(mark, type);
      const size = engraved ? 13 : type * em;
      const inside = tabInside(tab);
      layCast(cast, tab.w, tab.h, 3);
      layPaper(sheet, tab);
      text.textContent = says;
      text.setAttribute('font-size', String(size));
      text.setAttribute('x', String(engraved ? inside.sigil : 0));
      text.setAttribute('y', String(size * 0.35));
      engrave(this, engraved ? mark : null, inside.size, inside.figure, 0);
    });
}

function update(
  g: Selection<SVGGElement, unknown, null, undefined>,
  all: FactshiftSimulationLink[],
): void {
  const edges = g.select<SVGGElement>('.simulation-edges') as unknown as Selection<SVGGElement, unknown, null, undefined>;
  // A tab stands on its word, so nothing is drawn between them.
  const links = all.filter(link => !getLinkNode(link.target)?.rides);
  // The line drawn: its relation's width and dash (relations.ts), its colour.
  const inTheWay = barriers();
  const holdsShown = areHoldsDrawn();
  edges
    .selectAll<SVGPathElement, FactshiftSimulationLink>('path.link')
    .data(links, getLinkKey)
    .join(
      enter => enter.append('path').classed('link', true),
      updateSelection => updateSelection,
      exit => exit.remove(),
    )
    .each(function (d) {
      const { width, dash } = pullOf(d);
      dressLine(this, { relation: relationOf(d), classes: { 'selected-tie': isPicked(d), 'body-spoke': bodySpoke(d) }, color: 'spwashi-stroke-' + d.colorindex, width, dash, points: pointsOn(d) });
      if (isLineDrawn(d, holdsShown)) rule(this, d, inTheWay);
    });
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
    .each(function (d) {
      dressLine(this, { relation: relationOf(d), classes: { 'selected-tie': isPicked(d), 'body-spoke': bodySpoke(d) } });
      stretch(this, endsOf(d));
    });
  updateRegionTies(edges, inTheWay);
  sealBonds(edges, links);
  drawEdgeField(all);
}

const isPicked = (link: FactshiftSimulationLink): boolean => Boolean(getLinkNode(link.source)?.selected || getLinkNode(link.target)?.selected);

/**
 * A word's { } region is tied to it by one line, from the word to the
 * region's nearest edge (line-anatomy.ts sets heldBy), and a ( ) is tied the
 * same way to an outline of the expression it applies to (tie: applies). A
 * tie is drawn, not a force: the parts are held by their slots in the region.
 */
// How far an outline stands off what it goes round (line-anatomy.ts OUTLINE_PAD).
const OUTLINE_ROOM = 10;
/**
 * Where a tie from a word meets its region: at the nearest edge. An outline a
 * ( ) or a < > reaches for is drawn while the slot is selected
 * (region-rects.scss). At rest the tie goes on to what stands inside it.
 */
export function tieEnd(region: FactshiftRegion, from: Spot, isSelected = false): Spot {
  const inset = region.outline && !isSelected ? (region.tie === 'refers' ? OUTLINE_ROOM * 2 : OUTLINE_ROOM) : 0;
  const clamp = (value: number, start: number, size: number) => Math.min(Math.max(value, start + inset), start + size - inset);
  return { x: clamp(from.x, region.x, region.width), y: clamp(from.y, region.y, region.height) };
}
/** Whether a link is drawn: a word and what it holds are joined by a line only where the reader has asked for one (reading.ts, box cues). */
export const isLineDrawn = (link: FactshiftSimulationLink, holdsShown = areHoldsDrawn()): boolean => holdsShown || relationOf(link) !== 'holds';
const areHoldsDrawn = (): boolean => document.body.matches('[data-box-cue="line"], [data-box-cue="both"]');
function updateRegionTies(edges: Selection<SVGGElement, unknown, null, undefined>, inTheWay: readonly Barrier[]): void {
  const regions = ((ensureSpwashiInterface().regions ?? []) as FactshiftRegion[]).filter(region => region.heldBy && !region.empty);
  const byId = new Map(getNodeCollection().map(node => [String(node.id), node]));
  const ties = regions
    .map(region => ({ region, word: byId.get(String(region.heldBy)) }))
    .filter((tie): tie is { region: FactshiftRegion; word: FactshiftSimulationNode } => Boolean(tie.word));
  // A tie leaves its word at the slip's edge. A disc's title hangs under it,
  // so a tie that goes down starts below the name and never strikes it.
  const spanOf = (tie: (typeof ties)[number]): [Spot, Spot] => {
    const { word, region } = tie;
    const to = tieEnd(region, { x: word.x ?? 0, y: word.y ?? 0 }, Boolean(word.selected));
    if (lookOf(word) !== 'disc' || word.braceRoot) return [leave(word, to), to];
    const below = (word.y ?? 0) + titleBottom(word);
    return [{ x: word.x ?? 0, y: to.y > below ? below : word.y ?? 0 }, to];
  };
  const asLink = ({ region, word }: { region: FactshiftRegion; word: FactshiftSimulationNode }): FactshiftSimulationLink =>
    ({ source: word, target: { name: region.tieName ?? (region.title.split(' ')[0] === '{' ? '{ }' : region.title) } as FactshiftSimulationNode, kind: `anatomy + ${region.tie ?? 'defines'}` });
  for (const [selector, hit] of [['path.region-tie', false], ['line.region-tie-hit', true]] as const) {
    edges
      .selectAll<SVGLineElement | SVGPathElement, (typeof ties)[number]>(selector)
      .data(ties, tie => tie.region.id)
      .join(enter => {
        const line = enter.append<SVGLineElement | SVGPathElement>(hit ? 'line' : 'path').classed(selector.slice(5), true);
        if (hit) line.on('click', (event: MouseEvent, tie) => openLinkCard(asLink(tie), { x: event.clientX, y: event.clientY }));
        return line;
      })
      .each(function (tie) {
        const relation = tie.region.tie ?? 'defines';
        const classes = { 'body-connector': tie.region.id.endsWith(':definition') && relation === 'defines', 'selected-tie': !hit && Boolean(tie.word.selected) };
        const { width, dash } = RELATIONS[relation];
        dressLine(this, hit ? { relation: null, classes } : { relation, classes, color: `spwashi-stroke-${RELATION_COLORINDEX[relation] ?? 6}`, width, dash });
        const [from, to] = spanOf(tie);
        if (this instanceof SVGLineElement) stretch(this, [from, to]);
        else draw(this, from, to, besides(inTheWay, String(tie.word.id)));
      });
  }
}

export const EDGE_MANAGER = {
  initLinks:   init,
  updateLinks: update,
};
