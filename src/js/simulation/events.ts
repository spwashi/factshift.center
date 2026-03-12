import { drag, zoom } from "d3";

import type { FactshiftSimulationNode } from "../../ts/types/global";

import { assignSpwashiState, ensureSpwashiInterface } from "../spwashi/interface";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { forEachNode } from "./nodes/data/operate";
import { logMainEvent } from "./nodes/handling/log";
import { simulationElements, type SimulationElements } from "./basic";
import {
  beginRectSelection,
  updateRectSelection,
  finishRectSelection,
  beginGroupDrag,
  updateGroupDrag,
  endGroupDrag,
  hitTestSelected,
  getSelectedNodes,
  svgPoint,
} from "./selection";
import { quickAddNode } from "./sketch";

const nodeG_offset = {x: 0, y: 0};
const nodeG_transform = {x: 0, y: 0};

// ── rectangle selection + group drag (Alt+drag or bare drag in select mode) ──
// Works in ALL modes — Alt+mousedown starts a selection marquee.
// When selected nodes exist, Alt+click on one starts group drag.

type Interaction = 'idle' | 'selecting' | 'group-dragging';
let interaction: Interaction = 'idle';

function initSelectionEvents(svg: SimulationElements["svg"]): void {
  const svgEl = svg.node()!;

  // Double-click on SVG background → create node at position
  svgEl.addEventListener('dblclick', (e: MouseEvent) => {
    // ignore if clicking on a node element
    const target = e.target as Element;
    if (target.closest('g.node-group')) return;

    const pt = svgPoint(svgEl, e.clientX, e.clientY);
    quickAddNode(pt.x, pt.y);
    logMainEvent('sketch:add-node');
  });

  // Use native listeners so they fire regardless of D3 zoom/drag
  svgEl.addEventListener('mousedown', (e: MouseEvent) => {
    if (!e.altKey) return;
    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    // Alt+click on a selected node → group drag
    if (getSelectedNodes().length > 0 && hitTestSelected(svgEl, e)) {
      interaction = 'group-dragging';
      beginGroupDrag(e, svgEl);
      logMainEvent('group-drag:start');
      return;
    }

    // Alt+drag on empty → rectangle selection
    interaction = 'selecting';
    beginRectSelection(svgEl, e);
    logMainEvent('rect-select:start');
  }, true); // capture phase so it fires before D3

  window.addEventListener('mousemove', (e: MouseEvent) => {
    if (interaction === 'selecting') {
      updateRectSelection(svgEl, e);
    } else if (interaction === 'group-dragging') {
      updateGroupDrag(e, svgEl);
    }
  });

  window.addEventListener('mouseup', (e: MouseEvent) => {
    if (interaction === 'selecting') {
      finishRectSelection(svgEl, e);
      logMainEvent('rect-select:end');
    } else if (interaction === 'group-dragging') {
      endGroupDrag(e);
      logMainEvent('group-drag:end');
    }
    interaction = 'idle';
  });
}

export function initSvgEvents(svg: SimulationElements["svg"]): void {
  const spwashi = ensureSpwashiInterface();

  // Always enable rectangle selection (Alt+drag)
  initSelectionEvents(svg);

  if (spwashi.parameters.canzoom) {
    svg
      .call(zoom<SVGSVGElement, unknown>()
              .filter((e) => !e.altKey) // let Alt events pass through for selection
              .on("zoom", e => {
                const factor = (e.transform.k - 1) * 10;
                assignSpwashiState({ zoomTransform: { k: factor } });
                if ((e.sourceEvent as MouseEvent | undefined)?.shiftKey) {
                  spwashi.parameters.forces._charge =
                    spwashi.parameters.forces._charge || spwashi.parameters.forces.charge;
                  spwashi.parameters.forces.charge =
                    (spwashi.parameters.forces._charge ?? 0) * factor;
                  reinitSpwashi();
                } else {
                  forEachNode((node: FactshiftSimulationNode) => {
                    node.private ??= {};
                    node.private._r = node.private._r || node.r || 0;
                    node.r = node.private._r * e.transform.k;
                  })
                }
              })
      )
      .on("dblclick.zoom", null)
  } else if (spwashi.parameters.canpan) {
    svg
      .call(drag<SVGSVGElement, unknown>()
              .on('start', (e) => {
                svg.attr("cursor", "grabbing");
                nodeG_offset.x = e.x;
                nodeG_offset.y = e.y;
              })
              .on('drag', (e) => {
                const dx = nodeG_offset.x - e.x;
                const dy = nodeG_offset.y - e.y;

                nodeG_transform.x += dx / 10;
                nodeG_transform.y += dy / 10;

                simulationElements.nodesWrapper.attr("transform", `translate(${nodeG_transform.x}, ${nodeG_transform.y})`);
                simulationElements.edgesWrapper.attr("transform", `translate(${nodeG_transform.x}, ${nodeG_transform.y})`);
              })
              .on('end', (e) => {
                svg.attr("cursor", "grab");
                nodeG_offset.x = e.x;
                nodeG_offset.y = e.y;
              })
      )
  }
}
