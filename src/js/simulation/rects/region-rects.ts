import { drag, type Selection, type BaseType } from "d3";
import { forgetRegion, keepRegion } from "../../modes/spw/region-overrides";
import { FLICK_PX, QUICK_MS, flickBody, isHeldBody, zoneOf, type Zone } from "../../modes/spw/body-gestures";
import { handOn } from "../../ui/hand-on";
import { isPinching, pinchedRecently, stageScale } from "../pinch";
import { framedRegionId, onFramedRegion } from "../../modes/spw/tree-place";
import { boundDatum } from "../../util/bound-datum";
import { displacedSeats, type BodySeat } from "./body-seats";
import { toggleNodeSelection } from "../selection";
import { getNodeColor, getNodeText } from "../nodes/attr/colors";
import { clip } from "../../util/fit-text";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";

// The handle in a container's lower right corner that resizes it, and the
// smallest a container may be made.
const HANDLE = 24;
const MIN_W = 80;
const MIN_H = 60;
// Two taps on the corner within this put the container back.
const DOUBLE_TAP_MS = 320;
// A body is a well: a rim, a darker lip just inside it, and its name on a
// tab that sits across the rim in the chrome's own material (the corner
// boxes' dark ground, outline and monospace). It reads as a labelled tray,
// with no braces in its name (an image model reads an empty pair as a
// malformed permutation). Folded to its literal (brace-folds.ts), the well
// closes into a raised card and its tab says "as written".
const TAB_SIZE = 11;
const TAB_H = 18;
const TAB_INSET = 12;
const LIP = 3;
const isBody = (d: FactshiftRegion): boolean => /:definition$/.test(d.id) && !d.empty;
const isFramed = (d: FactshiftRegion): boolean => Boolean(d.id) && d.id === framedRegionId();

const NOT_BOUNDARY = ".region-lip, .region-tab, .region-fold-hit, .region-resize";

/** The region's own perimeter. A rect already on the canvas, from before this class existed, is claimed here too. */
function markBoundary(group: SVGGElement): void {
  if (group.querySelector(":scope > rect.region-boundary")) return;
  for (const rect of group.querySelectorAll<SVGRectElement>(":scope > rect")) {
    if (rect.matches(NOT_BOUNDARY)) continue;
    rect.classList.add("region-boundary");
    return;
  }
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
  const h = height - 17;
  const opening = `M${x + 12},${y - 12}h${w}q17 0 17 17v${h}q0 17 -17 17h-${w}q-17 0 -17 -17v-${h}q0 -17 17 -17Z`;
  const d = "M-50000,-50000H50000V50000H-50000Z" + opening;
  if (shade.getAttribute("d") !== d) shade.setAttribute("d", d);
}

/** Attention on one perimeter. Nested regions keep their own boundaries, and only the framed one is marked. */
function paintFramedBoundary(): void {
  if (typeof document === "undefined") return;
  const id = framedRegionId();
  let body: FactshiftRegion | undefined;
  document.querySelectorAll<SVGGElement>("g.region-group").forEach(group => {
    markBoundary(group);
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
const isScene = (d: FactshiftRegion): boolean => /:scene-region$/.test(d.id) && !d.empty;
const isConcept = (d: FactshiftRegion): boolean => /:concept-region$/.test(d.id) && !d.empty;
const isBinding = (d: FactshiftRegion): boolean => /:binding$/.test(d.id);
const isExpression = (d: FactshiftRegion): boolean => /:expression$/.test(d.id);
const isReading = (d: FactshiftRegion): boolean => /:reading$/.test(d.id);
const isUnread = (d: FactshiftRegion): boolean => /:rest$/.test(d.id);
const tabWidth = (d: FactshiftRegion): number => (isBody(d) ? d.title.length * TAB_SIZE * 0.62 + 16 : 0);
const showBraceShoulders = (d: FactshiftRegion): boolean => isBody(d) && !d.fold?.folded && !d.outline;
const braceMidY = (d: FactshiftRegion): number => d.y + d.height / 2 + 6;
// The tab is also where a tap folds the body and opens it again (file-map.ts):
// a band around it, at least the 24px a pointer target needs.
const FOLD_H = 26;
const foldX = (d: FactshiftRegion): number => d.x + TAB_INSET - 4;
const foldY = (d: FactshiftRegion): number => d.y - FOLD_H / 2;
const foldWidth = (d: FactshiftRegion): number => (d.fold ? tabWidth(d) + 8 : 0);
// A container's label, the body's tab, a scene's ( ), a set's [ ]: shown or
// hidden by this browser's reading (reading.ts, container labels).
const isContainerLabel = (d: FactshiftRegion): boolean => /:(definition|scene-region|items)$/.test(d.id);
const titleX = (d: FactshiftRegion): number => (isBody(d) ? d.x + TAB_INSET + 7 : d.x + 6);
const titleY = (d: FactshiftRegion): number => (isBody(d) ? d.y + TAB_SIZE * 0.35 : d.y + 14);
// When each container's corner was last tapped, by the container.
const lastTaps = new Map<string, number>();

type GroupSelection = Selection<SVGGElement, unknown, BaseType, unknown>;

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
  const owner = (d: FactshiftRegion) => isBody(d) && d.heldBy ? byId.get(d.heldBy) : undefined;
  regionLayer
    .selectAll<SVGGElement, FactshiftRegion>('g.region-group')
    .data(regions, d => d.id)
    .join(
      enter => {
        const group = enter.append('g')
          .classed('region-group', true)
          .classed('document-cell', d => d.id.startsWith('world-cell:'))
          .classed('document-head', d => d.id.startsWith('world-head:'))
          .classed('region-empty', d => Boolean(d.empty))
          .classed('region-outline', d => Boolean(d.outline))
          .classed('region-fixed', d => Boolean(d.fixed))
          .classed('region-framed', isFramed)
          .classed('region-folded', d => Boolean(d.fold?.folded))
          .classed('region-body', isBody)
          .classed('region-scene', isScene)
          .classed('region-concept', isConcept)
          .classed('region-binding', isBinding)
          .classed('region-expression', isExpression)
          .classed('region-reading', isReading)
          .classed('region-unread', isUnread)
          .classed('region-label', isContainerLabel);

        group.append('rect')
          .classed('region-boundary', true)
          .attr('x', d => d.x)
          .attr('y', d => d.y)
          .attr('width', d => d.width)
          .attr('height', d => d.height)
          .attr('fill', d => d.fill || 'none')
          .attr('stroke', d => d.stroke || 'var(--standard-outline, #f5deb3)')
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '6 3')
          .attr('rx', d => (isBody(d) ? 14 : isScene(d) ? 20 : isConcept(d) ? 6 : 0));

        // A body's lip, just inside its rim, its tab, and opening/closing Spw brace shoulders.
        group.append('rect')
          .classed('region-lip', true)
          .attr('x', d => d.x + LIP)
          .attr('y', d => d.y + LIP)
          .attr('width', d => (isBody(d) ? Math.max(0, d.width - 2 * LIP) : 0))
          .attr('height', d => (isBody(d) ? Math.max(0, d.height - 2 * LIP) : 0))
          .attr('rx', 11);
        group.append('text')
          .classed('region-brace', true)
          .classed('region-brace-open', true)
          .attr('x', d => d.x + 8)
          .attr('y', braceMidY)
          .text(d => (showBraceShoulders(d) ? '{' : ''));
        group.append('text')
          .classed('region-brace', true)
          .classed('region-brace-close', true)
          .attr('x', d => d.x + d.width - 8)
          .attr('y', braceMidY)
          .attr('text-anchor', 'end')
          .text(d => (showBraceShoulders(d) ? '}' : ''));
        group.append('rect')
          .classed('region-tab', true)
          .attr('x', d => d.x + TAB_INSET)
          .attr('y', d => d.y - TAB_H / 2)
          .attr('width', tabWidth)
          .attr('height', d => (isBody(d) ? TAB_H : 0))
          .attr('rx', TAB_H / 2);

        group.append('text')
          .classed('region-title', true)
          .attr('x', titleX)
          .attr('y', titleY)
          .attr('fill', 'var(--mainmenu-text-color, #f5deb3)')
          .attr('font-size', '11px')
          .attr('font-family', 'monospace')
          .text(d => d.title);

        group.append('rect')
          .classed('region-fold-hit', true)
          .attr('x', foldX)
          .attr('y', foldY)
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
      update => {
        update
          .classed('region-empty', d => Boolean(d.empty))
          .classed('region-outline', d => Boolean(d.outline))
          .classed('region-fixed', d => Boolean(d.fixed))
          .classed('region-framed', isFramed)
          .classed('region-folded', d => Boolean(d.fold?.folded))
          .classed('region-body', isBody)
          .classed('region-scene', isScene)
          .classed('region-concept', isConcept)
          .classed('region-binding', isBinding)
          .classed('region-expression', isExpression)
          .classed('region-reading', isReading)
          .classed('region-unread', isUnread)
          .classed('region-label', isContainerLabel);
        update.each(function () { markBoundary(this as SVGGElement); });
        // The rect keeps the region's latest appearance. Framing only adds a class, so taking that class off reveals these attributes without another tick.
        update.select(':scope > rect.region-boundary')
          .attr('x', d => d.x)
          .attr('y', d => d.y)
          .attr('width', d => d.width)
          .attr('height', d => d.height)
          .attr('fill', d => d.fill || 'none')
          .attr('stroke', d => d.stroke || 'var(--standard-outline, #f5deb3)')
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '6 3')
          .attr('rx', d => (isBody(d) ? 14 : isScene(d) ? 20 : isConcept(d) ? 6 : 0));

        update.select('.region-lip')
          .attr('x', d => d.x + LIP)
          .attr('y', d => d.y + LIP)
          .attr('width', d => (isBody(d) ? Math.max(0, d.width - 2 * LIP) : 0))
          .attr('height', d => (isBody(d) ? Math.max(0, d.height - 2 * LIP) : 0));
        update.select('.region-brace-open')
          .attr('x', d => d.x + 8)
          .attr('y', braceMidY)
          .text(d => (showBraceShoulders(d) ? '{' : ''));
        update.select('.region-brace-close')
          .attr('x', d => d.x + d.width - 8)
          .attr('y', braceMidY)
          .text(d => (showBraceShoulders(d) ? '}' : ''));
        update.select('.region-tab')
          .attr('x', d => d.x + TAB_INSET)
          .attr('y', d => d.y - TAB_H / 2)
          .attr('width', tabWidth)
          .attr('height', d => (isBody(d) ? TAB_H : 0));

        update.select('text.region-title')
          .attr('x', titleX)
          .attr('y', titleY)
          .text(d => d.title);

        update.select('.region-fold-hit')
          .attr('x', foldX)
          .attr('y', foldY)
          .attr('width', foldWidth)
          .attr('height', d => (d.fold ? FOLD_H : 0));

        update.select('.region-resize')
          .attr('x', d => d.x + d.width - HANDLE)
          .attr('y', d => d.y + d.height - HANDLE);

        return update;
      },
      exit => exit.remove()
    )
    .classed('owned-body', d => Boolean(owner(d)))
    .classed('owner-selected', d => Boolean(owner(d)?.selected))
    .style('--owner-color', d => {
      const node = owner(d);
      return node ? node.color || getNodeColor(node) : null;
    });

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
