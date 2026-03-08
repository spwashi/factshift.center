import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwHandler} from "../types";

type NodeSorter = (a: FactshiftSimulationNode, b: FactshiftSimulationNode) => number;

export const sortHandler: SpwHandler = {
  regex:   /^sort=(.+)/,
  handler: (sideEffects, value) => {
    const choice  = value;
    const nodes   = getAllNodes();
    const options: Record<string, NodeSorter> = {
      "pos":      (a, b) => (+a.index!) - (+b.index!),
      "pos+":     (a, b) => (+a.index!) - (+b.index!),
      "pos-":     (a, b) => (+b.index!) - (+a.index!),
      "name":     (a, b) => (a.name ?? '').localeCompare(b.name ?? ''),
      "name+":    (a, b) => (a.name ?? '').localeCompare(b.name ?? ''),
      "name-":    (a, b) => (b.name ?? '').localeCompare(a.name ?? ''),
      "r":        (a, b) => (a.r ?? 0) - (b.r ?? 0),
      "r+":       (a, b) => (a.r ?? 0) - (b.r ?? 0),
      "r-":       (a, b) => (b.r ?? 0) - (a.r ?? 0),
      "cluster":  (a, b) => Number(a.colorindex ?? 0) - Number(b.colorindex ?? 0),
      "cluster-": (a, b) => Number(a.colorindex ?? 0) - Number(b.colorindex ?? 0),
      "cluster+": (a, b) => Number(b.colorindex ?? 0) - Number(a.colorindex ?? 0),
      "z":        (a, b) => (a.z ?? 0) - (b.z ?? 0),
      "z+":       (a, b) => (a.z ?? 0) - (b.z ?? 0),
      "z-":       (a, b) => (b.z ?? 0) - (a.z ?? 0),
    };
    const sort    = options[choice];
    if (!sort) return;
    nodes.sort(sort);
    sideEffects.physicsChange = true;
  }
};
