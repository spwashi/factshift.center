import { drag, zoom } from "d3";

import type { FactshiftRect, FactshiftSimulationNode } from "../../ts/types/global";

import { assignSpwashiState, ensureSpwashiInterface } from "../spwashi/interface";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { forEachNode } from "./nodes/data/operate";
import { logMainEvent } from "./nodes/handling/log";
import { selectNodesInRect } from "./nodes/data/selectors/multiple";
import { simulationElements, type SimulationElements } from "./basic";

const nodeG_offset = {x: 0, y: 0};
const nodeG_transform = {x: 0, y: 0};

function getNodeRange(
  nodes: FactshiftSimulationNode[],
  key: "x" | "y",
): [number, number] | null {
  if (nodes.length === 0) {
    return null;
  }

  const values = nodes.map(node => node[key] ?? 0);
  return [Math.min(...values), Math.max(...values)];
}

function removeSelectionRect(
  rect: FactshiftRect | null,
  rects: FactshiftRect[],
): void {
  if (!rect) {
    return;
  }

  const index = rects.indexOf(rect);
  if (index !== -1) {
    rects.splice(index, 1);
  }
}

export function initSvgEvents(svg: SimulationElements["svg"]): void {
  const spwashi = ensureSpwashiInterface();

  if (spwashi.parameters.canzoom) {
    svg
      .call(zoom<SVGSVGElement, unknown>()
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
  } else {
    let rect: FactshiftRect | null = null;
    svg
      .on('mousedown', (e) => {
        rect = {
          title: "Selection",
          x: e.offsetX,
          y: e.offsetY,
          calc: d => d,
          width: 1,
          height: 1,
        };
        spwashi.rects.push(rect);
        logMainEvent('mousedown:' + e.y + ' ' + e.x);
      })
      .on('mousemove', (e) => {
        if (!rect) return;
        rect.width = e.offsetX - rect.x;
        rect.height = e.offsetY - rect.y;
      })
      .on('mouseup', (e) => {
        if (!rect) {
          return;
        }

        const nodes      = selectNodesInRect(rect);
        const xRange = getNodeRange(nodes, "x");
        const yRange = getNodeRange(nodes, "y");

        if (!xRange || !yRange) {
          removeSelectionRect(rect, spwashi.rects);
          rect = null;
          logMainEvent('mouseup:' + e.y + ' ' + e.x);
          return;
        }

        const xIncrement = (xRange[1] - xRange[0]) / nodes.length;
        const yIncrement = (yRange[1] - yRange[0]) / nodes.length;
        logMainEvent(xRange + ' ' + yRange)
        nodes.forEach((node, i) => {
          node.fx = xRange[0] + (xIncrement * i);
          node.fy = yRange[0] + (yIncrement * i);
          node.charge = -1000;
        });
        removeSelectionRect(rect, spwashi.rects);
        reinitSpwashi();
        rect = null;
        logMainEvent('mouseup:' + e.y + ' ' + e.x);
      });
  }
}
