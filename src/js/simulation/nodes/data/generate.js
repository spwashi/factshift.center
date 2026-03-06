import {pushNode} from "./operate";
import {processNode} from "./process";
import { getSpwashiNodeParameters, getSpwashiParameters } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";

export const generateNodes = (n) => {
  const parameters = getSpwashiParameters();
  const nodeParameters = getSpwashiNodeParameters();
  const count = n || nodeParameters.count;
  const nodes = [...Array(count)].map(n => ({
    name:     parameters.defaultName,
    identity: Date.now() + Math.random(),
    text: {
      color: 'white'
    }
  }));
  pushNode(...nodes.map(processNode));
  reinitSpwashi();
  return nodes;
}
