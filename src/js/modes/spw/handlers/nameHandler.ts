import {setNodeHash} from "../../../simulation/nodes/data/process";
import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwHandler} from "../types";

type NodeNamingOption = (node: FactshiftSimulationNode, index: number) => string | undefined;

export const nameHandler: SpwHandler = {
  regex:   /^name=(.+)/,
  handler: (sideEffects, value) => {
    const choice        = value;
    const nodes         = getAllNodes();
    const namingOptions: Record<string, NodeNamingOption> = {
      "identity":   node => node.identity,
      "name":       node => (node.private?.name as string | undefined) || node.name,
      "url":        node => node.url,
      "hash":       node => setNodeHash(node),
      "pos":        (_node, i) => `${i}`,
      "r":          node => `${node.r}`,
      "c":          node => `${node.colorindex}`,
      "colorindex": node => `${node.colorindex}`,
    };
    const naming        = namingOptions[choice];
    if (!naming) return;
    nodes.forEach((node, i) => {
      node.private ??= {};
      node.private.name = (node.private.name as string | undefined) || node.name;
      node.name         = naming(node, i) || node.name;
    });
    sideEffects.physicsChange = true;
  }
};
