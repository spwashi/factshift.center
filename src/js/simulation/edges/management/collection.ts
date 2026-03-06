import type { FactshiftSimulationLink } from "../../../../ts/types/global";
import { ensureSpwashiInterface } from "../../../spwashi/interface";

export function getLinkCollection(): FactshiftSimulationLink[] {
  const spwashi = ensureSpwashiInterface();
  spwashi.links ??= [];
  return spwashi.links;
}

export function setLinkCollection(links: FactshiftSimulationLink[]): FactshiftSimulationLink[] {
  ensureSpwashiInterface().links = links;
  return links;
}

export function forEachLinkCollection(
  fn: (
    link: FactshiftSimulationLink,
    index: number,
    links: FactshiftSimulationLink[],
  ) => void,
): void {
  getLinkCollection().forEach(fn);
}

export function mapLinkCollection<T>(
  fn: (
    link: FactshiftSimulationLink,
    index: number,
    links: FactshiftSimulationLink[],
  ) => T,
): T[] {
  return getLinkCollection().map(fn);
}
