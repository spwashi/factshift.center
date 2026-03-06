import {pushNode} from "./operate";
import { getSpwashiParameters } from "../../../spwashi/parameters";

const id = 'center';

let centerNode = null;

export function initCenterNode() {
  const parameters = getSpwashiParameters();
  centerNode = centerNode || {
    identity:        id,
    r:               0,
    collisionRadius: 100,
    x:               parameters.width / 2,
    y:               parameters.height / 2,
  };

  pushNode(centerNode);
  return id;
}
