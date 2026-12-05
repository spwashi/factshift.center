import {getNextUrlSearchParams} from "../../../util/next-url";

const INTERFACE_KEYS = [
  'factshift.drag',
  'factshift.feel-parameters',
  'factshift.folds',
  'factshift.gestures.found',
  'factshift.hand',
  'factshift.landmarks-taught',
  'factshift.lens',
  'factshift.names',
  'factshift.reference-timing',
  'factshift.spw-trace',
  'factshift.stage-mark',
  'factshift.tap',
  'factshift.tie',
  'factshift.title',
];

const DOCUMENT_KEYS = [
  'factshift.lines',
  'factshift.kept',
  'factshift.spw-tree.v1',
  'factshift.talk',
];

/** Forget view and interaction choices while keeping the person's concepts and frames. */
export function clearInterfacePreferences(): void {
  try {
    INTERFACE_KEYS.forEach(key => window.localStorage.removeItem(key));
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith('factshift.menu.') || key?.startsWith('factshift.reading.')) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // A private window may refuse storage; the in-memory interface still resets on reload.
  }
}

function getNextHref(nextParams: URLSearchParams): string {
  const href = window.location.href.split('?')[0];
  return `${href}?${nextParams.toString()}`;
}

export function resetInterface() {
  clearInterfacePreferences();
  const nextParams     = getNextUrlSearchParams();
  window.location.href = getNextHref(nextParams);
}

/** Remove document navigation memory without touching node cache or kept graph frames. */
export function clearCachedDocuments(): void {
  try {
    DOCUMENT_KEYS.forEach(key => window.localStorage.removeItem(key));
  } catch {
    return;
  }
  window.location.reload();
}
