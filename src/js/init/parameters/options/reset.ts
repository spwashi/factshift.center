import { clearInterfacePreferences } from "../../hotkeys/handlers/reset-interface";

export function reset(searchParameters: URLSearchParams) {
  if (searchParameters.has('reset')) {
    clearInterfacePreferences();
  }
  return ['reset', false]
}
