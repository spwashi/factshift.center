import {setDocumentMode} from "../../../modes";
import {
  getSpwashiInitialMode,
  setSpwashiInitialMode,
} from "../../../spwashi/navigation";

export function mode(searchParameters: URLSearchParams) {
  let resolvedMode: string | null = null;
  if (searchParameters.has('mode')) {
    resolvedMode = searchParameters.get('mode');
    if (resolvedMode !== null) {
      setTimeout(() => setDocumentMode(resolvedMode, false), 500);
    }
  }
  setSpwashiInitialMode(resolvedMode || getSpwashiInitialMode());
  return ['mode', resolvedMode];
}
