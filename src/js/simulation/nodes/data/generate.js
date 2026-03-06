import {pushNode} from "./operate";
import {processNode} from "./process";
import { getSpwashiNodeParameters, getSpwashiParameters } from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";

export const generateNodes = (n) => {
  const spwashi = getSpwashiState();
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
  spwashi.reinit();
  return nodes;
}
