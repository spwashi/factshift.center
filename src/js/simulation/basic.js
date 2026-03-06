import {select} from "d3";
import { getSpwashiParameters } from "../spwashi/parameters";

function initSvg() {
  const svg    = select("svg#simulation");
  const g      = svg.select('g.simulation-content');
  const rectsG = g.select('g.rects');
  const edges  = g.select('g.edges');
  const nodes  = g.select('g.nodes');

  return {
    svg,
    wrapper:      g,
    edgesWrapper: edges,
    nodesWrapper: nodes
  };
}

export function initSvgProperties(svg) {
  const parameters = getSpwashiParameters();
  const width  = parameters.width;
  const height = parameters.height;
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
