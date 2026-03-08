import {pushNode} from "../../../simulation/nodes/data/operate";
import { getSpwashiParameters } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";
import { setSpwashiItem } from "../../../spwashi/storage";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

const helpText = [
  'thoughts are nodes',
  'text can be linked'
];

export function pushHelpTopics(yPos?: number): void {
  const topics: FactshiftSimulationNode[] = [
    {
      id:          'help--home',
      name:        'home',
      description: 'go to home page',
      r:           30,
      url:         '/'
    },
  ]
  pushNode(...topics.map(node => {
    node.fy = yPos;
    return node;
  }));
  reinitSpwashi();
}

export function runHelpCommand(sideEffects: SpwSideEffects): void {
  const parameters = getSpwashiParameters();
  const startX = parameters.startPos?.x ?? window.innerWidth / 2;
  const startY = parameters.startPos?.y ?? window.innerHeight / 2;
  setSpwashiItem('help', helpText.join('\n'), 'focal.root');
  const helpNode: FactshiftSimulationNode = {
    fx:              startX,
    fy:              startY,
    id:              'help',
    name:            'help',
    kind:            '__help',
    r:               30,
    collisionRadius: 100,
    charge:          -100,
    url:             '/help',
    callbacks:       {
      click(_event, node) {
        node.fx = undefined;
        node.fy = undefined;
        pushHelpTopics(node.y);
      }
    }
  };
  pushNode(helpNode);
  sideEffects.physicsChange = true;
}
