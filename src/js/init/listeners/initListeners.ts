import { initDocumentMousedown } from "./initDocumentMousedown";
import { focalPoint, initFocalSquare, updateFocalPoint } from "../../ui/focal-point";
import { syncFocalActions } from "../../ui/focal-actions";
import { onReflexModeStart } from "../../modes/reflex/mode-reflex";
import { onColorModeStart } from "../../modes/dataindex/mode-dataindex";
import { focusSpwParseField } from "../../modes/spw/process-spw-input";
import {
  invokeSpwashiCallback,
  resetSpwashiArrowCallbacks,
} from "../../spwashi/callbacks";
import { assignSpwashiNavigation } from "../../spwashi/navigation";
import { setSpwashiItem } from "../../spwashi/storage";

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
  // The mark keeps its place. Choosing a mode does not park it on the menu.
  if (focalPoint.fx === undefined || focalPoint.fy === undefined) {
    updateFocalPoint({
      x: window.innerWidth * 0.2,
      y: window.innerHeight * 0.75,
    }, true);
  }
}

// Map of mode-specific actions
const modeActions: Record<string, ModeAction> = {
  spw: (_direct) => {
    const container = document.querySelector<HTMLElement>('#spw-mode-container');
    setFocus(container, false);
    focusSpwParseField();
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
};

export function initListeners(): void {
  initDocumentMousedown();

  assignSpwashiNavigation({
    onModeChange: (mode, direct = false) => {
      if (mode) {
        setSpwashiItem('mode', mode, 'focal.root');
      }

      // Deselect the currently selected mode
      document
        .querySelector<HTMLElement>('[data-mode-action] [aria-selected="true"]')
        ?.setAttribute('aria-selected', 'false');

      // Select the new mode button and initialize the focal point
      const button = mode
        ? document.querySelector<HTMLElement>(`#mode-selector--${mode}`)
        : null;
      if (button) {
        button.setAttribute('aria-selected', 'true');
      }
      initializeFocalPoint();

      // Reset arrow callbacks
      resetArrows();

      // Execute the mode-specific action if it exists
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
