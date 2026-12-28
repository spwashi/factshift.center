import {getNextUrlSearchParams} from "../../../util/next-url";
import {setSpwashiItem} from "../../../spwashi/storage";

const INTERFACE_KEYS = [
  'factshift.drag',
  'factshift.feel-parameters',
  'factshift.folds',
  'factshift.gestures.found',
  'factshift.hand',
  'factshift.landmarks-taught',
  'factshift.lens',
  'factshift.names',
  'factshift.pinch',
  'factshift.reference-timing',
  'factshift.settings',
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
  'factshift.contours',
  'factshift.saved-at',
];

/** Stratum S4 (instrument habits): forget view, settings, pinch, and interaction choices while keeping concepts and page saves. */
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

function getNextHref(nextParams: URLSearchParams, keepSpw64 = true): string {
  const url = new URL(window.location.href);
  url.search = nextParams.toString();
  if (!keepSpw64 || !url.hash.startsWith('#spw64=')) url.hash = '';
  return url.href;
}

/** Stratum S4: reset all instrument habits & look while preserving the held expression (`?spw=` / `#spw64=`). */
export function resetInterface() {
  clearInterfacePreferences();
  const nextParams     = getNextUrlSearchParams();
  window.location.href = getNextHref(nextParams, true);
}

/** Stratum S3 (authored corpus): clear threads, recent lines, comparisons, .spw tree, and held prompt without touching page node saves or habits. */
export function clearCachedDocuments(): void {
  try {
    DOCUMENT_KEYS.forEach(key => window.localStorage.removeItem(key));
    setSpwashiItem('parameters.spw-parse-field', '');
  } catch {
    return;
  }
  // Strip `?spw=` and `#spw64=` on reload so the cleared expression does not immediately re-seed the thread.
  const url = new URL(window.location.href);
  url.searchParams.delete('spw');
  if (url.hash.startsWith('#spw64=')) url.hash = '';
  window.location.href = url.href;
}
