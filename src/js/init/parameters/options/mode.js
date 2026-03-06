import { ensureSpwashiInterface } from "../../../spwashi/interface";
import {setDocumentMode} from "../../../modes";

export function mode(searchParameters) {
  const spwashi = ensureSpwashiInterface();
  let mode;
  if (searchParameters.has('mode')) {
    mode = searchParameters.get('mode');
    setTimeout(() => setDocumentMode(mode, false), 500)
  }
  spwashi.initialMode = mode || spwashi.initialMode;
  return ['mode', mode];
}
