import {setDocumentMode} from "../../../modes";
import {
  getSpwashiInitialMode,
  setSpwashiInitialMode,
} from "../../../spwashi/navigation";

export function mode(searchParameters) {
  let mode;
  if (searchParameters.has('mode')) {
    mode = searchParameters.get('mode');
    setTimeout(() => setDocumentMode(mode, false), 500)
  }
  setSpwashiInitialMode(mode || getSpwashiInitialMode());
  return ['mode', mode];
}
