import { initDocumentMousedown } from "./initDocumentMousedown";
import { initFocalSquare, restFocalPoint } from "../../ui/focal-point";
import { syncFocalActions } from "../../ui/focal-actions";
import { onReflexModeStart } from "../../modes/reflex/mode-reflex";
import { onColorModeStart } from "../../modes/dataindex/mode-dataindex";
import { showSpwPrint } from "../../modes/spw/line-format";
import {
  invokeSpwashiCallback,
  resetSpwashiArrowCallbacks,
} from "../../spwashi/callbacks";
import { assignSpwashiNavigation } from "../../spwashi/navigation";
import { setSpwashiItem } from "../../spwashi/storage";
import { clearAsked } from "../../simulation/asked";
import { tickSpwashi } from "../../spwashi/simulation-state";

type ModeAction = (direct: boolean) => void;

function resetArrows(): void {
  resetSpwashiArrowCallbacks();
}

function resetInterfaceDepth(): void {
  document.body.dataset.interfaceDepth = 'standard';
}

// Helper function to set tab index and focus
function setFocus(container: HTMLElement | null, direct: boolean): void {
  if (container) {
    container.tabIndex = 0;
    direct && container.focus();
    container.onfocus = () => container.tabIndex = 0;
  }
}

// Helper function to initialize the focal point
function initializeFocalPoint(): void {
  initFocalSquare();
  // The mark is the open tool's handle: unless a hand placed it, it rests at
  // the new tool's corner (Spw centered, the others at home).
  requestAnimationFrame(restFocalPoint);
}

// Map of mode-specific actions
const modeActions: Record<string, ModeAction> = {
  spw: (direct) => {
    const container = document.querySelector<HTMLElement>('#spw-mode-container');
    setFocus(container, false);
    // The formatted line is the face. The textarea, and a phone's keyboard,
    // open when that line is chosen.
    showSpwPrint();
    if (direct) document.querySelector<HTMLElement>("#spw-print")?.focus({ preventScroll: true });
  },
  reflex: (_direct) => {
    onReflexModeStart();
  },
  color: (_direct) => {
    onColorModeStart();
  },
  story: direct => {
    const container = document.querySelector<HTMLElement>(
      '#story-mode-container .action-group button',
    );
    setFocus(container, direct);
  },
  node: direct => {
    const container = document.querySelector<HTMLElement>('#node-input-container');
    setFocus(container, direct);
  },
  map: (_direct) => {
    invokeSpwashiCallback('onMapMode');
  },
  filter: (_direct) => {
    invokeSpwashiCallback('onFilterMode');
  },
  query: (_direct) => {
    invokeSpwashiCallback('onQueryMode');
  },
  debug: (_direct) => {
    invokeSpwashiCallback('onDebugMode');
  },
};

export function initListeners(): void {
  initDocumentMousedown();

  assignSpwashiNavigation({
    onModeChange: (mode, direct = false) => {
      if (mode) {
        setSpwashiItem('mode', mode, 'focal.root');
      }

      // The mode buttons say which one is open with aria-pressed (syncFocalActions).
      initializeFocalPoint();

      // Reset arrow callbacks
      resetArrows();

      // Execute the mode-specific action if it exists
      if (mode !== 'map' && mode !== 'filter') {
        clearAsked();
        tickSpwashi();
      }
      mode && modeActions[mode]?.(direct);

      // A mode is the one open practice. The menu closes behind it.
      resetInterfaceDepth();
      syncFocalActions();
    },
    onDataIndexChange: (_dataindex: unknown) => {
      // Placeholder for future implementation
    },
  });
}
