import { initEdgeField } from "./simulation/edges/edge-field";
import {initFocalSquare} from "./ui/focal-point";
import {initH1} from "./ui/h1";
import { initTitleLayout } from "./ui/title-layout";
import { initFrameRefresh } from "./ui/frame-refresh";
import { initHashGestures } from "./ui/hash-gestures";
import { initConceptHistory } from "./ui/concept-history";
import { getHeldLine, setHeldLine } from "./modes/spw/held-line";
import { initSpwInterpret } from "./modes/spw/spw-interpret";
import { initSpwTalk } from "./modes/spw/spw-talk";
import { initArrival } from "./ui/arrival";
import { initCanvasEdge } from "./ui/canvas-edge";
import { initLookTray } from "./ui/look-tray";
import { initQuilt } from "./simulation/quilt";
import { initRaked } from "./simulation/raked";
import { initPicturesIn } from "./ui/picture-in";
import { initDress } from "./ui/dress";
import { initReading } from "./modes/spw/reading";
import { initCanvasSettings } from "./ui/canvas-settings";
import {initUi} from "./init/ui";
import {initRoot} from "./init/root";
import {initSvgEvents} from "./simulation/events";
import {simulationElements} from "./simulation/basic";
import {initParameters} from "./init/parameters/init";
import {initParameterKey, loadParameters} from "./init/parameters/read";
import {initSite} from "./init/site";
import {initAnalytics} from "./meta/analytics";
import {ensureSpwashiInterface} from "./spwashi/interface";
import { getSpwashiInitialMode } from "./spwashi/navigation";
import {initWebSocketContainer} from "./ui/websocket-container";
import {initTimelineControls} from "./ui/timeline-controls";

const versions = {
  'v0.0.1': {
    assetPath: 'v0.0.1',
  },
  'v0.0.2': {
    assetPath: 'v0.0.2-alpha'
  }
} as const

type ServiceWorkerVersion = keyof typeof versions;

async function registerServiceWorker(
  version: ServiceWorkerVersion = 'v0.0.2',
): Promise<void> {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  const {assetPath} = versions[version];

  try {
    const registration = await navigator.serviceWorker.register(`/${assetPath}/service-worker.js`);
    console.log('Service Worker registered with scope:', registration.scope);
  } catch (e) {
    console.log('Service Worker registration failed:', e);
  }
}

export async function app(): Promise<void> {
  const serviceWorkerRegistered = registerServiceWorker();

  const spwashi = ensureSpwashiInterface();
  try {
    const {installWorkbench} = await import("../ts/spw/workbench-adapter");
    installWorkbench(spwashi);
  } catch (error) {
    console.warn('Workbench adapter unavailable:', error);
  }

  const initialSearch = new URLSearchParams(window.location.search);
  initAnalytics();
  initParameters();
  initParameterKey(initialSearch);
  initRoot();
  initSite();

  // initialize context-sensitive parameters
  loadParameters(initialSearch);

  // primary interactive elements
  initSvgEvents(simulationElements.svg);
  initFocalSquare();
  initH1();
  const title = document.querySelector<HTMLElement>('h1');
  if (title) initTitleLayout(title);
  initFrameRefresh();
  initEdgeField();
  // How this browser reads the line: brace labels, particles, nested forces (reading.ts).
  initReading();
  // The canvas's edge, and what has left the line behind it (canvas-edge.ts).
  initCanvasEdge();
  initQuilt();
  // What an empty table offers (arrival.ts), and the lines that go around it.
  initArrival();
  initRaked();
  // The table, its frame and its type, picked at the corner (look-tray.ts).
  initLookTray();
  initPicturesIn();
  initDress();
  // Kept `.spw` settings expression/document (`factshift.settings`) and device-class redraws.
  initCanvasSettings();
  initHashGestures();
  // Back and forward walk the concepts held this visit; a swipe in from either edge steps them.
  initConceptHistory(getHeldLine, (line) => setHeldLine(line, { address: false, step: true }));
  initSpwInterpret();

  // progressive enhancement
  initUi(getSpwashiInitialMode());
  // The thread of lines held, files loaded and scripts linked here (spw-talk.ts).
  initSpwTalk();
  initWebSocketContainer();
  initTimelineControls();

  await serviceWorkerRegistered;

  setTimeout(() => {
    console.log('app is ready');
  }, 1000);
}
