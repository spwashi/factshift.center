import {pushLink} from "./pushLink";
import { getSpwashiLinkParameters, getSpwashiParameters } from "../../../spwashi/parameters";
import { getSpwashiNode } from "../../../spwashi/simulation-state";
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../../ts/types/global";

type SpwPartItem = string | { identity?: string } | null | undefined;
type SpwParts = {
  head?: SpwPartItem | SpwPartItem[]
  body?: SpwPartItem | SpwPartItem[]
  tail?: SpwPartItem | SpwPartItem[]
};

function getPartIdentities(part: SpwPartItem | SpwPartItem[]): string[] {
  const items = Array.isArray(part) ? part : [part];

  return items.flatMap((item) => {
    if (typeof item === "string") {
      return [item];
    }
    if (item && typeof item.identity === "string") {
      return [item.identity];
    }
    return [];
  });
}

export function linkBySpwParts(
  nodesFromSpw: FactshiftSimulationNode[],
): FactshiftSimulationLink[] {
  const linkParameters = getSpwashiLinkParameters();
  const parameters = getSpwashiParameters();
  const links: FactshiftSimulationLink[] = [];
  const linkStrength = linkParameters.strength ?? 1;
  let hasError       = false;
  for (const targetNode of nodesFromSpw) {
    if (!(targetNode.identity && targetNode.parts)) continue;

    const {head, body, tail} = targetNode.parts as SpwParts;

    const items = [head, body, tail].flatMap(getPartIdentities);
    items.forEach(item => {
      const toggle = !!parameters.perspective;
      const sourceNode = getSpwashiNode(
        item,
        toggle ? targetNode.colorindex : undefined
      );
      if (!sourceNode || sourceNode.id === undefined || targetNode.id === undefined) {
        hasError = true;
        return;
      }

      let bondStrength = 1;

      switch (sourceNode.kind?.trim()) {
        case 'operator + delimiter + essential.open':
        case 'operator + delimiter + essential.close':
          bondStrength = 5;
          break;
        case 'operator + delimiter + locational.open':
        case 'operator + delimiter + locational.close':
          bondStrength = 5;
          break;
        case 'operator + delimiter + conceptual.open':
        case 'operator + delimiter + conceptual.close':
          bondStrength = 5;
          break;
      }
      switch (targetNode.kind?.trim()) {
        case 'phrasal':
          bondStrength = 7;
          break;
      }

      const strength = linkStrength * bondStrength;
      const link     = {
        source:   sourceNode.id,
        target:   targetNode.id,
        strength: strength
      };
      pushLink(links, link);
    })
  }
  if (hasError) {
    console.error(nodesFromSpw);
  }
  return links;
}
