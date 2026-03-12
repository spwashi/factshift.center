import { select, type Selection } from "d3";
import type { BaseType } from "d3";

import { getSpwashiParameters } from "../spwashi/parameters";

type SvgSelection = Selection<SVGSVGElement, unknown, any, any>;
type GroupSelection = Selection<SVGGElement, unknown, BaseType, unknown>;

export interface SimulationElements {
  svg: SvgSelection
  wrapper: GroupSelection
  edgesWrapper: GroupSelection
  nodesWrapper: GroupSelection
}

function initSvg(): SimulationElements {
  const svg = select<SVGSVGElement, unknown>("svg#simulation");
  const g = svg.select<SVGGElement>("g.simulation-content");
  const edges = g.select<SVGGElement>("g.simulation-edges");
  const nodes = g.select<SVGGElement>("g.simulation-nodes");

  return {
    svg,
    wrapper: g,
    edgesWrapper: edges,
    nodesWrapper: nodes,
  };
}

export function initSvgProperties(svg: SvgSelection): void {
  const parameters = getSpwashiParameters();
  const width = parameters.width ?? 0;
  const height = parameters.height ?? 0;
  svg
    .attr('width', width)
    .attr('height', height)
    .attr("preserveAspectRatio", "xMinYMin meet");
  const pageWidth = document.documentElement.clientWidth;
  const pageHeight = document.documentElement.clientHeight;
  const offsetX = (pageWidth - width) / 2;
  const offsetY = (pageHeight - height) / 2;
  document.documentElement.style.setProperty('--page-margin-y', offsetY + 'px');
  document.documentElement.style.setProperty('--page-margin-x', offsetX + 'px');
}

export const simulationElements = initSvg();
