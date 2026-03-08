import {getAllNodes}     from "../../../simulation/nodes/data/selectors/multiple";
import {pushNode}        from "../../../simulation/nodes/data/operate";
import {appendLinks}     from "../../../simulation/edges/management/index";
import {processNode}     from "../../../simulation/nodes/data/process";
import {processSpwInput} from "../process-spw-input";
import { getSpwashiParameters } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";
import type {FactshiftSimulationLink, FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

const groupNodeMap: Record<string, FactshiftSimulationNode> = {};

function getGroupNode(
  group: string,
  searchDict: Record<string, FactshiftSimulationNode>,
): FactshiftSimulationNode {
  if (searchDict[group]) return searchDict[group];
  const groupNode: FactshiftSimulationNode = {
    identity: 'group:' + group,
    kind:     '__group',
    name:     group,
    r:        30,
    text:     {
      fontSize: 30,
      color:    'white',
    },
    charge:   100,
  };
  searchDict[group] = groupNode;
  return groupNode;
}

export function runGroupCommand(sideEffects: SpwSideEffects): void {
  const parameters = getSpwashiParameters();
  const width         = parameters.width ?? window.innerWidth;
  const height        = parameters.height ?? window.innerHeight;
  const gridColumnMax = 5;
  const gridRowMax    = 5;

  const nodes  = getAllNodes();
  const groups = nodes.reduce<Record<string, FactshiftSimulationNode[]>>((acc, node) => {
    const group = String(node.colorindex ?? 0);
    acc[group]  = acc[group] || [];
    acc[group].push(node);
    return acc;
  }, {});

  const widthSlice = width / Math.min(gridColumnMax, Object.keys(groups).length);
  const rowCount   = Math.ceil(Object.keys(groups).length / gridColumnMax);
  const groupNodes = Object.entries(groups).map(([group], i) => {
    const groupNode = getGroupNode(group, groupNodeMap);

    const x = (i % gridColumnMax) * widthSlice + widthSlice / 2;
    const y = (height / rowCount) * Math.floor(i / gridColumnMax) + height / rowCount / 2
    Object.assign(groupNode, {
      fx:         x,
      fy:         y,
      colorindex: +group,
    });

    return groupNode;
  });
  const processedGroupNodes = groupNodes.map((node, index) => processNode(node, nodes.length + index));
  pushNode(...processedGroupNodes);
  sideEffects.nodesImpacted.push(...groupNodes);
  reinitSpwashi();
  nodes.forEach(node => {
    const groupNode = groupNodeMap[String(node.colorindex ?? 0)];
    if (node === groupNode) return;
    if (groupNode) {
      node.x = groupNode.x;
      node.y = groupNode.y;
      const link: FactshiftSimulationLink = {
        source:   groupNode.identity ?? groupNode,
        target:   node,
        strength: .5
      };
      appendLinks(link);
    }
  });
  sideEffects.physicsChange = true;
}
