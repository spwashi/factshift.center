import { initDocumentMousedown } from "./initDocumentMousedown";
import { attachFocalPointToElementPosition, focalPoint, initFocalSquare, updateFocalPoint } from "../../ui/focal-point";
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
function initializeFocalPoint(button: HTMLElement): void {
  const fixedFocalPoint = focalPoint as typeof focalPoint & {
    fx?: number
    fy?: number
  };

  initFocalSquare();
  if (document.body.dataset.interfaceDepth === 'main-menu') {
    attachFocalPointToElementPosition(button);
  } else {
    if (fixedFocalPoint.fx === undefined) {
      updateFocalPoint({
        x: window.innerWidth * 0.2,
        y: window.innerHeight * 0.75,
      });
    }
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
        initializeFocalPoint(button);
      }

      // Reset arrow callbacks
      resetArrows();

      // Execute the mode-specific action if it exists
      mode && modeActions[mode]?.(direct);

      // Reset the interface depth
      resetInterfaceDepth();
    },
    onDataIndexChange: (_dataindex: unknown) => {
      // Placeholder for future implementation
    },
  });
}
