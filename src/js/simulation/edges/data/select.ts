import { getLinkCollection } from "../management/collection";
import type { FactshiftSimulationLink } from "../../../../ts/types/global";

export function getAllLinks(): FactshiftSimulationLink[] {
  return getLinkCollection();
}
