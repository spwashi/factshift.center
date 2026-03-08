import {pushNode} from "./operate";
import { getSpwashiParameters } from "../../../spwashi/parameters";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

const id = 'center';

let centerNode: FactshiftSimulationNode | null = null;

export function initCenterNode(): string {
  const parameters = getSpwashiParameters();
  centerNode = centerNode || {
    identity:        id,
    r:               0,
    collisionRadius: 100,
    x:               (parameters.width ?? window.innerWidth) / 2,
    y:               (parameters.height ?? window.innerHeight) / 2,
  };

  pushNode(centerNode);
  return id;
}
