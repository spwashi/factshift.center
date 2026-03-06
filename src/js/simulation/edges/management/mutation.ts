import {
  getLinkCollection,
  setLinkCollection,
} from "./collection";
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../../ts/types/global";

export function replaceLinkCollection(
  links: FactshiftSimulationLink[],
): FactshiftSimulationLink[] {
  return setLinkCollection(links);
}

export function appendLinks(...newLinks: FactshiftSimulationLink[]): FactshiftSimulationLink[] {
  const currentLinks = getLinkCollection();
  currentLinks.push(...newLinks);
  return currentLinks;
}

export function clearLinkCollection(): FactshiftSimulationLink[] {
  return setLinkCollection([]);
}

export function filterLinkCollection(
  filter: (
    link: FactshiftSimulationLink,
    index: number,
    links: FactshiftSimulationLink[],
  ) => boolean,
): FactshiftSimulationLink[] {
  const filteredLinks = getLinkCollection().filter(filter);
  return setLinkCollection(filteredLinks);
}

export function removeLinksForNode(
  node: FactshiftSimulationNode,
): FactshiftSimulationLink[] {
  return filterLinkCollection(link => link.source !== node && link.target !== node);
}

function includesNode(
  nodes: FactshiftSimulationNode[],
  candidate: FactshiftSimulationLink["source"] | FactshiftSimulationLink["target"],
): candidate is FactshiftSimulationNode {
  return nodes.includes(candidate as FactshiftSimulationNode);
}

export function retainLinksForNodes(
  nodes: FactshiftSimulationNode[],
): FactshiftSimulationLink[] {
  return filterLinkCollection(
    link => includesNode(nodes, link.source) && includesNode(nodes, link.target),
  );
}
