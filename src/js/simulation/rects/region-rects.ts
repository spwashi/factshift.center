import { drag, type Selection, type BaseType } from "d3";
import { forgetRegion, keepRegion } from "../../modes/spw/region-overrides";
import { FLICK_PX, QUICK_MS, flickBody, isHeldBody, zoneOf, type Zone } from "../../modes/spw/body-gestures";
import { handOn } from "../../ui/hand-on";
import { stageScale } from "../camera";
import { isPinching, pinchedRecently } from "../pinch";
import { framedRegionId, onFramedRegion } from "../../modes/spw/tree-place";
import { boundDatum, shareDatum } from "../../util/bound-datum";
import { displacedSeats, type BodySeat } from "./body-seats";
import { toggleNodeSelection } from "../selection";
import { getNodeColor, getNodeText } from "../nodes/attr/colors";
import { set } from "../nodes/ui/circle";
import { bracePath, vesselPath, type Pair } from "../../../ts/simulation/view/braces";
import { CHAR } from "../../../ts/simulation/view/faces";
import { figureOf } from "../../../ts/simulation/view/marks";
import { LIST_MARK, markLook, markRuns, marksBefore, roomBefore } from "../../../ts/simulation/view/slip";
import { clip } from "../../util/fit-text";
import type { Box } from "../../../ts/simulation/view/framing";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";

// The handle in a container's lower right corner that resizes it, and the
// smallest a container may be made.
const HANDLE = 24;
const MIN_W = 80;
const MIN_H = 60;
// Two taps on the corner within this put the container back.
const DOUBLE_TAP_MS = 320;
// A container has the shape of its braces (view/braces.ts): the pair the line
// writes stands at either end, as tall as what it holds, and the room between
// is a shallow well. A body's tab rises from its rim, says how many parts it
// holds, and folds it to its literal (brace-folds.ts); folded, only the tab is
// left, on the literal's own slip.
const TAB_SIZE = 11;
/** The title of a line in a file's map (document-outline.scss). */
const CELL_TITLE = 12;
const TAB_H = 17;
const TAB_INSET = 20;
const FOLD_H = 26;
const isBody = (d: FactshiftRegion): boolean => /:definition$/.test(d.id) && !d.empty;
const isFramed = (d: FactshiftRegion): boolean => Boolean(d.id) && d.id === framedRegionId();
const PAIRS: Record<string, Pair> = { definition: '{', items: '[', 'scene-region': '(', 'concept-region': '<' };
/**
 * The braces a container is drawn as. Read as particles, or folded, its braces
 * are nodes or words instead; a path (home ~> topics) is written with none.
 */
export function pairOf(d: FactshiftRegion): Pair | null {
  const slot = /:(definition|items|scene-region|concept-region)$/.exec(d.id)?.[1] ?? '';
  if (d.outline || d.fold?.folded || (slot === 'items' && !d.title.includes('[ ]'))) return null;
  return PAIRS[slot] ?? null;
}

// The outside stays available to the hand. This path sits above the ink
// and shares the camera transform, so the opening follows a moving body.
function shadeOutside(content: SVGGElement, body?: FactshiftRegion): void {
  let shade = content.querySelector<SVGPathElement>(":scope > .body-shade");
  if (!body) {
    shade?.remove();
    return;
  }
  if (!shade) {
    shade = document.createElementNS("http://www.w3.org/2000/svg", "path");
    shade.classList.add("body-shade");
    shade.setAttribute("aria-hidden", "true");
    shade.setAttribute("pointer-events", "none");
    shade.setAttribute("fill-rule", "evenodd");
    content.append(shade);
  }
  const { x, y, width, height } = body;
  const w = width - 24;
  const h = height - 12;
  const opening = `M${x + 12},${y - 17}h${w}q17 0 17 17v${h}q0 17 -17 17h-${w}q-17 0 -17 -17v-${h}q0 -17 17 -17Z`;
  const d = "M-50000,-50000H50000V50000H-50000Z" + opening;
  if (shade.getAttribute("d") !== d) shade.setAttribute("d", d);
}

/** Attention on one perimeter. Nested regions keep their own boundaries, and only the framed one is marked. */
function paintFramedBoundary(): void {
  if (typeof document === "undefined") return;
  const id = framedRegionId();
  let body: FactshiftRegion | undefined;
  document.querySelectorAll<SVGGElement>("g.region-group").forEach(group => {
    const region = boundDatum<FactshiftRegion>(group);
    group.classList.toggle("region-framed", Boolean(id) && region?.id === id);
    if (region?.id === id && isHeldBody(region)) body = region;
  });
  const content = document.querySelector<SVGGElement>("#simulation .simulation-content");
  if (content) shadeOutside(content, body);
}

// One listener for this module. A reload drops the previous one before adding the next.
const framedSlot = globalThis as { __factshiftFramedBoundary?: () => void };
framedSlot.__factshiftFramedBoundary?.();
framedSlot.__factshiftFramedBoundary = onFramedRegion(paintFramedBoundary);
paintFramedBoundary();
/** What a body's tab says: how many it holds, whose they are once a hand or an eye is on it, or that it is folded. */
function tabText(d: FactshiftRegion, near: boolean): string {
  if (!isBody(d)) return '';
  const count = Number(/(\d+) \}$/.exec(d.title)?.[1] ?? 1);
  if (d.fold?.folded) return 'folded';
  if (near && d.fold?.word) return `${clip(d.fold.word, 18)} · ${count}`;
  return d.width < 150 ? String(count) : `${count} ${count === 1 ? 'part' : 'parts'}`;
}
/** A region with no braces of its own is titled in its corner; a pair needs no words. */
function cornerTitle(d: FactshiftRegion): string {
  if (pairOf(d) || isBody(d) || d.id.endsWith(':items')) return '';
  // What a line left unread is said in the box it has. The line at the corner still says all of it.
  return d.id.endsWith(':rest') ? clip(d.title, Math.floor((d.width - 12) / (TAB_SIZE * CHAR))) : d.title;
}
/** A list's marks, hung before its bracket as a word's are before its slip. */
function hangMarks(title: SVGElement, marks: string, d: FactshiftRegion): void {
  title.replaceChildren(...markRuns(marks).map((run, at) => {
    const span = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
    span.dataset.tone = 'mark';
    span.dataset.mark = figureOf(run.mark ?? run.text)?.ink ?? '';
    if (run.em) span.setAttribute('font-size', String(Math.round(LIST_MARK * run.em)));
    if (run.em && at) span.setAttribute('dx', '6');
    span.textContent = run.text;
    return span;
  }));
  title.setAttribute('x', String(d.x - 4));
  title.setAttribute('y', String(d.y + d.height / 2 + LIST_MARK * 0.35));
}
/** Where a list's marks hang, or nothing when it has none. */
export function marksBox({ title, x, y, height }: FactshiftRegion): Box | null {
  const width = roomBefore(title);
  return width ? { x: x - width, y: y + (height - LIST_MARK) / 2, width, height: LIST_MARK } : null;
}
/** Where a container's own words stand, a count over its rim, a title in its corner or the marks before it, for whatever has to keep clear of them. */
export function wordsBox(d: FactshiftRegion): Box | null {
  const before = marksBox(d);
  if (before) return before;
  const count = tabText(d, false);
  const text = count || cornerTitle(d);
  const width = text.length * (d.id.startsWith('world-cell:') ? CELL_TITLE : TAB_SIZE) * CHAR;
  if (!text) return null;
  return count ? { x: d.x + TAB_INSET + 8, y: d.y - TAB_H, width, height: TAB_H } : { x: d.x + 6, y: d.y + 3, width: Math.min(width, d.width - 12), height: 15 };
}
// When each container's corner was last tapped, by the container.
const lastTaps = new Map<string, number>();

type GroupSelection = Selection<SVGGElement, unknown, BaseType, unknown>;

// What each group last drew: a region that has not changed is not drawn again.
const drawings = new WeakMap<SVGGElement, string>();
const owners = new WeakMap<SVGGElement, FactshiftSimulationNode>();
const drawnFor = new WeakMap<SVGGElement, FactshiftRegion>();
const KINDS = ['definition', 'items', 'scene-region', 'concept-region', 'binding', 'expression', 'reading', 'rest'];
const CLASS: Record<string, string> = { definition: 'region-body', items: 'region-set', 'scene-region': 'region-scene', 'concept-region': 'region-concept', binding: 'region-binding', expression: 'region-expression', reading: 'region-reading', rest: 'region-unread' };

function drawRegion(group: SVGGElement, d: FactshiftRegion, owner: FactshiftSimulationNode | undefined): void {
  if (drawnFor.get(group) !== d) {
    drawnFor.set(group, d);
    shareDatum(group, d);
  }
  const near = group.hasAttribute('data-near') || isFramed(d) || Boolean(owner?.selected);
  const color = owner ? owner.color || getNodeColor(owner) : '';
  const marks = marksBefore(d.title);
  const dress = [marks && markLook(), d.x, d.y, d.width, d.height, d.title, d.fill, d.stroke, d.empty, d.outline, d.fixed, d.fold?.word, d.fold?.folded, near, isFramed(d), owner?.selected, color].join('\u0001');
  if (drawings.get(group) === dress) return;
  drawings.set(group, dress);
  if (owner) owners.set(group, owner);
  else owners.delete(group);

  const kind = KINDS.find(each => d.id.endsWith(':' + each));
  const pair = pairOf(d);
  const body = isBody(d);
  for (const each of KINDS) group.classList.toggle(CLASS[each], each === kind && (!d.empty || !pair));
  group.classList.toggle('document-cell', d.id.startsWith('world-cell:'));
  group.classList.toggle('document-head', d.id.startsWith('world-head:'));
  group.classList.toggle('region-empty', Boolean(d.empty));
  group.classList.toggle('region-outline', Boolean(d.outline));
  group.classList.toggle('region-fixed', Boolean(d.fixed));
  group.classList.toggle('region-framed', isFramed(d));
  group.classList.toggle('region-folded', Boolean(d.fold?.folded));
  // A container's words, shown or hidden by this browser's reading (reading.ts, container labels).
  group.classList.toggle('region-label', body);
  group.classList.toggle('owned-body', body && Boolean(owner));
  group.classList.toggle('owner-selected', Boolean(owner?.selected));
  set(group, 'data-pair', pair);
  if (color) group.style.setProperty('--owner-color', color);
  else group.style.removeProperty('--owner-color');

  const [boundary, shape, lip, open, close, tab, title, fold, resize] = group.children as unknown as SVGElement[];
  const box = (element: Element, x: number, y: number, width: number, height: number) => {
    element.setAttribute('x', String(x));
    element.setAttribute('y', String(y));
    element.setAttribute('width', String(Math.max(0, width)));
    element.setAttribute('height', String(Math.max(0, height)));
  };
  box(boundary, d.x, d.y, d.width, d.height);
  set(boundary, 'fill', pair ? 'transparent' : d.fill || 'none');
  if (!pair && d.stroke && !kind) group.style.setProperty('--own-rim', d.stroke);
  else group.style.removeProperty('--own-rim');
  const vessel = pair ? vesselPath(pair, d.x, d.y, d.width, d.height) : null;
  set(shape, 'd', vessel);
  set(lip, 'd', body ? vessel : null);
  set(open, 'd', pair && bracePath(pair, 'open', d.x, d.y, d.height));
  set(close, 'd', pair && bracePath(pair, 'close', d.x + d.width, d.y, d.height));

  // The tab stands on the rim, so it covers nothing the body holds.
  const text = tabText(d, near);
  const inset = d.fold?.folded ? 6 : TAB_INSET;
  const width = text ? text.length * TAB_SIZE * CHAR + 16 : 0;
  box(tab, d.x + inset, d.y - TAB_H, width, text ? TAB_H : 0);
  const isMarked = Boolean(marks && pair);
  set(title, 'font-size', String(isMarked ? LIST_MARK : TAB_SIZE));
  set(title, 'text-anchor', isMarked ? 'end' : null);
  if (isMarked) hangMarks(title, marks, d);
  else {
    title.textContent = text || cornerTitle(d);
    title.setAttribute('x', String(text ? d.x + inset + 8 : d.x + 6));
    title.setAttribute('y', String(text ? d.y - 5 : d.y + 14));
  }
  box(fold, d.x + inset - 4, d.y - TAB_H - 4, d.fold ? width + 8 : 0, d.fold ? FOLD_H : 0);
  resize.setAttribute('x', String(d.x + d.width - HANDLE));
  resize.setAttribute('y', String(d.y + d.height - HANDLE));
}

export function updateRegionRects(
  g: GroupSelection,
  regions: FactshiftRegion[],
  nodes: FactshiftSimulationNode[],
): void {
  let regionLayer = g.select<SVGGElement>('.simulation-regions');
  if (!regions.length && regionLayer.empty()) return;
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

  const contentNode = regionLayer.node()?.parentElement;
  if (contentNode instanceof SVGGElement) shadeOutside(contentNode, regions.find(d => isFramed(d) && isHeldBody(d)));
  const byId = new Map(nodes.map(node => [String(node.id), node]));
  regionLayer
    .selectAll<SVGGElement, FactshiftRegion>('g.region-group')
    .data(regions, d => d.id)
    .join(
      enter => {
        const group = enter.append('g').classed('region-group', true);
        group.append('rect').classed('region-boundary', true);
        for (const part of ['region-shape', 'region-lip', 'region-brace region-brace-open', 'region-brace region-brace-close']) group.append('path').attr('class', part);
        group.append('rect').classed('region-tab', true);
        group.append('text').classed('region-title', true).attr('font-size', TAB_SIZE);
        group.append('rect').classed('region-fold-hit', true)
          .on('pointerenter pointerleave', function (event: PointerEvent) {
            const group = (this as SVGRectElement).parentElement as unknown as SVGGElement;
            group.toggleAttribute('data-near', event.type === 'pointerenter');
            const region = boundDatum<FactshiftRegion>(group);
            if (region) drawRegion(group, region, owners.get(group));
          });

        // Its lower right corner resizes it; let go, a line's container keeps
        // its new size and its parts settle into it (region-overrides.ts).
        // Two taps on the corner (or a double click) put it back.
        let resized = false;
        group.append('rect')
          .classed('region-resize', true)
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
        // and its parts follow it. On a held line's body, slow and quick part
        // ways (body-gestures.ts): a slow drag from a side edge moves that
        // side, and a quick flick is an act, its transient move taken back.
        let moved = false;
        let began: { at: number; x: number; y: number; box: Pick<FactshiftRegion, 'x' | 'y' | 'width' | 'height'>; zone: Zone } | null = null;
        group.call(
          drag<SVGGElement, FactshiftRegion>()
            // A region the map lays out stays where it is laid.
            .filter((event, d) => !d.fixed && !event.button)
            // The pointer itself, not the region's corner, so a touch knows which edge it began at.
            .subject((event) => ({ x: event.x, y: event.y }))
            .on('start', (event, d) => {
              moved = false;
              if (isHeldBody(d)) {
                const touch = event.sourceEvent?.touches?.[0] ?? event.sourceEvent;
                handOn('body', { x: touch?.clientX ?? 0, y: touch?.clientY ?? 0 }, `${d.fold?.word || '·'}{…}`, (event.sourceEvent?.target as Element | null)?.closest('g.region-group') ?? null);
              }
              began = { at: performance.now(), x: event.x, y: event.y, box: { x: d.x, y: d.y, width: d.width, height: d.height }, zone: isHeldBody(d) ? zoneOf(d, event.x, stageScale()) : 'inside' };
            })
            .on('drag', (event, d) => {
              moved = true;
              if (began?.zone === 'left') {
                const width = Math.max(MIN_W, d.width - event.dx);
                d.x += d.width - width;
                d.width = width;
                return;
              }
              if (began?.zone === 'right') {
                d.width = Math.max(MIN_W, d.width + event.dx);
                return;
              }
              d.x += event.dx;
              d.y += event.dy;
            })
            .on('end', function (event, d) {
              const start = began;
              began = null;
              if (!moved) return;
              // A finger that was one of a pinch's two leaves the body to the pinch (body-gestures.ts).
              if (start && (isPinching() || pinchedRecently())) {
                Object.assign(d, start.box);
                return;
              }
              if (start && isHeldBody(d)) {
                const dx = event.x - start.x;
                const dy = event.y - start.y;
                // How far the hand went on screen, whatever the camera's zoom.
                if (performance.now() - start.at < QUICK_MS && Math.hypot(dx, dy) * stageScale() >= FLICK_PX) {
                  Object.assign(d, start.box);
                  const tab = (this as SVGGElement).getBoundingClientRect();
                  flickBody(d, start.zone, dx, dy, { x: tab.left + 24, y: tab.top });
                  return;
                }
              }
              keepRegion(d);
            })
        );

        return group;
      },
      update => update,
      exit => exit.remove()
    )
    .each(function (d) { drawRegion(this, d, d.heldBy ? byId.get(d.heldBy) : undefined); });

  // Separate from the aria-hidden boundaries, below the live nodes.
  const data = displacedSeats(regions, byId);
  let seats = g.select<SVGGElement>('.body-seats');
  if (seats.empty()) {
    if (!data.length) return;
    seats = g.insert('g', '.simulation-nodes').classed('body-seats', true);
  }
  const labels = seats.selectAll<SVGGElement, BodySeat>('g.body-seat')
    .data(data, d => String(d.node.id))
    .join(enter => {
      const label = enter.append('g').classed('body-seat', true)
        .attr('role', 'button').attr('tabindex', 0)
        .on('pointerdown mousedown dblclick', event => event.stopPropagation())
        .on('click keydown', (event, d) => {
          if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) toggleNodeSelection(d.node);
        });
      label.append('rect').attr('rx', 6).attr('y', -12).attr('height', 24);
      label.append('text').attr('text-anchor', 'middle').attr('dy', '0.35em');
      return label;
    })
    .attr('transform', d => `translate(${d.x},${d.y})`)
    .attr('aria-label', d => `Select ${getNodeText(d.node)} in braces`)
    .attr('aria-pressed', d => String(Boolean(d.node.selected)));
  labels.select('rect').attr('x', d => -d.width / 2).attr('width', d => d.width);
  labels.select('text').text(d => clip(getNodeText(d.node), Math.floor((d.width - 8) / 7.5)));
}
